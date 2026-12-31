'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, CreditCard, Landmark, Wallet } from 'lucide-react';
import { ApplicationSelect } from '@/components/application/form-fields';
import { applicationCopy } from '@/lib/application/copy';
import { GlassLens } from '@/components/liquid-glass/glass-lens';
import type { Locale } from '@/i18n/routing';
import { paymentOffices, type PaymentOffice } from '@/lib/payment';
import { paymentCopy } from '@/lib/payment-copy';
import { PaymentForm } from './payment-form';
import { ZelleInstructions } from './zelle-offices';
import '@/components/ui/glass-utilities.css';
import styles from '@/app/[locale]/payment/payment.module.css';

const methods = ['card-payment', 'other-methods', 'deposit-check'] as const;
type Method = typeof methods[number];

type Props = {
  locale: Locale;
  stripeMode: 'test' | 'live' | 'disabled';
  stripeOffices: PaymentOffice[];
  checkoutToken: string;
  deposits: Partial<Record<PaymentOffice, ReactNode>>;
  contactHref: string;
};

// The standalone page uses payment offices. Status always uses the office saved on the order.
export function PaymentOfficeSelection({ locale, deposits, contactHref, ...checkout }: Props) {
  const c = paymentCopy[locale];
  const [office, setOffice] = useState<PaymentOffice | null>(null);
  const [method, setMethod] = useState<Method>('card-payment');
  const tabs = {
    'card-payment': { label: c.sections.card, Icon: CreditCard },
    'other-methods': { label: 'Zelle', Icon: Wallet },
    'deposit-check': { label: c.alternatives.depositCheckTitle, Icon: Landmark },
  };

  useEffect(() => {
    function followLink() {
      const hash = window.location.hash.slice(1);
      const match = methods.find(id => id === hash);
      if (match) {
        setMethod(match);
        document.getElementById('office-title')?.scrollIntoView({ behavior: 'instant' });
      } else if (hash === 'payment-security' || hash === 'shipping' || hash === 'shipping-options') {
        const details = document.getElementById(hash === 'payment-security' ? hash : 'shipping-options');
        if (details instanceof HTMLDetailsElement) {
          details.open = true;
          details.scrollIntoView({ behavior: 'instant' });
        }
      }
    }
    followLink();
    window.addEventListener('hashchange', followLink);
    return () => window.removeEventListener('hashchange', followLink);
  }, []);

  function selectMethod(id: Method) {
    setMethod(id);
    window.history.replaceState(null, '', '#' + id);
  }

  return <div className={styles.checkout} data-application-glass="">
    <section className={styles.officeRow} aria-labelledby="office-title" data-call-clearance="">
      <div>
        <h2 id="office-title"><label htmlFor="pay-office">{c.checkout.chooseOffice}</label></h2>
        <p id="office-hint">{c.checkout.officeHint}</p>
      </div>
      <ApplicationSelect id="pay-office" name="paymentOffice" required aria-describedby="office-hint"
        value={office ?? ''} placeholder={applicationCopy[locale].select}
        options={paymentOffices.map(value => ({ value, label: c.offices[value] }))}
        onChange={value => setOffice(paymentOffices.find(id => id === value) ?? null)} />
    </section>

    <div className={styles.tabs} data-glass-host="" role="tablist" aria-label={c.form.provider}>
      <GlassLens value={method} />
      {methods.map((id, index) => {
        const { Icon, label } = tabs[id];
        return <button key={id} type="button" id={id} role="tab" aria-selected={method === id}
          aria-controls={id + '-panel'} tabIndex={method === id ? 0 : -1} onClick={() => selectMethod(id)}
          onKeyDown={event => {
            const next = {
              ArrowRight: (index + 1) % methods.length, ArrowLeft: (index + methods.length - 1) % methods.length,
              Home: 0, End: methods.length - 1,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            selectMethod(methods[next]);
            document.getElementById(methods[next])?.focus();
          }}>
          {method === id && <span aria-hidden="true" data-glass-highlight="" />}
          <Icon size={19} aria-hidden="true" /><span>{label}</span>
        </button>;
      })}
    </div>

    {/* Keep the online form mounted so a visit to transfer instructions preserves entered fields. */}
    <div id="card-payment-panel" role="tabpanel" aria-labelledby="card-payment" hidden={method !== 'card-payment'}>
      <PaymentForm c={c} locale={locale} office={office} {...checkout} />
    </div>
    {(['other-methods', 'deposit-check'] as const).map(id =>
      <div key={id} id={id + '-panel'} role="tabpanel" aria-labelledby={id} hidden={method !== id}
        tabIndex={0} data-call-clearance="">
        {method === id && (!office ? <p className={styles.prompt} role="status">{c.checkout.officeRequired}</p>
          : id === 'other-methods' ? <ZelleInstructions locale={locale} office={office} />
          : <section className={styles.deposit}>
              <h2>{c.offices[office]}</h2>
              {deposits[office] ?? <p>{c.checkout.depositHelp}{' '}
                <a href={contactHref + (office === 'nyc' ? '#nyc' : '#offices')}>
                  {c.checkout.contact} <ArrowRight size={16} aria-hidden="true" />
                </a>
              </p>}
            </section>)}
      </div>
    )}
  </div>;
}
