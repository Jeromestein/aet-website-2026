import { useLocale, useTranslations } from 'next-intl';
import { formatPrice, formatTurnaround } from '@/lib/pricing-format';
import { hasEvaluationCutoff, pricingPolicy, type Rate } from '@/lib/pricing';
import styles from './pricing.module.css';

/** Reusable on Pricing and service pages; accepts shared catalog records. */
export function PricingTable({ rates, caption, labels, layout = 'table', showService = true, showTime = true, showNotes = false, showTracking = false }: {
  rates: readonly Rate[]; caption: string; showService?: boolean; showTime?: boolean; showNotes?: boolean; showTracking?: boolean;
  layout?: 'table' | 'tiers' | 'list';
  labels?: { service: string; price: string; services?: Readonly<Record<string, string>> };
}) {
  const t = useTranslations('pricing');
  const locale = useLocale();
  const price = labels?.price ?? t('columns.price');
  const time = t(showTracking ? 'columns.shippingTime' : 'columns.time');
  const table = (
    <table className={styles[layout]}>
      <caption className={styles.srOnly}>{caption}</caption>
      <thead className={layout === 'table' ? undefined : styles.srOnly}><tr>
        {showService && <th scope="col">{labels?.service ?? t('columns.service')}</th>}
        <th scope="col">{price}</th>
        {showTime && <th scope="col">{time}</th>}
        {showNotes && <th scope="col">{t('columns.notes')}</th>}
        {showTracking && <th scope="col">{t('columns.tracking')}</th>}
      </tr></thead>
      <tbody>{rates.map(rate => <tr key={rate.id}>
        {showService && <th scope="row">{labels?.services?.[rate.id] ?? t(`services.${rate.label}`)}</th>}
        <td className={styles.price} data-label={price}>{formatPrice(rate.price, locale, t)}</td>
        {showTime && <td data-label={time}>{rate.turnaround ? formatTurnaround(rate.turnaround, t) + (hasEvaluationCutoff(rate) ? '*' : '') : t('format.notApplicable')}</td>}
        {showNotes && <td className={styles.rateNote} data-label={t('columns.notes')}>{rate.note && t(`notes.${rate.note}`, {
          simultaneousMinimumHours: pricingPolicy.simultaneousMinimumHours,
          telephoneMinimumHours: pricingPolicy.telephoneMinimumHours,
          proofreadingDiscountMinimumPages: pricingPolicy.proofreadingDiscountMinimumPages,
        })}</td>}
        {showTracking && <td data-label={t('columns.tracking')}>{t(rate.tracking ? 'format.yes' : 'format.no')}</td>}
      </tr>)}</tbody>
    </table>
  );
  return layout === 'table' ? <div className={styles.tableWrap}>{table}</div> : table;
}
