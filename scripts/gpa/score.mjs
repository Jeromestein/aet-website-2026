// Score saved metrics offline. This process has no extractor or model access.
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { auditPrediction, summarizeScale } from './grade-audit.mjs';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const { samples } = json('benchmarks/gpa/benchmark.json');
const controls = json('benchmarks/gpa/expected/grade-credits.json');
const sum = (rows, f) => rows.reduce((n, row) => n + f(row), 0);
const fileHash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const registryPath = 'benchmarks/gpa/diploma/certificates.json';
const certificates = json(registryPath);

function inputs({ input = 'coursework', manifest }) {
  assert(['coursework', 'academic', 'diploma'].includes(input), 'Unknown input variant');
  const path = 'benchmarks/gpa/' + (input === 'coursework' ? 'benchmark.json' : input + '/inputs.json');
  if (manifest || input !== 'coursework') {
    assert.equal(manifest, fileHash(path), 'Input manifest changed');
  }
  const data = json(path);
  const files = new Map(data.samples.map(s => [s.sample_id, s]));
  assert.equal(files.size, samples.length);
  const parents = input === 'diploma'
    ? new Map(json('benchmarks/gpa/academic/inputs.json').samples.map(s => [s.sample_id, s]))
    : null;
  if (parents) assert.equal(data.certificates_sha256, fileHash(registryPath));
  for (const s of samples) {
    const file = files.get(s.sample_id);
    assert.equal(file.pdf_path, s.pdf_path);
    if (input === 'academic') assert.equal(file.source_sha256, s.pdf_sha256);
    if (parents) {
      const parent = parents.get(s.sample_id);
      assert.equal(parent.source_sha256, s.pdf_sha256);
      assert.equal(file.source_sha256, parent.pdf_sha256);
      assert.equal(file.certificate_sha256, certificates[s.sample_id]?.sha256 ?? null);
      assert.equal(file.pdf_sha256 !== file.source_sha256, !!file.certificate_sha256);
    }
  }
  return files;
}

// Standard USD per million tokens on 2026-12-24. See the paired run report.
function missingResponse(call) {
  return !call.status && !call.usage && ['TypeError', 'TimeoutError', 'AbortError'].includes(call.code);
}

function estimate({ model, status, usage, searches, tier, code }) {
  if (missingResponse({ status, usage, code })) return 0; // Reported separately as unpriced.
  const rate = { 'gpt-6.1-sol': 2, 'gpt-6.3-astra': 8 }[model];
  assert(rate && status === 200 && tier === 'default' && usage && Number.isInteger(searches),
    'Missing usage or unsupported pricing. Check the run before reporting cost.');
  const { input_tokens: input, output_tokens: output, input_tokens_details: details } = usage;
  const { cached_tokens: read, cache_write_tokens: write = 0 } = details;
  const long = details.cache_write_tokens_details?.ttl_12h_tokens ?? 0;
  const regular = input - write - read;
  assert(regular >= 0 && write >= long && input <= 272000 && output >= 0);
  return (regular + read * 0.05 + (write - long) * 1.25 + long * 2.5 + output * 5) * rate / 1e6 + searches * 0.01;
}

function score(labels) {
  const directories = labels.split(',').map(label => {
    assert(/^[a-z0-9-]+$/.test(label));
    return '.local/gpa-benchmark/results/' + label;
  });
  const fingerprint = dir => {
    const { head, files, knowledge, research, input = 'coursework', manifest, scale } = json(dir + '/run.json');
    const hashes = Object.entries(files).map(([name, hash]) =>
      [name.replace(/^\.local\/gpa-benchmark\/snapshot-[^/]+\//, ''), hash]).sort();
    // Unrelated commits can advance HEAD during a run. Require identical
    // extractor, policy, skill and calculation sources for resumed cases.
    return [knowledge == null ? head : null, hashes, knowledge, research, input, manifest, scale];
  };
  for (const dir of directories.slice(1)) assert.deepEqual(fingerprint(dir), fingerprint(directories[0]));
  const runInfo = json(directories[0] + '/run.json');
  const files = inputs(runInfo);
  const rows = samples.map(sample => {
    const { sample_id: id, gpa: target, gpa_credits } = sample;
    const attempts = directories.map(dir => dir + '/' + id + '.json').filter(existsSync).map(json)
      .filter(r => !(r.calls.length === 0 && r.result.failure === 'busy'));
    assert(attempts.length, 'Missing attempt for ' + id);
    for (const run of attempts) {
      assert(run.id === id && run.digest === files.get(id).pdf_sha256 && run.calls.length >= 1 && run.calls.length <= 3);
    }
    const retries = attempts.slice(0, -1);
    assert(retries.every(r => r.result.failure && r.calls.length === 1 && missingResponse(r.calls[0])),
      'Duplicate predictions for ' + id);
    const result = attempts.at(-1).result;
    const ms = sum(attempts, r => r.ms);
    const calls = attempts.flatMap(r => r.calls);
    const gpa = result.gpa == null ? null : Math.round((result.gpa + Number.EPSILON) * 100) / 100;
    const exact = gpa === target;
    const both = exact && result.gpaCredits != null && Math.abs(result.gpaCredits - gpa_credits) < 1e-6;
    const audit = auditPrediction(sample, controls[id], result, runInfo.scale);
    const fallback = result.equalFallback;
    if (fallback) assert(gpa === null && fallback.method === 'equal' && fallback.gpa != null);
    const equalAudit = fallback ? auditPrediction(sample, controls[id], fallback, runInfo.scale) : null;
    const accepted = result.confirmed;
    if (accepted) {
      assert(gpa === null && Number.isInteger(accepted.filled) && accepted.filled > 0);
      assert.equal(accepted.filled, result.missing.mapped - accepted.missing.mapped);
      assert(!accepted.equalFallback || (accepted.gpa === null &&
        accepted.equalFallback.method === 'equal' && accepted.equalFallback.gpa != null));
    }
    const confirmedAudit = accepted ? auditPrediction(sample, controls[id], accepted, runInfo.scale) : null;
    const confirmedEqualAudit = accepted?.equalFallback
      ? auditPrediction(sample, controls[id], accepted.equalFallback, runInfo.scale) : null;
    return { id, target, gpa_credits, gpa, exact, both, audit, equalAudit, confirmedAudit, confirmedEqualAudit,
      ms, usd: sum(calls, estimate), result, calls };
  });
  return { labels, input: runInfo.input ?? 'coursework', summary: summarize(rows),
    certificateAvailable: summarize(rows.filter(r => certificates[r.id])),
    noCertificate: summarize(rows.filter(r => !certificates[r.id])),
    cases: rows.map(({ calls, ...row }) => ({ ...row,
      unpricedCalls: calls.filter(missingResponse).length, searches: sum(calls, c => c.searches ?? 0) })) };
}

function summarize(rows) {
  const count = f => rows.filter(f).length;
  const total = f => sum(rows, f);
  const calls = rows.flatMap(r => r.calls);
  const stages = Object.fromEntries([...new Set(calls.map(c => c.stage))].map(stage => {
    const matches = calls.filter(c => c.stage === stage);
    return [stage, { calls: matches.length, usd: sum(matches, estimate), seconds: sum(matches, c => c.ms) / 1000 }];
  }));
  const times = rows.map(r => r.ms).sort((a, b) => a - b);
  const fields = ['credits', 'mapped', 'grade', 'name'];
  const profiled = rows.flatMap(row => row.calls.filter(c => c.profile));
  const confirmed = rows.map(row => ({ audit: row.confirmedAudit ?? row.audit }));
  const optional = rows.map(row => ({ audit: row.confirmedEqualAudit ?? row.confirmedAudit ?? row.equalAudit ?? row.audit }));
  return {
    files: rows.length, returned: count(r => r.gpa !== null), exact: count(r => r.exact), both: count(r => r.both),
    current: summarizeScale(rows, 'current'), historical: summarizeScale(rows, 'historical'),
    withEqualFallback: summarizeScale(rows.map(r => r.equalAudit ? { ...r, audit: r.equalAudit } : r), 'current'),
    gradeConfirmation: {
      offers: count(r => !!r.result.confirmed),
      filled: total(r => r.result.confirmed?.filled ?? 0),
      missingMappings: total(r => (r.result.confirmed ?? r.result).missing?.mapped ?? 0),
      current: summarizeScale(confirmed, 'current'), historical: summarizeScale(confirmed, 'historical'),
      withEqualFallback: summarizeScale(optional, 'current'),
    },
    methods: rows.some(r => r.result.method) ? Object.fromEntries(['converted', 'original', 'hours', 'equal'].map(method =>
      [method, count(r => r.gpa !== null && r.result.method === method)])) : null,
    creditMatches: count(r => r.audit.creditMatch), unverifiedFiles: count(r => r.result.unverifiedCredits > 0),
    withinPointOne: count(r => r.gpa !== null && Math.abs(r.gpa - r.target) <= 0.1000001),
    calls: calls.length, unpricedCalls: calls.filter(missingResponse).length,
    searches: sum(calls, c => c.searches ?? 0), stages,
    matchedPolicies: count(r => r.result.localRules?.length > 0),
    researchedFiles: count(r => r.calls.some(c => c.stage === 'gpa_references')),
    contextCoverage: profiled.length ? {
      files: profiled.length,
      ...Object.fromEntries(['institution', 'program', 'year', 'country'].map(field =>
        [field, profiled.every(c => field in c.profile) ? profiled.filter(c => c.profile[field]).length : null])),
    } : null,
    meanSeconds: total(r => r.ms) / rows.length / 1000,
    medianSeconds: (times[Math.floor((rows.length - 1) / 2)] + times[Math.floor(rows.length / 2)]) / 2000,
    totalUSD: total(r => r.usd), meanUSD: total(r => r.usd) / rows.length,
    incomplete: count(r => r.result.complete === false), failed: count(r => r.result.failure),
    missing: Object.fromEntries(fields.map(k => [k, total(r => r.result.missing?.[k] ?? 0)])),
    ...Object.fromEntries(['rows','invalidCount','gradeReferences','creditReferences'].map(k => [k, total(r => r.result[k] ?? 0)])),
  };
}

const labels = process.argv.slice(2);
assert(labels.length, 'Supply one or more saved run names');
console.log(JSON.stringify(labels.map(score), null, 2));
