import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { added, cases, languages } from './cases';
import { capture, recording } from './capture';
import { evaluate, summarize } from './score';

function load(path: string) {
  return recording.parse(JSON.parse(readFileSync(path, 'utf8')));
}

async function main() {
  const { values } = parseArgs({ options: {
    live: { type: 'boolean' }, replay: { type: 'string' },
    case: { type: 'string' }, strict: { type: 'boolean' }, challenges: { type: 'boolean' },
  } });
  if (values.live && values.replay !== undefined) throw Error('Choose either --live or --replay.');
  const only = values.case;
  const group = values.challenges ? added : cases;
  const selected = group.filter(c => only === undefined || c.id === only);
  if (!selected.length) throw Error('Unknown case. Expected one of ' + group.map(c => c.id).join(', '));

  const baseline = load(values.challenges ? 'benchmarks/ava/expanded.json' : 'benchmarks/ava/baseline.json');
  const reference = new Map(evaluate(baseline).map(r => [r.scenario.id, r]));
  const sample = values.challenges ? 'benchmarks/ava/challenges.json' : 'benchmarks/ava/expanded.json';
  const run = values.live ? await capture(selected) : load(values.replay ?? sample);
  const results = evaluate(run, only, values.challenges);
  console.log(values.live ? 'Live' : 'Replay', run.started, 'source', run.source.slice(0, 12));
  console.log('All', summarize(results));
  if (!only) {
    const original = results.filter(r => !added.includes(r.scenario));
    const challenges = results.filter(r => added.includes(r.scenario));
    if (challenges.length) {
      if (original.length) console.log('Original', summarize(original).pass);
      console.log('Complex consultations', summarize(challenges.filter(r => r.scenario.expect.office === undefined)).pass);
      console.log('Office queries', summarize(challenges.filter(r => r.scenario.expect.office !== undefined)).pass);
    }
    for (const language of languages) {
      const group = results.filter(r => r.scenario.language === language);
      console.log(language, summarize(group).pass);
    }
  }
  for (const { scenario, row, failures } of results) {
    const prior = reference.get(scenario.id);
    const change = !prior ? '' : prior.failures.length > 0 && !failures.length ? 'fixed' :
      !prior.failures.length && failures.length ? 'regression' : '';
    if (failures.length || change || only) console.log(scenario.id, change, failures.join(', ') || 'pass');
    if (only) console.log(scenario.input, scenario.expect, row);
  }
  if (results.some(r => r.errors.stream?.length || (values.strict && r.failures.length))) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
