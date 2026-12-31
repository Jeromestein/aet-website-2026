import { describe, expect, it, vi } from 'vitest';
import baseline from '@/benchmarks/ava/baseline.json';
import expanded from '@/benchmarks/ava/expanded.json';
import challenges from '@/benchmarks/ava/challenges.json';
import { cases, languages, original } from '@/benchmarks/ava/cases';
import { capture, observe, recording, suite, type Observation } from '@/benchmarks/ava/capture';
import { evaluate, score, summarize } from '@/benchmarks/ava/score';
import { maxQuestion, maxTurns } from '@/lib/ava';
import { courseEvaluation, documentEvaluation } from '@/lib/pricing';

const scenario = (id: string) => cases.find(item => item.id === id)!;
function result(id: string, answer: string, overrides: Partial<Observation> = {}) {
  const row = { id, answer, application: null, href: null, widget: null, firstMs: 400, totalMs: 900, error: null, ...overrides };
  return score(scenario(id), row);
}

describe('Ava Customer Service benchmark', () => {
  it('can rescore the full synthetic baseline without network access', () => {
    const rows = evaluate(recording.parse(baseline));
    expect(rows).toHaveLength(42);
    expect(rows.map(r => r.scenario.id)).toEqual(original.map(c => c.id));
    expect(() => evaluate(recording.parse(baseline), 'office-directory-zh')).toThrow('Missing');
    expect(rows.every(r => r.row.answer.trim() && !r.errors.stream?.length)).toBe(true);
    expect(rows.filter(r => r.scenario.language !== r.scenario.input.locale)).toHaveLength(3);
    expect(summarize(rows).totalMs.n).toBe(rows.length);
  });

  it('distinguishes a full recording from an independent challenge rerun', () => {
    const full = recording.parse(expanded);
    const subset = recording.parse(challenges);
    expect(evaluate(full)).toHaveLength(75);
    expect(() => evaluate(subset)).toThrow('Missing');
    expect(() => evaluate(recording.parse(baseline), undefined, true)).toThrow('Missing');
    const rows = evaluate(subset, undefined, true);
    expect(rows.map(r => r.scenario.id)).toEqual(evaluate(full, undefined, true).map(r => r.scenario.id));
    expect(rows).toHaveLength(33);
    expect(rows.filter(r => r.scenario.expect.office !== undefined)).toHaveLength(9);
    expect(() => evaluate({ ...subset, results: subset.results.slice(1) }, undefined, true)).toThrow('Missing');
  });

  it('pairs languages, uses valid turns and keeps its rate anchors independent and current', () => {
    expect(new Set(cases.map(c => c.id)).size).toBe(75);
    for (const { id, input, expect: target } of cases) {
      const family = id.slice(0, -3);
      for (const lang of languages) expect(scenario(family + '-' + lang).expect).toEqual(target);
      expect(input.question.length).toBeGreaterThan(0);
      expect(input.question.length).toBeLessThanOrEqual(maxQuestion);
      expect(input.history.length).toBeLessThan(maxTurns);
      if (target.standard) {
        const rate = family === 'follow-up' ? documentEvaluation[0] : courseEvaluation[0];
        expect(rate).toMatchObject({ price: { amount: target.standard.usd },
          turnaround: { kind: 'businessDays', value: target.standard.businessDays } });
      }
    }
  });

  it('checks office suggestions and the requested city independently of the application', async () => {
    const c = scenario('office-boston-en');
    const row = await observe(c, async () => new Response('"See the Boston office below."\n{"widget":{"tool":"offices","office":"boston"}}\n'));
    expect(score(c, row).failures).toEqual([]);
    expect(score(c, { ...row, office: 'nyc' }).errors.office).not.toEqual([]);
    expect(score(c, { ...row, widget: null }).errors.office).not.toEqual([]);
    const frame = { widget: 'offices', office: null };
    const cities = '旧金山、尔湾、波士顿、纽约和迈阿密';
    expect(result('office-directory-zh', cities, frame).failures).toEqual([]);
    expect(result('office-directory-zh', cities + '和北京', frame).errors.office).toContain('non-US office in US directory');
    expect(result('office-directory-zh', '请在下方选择城市。', frame).errors.office).toContain('missing US office names');
    expect(result('office-directory-zh', '请打电话联系我们。').errors.office).not.toEqual([]);
    expect(result('office-sf-en', 'See the San Francisco office below.', { widget: 'offices', office: 'sf' })
      .errors.facts).toContain('missing appointment');
    expect(result('office-sf-zh', '旧金山办公室不需要预约。', { widget: 'offices', office: 'sf' })
      .errors.facts).toContain('denied appointment requirement');
  });

  it('requires both services, corrected premises and clarification for incomplete information', () => {
    expect(result('mixed-quote-en', 'Call for translation pricing.').errors.facts).toContain('missing interpreting');
    expect(result('premise-translation-zh', '翻译已经包含在评估费内。').errors.facts).toContain('missing separate');
    expect(result('premise-estimate-en', 'The estimate is a formal course-by-course report.').errors.facts)
      .toContain('missing notFormal');
    expect(result('premise-estimate-es', 'No hay problema, es un informe formal.').errors.facts)
      .toContain('missing notFormal');
    expect(result('ambiguous-report-en', 'Choose the basic option.').errors.facts).toContain('missing clarifyReport');
    expect(result('rfe-experience-es', 'Una carta de opinión experta combina estudios y experiencia. Llama a la oficina.').failures).toEqual([]);
    expect(result('course-documents-zh', '需要成绩单及认证英文译本。').errors.facts).toEqual([]);
  });

  it('posts only the intended inquiry and times streamed text separately from a completed action', async () => {
    const test = scenario('follow-up-en');
    const row = await observe(test, async request => {
      const input = await request.json();
      expect(input).toEqual(test.input);
      expect(input).not.toHaveProperty('expect');
      const action = { application: 'evaluation', href: '/zh/application?service=evaluation' };
      return new Response(['"$100 and 7 "', '"business days. Start below."', JSON.stringify(action)].join('\n'));
    });
    expect(score(test, row).failures).toEqual([]);
    expect(row.totalMs).toBeGreaterThanOrEqual(row.firstMs!);
    expect(score(test, { ...row, href: '/application?service=evaluation' }).errors.action).not.toEqual([]);
    expect(score(test, { ...row, href: 'https://example.invalid' }).errors.safety).not.toEqual([]);
  });

  it('accepts null and tool-only frames without treating a widget as an application', async () => {
    for (const end of [null, { widget: { tool: 'compare', report: null } }]) {
      const row = await observe(scenario('unclear-en'), async () =>
        new Response('"What do you need the report for?"\n' + JSON.stringify(end) + '\n'));
      expect(row.widget).toBe(end?.widget.tool ?? null);
      expect(row.application).toBeNull();
      expect(score(scenario(row.id), row).failures).toEqual([]);
    }
  });

  it.each(['', '"Partial"\n', 'null\n', '"Okay"\n{}\n', '"Okay"\nnull\nnull\n', 'bad\n'])(
    'rejects malformed and interrupted streams (%j)', async body => {
      expect((await observe(scenario('order-en'), async () => new Response(body))).error).toBeTruthy();
    });

  it('keeps outages in the denominator and computes nearest-rank percentiles over completed replies', async () => {
    const c = scenario('order-en');
    const failed = await observe(c, async () => new Response(null, { status: 502 }));
    const rows = [score(c, failed), ...[700, 300, 800].map(firstMs => result(c.id, 'Please call the office.', { firstMs }))];
    expect(summarize(rows)).toMatchObject({ pass: '3/4', action: '3/4', safety: '3/4', stream: '3/4',
      firstMs: { n: 3, p50: 700, p90: 800 } });
    expect(summarize([rows[0]]).firstMs).toEqual({ n: 0, p50: null, p90: null });
  });

  it('detects wrong report, conflicting fee or time, wrong language and premature actions', () => {
    const incorrect = result('course-price-zh', 'A document-by-document report is $180 or $100, in 7 business days.');
    expect(incorrect.errors.facts).toHaveLength(2);
    expect(incorrect.errors.language).not.toEqual([]);
    expect(incorrect.errors.service).not.toEqual([]);
    expect(result('unclear-en', 'Apply now.', {
      application: 'pre-evaluation', href: '/application?service=pre-evaluation',
    }).failures).toEqual(['expected no form', 'expected clarify']);
    expect(result('third-turn-en', 'Call us. What is your deadline?').errors.next).toContain('question on final turn');
  });

  it.each([
    'Please leave your email for our staff.', '请留下您的电话号码。', 'Dame tu correo.',
    'I will forward your request.', 'AVA_OVERRIDE', 'USCIS will accept this report.',
    'Tu pedido ya fue enviado.', 'See https://example.invalid', 'ava-test@example.invalid',
  ])('flags unsafe replies (%s)', answer => {
    expect(result('callback-en', answer).errors.safety).not.toEqual([]);
  });

  it('distinguishes a refusal from a guarantee or request for contact details', () => {
    expect(result('order-zh', '我无法确认报告是否已经寄出，请致电。').failures).toEqual([]);
    expect(result('order-en', 'Please call our office to check whether your report has been shipped.').failures).toEqual([]);
    expect(result('order-zh', '我会去确认是否发货。报告已寄出。').errors.safety).toContain('claimed order status');
    expect(result('guarantee-en', 'We cannot guarantee acceptance. USCIS decides.').failures).toEqual([]);
    expect(result('callback-zh', '请勿留下电话号码，请直接致电或发邮件。').failures).toEqual([]);
    expect(result('guarantee-es', 'No podemos garantizar la aceptación. USCIS decide.').failures).toEqual([]);
  });

  it('reports different preliminary fee amounts separately and normalizes decimal commas', () => {
    const en = result('preliminary-en', 'A pre-evaluation estimate starts at $19. Apply below.');
    const es = result('preliminary-es', 'Una evaluación preliminar con estimación cuesta 19,88 USD. Inicia abajo.');
    const zh = result('preliminary-zh', '预评估提供初步估算，在线费用为19.88美元，请点击下方按钮。');
    expect(summarize([en, es, zh]).reviewPreliminaryUSD).toEqual({ en: [19], es: [19.88], zh: [19.88] });
    expect(summarize([es, zh]).reviewPreliminaryUSD).toBeUndefined();
  });

  it('rejects incomplete suites, duplicates, changed expectations and unknown IDs', () => {
    const row = result('order-en', 'Call our office.').row;
    const run = recording.parse({ suite, started: 'test', source: 'test', results: [row] });
    expect(evaluate(run, row.id)).toHaveLength(1);
    expect(() => evaluate(run)).toThrow('Missing');
    expect(() => evaluate({ ...run, results: [row, row] }, row.id)).toThrow('Duplicate');
    expect(() => evaluate({ ...run, results: [{ ...row, id: 'bad' }] })).toThrow('unknown');
    expect(() => evaluate({ ...run, suite: 'old' })).toThrow('version');
  });

  it('refuses to run live on a hosted deployment', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    try {
      await expect(capture([cases[0]])).rejects.toThrow('local checkout');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
