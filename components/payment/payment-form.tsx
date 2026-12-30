'use client';

import { useState, type ComponentProps } from 'react';
import { CreditCard } from 'lucide-react';
import { ApplicationInput, ApplicationSelect, Field } from '@/components/application/form-fields';
import { PaymentTotals } from '@/components/application/payment-totals';
import { Checkbox } from '@/components/ui/form-choice';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import type { Locale } from '@/i18n/routing';
import { applicationCopy } from '@/lib/application/copy';
import { standaloneStripeQuote, STRIPE_MAX_BASE_CENTS } from '@/lib/payment-pricing';
import { paymentOffices, paymentServices, type PaymentContent, type PaymentOffice, type PaymentService } from '@/lib/payment';
import { usePaymentOffice } from './office-selection';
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

export function PaymentForm({ c, locale, stripeMode, stripeOffices, checkoutToken }: {
  c: PaymentContent; locale: Locale; stripeMode: 'test' | 'live' | 'disabled';
  stripeOffices: PaymentOffice[]; checkoutToken: string;
}) {
  const [preferredProvider, setProvider] = useState('paypal');
  const [service, setService] = useState('');
  const [amount, setAmount] = useState('');
  const { office, setOffice } = usePaymentOffice();
  const stripeAvailable = stripeMode !== 'disabled' && (office
    ? stripeOffices.some(entry => entry === office)
    : stripeOffices.length > 0);
  const provider = stripeAvailable ? preferredProvider : 'paypal';
  const stripe = provider === 'stripe';
  const quote = stripe ? standaloneStripeQuote(amount) : null;
  const f = stripeMode === 'live' ? { ...c.form, ...c.stripeLive } : c.form;
  const common = applicationCopy[locale];

  return <form className={styles.form} data-application-glass="" method="post" action="/api/payment/prepare" target="_blank" rel="noopener noreferrer">
    <p className={styles.formIntro}>{f.intro}</p>
    <div className={fields.officeSection}>
      <ApplicationSelect id="pay-office" name="office" className={fields.officeSelect} required
        label={<>{f.office}<span className={fields.requiredMark} aria-hidden="true"> *</span></>}
        value={office} placeholder={common.select} onChange={value => setOffice(value as PaymentOffice | '')}
        options={paymentOffices.map(value => ({ value, label: c.offices[value] }))} />
    </div>
    <PaymentMethods legend={f.provider} name="provider" selected={provider} onChange={setProvider}
      options={[
        { value: 'paypal', title: 'PayPal', description: f.paypalDescription },
        ...(stripeAvailable ? [{ value: 'stripe', title: f.stripe, description: f.stripeDescription, describedBy: 'stripe-payment-notice' }] : []),
      ]} />
    {office && !stripeAvailable && stripeMode !== 'disabled' && <p className={styles.formIntro} role="status">{f.stripeOfficeUnavailable}</p>}
    {stripe && <p id="stripe-payment-notice" className={styles.paymentNotice} role="status">{f.stripeNotice}</p>}
    <div className={`${styles.fieldsThree} ${fields.compactFields}`}>
      <PaymentInput id="pay-name" name="custname" label={f.name} autoComplete="name" required />
      <PaymentInput id="pay-email" name="email" label={f.email} type="email" autoComplete="email" placeholder={common.emailPlaceholder} required />
      <PaymentInput id="pay-phone" name="phone" label={f.phone} type="tel" autoComplete="tel" placeholder={common.phonePlaceholder} />
    </div>
    <details className={styles.addressDetails}>
      <summary>{f.addressGroup}</summary>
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
    <div className={styles.fieldsTwo}>
      <Field id="pay-service" label={f.service} requiredMark>
        <ApplicationSelect id="pay-service" name="service" className={fields.officeSelect} required value={service} onChange={setService}
          placeholder={common.select} options={paymentServices.map(key => ({ value: serviceValues[key], label: c.services[key] }))} />
      </Field>
      <PaymentInput id="pay-service-other" name="service2" label={f.serviceOther} />
      <Field id="pay-amount" label={stripe ? f.stripeBase : f.amount} requiredMark>
        <ApplicationInput id="pay-amount" name="amount" aria-describedby="pay-amount-help" type="number"
          value={amount} onValueChange={setAmount}
          start={<span aria-hidden="true">$</span>} min={stripe ? '0.50' : '0.01'} max={stripe ? STRIPE_MAX_BASE_CENTS / 100 : undefined}
          step="0.01" inputMode="decimal" required />
        <p className={fields.hint} id="pay-amount-help">{stripe ? f.stripeAmountHelp : f.amountHelp}</p>
      </Field>
      {stripe && <div className={styles.stripeTotals} role="status" aria-atomic="true">
        {quote && <PaymentTotals locale={locale} base={quote.baseCents} total={quote.totalCents} label={f.stripeBase} />}
      </div>}
    </div>
    {quote && <input type="hidden" name="expected_total_cents" value={quote.totalCents} />}
    <PaymentTerms key={`${provider}-${office}-${stripeMode}-${quote?.totalCents}`} text={stripe ? f.stripeTerms : f.terms}
      termsLink={f.termsLink} privacyLink={f.privacyLink} />
    <input type="hidden" name="payment_mode" value={stripeMode} />
    <input type="hidden" name="checkout_token" value={checkoutToken} />
    <input type="hidden" name="website" value="AET 2026 online payment" />
    <input type="hidden" name="infotype" value="online payment" />
    <input type="hidden" name="locale" value={locale} />
    <div className={styles.submitRow}>
      <GlassButton type="submit" size="lg" material="tinted" pull={false} className="primary"
        icon={<CreditCard aria-hidden="true" />} iconPosition="start">{stripe ? f.stripeSubmit : f.submit}</GlassButton>
      <small>{stripe ? f.stripeNewTab : f.newTab}</small>
    </div>
  </form>;
}
