type PaymentAttempt = {
  provider?: string;
  status: string;
  session_id?: string | null;
};

type VerificationRecord = {
  payment_verification_enabled?: boolean;
  payment_status: string;
  status: string;
  payments?: PaymentAttempt[];
  zelle?: { state: string } | null;
};

// The staff detail API grants permission. The drawer also needs a saved Checkout
// session because a pending balance can come from Zelle or an unfinished setup.
export function showStripeVerification(record: VerificationRecord | null) {
  return record?.payment_verification_enabled === true &&
    record.payment_status === 'pending' && record.status !== 'cancelled' &&
    !['reported', 'paid'].includes(record.zelle?.state ?? '') &&
    record.payments?.some(p => p.provider === 'stripe' &&
      (p.status === 'open' || p.status === 'pending') && !!p.session_id?.trim()) === true;
}
