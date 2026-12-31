import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { shipping } from '@/lib/pricing';
import styles from '@/components/service/service-page.module.css';
import { PricingTable } from './pricing-table';

const groups = (['domestic', 'international'] as const).map(id => ({
  id, rates: shipping.filter(rate => rate.id.startsWith(id)),
}));

export function ShippingOptions({ children, heading, methodNames, chevron, summaryLabel }: {
  children: ReactNode;
  chevron?: boolean;
  summaryLabel?: string;
  heading?: string;
  methodNames?: Readonly<Record<string, string>>;
}) {
  const t = useTranslations('pricing');
  const labels = { service: t('columns.shippingMethod'), price: t('columns.shippingFee'), services: methodNames };

  const disclosure = (
    // A link to the nested #shipping target can open the native disclosure before hydration.
    <details id="shipping-options" suppressHydrationWarning
      className={heading ? styles.disclosure : `${styles.section} ${styles.disclosure}`}>
      <summary>{summaryLabel ?? t('shippingToggle')}{chevron && <ChevronDown size={20} aria-hidden="true" />}</summary>
      <div id={heading ? undefined : 'shipping'}>
        {groups.map(({ id, rates }) => {
          const title = t(`shippingGroups.${id}`);
          return (
            <div key={id} className={styles.rateGroup}>
              <h3>{title}</h3>
              <PricingTable rates={rates} caption={title} labels={labels} showTracking />
            </div>
          );
        })}
        {children}
      </div>
    </details>
  );
  if (!heading) return disclosure;
  return (
    <section id="shipping" className={styles.section} aria-labelledby="shipping-title">
      <h2 id="shipping-title">{heading}</h2>
      {disclosure}
    </section>
  );
}
