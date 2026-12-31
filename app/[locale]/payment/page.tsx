import { randomUUID } from 'node:crypto';
import { connection } from 'next/server';
import { pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { paymentBankDetails, paymentContent, paymentOffices } from '@/lib/payment';
import { ShippingOptions } from '@/components/pricing/shipping-options';
import { PaymentOfficeSelection } from '@/components/payment/office-selection';
import { FaqAccordion } from '@/components/faq-accordion';
import { stripeAvailable, stripePaymentMode } from '@/lib/stripe';
import { getPathname } from '@/i18n/navigation';
import { ServicePage } from '@/components/service/service-page';
import styles from './payment.module.css';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { title, description } = paymentContent[locale];
  return pageMetadata({ path: '/payment', locale, title, description });
}

export default async function PaymentPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  await connection();
  const t = await getTranslations();
  const c = paymentContent[locale];
  const a = c.alternatives;
  const bankDetails = (rows: { label: string; value: string }[]) => <dl className={styles.bankDetails}>
    {rows.map(({ label, value }) => <div key={label}><dt>{a.fields[label]}:</dt><dd>{value}</dd></div>)}
  </dl>;
  return <ServicePage path="/payment" locale={locale} title={c.title} label={t('navigation.payment')} nav={[]} actions={[]}>
    <PaymentOfficeSelection locale={locale} contactHref={getPathname({ locale, href: '/contact' })}
      stripeMode={stripePaymentMode()} stripeOffices={paymentOffices.filter(office => stripeAvailable(office))}
      checkoutToken={randomUUID()}
      deposits={{
        miami: bankDetails(paymentBankDetails.miami),
        boston: <div className={styles.depositGrid}>
          <div><h3>{a.deposit}</h3>{bankDetails(paymentBankDetails.boston)}</div>
          <div><h3>{a.check}</h3>{bankDetails(paymentBankDetails.check)}</div>
        </div>,
      }} />
    <div className={styles.resources} data-call-clearance="">
      <FaqAccordion variant="flat" items={[{
        id: 'payment-security', question: c.sections.security, answer: <>
          <table className={styles.processingTable}>
            <caption className={styles.srOnly}>{c.sections.security}</caption>
            <thead><tr>{c.security.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
            {c.security.methods.map(method => <tbody key={method.method}>
              {method.details.map(([time, security], index) => <tr key={time}>
                {index === 0 && <th scope="rowgroup" rowSpan={method.details.length}>{method.method}</th>}
                <td data-label={c.security.columns[1]}>{time}</td><td data-label={c.security.columns[2]}>{security}</td>
              </tr>)}
            </tbody>)}
          </table>
          <p className={styles.note}><strong>{c.security.noteLabel}</strong> {c.security.note}</p>
        </>,
      }]} />
      <ShippingOptions chevron summaryLabel={c.sections.shipping} methodNames={c.shipping.methods}>
        <p className={styles.note}><strong>{c.shipping.noteLabel}</strong> {c.shipping.note}</p>
      </ShippingOptions>
    </div>
  </ServicePage>;
}
