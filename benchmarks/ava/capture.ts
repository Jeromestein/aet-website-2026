import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { avaOffices, lines } from '../../lib/ava';
import { cases, original, type Scenario } from './cases';

const application = z.enum(['evaluation', 'pre-evaluation']);
const terminal = z.union([
  z.null(),
  z.strictObject({ application, href: z.string(), widget: z.object({ tool: z.string() }).optional() }),
  z.strictObject({ widget: z.object({ tool: z.string(), office: z.enum(avaOffices).nullable().optional() }) }),
]);

export const observation = z.strictObject({
  office: z.enum(avaOffices).nullable().optional(),
  id: z.string(), answer: z.string(), application: application.nullable(), href: z.string().nullable(),
  widget: z.string().nullable(), firstMs: z.number().nonnegative().nullable(), totalMs: z.number().nonnegative(),
  error: z.string().nullable(),
});
export type Observation = z.infer<typeof observation>;
export const recording = z.strictObject({
  started: z.string(), source: z.string(), suite: z.string(), results: z.array(observation).nonempty(),
});
export type Recording = z.infer<typeof recording>;

// Bind a replay to its questions, histories, locales and expected outcomes.
export const suite = createHash('sha256').update(JSON.stringify(cases)).digest('hex');
export const originalSuite = createHash('sha256').update(JSON.stringify(original)).digest('hex');
const origin = 'http://localhost:3037';

export async function observe(scenario: Scenario, post: (request: Request) => Promise<Response>): Promise<Observation> {
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  const row: Observation = {
    id: scenario.id, answer: '', application: null, href: null, widget: null,
    firstMs: null, totalMs: 0, error: null,
  };
  try {
    const response = await post(new Request(origin + '/api/ava', {
      method: 'POST', headers: { origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(scenario.input), signal: AbortSignal.timeout(20_000),
    }));
    if (!response.ok) row.error = 'HTTP ' + response.status;
    else if (!response.body) row.error = 'empty body';
    else {
      let completed = false;
      for await (const line of lines(response.body)) {
        if (completed) { row.error = 'data after completion'; break; }
        const frame = JSON.parse(line);
        if (typeof frame === 'string') {
          row.answer += frame;
          if (row.answer.trim()) row.firstMs ??= elapsed();
          continue;
        }
        const end = terminal.parse(frame);
        if (end && 'application' in end) {
          row.application = end.application;
          row.href = end.href;
        }
        row.widget = end?.widget?.tool ?? null;
        if (end?.widget && 'office' in end.widget) row.office = end.widget.office;
        completed = true;
      }
      if (!completed || !row.answer.trim()) row.error = 'incomplete reply';
    }
  } catch (error) {
    row.error = error instanceof SyntaxError || error instanceof z.ZodError ? 'invalid stream' : 'request failed';
  }
  row.totalMs = elapsed();
  return row;
}

export async function capture(selected: Scenario[]) {
  if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV === 'production' ||
      (process.env.APP_ENV && process.env.APP_ENV !== 'local')) throw Error('Run from a local checkout only.');
  if (!process.env.OPENAI_API_KEY?.trim()) throw Error('Set OPENAI_API_KEY for a live run.');
  process.env.APP_ENV = 'local';
  process.env.APP_ORIGIN = origin;
  process.env.AVA_ENABLED ??= 'true';
  const { answerAva } = await import('../../lib/ava-service');
  const { applicationLinks } = await import('../../lib/ava-reply');
  if (process.env.AVA_ENABLED !== 'true' || !applicationLinks('en')) throw Error('Local chat and forms must be enabled.');

  const source = createHash('sha256');
  for (const path of ['app/api/ava/route.ts', 'lib/ava-service.ts', 'lib/ava-data.ts', 'lib/ava-knowledge.ts', 'lib/ava-reply.ts', 'lib/ava.ts',
    'lib/public-application.ts', 'lib/pricing.ts', 'lib/preeval/domain.ts', 'lib/application/checkout-pricing.ts',
    'lib/contact.ts', 'components/offices/office-map-data.ts', 'content/contact/en.json', 'messages/en.json', 'messages/zh.json', 'messages/es.json']) source.update(readFileSync(path));
  const run: Recording = { started: new Date().toISOString(), source: source.digest('hex'), suite, results: [] };
  const path = '.local/ava/' + run.started.replace(/:/g, '-') + '.json';
  mkdirSync('.local/ava', { recursive: true });
  console.log('Recording', selected.length, 'synthetic requests to', path);
  let next = 0;
  for (const scenario of selected) {
    // Respect the same ten requests per minute limit as a single visitor.
    if (next > Date.now()) await sleep(next - Date.now());
    next = Date.now() + 6100;
    // Synthetic histories stay outside customer storage and daily quotas.
    const row = await observe(scenario, request => answerAva(request, scenario.input, performance.now()));
    run.results.push(row);
    writeFileSync(path, JSON.stringify(run, null, 2) + '\n', { mode: 0o600 });
    console.log(row.id, row.error ?? row.application ?? 'none', row.firstMs, row.totalMs);
    if (run.results.length === 3 && run.results.every(r => r.error)) {
      throw Error('First three requests failed. Stopped early, recording is partial.');
    }
  }
  return run;
}
