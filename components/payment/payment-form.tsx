'use client';

import { useState, type ComponentProps } from 'react';
import { ArrowRight, ChevronDown, ReceiptText } from 'lucide-react';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import { ApplicationInput, ApplicationSelect, Field } from '@/components/application/form-fields';
import { PaymentTotals } from '@/components/application/payment-totals';
import { Checkbox } from '@/components/ui/form-choice';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import type { Locale } from '@/i18n/routing';
import { applicationCopy } from '@/lib/application/copy';
import { standaloneStripeQuote, STRIPE_MAX_BASE_CENTS } from '@/lib/payment-pricing';
import { paymentServices, type PaymentContent, type PaymentOffice, type PaymentService } from '@/lib/payment';
import { PaymentMethods } from './payment-methods';
import '@/components/ui/glass-utilities.css';
import fields from '@/components/application/application.module.css';
import styles from '@/app/[locale]/payment/payment.module.css';

// The payment endpoint expects the same service values in all three languages.
const serviceValues: Record<PaymentService, string> = {
  certified: '翻译公证', evaluation: '学位评估', interpretation: '美国口译', other: '其他服务',
};

function PaymentInput({ label, ...props }: ComponentProps<typeof ApplicationInput> & { id: string; label: string }) {
  return <Field id={props.id} label={label} requiredMark={props.required}>
    <ApplicationInput {...props} />
  </Field>;
}

function PaymentTerms({ text, termsLink, privacyLink }: { text: string; termsLink: string; privacyLink: string }) {
  const [checked, setChecked] = useState(false);
  return <div className={styles.legal}>
    <Checkbox id="pay-terms" name="terms" value="1" required checked={checked} onChange={setChecked} />
    <div>
      <label htmlFor="pay-terms">{text}</label>
      <p>
        <a href="/terms" target="_blank" rel="noopener noreferrer">{termsLink}</a>
        <a href="/privacy" target="_blank" rel="noopener noreferrer">{privacyLink}</a>
      </p>
    </div>
  </div>;
}

export function PaymentForm({ c, locale, office, stripeMode, stripeOffices, checkoutToken }: {
  office: PaymentOffice | null;
  c: PaymentContent; locale: Locale; stripeMode: 'test' | 'live' | 'disabled';
  stripeOffices: PaymentOffice[]; checkoutToken: string;
}) {
  const [preferredProvider, setProvider] = useState('paypal');
  const [service, setService] = useState('');
  const [amount, setAmount] = useState('');
  const selectedService = paymentServices.find(key => serviceValues[key] === service);
  const stripeAvailable = stripeMode !== 'disabled' && (office
    ? stripeOffices.some(entry => entry === office)
    : stripeOffices.length > 0);
  const provider = stripeAvailable ? preferredProvider : 'paypal';
  const stripe = provider === 'stripe';
  const quote = stripe ? standaloneStripeQuote(amount) : null;
  const f = stripeMode === 'live' ? { ...c.form, ...c.stripeLive } : c.form;
  const common = applicationCopy[locale];
  const paypalCents = !stripe && /^\d{1,7}(?:\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : 0;
  const base = quote?.baseCents ?? paypalCents;
  const total = quote?.totalCents ?? paypalCents;
  const invalidAmount = amount !== '' && !base;

  return <form className={styles.form} data-application-glass="" method="post" action="/api/payment/prepare" target="_blank" rel="noopener noreferrer">
    <input type="hidden" name="office" value={office ?? ''} />
    <div className={styles.details}>
      <h2>{c.checkout.details}</h2>
      <p className={styles.cardRestriction} data-call-clearance="">{c.card.restriction}</p>
      <PaymentMethods legend={f.provider} className={styles.onlineMethods} name="provider" selected={provider} onChange={setProvider}
        options={[
          { value: 'paypal', title: 'PayPal', description: f.paypalDescription },
          ...(stripeAvailable ? [{ value: 'stripe', title: f.stripe, description: f.stripeDescription, describedBy: 'stripe-payment-notice' }] : []),
        ]} />
      {office && !stripeAvailable && stripeMode !== 'disabled' && <p className={styles.formIntro} role="status">{f.stripeOfficeUnavailable}</p>}
      {stripe && <p id="stripe-payment-notice" className={styles.paymentNotice} role="status" data-call-clearance="">{f.stripeNotice}</p>}
      <div className={styles.fieldsTwo}>
        <PaymentInput id="pay-name" name="custname" label={f.name} autoComplete="name" required maxLength={200} />
        <PaymentInput id="pay-email" name="email" label={f.email} type="email" autoComplete="email" placeholder={common.emailPlaceholder} required maxLength={254} />
        <Field id="pay-service" label={f.service} requiredMark>
          <ApplicationSelect id="pay-service" name="service" required value={service} onChange={setService}
            placeholder={common.select} options={paymentServices.map(key => ({ value: serviceValues[key], label: c.services[key] }))} />
        </Field>
        <Field id="pay-amount" label={stripe ? f.stripeBase : f.amount} requiredMark
          error={invalidAmount ? c.checkout.invalidAmount : undefined}>
          <ApplicationInput id="pay-amount" name="amount" type="number" aria-invalid={invalidAmount}
            aria-describedby={invalidAmount ? 'pay-amount-help pay-amount-error' : 'pay-amount-help'}
            value={amount} onValueChange={setAmount} start={<span aria-hidden="true">$</span>}
            min={stripe ? '0.50' : '0.01'} max={stripe ? STRIPE_MAX_BASE_CENTS / 100 : '9999999.99'}
            step="0.01" inputMode="decimal" required />
          <p className={fields.hint} id="pay-amount-help" data-call-clearance="">{stripe ? f.stripeAmountHelp : f.amountHelp}</p>
        </Field>
      </div>
      {selectedService === 'other' && <PaymentInput id="pay-service-other" name="service2" label={f.serviceOther} maxLength={500} />}
      <details className={styles.addressDetails}>
        <summary>{f.addressGroup}<ChevronDown aria-hidden="true" size={18} /></summary>
        <PaymentInput id="pay-phone" name="phone" label={f.phone} type="tel" autoComplete="tel" placeholder={common.phonePlaceholder} />
        <div className={styles.fieldsTwo}>
          <PaymentInput id="pay-address" name="address" label={f.address} autoComplete="address-line1" />
          <PaymentInput id="pay-address2" name="address2" label={f.address2} autoComplete="address-line2" />
        </div>
        <div className={styles.fieldsThree}>
          <PaymentInput id="pay-city" name="city" label={f.city} autoComplete="address-level2" />
          <PaymentInput id="pay-state" name="state" label={f.state} autoComplete="address-level1" />
          <PaymentInput id="pay-zip" name="zipcode" label={f.zip} autoComplete="postal-code" />
        </div>
      </details>
    </div>
    <section className={styles.summary} aria-labelledby="summary-title" data-call-clearance="">
      <GlassCard className={styles.summaryGlass} aria-hidden="true" surface="liquid" tint={0.18} blur={8}
        optics={{ frame: true, light: 0.45, refraction: 0.45, saturation: 1 }} />
      <h2 id="summary-title"><ReceiptText size={23} aria-hidden="true" />{c.checkout.summary}</h2>
      <dl className={styles.summaryItems}>
        <div><dt>{f.office}</dt><dd>{office ? c.offices[office] : <a href="#pay-office">{c.checkout.chooseOffice}</a>}</dd></div>
        <div><dt>{f.service}</dt><dd>{selectedService ? c.services[selectedService] : '—'}</dd></div>
      </dl>
      <div className={styles.totals} role="status" aria-atomic="true">
        {base ? <PaymentTotals locale={locale} base={base} total={total} label={stripe ? f.stripeBase : f.amount} />
          : <dl><div><dt>{c.checkout.total}</dt><dd>—</dd></div></dl>}
      </div>
      <PaymentTerms key={`${provider}-${office}-${stripeMode}-${total}`} text={stripe ? f.stripeTerms : f.terms}
        termsLink={f.termsLink} privacyLink={f.privacyLink} />
      <div className={styles.submitRow}>
        <GlassButton type="submit" size="lg" material="tinted" pull={false} disabled={!office || !base}
          icon={<ArrowRight aria-hidden="true" />}>{stripe ? f.stripeSubmit : f.submit}</GlassButton>
        <small>{stripe ? f.stripeNewTab : f.newTab}</small>
      </div>
    </section>
    {quote && <input type="hidden" name="expected_total_cents" value={quote.totalCents} />}
    <input type="hidden" name="payment_mode" value={stripeMode} />
    <input type="hidden" name="checkout_token" value={checkoutToken} />
    <input type="hidden" name="website" value="AET 2026 online payment" />
    <input type="hidden" name="infotype" value="online payment" />
    <input type="hidden" name="locale" value={locale} />
  </form>;
}
