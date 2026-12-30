import 'server-only';
import { coreTable } from '../application-core/connection';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { checkoutTotal } from '../application/checkout-pricing';
import { STRIPE_MAX_BASE_CENTS, STRIPE_MAX_TOTAL_CENTS } from '../payment-pricing';
import { formalCore, readFormal } from '../application-core/formal-store';
import { readConverged } from '../application-core/converged-store';
import { checkoutFormalCore } from '../application-core/formal-payments';
import { checkoutConverged } from '../application-core/converged-payments';
import { bosWebhookSecret, formalMerchant, merchantAccount } from '../application-core/stripe-accounts';
import { checkBalance, legacyLinkPaid, legacyPaymentState, runLegacyAction } from '../customer-status/legacy-checkout';
import { checkoutLifetime } from '../customer-status/payment';
import { payableTotal } from '../evaluation-application/workflow';
import { configuration } from '../preeval/config';
import { db } from '../preeval/db';
import { AppError, PREVIOUS_BASE_CENTS } from '../preeval/domain';
import { hash } from '../preeval/auth';
import { canCheckout } from '../preeval/readiness';
import { canAccessOffice, type StaffSession } from '../staff/session';
import { requirePaymentAccess } from './payment-access';
import { checkStaffApplicationStore } from './test-access';
import { caseQuote, type LinkQuote } from './payment-link';
import { standaloneCheckout, linkTable } from './standalone-checkout';

const target = z.strictObject({ kind: z.enum(['formal', 'legacy', 'preeval']), id: z.uuid() });
export const linkInput = z.strictObject({
  target: target.nullable(),
  office: z.string().min(1).max(64),
  amount: z.number().int().positive().max(STRIPE_MAX_BASE_CENTS),
  total: z.number().int().min(50).max(STRIPE_MAX_TOTAL_CENTS),
  description: z.string().trim().min(1).max(150),
});

const changed = () => new AppError('payment_changed', 409);

function destination(q: LinkQuote) {
  // Assessments always use their existing central merchant.
  const merchant = q.target?.kind === 'preeval' ? 'main' : formalMerchant(q.office);
  if (merchant === 'bos') bosWebhookSecret();
  return merchantAccount(merchant);
}

async function quoteState(q: LinkQuote): Promise<number | 'paid'> {
  const { target, office, amount, total } = q;
  const deadline = Date.now() + 86400000;
  if (!target) {
    if (amount < 50 || total !== checkoutTotal(amount)) throw changed();
    return deadline;
  }
  if (caseQuote(target, office, amount, total)?.description !== q.description) throw changed();
  if (target.kind === 'legacy') {
    if (total !== checkoutTotal(amount)) throw changed();
    const state = await legacyPaymentState(target.id);
    if (state === 'settled' && await legacyLinkPaid(target.id, office, amount)) return 'paid';
    if (state !== 'active' && state !== 'ready') throw changed();
    const balance = await db().begin((tx) =>
      checkBalance(tx, {
        action: 'stripe',
        locale: 'en',
        applicationId: target.id,
        expectedOffice: office,
        expectedAmount: amount,
      }),
    );
    if (balance.deadline <= Date.now() + checkoutLifetime * 1000) throw changed();
    return Math.min(deadline, balance.deadline - checkoutLifetime * 1000);
  }
  const pre = target.kind === 'preeval';
  const a = pre ? await readConverged(target.id) : await readFormal(target.id);
  if (!a || a.office !== office || total !== (a.checkout_cents ?? checkoutTotal(amount))) throw changed();
  if (amount !== (pre ? a.base_cents ?? PREVIOUS_BASE_CENTS : a.amount_cents)) throw changed();
  if (!pre && amount !== payableTotal({ quote: a.quote, confirmed_quote: a.confirmed_quote })) throw changed();
  // Linked receipts live on the application. Settlement ends checkout eligibility.
  if (a.payment_status === 'paid') return 'paid';
  if (pre) {
    if (!canCheckout(a)) throw changed();
  } else {
    if (['cancelled', 'completed'].includes(a.status) || !['pending', 'unpaid'].includes(a.payment_status))
      throw changed();
    if (a.payment_status === 'pending') {
      const [transfer] =
        await db()`select 1 from ${coreTable(db(), 'aet_payments')} where application_id=${target.id}
        and provider='zelle' and payment_status='pending'`;
      if (transfer) throw changed();
    }
  }
  return deadline;
}

export async function issueLink(staff: StaffSession, q: LinkQuote) {
  if (!canAccessOffice(staff, q.office)) throw new AppError('access_denied', 403);
  checkStaffApplicationStore(staff.email);
  if (!formalCore()) throw new AppError('links_unavailable', 503);
  if (q.target?.kind === 'legacy') await requirePaymentAccess('legacyPayment', staff.email);
  const account = destination(q);
  const state = await quoteState(q);
  if (state === 'paid') throw changed();
  const expires = new Date(state);
  const token = randomBytes(24).toString('hex');
  const sql = db();
  await sql`insert into ${linkTable()} (token_hash, created_by, quote, account, expires_at)
    values (${hash(token)},${staff.id},${sql.json(q)},${account},${expires})`;
  const config = configuration();
  return { url: config.origin + '/pay/' + token, expires: expires.toISOString(), test: !config.production };
}

export async function readLink(token: string) {
  if (!/^[0-9a-f]{48}$/.test(token) || !formalCore()) throw changed();
  const [row] = await db()`select * from ${linkTable()} where token_hash=${hash(token)}`;
  if (!row) throw changed();
  const quote = linkInput.parse(row.quote);
  if (row.paid_at) return { paid: true, quote, row };
  if (row.expires_at <= new Date() || destination(quote) !== row.account) throw changed();
  return { paid: (await quoteState(quote)) === 'paid', quote, row };
}

export async function redeemLink(token: string) {
  const { paid, quote, row } = await readLink(token);
  if (paid) throw changed();
  const { target, office, amount, total } = quote;
  let url: string | undefined;
  if (!target) url = await standaloneCheckout(row.id, quote, token);
  else if (target.kind === 'legacy') {
    const result = await runLegacyAction({
      action: 'stripe',
      locale: 'en',
      applicationId: target.id,
      expectedOffice: office,
      expectedAmount: amount,
    });
    if ('url' in result) url = result.url;
  } else {
    const expected = { office, amount, total };
    url =
      target.kind === 'formal'
        ? await checkoutFormalCore(target.id, expected)
        : await checkoutConverged(target.id, undefined, expected);
  }
  if (!url || new URL(url).origin !== 'https://checkout.stripe.com') throw changed();
  return url;
}
