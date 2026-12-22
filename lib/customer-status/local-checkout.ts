import type { Locale } from '@/i18n/routing';
import type { CustomerStatus, LocalPreEvaluationStatus } from './model';

export const localCheckoutLabel = (locale: Locale) => ({
  en: 'Open Stripe test checkout in a new tab',
  zh: '在新标签页打开 Stripe 测试结账',
  es: 'Abrir pago de prueba de Stripe en otra pestaña',
})[locale];

export async function openTestCheckout(record: CustomerStatus | LocalPreEvaluationStatus, locale: Locale) {
  const tab = window.open('about:blank', '_blank');
  if (tab) tab.opener = null;
  try {
    const form = new FormData();
    form.set('action', 'stripe');
    form.set('applicationId', record.id);
    form.set('source', record.source);
    form.set('amount', String(record.amount));
    form.set('office', record.office ?? '');
    form.set('locale', locale);
    if ('kind' in record) {
      if (!record.localTest.payment?.stripe) throw new Error();
      form.set('service', record.kind);
      form.set('total', String(record.localTest.payment.total));
    }
    const response = await fetch('/api/customer-status/local', { method: 'POST', body: form });
    if (!response.ok) throw new Error();
    const url = new URL((await response.json()).url);
    if (url.origin !== 'https://checkout.stripe.com') throw new Error();
    if (tab) tab.location.replace(url.href);
    else location.assign(url.href);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
