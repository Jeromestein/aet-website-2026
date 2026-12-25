import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { extractTranscript } from '../../lib/gpa/extract';
import { assessCourse, courseRow } from '../../lib/gpa/courses';
import { applyGradeScale } from '../../lib/gpa/grade-choice';
import { estimate, weightedRow } from '../../lib/gpa/estimate';
import { DEFAULT_SCALE } from '../../lib/crm/gpa';

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const input = process.env.GPA_BENCHMARK_INPUT ?? 'coursework';
if (!['coursework', 'academic', 'diploma'].includes(input)) throw new Error('Unknown benchmark input');
const root = 'benchmarks/gpa' + (input === 'coursework' ? '' : '/' + input);
const manifest = readFileSync(root + (input === 'coursework' ? '/benchmark.json' : '/inputs.json'));
if (input === 'diploma' && !existsSync(root + '/transcripts')) {
  throw new Error('First run node scripts/gpa/prepare-diploma.mjs');
}
const samples = z.object({ samples: z.array(z.object({
  sample_id: z.string().regex(/^\d{2}(-\d+)?$/), pdf_sha256: z.string(), pdf_path: z.string(),
})).length(19) }).parse(JSON.parse(manifest.toString())).samples;
if (new Set(samples.map(s => s.sample_id)).size !== samples.length) throw new Error('Duplicate sample');
const selected = new Set(process.argv.slice(3));
if ([...selected].some(id => !samples.some(row => row.sample_id === id))) throw new Error('Unknown sample');
const queue = samples.filter(row => !selected.size || selected.has(row.sample_id)).map(({ sample_id: id, pdf_sha256: digest, pdf_path }) => {
  if (pdf_path !== 'transcripts/' + id + '.pdf') throw new Error('Unexpected input path');
  const bytes = readFileSync(root + '/' + pdf_path);
  if (sha(bytes) !== digest) throw new Error('Input mismatch for ' + id);
  return { id, digest, bytes };
});

type Call = {
  stage: string; model: string; status?: number; ms?: number; code?: string;
  usage?: unknown; tier?: string; searches?: number; tools?: number; sourceCount?: number;
  profile?: { institution: boolean; program: boolean; year: boolean; country: boolean };
};
const context = new AsyncLocalStorage<Call[]>();
const send = globalThis.fetch;
let starts: number[] = [];
globalThis.fetch = async (url, options) => {
  const calls = context.getStore()!;
  const body = JSON.parse(String(options?.body));
  if (url !== 'https://api.openai.com/v1/responses' || body.store !== false || calls.length >= 2)
    throw new Error('Unexpected benchmark call');
  const call: Call = { stage: body.text?.format?.name ?? 'research', model: body.model };
  calls.push(call);
  starts.push(Date.now());
  const start = performance.now();
  try {
    const response = await send(url, options);
    call.status = response.status;
    const data = await response.clone().json().catch(() => null);
    if (call.stage === 'transcript' && data?.status === 'completed') {
      const message = data.output.find((x: {type: string}) => x.type === 'message');
      const text = message?.content.find((x: {type: string}) => x.type === 'output_text')?.text;
      try {
        const profile = JSON.parse(text).context;
        call.profile = { institution: !!profile?.institution, program: !!profile?.program,
          year: !!profile?.year, country: !!profile?.country };
      } catch { /* Leave response validation to the extractor. */ }
    }
    call.usage = data?.usage;
    call.tier = data?.service_tier;
    call.code = data?.error?.code ?? data?.error?.type ?? data?.incomplete_details?.reason ?? data?.status;
    const tools = (data?.output ?? []).filter((x: {type: string}) => x.type === 'web_search_call');
    call.tools = tools.length;
    call.searches = tools.filter((x: {action?: {type: string}}) => x.action?.type === 'search').length;
    call.sourceCount = tools.reduce((n: number, x: {action?: {sources?: unknown[]}}) => n + (x.action?.sources?.length ?? 0), 0);
    return response;
  } catch (e) {
    call.code = (e as Error).name;
    throw e;
  } finally {
    call.ms = Math.round(performance.now() - start);
  }
};

async function main() {
  const label = process.argv[2];
  if (!label || !/^[a-z0-9-]+$/.test(label)) throw new Error('Supply a new run name');
  const folder = '.local/gpa-benchmark/results/' + label;
  if (existsSync(folder)) throw new Error('Use a fresh run name');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const save = (id: string, data: unknown) => writeFileSync(folder + '/' + id + '.json', JSON.stringify(data, null, 2), { flag: 'wx', mode: 0o600 });
  save('run', { start: new Date(), head: execFileSync('git', ['rev-parse','HEAD']).toString().trim(),
    input, manifest: sha(manifest), selected: queue.map(item => item.id), scale: DEFAULT_SCALE,
    knowledge: process.env.GPA_KNOWLEDGE_ENABLED !== 'false', research: process.env.GPA_RESEARCH_ENABLED !== 'false',
    files: Object.fromEntries(['extract','review','research','courses','estimate','evaluate','grade-choice','grade-scales','grade-key','totals','credit-knowledge','workload','credit-validation'].map(s => 'lib/gpa/' + s + '.ts')
      .concat(['.agents/skills/aet-gpa-review/SKILL.md','lib/crm/gpa.ts','scripts/gpa/benchmark.ts']).map(f => [f,sha(readFileSync(f))])) });
  let stop = false;
  async function worker() {
    while (!stop && queue.length) {
      // Keep the same scheduling threshold as the previous paired runs.
      starts = starts.filter(time => Date.now() - time < 60_000);
      if (starts.length >= 9) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        continue;
      }
      const { id, digest, bytes } = queue.shift()!;
      const calls: Call[] = [];
      const start = performance.now();
      const result = await context.run(calls, async () => {
        try {
          const { result } = await extractTranscript(bytes, 'application/pdf', new AbortController().signal);
          const rows = result.courses.map((r, i) => courseRow(i + 1, r));
          const summarize = (choice: 'auto' | 'equal', attempts = rows) => {
            const summary = estimate(attempts, !result.complete, choice);
            const converted = summary.method === 'converted';
            return { ...summary, weightTotal: summary.totalCredits, gpaWeight: summary.gpaCredits,
              creditUnit: converted ? result.creditUnit : null,
              totalCredits: converted ? summary.totalCredits : null,
              gpaCredits: converted ? summary.gpaCredits : null };
          };
          const summary = summarize('auto');
          const equal = summary.gpa === null ? summarize('equal') : null;
          const gaps = (attempts: typeof rows, method: typeof summary.method) => {
            const checks = attempts.map(row => assessCourse(weightedRow(row, method)));
            return Object.fromEntries((['credits','mapped','grade','name'] as const)
              .map(k => [k,checks.filter(c => c.missing[k]).length]));
          };
          const missing = gaps(rows, summary.method);
          // Freeze the same recommendation the UI offers. One simulated click,
          // no ground truth, manual repairs, or selection against GPA targets.
          const offer = result.recommendation;
          const accepted = offer && applyGradeScale(rows, offer);
          const after = accepted && summarize('auto', accepted);
          const optional = accepted && after?.gpa === null ? summarize('equal', accepted) : null;
          const confirmed = accepted && after && offer ? { ...after, rule: offer.id,
            checkPercent: !!offer.checkPercent,
            filled: accepted.filter(row => row.scaleBasis).length,
            missing: gaps(accepted, after.method), equalFallback: optional?.gpa != null ? optional : null } : null;
          return { ...summary, rows: rows.length, complete: result.complete, missing, confirmed,
            equalFallback: equal?.gpa != null ? equal : null,
            unverifiedCredits: rows.filter(r => r.creditBasis === 'unverified').length,
            localRules: result.sources?.flatMap(source => 'rule' in source ? [source.rule] : []) ?? [],
            creditsFromPlan: rows.filter(r => r.creditSource && r.creditBasis?.endsWith(':plan')).length,
            fromHours: rows.filter(r => ['printed-hours','civil-law-hours'].includes(r.creditBasis ?? '')).length,
            coreRotations: rows.filter(r => r.creditBasis?.endsWith(':core')).length,
            transfers: rows.filter(r => r.mapped === 'T').length,
            excluded: rows.filter(r => r.mapped === 'exclude').length,
            sources: result.sources?.length ?? 0, gradeReferences: rows.filter(r => r.gradeSource).length,
            creditReferences: rows.filter(r => r.creditSource).length };
        } catch (e) {
          return { failure: (e as {code?: string}).code ?? 'failed' };
        }
      });
      const ms = Math.round(performance.now() - start);
      save(id, { id, digest, ms, result, calls });
      console.log(id, ms, calls.map(c => [c.stage, c.status, c.code, c.searches]), result);
      if (!calls.length || calls.some(c => [400,401,403,404,429].includes(c.status ?? 0))) stop = true;
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  if (stop || queue.length) process.exitCode = 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
