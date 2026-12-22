'use client';

import { useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, CreditCard, RefreshCw } from 'lucide-react';
import { PaymentMethods } from '@/components/payment/payment-methods';
import { ZelleInstructions } from '@/components/payment/zelle-offices';
import type { ZelleInstructions as Recipient } from '@/lib/customer-status/payment';
import { PaymentTotals } from '@/components/application/payment-totals';
import { checkoutTotal } from '@/lib/application/checkout-pricing';
import { localCheckoutLabel, openTestCheckout } from '@/lib/customer-status/local-checkout';
import { statusCopy } from '@/lib/customer-status/copy';
import { sectionsCopy } from '@/lib/customer-status/sections-copy';
import { checkoutLifetime, legacyBalance, paymentOffice } from '@/lib/customer-status/payment';
import type { CustomerStatus, LocalPreEvaluationStatus } from '@/lib/customer-status/model';
import type { Locale } from '@/i18n/routing';
import { StatusSection } from './status-section';
import s from './status.module.css';

const messages = {
  en: {
    contact: 'Contact your office',
    card: 'Pay by card with Stripe',
    manual: 'Your office will confirm the transfer.',
    waiting: 'Awaiting office confirmation',
    sent: 'I sent the transfer',
    uncertain:
      'We could not confirm your transfer report. Do not pay again. Refresh the payment status or contact your office.',
    test: 'Test payment only. Do not send money.',
    resetTest: 'Reset test transfer',
    checkout: 'Continue to secure payment',
    closed: 'Payment is not available for this application.',
    memo: 'Payment memo',
    active: 'A Stripe checkout is open. If you already paid, refresh the payment status.',
    switchMethod: 'Close Stripe checkout and use Zelle',
    unavailable: 'Online payment is unavailable. Please contact your office before paying.',
    review: 'Your office needs to verify this payment. Please do not pay again.',
    zero: 'No payment is currently due.',
    refresh: 'Refresh payment status',
    refreshed: 'Payment status refreshed.',
    error: 'We could not verify the payment details. Refresh the status before trying again.',
    short: 'Card checkout is unavailable for this amount or remaining payment window.',
  },
  zh: {
    contact: '联系办理办公室',
    card: '通过 Stripe 使用银行卡付款',
    manual: '转账后由办公室确认到账。',
    waiting: '等待办公室确认到账',
    sent: '我已完成转账',
    uncertain: '暂时无法确认转账是否登记成功。请勿重复付款，请刷新付款状态或联系办理办公室。',
    test: '仅供测试，请勿实际转账。',
    resetTest: '重置测试转账',
    checkout: '前往安全付款',
    closed: '此申请目前无法付款。',
    memo: '转账备注',
    active: '已有一笔 Stripe 付款正在进行。如已付款，请刷新付款状态。',
    switchMethod: '关闭本次 Stripe 结账并改用 Zelle',
    unavailable: '暂时无法在线付款，请先联系办理办公室。',
    review: '办公室正在核对这笔付款，请勿重复付款。',
    zero: '当前无需付款。',
    refresh: '刷新付款状态',
    refreshed: '已刷新付款状态。',
    error: '暂时无法核实付款信息，请先刷新付款状态再重试。',
    short: '当前金额或剩余付款时间不支持银行卡结账。',
  },
  es: {
    contact: 'Contactar con su oficina',
    card: 'Pagar con tarjeta mediante Stripe',
    manual: 'Su oficina confirmará la transferencia.',
    waiting: 'Pendiente de confirmación de la oficina',
    sent: 'Ya hice la transferencia',
    uncertain:
      'No pudimos confirmar el registro de su transferencia. No pague de nuevo. Actualice el estado o contacte a su oficina.',
    test: 'Solo para pruebas. No envíe dinero.',
    resetTest: 'Reiniciar transferencia de prueba',
    checkout: 'Continuar al pago seguro',
    closed: 'El pago no está disponible para esta solicitud.',
    memo: 'Referencia de pago',
    active: 'Hay un pago de Stripe abierto. Si ya pagó, actualice el estado.',
    switchMethod: 'Cerrar el pago de Stripe y usar Zelle',
    unavailable: 'El pago en línea no está disponible. Consulte con su oficina antes de pagar.',
    review: 'Su oficina debe verificar este pago. No vuelva a pagar.',
    zero: 'No hay ningún importe pendiente.',
    refresh: 'Actualizar estado del pago',
    refreshed: 'Estado del pago actualizado.',
    error: 'No pudimos verificar los datos del pago. Actualice el estado antes de volver a intentarlo.',
    short: 'El importe o el tiempo restante no permite el pago con tarjeta.',
  },
};

export function PaymentContact({ locale, office }: { locale: Locale; office: string | null }) {
  const prefix = locale === 'en' ? '' : '/' + locale;
  return (
    <a
      className={s.paymentContact}
      href={prefix + '/contact#' + (paymentOffice(office)?.contact ?? 'offices')}
    >
      {messages[locale].contact}
    </a>
  );
}

type PreEvaluationOrder = Pick<CustomerStatus, 'id' | 'status' | 'payment' | 'office' | 'zelle'> & {
  kind: 'pre-evaluation';
  amount: number;
  total?: number;
  label: string;
  checkoutLabel: string;
  localCheckoutError: string;
  local?: LocalPreEvaluationStatus;
  canPay: boolean;
  busy: boolean;
  onCheckout: () => void;
};

type Props = {
  locale: Locale;
  onRefreshPayment?: () => Promise<void>;
  children?: ReactNode;
} & (
  | { record: CustomerStatus; expired: boolean; now: number }
  | { record: PreEvaluationOrder; expired?: never; now?: never }
);

export const waitingForOffice = (locale: Locale) => messages[locale].waiting;

export function OrderPayment({ record, locale, expired, now = Date.now(), onRefreshPayment, children }: Props) {
  const t = sectionsCopy[locale],
    c = statusCopy[locale],
    m = messages[locale];
  const [method, setMethod] = useState<'stripe' | 'zelle'>('stripe');
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [reportUncertain, setReportUncertain] = useState(false);
  const [reportedMemo, setReportedMemo] = useState('');
  const [switched, setSwitched] = useState(false);
  const [busy, setBusy] = useState<'stripe' | 'zelle' | 'switchToZelle' | 'reportZelle' | 'reconcile' | null>(
    null,
  );
  const lock = useRef(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState(false);
  const { amount, office, payment } = record;
  const pre = 'kind' in record ? record : undefined;
  const formal = 'kind' in record ? undefined : record;
  const workflow = formal?.workflow;
  const state = formal?.legacyPayment;
  const managed = !!workflow || !!pre;
  const testOrder = pre?.local ?? formal;
  const local = testOrder?.localTest?.payment;
  const disabled = !!busy || !!pre?.busy;
  const key = paymentOffice(office)?.payment;
  const paid = payment === 'paid' && state !== 'review';
  const reported = !paid && (record.zelle?.state === 'reported' || state === 'reported' || !!reportedMemo);
  const pending =
    ['submitted', 'processing'].includes(record.status) && ['pending', 'failed'].includes(payment);
  const balance = formal && !workflow ? legacyBalance(formal, now) : null;
  const active = (state === 'active' || record.zelle?.state === 'stripe') && !switched;
  const zelle = !!key && (managed ? !!record.zelle || !!local : payment === 'pending');
  const card =
    local?.stripe ??
    (managed ||
      active ||
      Boolean(
        balance && checkoutTotal(balance.amount) >= 50 && balance.deadline - now >= checkoutLifetime * 1000,
      ));
  const enabled =
    !paid &&
    !reported &&
    !reportUncertain &&
    amount !== null &&
    amount > 0 &&
    (pre ? pre.canPay : workflow
      ? workflow.readOnly
        ? !!local
        : workflow.canPay
      : formal?.source === 'live' &&
        !expired &&
        balance &&
        (card || zelle) &&
        (state === 'active' || state === 'ready'));
  const stripe = active || !zelle || (card && method === 'stripe');
  const money = (cents: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(cents / 100);
  const label = c.payments[payment as keyof typeof c.payments] || c.unknown;
  const contact = <PaymentContact locale={locale} office={office} />;
  const refresh = !!onRefreshPayment &&
    !paid &&
    (reportUncertain ||
      (pre ? (reported || payment === 'pending' || !!local) && !(local && reported)
        : workflow
        ? (!workflow.readOnly && (reported || payment === 'pending')) || (!!local && !reported)
        : formal?.source === 'live' && (reported || pending || active || expired || state === 'review')));

  async function act(action: NonNullable<typeof busy>) {
    if (lock.current || pre?.busy) return;
    lock.current = true;
    setBusy(action);
    setNotice(false);
    setError(false);
    try {
      if (!onRefreshPayment && action !== 'stripe' && !local) throw new Error();
      if (action === 'reconcile') {
        await onRefreshPayment?.();
        setReportUncertain(false);
        setNotice(true);
        return;
      }
      if (!enabled) throw new Error();
      if (testOrder?.localTest) {
        if (!local?.recipient.test) throw new Error();
        if (action === 'stripe' && local.stripe && amount && office) {
          await openTestCheckout(testOrder, locale);
        } else if (action === 'zelle') {
          setRecipient(local.recipient);
        } else if (action === 'reportZelle' && recipient?.test) {
          setReportedMemo(recipient.memo);
          setRecipient(null);
        } else throw new Error();
        return;
      }
      if (pre && action === 'stripe') {
        pre.onCheckout();
        return;
      }
      const endpoint = pre ? '/api/pre-evaluation/applications/' + record.id + '/zelle'
        : workflow ? '/api/evaluation/applications/' + record.id + (action === 'stripe' ? '/checkout' : '/zelle')
        : '/api/customer-status/payment';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          workflow && action === 'stripe'
            ? {}
            : {
                ...(!managed && { applicationId: record.id, locale }),
                action,
                expectedAmount: amount,
                expectedOffice: office,
                ...(action === 'reportZelle' && { memo: recipient?.memo }),
              },
        ),
      });
      if (!response.ok) {
        setRecipient(null);
        await onRefreshPayment?.();
        throw new Error();
      }
      const data = await response.json();
      if (action === 'reportZelle' && data.reported && recipient) {
        setReportedMemo(recipient.memo);
        setRecipient(null);
        await onRefreshPayment?.();
      } else if (
        (action === 'zelle' || action === 'switchToZelle') &&
        data.businessName &&
        data.email &&
        data.memo
      ) {
        if (action === 'switchToZelle') {
          // Refresh the pre-evaluation before displaying instructions. Its poll
          // must not clear the recipient when the expired checkout disappears.
          if (pre) await onRefreshPayment?.();
          else setSwitched(true);
        }
        setMethod('zelle');
        setRecipient(data);
      } else if (action === 'stripe' && data.url) {
        const url = new URL(data.url);
        if (url.origin !== 'https://checkout.stripe.com') throw new Error();
        location.assign(url.href);
      } else throw new Error();
    } catch {
      if (action === 'reportZelle') {
        setRecipient(null);
        setReportUncertain(true);
      }
      setError(true);
    } finally {
      lock.current = false;
      setBusy(null);
      if (action === 'reportZelle')
        requestAnimationFrame(() => {
          const heading = document.getElementById('payment-heading');
          if (heading?.dataset.order !== record.id) return;
          heading.focus({ preventScroll: true });
          heading.closest('section')?.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
    }
  }

  return (
    <StatusSection id="status-payment" aria-labelledby="payment-heading">
      <div className={s.sectionHeading}>
        <CreditCard size={24} />
        <h2 id="payment-heading" data-order={record.id} tabIndex={-1}>
          {t.payment}
        </h2>
        {refresh && (
          <button
            className={s.refreshPayment}
            type="button"
            title={m.refresh}
            aria-label={m.refresh}
            disabled={disabled}
            aria-busy={busy === 'reconcile'}
            onClick={() => void act('reconcile')}
          >
            <RefreshCw size={18} />
          </button>
        )}
      </div>
      {children}
      {workflow?.confirmedQuote && (
        <p style={{ whiteSpace: 'pre-wrap' }}>{workflow.confirmedQuote.explanation}</p>
      )}
      {paid ? (
        <>
          {workflow && amount !== null && (
            <PaymentTotals locale={locale} base={amount} total={workflow.checkoutTotal ?? undefined} />
          )}
          <div className={s.paidState}>
            <CheckCircle2 size={24} />
            <div>
              <strong>{t.paid}</strong>
              <p>{t.paidNote}</p>
            </div>
          </div>
        </>
      ) : reported ? (
        <div className={s.zellePanel} role="status">
          {local && <p>{m.test}</p>}
          <h3>Zelle · {m.waiting}</h3>
          {amount !== null && (
            <div className={s.amountRow}>
              <span>{t.total}</span>
              <strong>{money(amount)}</strong>
            </div>
          )}
          <p>
            {m.memo} · <strong>{reportedMemo || record.zelle?.memo}</strong>
          </p>
          {local ? (
            <button
              className={s.backButton}
              type="button"
              onClick={() => {
                setReportedMemo('');
                setMethod('stripe');
              }}
            >
              {m.resetTest}
            </button>
          ) : (
            <p>
              {m.review} {contact}
            </p>
          )}
        </div>
      ) : reportUncertain ? (
        <p className={s.error} role="alert">
          {m.uncertain} {contact}
        </p>
      ) : (
        <>
          {!managed && (
            <div className={s.amountRow}>
              <span>{c.payment}</span>
              <strong>{expired ? c.payments.expired : label}</strong>
            </div>
          )}
          {enabled && amount !== null ? (
            <>
              {(local ? !recipient : workflow && !workflow.production) && <p>{m.test}</p>}
              {active ? (
                <p>{m.active}</p>
              ) : (
                (zelle || !managed || pre) && (
                  <PaymentMethods<'stripe' | 'zelle'>
                    legend={t.paymentIntro}
                    name="payment-method"
                    className={s.paymentChoices}
                    disabled={disabled}
                    selected={stripe ? 'stripe' : 'zelle'}
                    onChange={(value) => {
                      setMethod(value);
                      setRecipient(null);
                      setNotice(false);
                      setError(false);
                    }}
                    options={[
                      ...(card ? [{ value: 'stripe' as const, title: t.online, description: m.card }] : []),
                      ...(zelle ? [{ value: 'zelle' as const, title: t.zelle, description: m.manual, color: '#137347' }] : []),
                    ]}
                  />
                )
              )}
              {!card && <p>{local ? m.unavailable : m.short}</p>}
              <PaymentTotals
                locale={locale}
                label={pre?.label}
                base={amount}
                total={stripe ? (pre?.total ?? (local ? checkoutTotal(amount) : workflow?.checkoutTotal ?? undefined)) : amount}
              />
              {!stripe && recipient && key ? (
                <>
                  <ZelleInstructions locale={locale} office={key} order={recipient} />
                  <button
                    type="button"
                    className={`${s.portal} ${s.zelleAction}`}
                    disabled={disabled}
                    aria-busy={!!busy}
                    onClick={() => void act('reportZelle')}
                  >
                    {m.sent}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={stripe ? s.portal : `${s.portal} ${s.zelleAction}`}
                  disabled={disabled}
                  aria-busy={!!busy}
                  onClick={() => void act(stripe ? 'stripe' : 'zelle')}
                >
                  {stripe
                    ? local
                      ? localCheckoutLabel(locale)
                      : pre ? pre.checkoutLabel
                      : workflow && !zelle
                        ? m.checkout
                        : t.continueOnline
                    : t.continueZelle}
                </button>
              )}
              {active && zelle && (
                <button
                  type="button"
                  className={s.backButton}
                  disabled={disabled}
                  onClick={() => void act('switchToZelle')}
                >
                  {m.switchMethod}
                </button>
              )}
            </>
          ) : managed ? (
            <>
              {amount !== null && (
                <PaymentTotals locale={locale} base={amount} label={pre?.label} total={pre?.total ?? workflow?.checkoutTotal ?? undefined} />
              )}
              {testOrder?.localTest ? (
                <p>
                  {expired ? c.expired : amount === null ? t.pendingQuote : amount === 0 ? m.zero : m.closed}
                </p>
              ) : (
                !workflow?.readOnly && <p>{amount === null ? t.pendingQuote : m.closed}</p>
              )}
            </>
          ) : (
            <>
              {amount !== null && pending && (
                <div className={s.amountRow}>
                  <span>{t.total}</span>
                  <strong>{money(amount)}</strong>
                </div>
              )}
              {state === 'review' || (pending && state === 'settled') ? (
                <p>
                  {m.review} {contact}
                </p>
              ) : expired ? (
                <p>
                  {c.expired} {contact}
                </p>
              ) : (
                pending &&
                (amount === 0 ? (
                  <p>{m.zero}</p>
                ) : amount === null ? (
                  <p>
                    {t.pendingQuote} {contact}
                  </p>
                ) : !state && formal?.portalUrl ? null : (
                  <p>
                    {m.unavailable} {contact}
                  </p>
                ))
              )}
              {!state &&
                !expired &&
                formal?.source === 'live' &&
                formal?.portalUrl &&
                amount !== 0 &&
                ['submitted', 'processing'].includes(record.status) &&
                ['pending', 'unpaid', 'failed'].includes(payment) && (
                  <a className={s.portal} href={formal?.portalUrl} target="_blank" rel="noreferrer">
                    {t.portal}
                  </a>
                )}
            </>
          )}
        </>
      )}
      {error && !reportUncertain && (
        <p role="alert" className={s.error}>
          {local && pre && stripe ? pre.localCheckoutError : m.error}
        </p>
      )}
      {notice && <p role="status">{m.refreshed}</p>}
    </StatusSection>
  );
}
