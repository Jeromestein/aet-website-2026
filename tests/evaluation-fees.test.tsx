import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { EvaluationFees } from '@/components/pricing/evaluation-fees';
import pricingStyles from '@/components/pricing/pricing.module.css';
import { evaluationCopy } from '@/lib/application/evaluation-copy';
import { FEE_CENTS, TOTAL_CENTS } from '@/lib/preeval/domain';
import { evaluationAddOns, evaluationGroups, preEvaluation, pricingPolicy } from '@/lib/pricing';
import { formatMoney, formatPrice, formatTurnaround } from '@/lib/pricing-format';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) => locale === 'en' ? href : '/' + locale + href,
}));

it.each(['en', 'zh', 'es'] as const)('keeps each Evaluation fee and its terms in a separate disclosure in %s', async locale => {
  const { default: messages } = await import(`../messages/${locale}.json`);
  const t = createTranslator({ locale, messages, namespace: 'pricing' });
  const application = createTranslator({ locale, messages, namespace: 'evaluationApplication' });
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <EvaluationFees />
    </NextIntlClientProvider>,
  );
  const panels = [...html.matchAll(/<details id="fee-([^"]+)"[^>]*><summary[^>]*>(.*?)<\/summary>(.*?)<\/details>/gs)];
  expect(panels).toHaveLength(6);
  expect(html).not.toContain(pricingStyles.tableWrap);
  expect(html).not.toMatch(/<details[^>]*\bopen\b/);
  for (const [, id, summary, content] of panels) {
    expect(summary).not.toMatch(/<a\b|<button\b/);
    expect(content.match(/<table\b/g)).toHaveLength(1);
    expect(content).toContain(`<thead class="${pricingStyles.srOnly}">`);
    expect(content).toContain(`<th scope="col">${t('columns.price')}</th>`);
    if (id === 'add-ons') {
      const pdf = evaluationAddOns.find(rate => rate.id === 'pdf')!;
      expect(summary).toContain(application('from', { amount: formatPrice(pdf.price, locale, t) }));
      expect(summary).toContain(t('services.reportPdf'));
      expect(content).toContain(t('services.documentAdditional'));
      expect(content).toContain(t('services.courseAdditional'));
    } else if (id === 'pre-evaluation') {
      expect(summary).toContain(formatPrice(preEvaluation[0].price, locale, t));
      expect(summary).toContain(formatTurnaround(preEvaluation[0].turnaround!, t));
      expect(content).toContain(formatMoney(TOTAL_CENTS / 100, locale));
      expect(content).toContain(formatMoney(FEE_CENTS / 100, locale));
    } else {
      const { rates } = evaluationGroups.find(group => group.id === id)!;
      const standard = rates.find(rate => rate.id === 'standard')!;
      expect(summary).toContain(application('from', { amount: formatPrice(standard.price, locale, t) }));
      expect(summary).toContain(formatTurnaround(standard.turnaround!, t));
      for (const rate of rates) expect(content).toContain(formatPrice(rate.price, locale, t));
      if (id === 'document' || id === 'course') expect(content).toContain(pricingPolicy.sameDayCutoff);
      if (id === 'course') expect(content).toContain(evaluationCopy[locale].compareServices);
    }
  }
  const prefix = locale === 'en' ? '' : `/${locale}`;
  expect(html).toContain(`href="${prefix}/evaluation#service"`);
  expect(html).toContain(`href="${prefix}/expert-opinion-letters"`);
});
