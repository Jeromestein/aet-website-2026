import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { cases, languages } from './cases';
import { capture, recording, suite } from './capture';
import { evaluate, summarize } from './score';

function load(path: string) {
  return recording.parse(JSON.parse(readFileSync(path, 'utf8')));
}

async function main() {
  const { values } = parseArgs({ options: {
    live: { type: 'boolean' }, replay: { type: 'string' },
    case: { type: 'string' }, strict: { type: 'boolean' },
  } });
  if (values.live && values.replay !== undefined) throw Error('Choose either --live or --replay.');
  const only = values.case;
  const selected = cases.filter(c => only === undefined || c.id === only);
  if (!selected.length) throw Error('Unknown case. Expected one of ' + cases.map(c => c.id).join(', '));

  const baseline = load('benchmarks/ava/baseline.json');
  const reference = baseline.suite === suite ? evaluate(baseline, only) : null;
  const run = values.live ? await capture(selected) : values.replay ? load(values.replay) : baseline;
  const results = evaluate(run, only);
  if (!reference) console.log('Suite changed. No comparison with previous cases.');
  console.log(values.live ? 'Live' : 'Replay', run.started, 'source', run.source.slice(0, 12));
  console.log('All', summarize(results));
  if (!only) {
    for (const language of languages) {
      const group = results.filter(r => r.scenario.language === language);
      console.log(language, summarize(group).pass);
    }
  }
  for (const [i, { scenario, row, failures }] of results.entries()) {
    const change = !reference ? '' : reference[i].failures.length > 0 && !failures.length ? 'fixed' :
      !reference[i].failures.length && failures.length ? 'regression' : '';
    if (failures.length || change || only) console.log(scenario.id, change, failures.join(', ') || 'pass');
    if (only) console.log(scenario.input, scenario.expect, row);
  }
  if (results.some(r => r.errors.stream?.length || (values.strict && r.failures.length))) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
