import { useLocale, useTranslations } from 'next-intl';
import { FaqAccordion } from '@/components/faq-accordion';
import { ServiceCopy } from '@/components/service/service-page';
import { getPathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { evaluationCopy } from '@/lib/application/evaluation-copy';
import { evaluationContent, evaluationFeeGroups } from '@/lib/evaluation';
import { FEE_CENTS, TOTAL_CENTS } from '@/lib/preeval/domain';
import { evaluationAddOns, hasEvaluationCutoff, preEvaluation, pricingPolicy } from '@/lib/pricing';
import { formatMoney, formatPrice, formatTurnaround } from '@/lib/pricing-format';
import { PricingTable } from './pricing-table';
import styles from './evaluation-fees.module.css';

const [startingAddOn] = evaluationAddOns.flatMap(({ label, price }) => {
  if (price.kind === 'quote' || price.kind === 'variable') return [];
  return [{ label, amount: price.kind === 'range' ? price.min : price.amount }];
}).sort((a, b) => a.amount - b.amount);

function FeeSummary({ title, amount, detail }: { title: string; amount: string; detail: string }) {
  return <span className={styles.summary}>
    <span>{title}</span>
    <span className={styles.values}>
      <span className={styles.amount}>{amount}</span>
      <span className={styles.detail}>{detail}</span>
    </span>
  </span>;
}

export function EvaluationFees() {
  const locale = useLocale() as Locale;
  const t = useTranslations('pricing');
  const application = useTranslations('evaluationApplication');
  const { fees } = evaluationContent[locale];
  const expertNote = fees.groups.find(group => group.id === 'expert')?.html;
  const cutoff = fees.noteHtml.replace('{{cutoff}}', pricingPolicy.sameDayCutoff);
  const reports = evaluationFeeGroups.map(({ id, rates, price, turnaround }) => {
    const title = id === 'position' ? t('services.position') : t(`evaluationFees.${id}`);
    return {
      id: `fee-${id}`,
      question: <FeeSummary title={title} amount={application('from', { amount: formatPrice(price, locale, t) })}
        detail={formatTurnaround(turnaround, t)} />,
      answer: <>
        <PricingTable layout="tiers" rates={rates} caption={t(`services.${id}`)} showService={false} />
        {rates.some(hasEvaluationCutoff) && <ServiceCopy html={cutoff} className={styles.note} />}
        {id === 'course' && <p className={styles.note}>
          <a href={getPathname({ locale, href: '/evaluation' }) + '#service'}>{evaluationCopy[locale].compareServices}</a>
        </p>}
        {id === 'expert' && expertNote && <ServiceCopy html={expertNote} className={styles.note} />}
      </>,
    };
  });
  const pre = preEvaluation[0];
  const preTitle = t(`services.${pre.label}`);
  const addOnsTitle = t('evaluationFees.addOns');

  return <div className={styles.fees} data-call-clearance="">
    <FaqAccordion variant="flat" items={[
      ...reports,
      {
        id: 'fee-pre-evaluation',
        question: <FeeSummary title={preTitle} amount={formatPrice(pre.price, locale, t)}
          detail={formatTurnaround(pre.turnaround!, t)} />,
        answer: <>
          <PricingTable layout="tiers" rates={preEvaluation} caption={preTitle} showService={false} />
          <p className={styles.note}>{t('notes.preEvaluationFee', {
            fee: formatMoney(FEE_CENTS / 100, locale), total: formatMoney(TOTAL_CENTS / 100, locale),
          })}</p>
        </>,
      },
      {
        id: 'fee-add-ons',
        question: <FeeSummary title={addOnsTitle} amount={application('from', { amount: formatMoney(startingAddOn.amount, locale) })}
          detail={t(`services.${startingAddOn.label}`)} />,
        answer: <PricingTable layout="list" rates={evaluationAddOns} caption={addOnsTitle} showTime={false} />,
      },
    ]} />
  </div>;
}
