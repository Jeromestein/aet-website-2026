import 'server-only';
import Stripe from 'stripe';
import { configuration, required, requireExternalServices } from '../preeval/config';
import { AppError } from '../preeval/domain';
import { preEvaluationPaymentMode } from '../preeval/payment-mode';

export type Merchant = 'main' | 'bos';

export function formalMerchant(office: string): Merchant {
  switch (office) {
    case 'Boston':
    case 'New York':
      return 'bos';
    case 'Miami':
    case 'Los Angeles':
    case 'San Francisco':
      return 'main';
    default:
      throw new AppError('payment_office_unavailable', 409);
  }
}

export function merchantAccount(merchant: Merchant) {
  const main = required('APPLICATION_CORE_PROVIDER_ACCOUNT');
  const account = merchant === 'main' ? main : required('APPLICATION_CORE_PROVIDER_ACCOUNT_BOS');
  if (!/^acct_[a-zA-Z0-9_]+$/.test(account) || (merchant === 'bos' && account === main))
    throw new Error('Invalid Stripe merchant account configuration');
  return account;
}

export function savedMerchant(account: string): Merchant {
  if (account === merchantAccount('main')) return 'main';
  if (account === merchantAccount('bos')) return 'bos';
  throw new AppError('invalid_payment', 409);
}

export function bosWebhookSecret() {
  const live = preEvaluationPaymentMode() === 'live';
  const secret = required(live ? 'STRIPE_LIVE_WEBHOOK_SECRET_BOS' : 'STRIPE_TEST_WEBHOOK_SECRET_BOS');
  const otherSecrets = [
    process.env.STRIPE_TEST_WEBHOOK_SECRET, process.env.PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET,
    process.env[live ? 'STRIPE_TEST_WEBHOOK_SECRET_BOS' : 'STRIPE_LIVE_WEBHOOK_SECRET_BOS'],
  ];
  if (!/^whsec_\S+$/.test(secret) || otherSecrets.includes(secret))
    throw new Error('A distinct Boston Stripe signing secret is required');
  return secret;
}

function createClient(merchant: Merchant, legacyFormal = false) {
  const config = configuration();
  if (config.production && legacyFormal)
    throw new Error('Formal evaluation is not enabled for Production');
  const mode = legacyFormal ? 'test' : preEvaluationPaymentMode();
  if (!config.production && (legacyFormal || process.env.PREEVAL_STRIPE_TEST_ENABLED !== 'true'))
    requireExternalServices();
  const keyName = mode === 'live' ? 'STRIPE_LIVE_SECRET_KEY' : 'STRIPE_TEST_SECRET_KEY';
  const key = required(merchant === 'bos' ? keyName + '_BOS' : keyName);
  if (!key.startsWith(`sk_${mode}_`) && !key.startsWith(`rk_${mode}_`))
    throw new Error(`Only Stripe ${mode} keys are permitted.`);
  return new Stripe(key, { maxNetworkRetries: 2, timeout: 20000 });
}

// The old formal pilot is local/test only. Both current services use the core runtime.
export function stripeClient(scope: 'pre-evaluation' | 'formal-evaluation' = 'formal-evaluation') {
  return createClient('main', scope === 'formal-evaluation');
}

export async function verifiedStripeClient(merchant: Merchant) {
  const client = createClient(merchant);
  if (merchant === 'bos' || preEvaluationPaymentMode() === 'live') {
    const expected = merchantAccount(merchant);
    const account = await client.accounts.retrieve(null);
    if (account.id !== expected) throw new Error('Stripe account does not match the configured application account');
  }
  return client;
}

export const verifiedPreEvaluationStripeClient = () => verifiedStripeClient('main');

// A completed Checkout can still be awaiting asynchronous settlement.
export function requireOpenOrExpired(session: Stripe.Checkout.Session) {
  if (session.payment_status === 'paid' || (session.status !== 'open' && session.status !== 'expired'))
    throw new AppError('payment_reconciliation_required', 409);
  return session.status;
}
