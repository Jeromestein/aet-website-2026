-- Owner rollout for Production only, after deploying the signed webhook handlers.
-- The legacy ID belongs to public.fce_applications, never to the new core FK.
BEGIN;
CREATE SCHEMA IF NOT EXISTS aet_status_payment;
REVOKE ALL ON SCHEMA aet_status_payment FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA aet_status_payment TO aet_runtime;

CREATE UNIQUE INDEX IF NOT EXISTS legacy_status_one_checkout
  ON aet.aet_payments ((payer_snapshot->>'legacyId'))
  WHERE source = 'legacy-formal-status' AND payment_status IN
    ('creating','open','pending','paid','partially_refunded','refunded');

-- Serialize reservation and settlement on one case without granting direct
-- access to the legacy table, its contact fields, or staff-only CRM views.
CREATE OR REPLACE FUNCTION aet_status_payment.lock_case(case_id uuid)
RETURNS TABLE (office text, status text, payment text, submitted timestamptz, cents numeric)
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT f.office, f.status, f.payment_status, f.submitted_at, f.due_amount * 100
  FROM public.fce_applications f
  WHERE f.id = case_id AND f.status <> 'draft'
    AND NOT EXISTS (SELECT FROM aet.aet_core_applications c WHERE c.id = case_id)
  FOR UPDATE OF f
$$;

-- Only an already verified receipt for this exact case may change its payment.
-- Never overwrite a manual payment, a reassigned office or a revised quote.
CREATE OR REPLACE FUNCTION aet_status_payment.apply_receipt(receipt_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  p aet.aet_payments%ROWTYPE;
  a public.fce_applications%ROWTYPE;
BEGIN
  SELECT * INTO p FROM aet.aet_payments
    WHERE id = receipt_id AND application_id IS NULL AND source = 'legacy-formal-status'
      AND provider = 'stripe' AND provider_mode = 'live' AND currency = 'USD'
      AND payment_status IN ('paid','partially_refunded','refunded') AND paid_at IS NOT NULL
      AND checkout_session_id IS NOT NULL AND payment_intent_id IS NOT NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO a FROM public.fce_applications f
    WHERE f.id = (p.payer_snapshot->>'legacyId')::uuid
      AND NOT EXISTS (SELECT FROM aet.aet_core_applications c WHERE c.id = f.id)
    FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF a.payment_id = p.payment_intent_id AND a.payment_status IN ('paid','refunded') THEN
    IF a.payment_status = 'paid' AND p.payment_status = 'refunded' THEN
      UPDATE public.fce_applications SET payment_status = 'refunded', updated_at = now() WHERE id = a.id;
    END IF;
    RETURN true;
  END IF;
  IF a.status NOT IN ('submitted','processing') OR a.payment_status IS NULL
     OR a.payment_status NOT IN ('pending','failed','expired')
     OR a.office IS DISTINCT FROM p.payer_snapshot->>'office'
     OR a.due_amount * 100 IS DISTINCT FROM (p.payer_snapshot->>'base')::numeric
     OR a.submitted_at IS NULL OR p.paid_at < a.submitted_at OR p.paid_at > a.submitted_at + interval '48 hours'
     OR p.amount_cents <> round((a.due_amount * 100 + 30) * 1000 / 971) THEN RETURN false;
  END IF;
  UPDATE public.fce_applications SET
    payment_status = CASE WHEN p.payment_status = 'refunded' THEN 'refunded' ELSE 'paid' END,
    payment_id = p.payment_intent_id, paid_at = coalesce(a.paid_at, p.paid_at), updated_at = now()
    WHERE id = a.id;
  RETURN true;
END
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA aet_status_payment FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION aet_status_payment.lock_case(uuid), aet_status_payment.apply_receipt(text) TO aet_runtime;
COMMIT;
