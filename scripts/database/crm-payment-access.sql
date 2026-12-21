-- Owner-run access layer for the server's existing aet_runtime connection.
-- Keep aet_payment private (outside the Data API). Reapplying this file resets
-- the runtime to the base grants. Reapply each desired feature grant separately.
BEGIN;
CREATE SCHEMA IF NOT EXISTS aet_payment;
REVOKE ALL ON SCHEMA aet_payment FROM PUBLIC, anon, authenticated, aet_crm_runtime, aet_runtime;
GRANT USAGE ON SCHEMA aet_payment TO aet_runtime;

-- Both settings are transaction-local. The trusted backend binds the authenticated
-- staff ID and the requested case ID. Missing context must select no records.
-- Lock the active membership before the order, without granting staff table UPDATE.
CREATE OR REPLACE VIEW aet_payment.member WITH (security_barrier = true) AS
  SELECT email, offices, include_unassigned
  FROM aet_private.staff_accounts
  WHERE auth_user_id = nullif(current_setting('aet.payment_staff', true), '')::uuid AND active
  FOR SHARE;

CREATE OR REPLACE VIEW aet_payment.cases WITH (security_barrier = true) AS
  SELECT a.id, a.office, a.status, a.payment_status, a.updated_at, a.paid_at,
         a.due_amount, a.service_type, a.email, a.first_name, a.last_name
  FROM public.fce_applications a
  WHERE a.id = nullif(current_setting('aet.payment_case', true), '')::uuid
    AND EXISTS (SELECT FROM aet_payment.member m WHERE
      a.office = ANY(m.offices) OR (a.office IS NULL AND m.include_unassigned))
    AND NOT EXISTS (SELECT FROM aet.aet_core_applications c
                    WHERE c.id = a.id AND c.primary_service = 'evaluation')
  WITH CASCADED CHECK OPTION;

-- The writer can append only a payment audit for this member and this case.
CREATE OR REPLACE VIEW aet_payment.entries WITH (security_barrier = true) AS
  SELECT id, kind, record_id, actor, action, before_version, after_version, created_at, changes
  FROM aet_crm.audit
  WHERE kind = 'formal' AND action IN ('due_amount', 'paid_at', 'payment_status')
    AND actor = (SELECT email FROM aet_payment.member)
    AND record_id = (SELECT id::text FROM aet_payment.cases)
  WITH CASCADED CHECK OPTION;

-- Only the initiating staff member can finish their own still-pending notice.
CREATE OR REPLACE VIEW aet_payment.notices WITH (security_barrier = true) AS
  SELECT a.id, a.changes FROM aet_crm.audit a
  WHERE a.kind = 'formal' AND a.action = 'due_amount'
    AND a.actor = (SELECT email FROM aet_payment.member)
    AND a.record_id = (SELECT id::text FROM aet_payment.cases)
    -- CHECK OPTION also evaluates the proposed row. Protect all other audit keys.
    AND EXISTS (SELECT FROM aet_crm.audit original
                WHERE original.id = a.id AND original.changes->>'notice' = 'pending'
                  AND original.changes - 'notice' = a.changes - 'notice')
  WITH CASCADED CHECK OPTION;

CREATE OR REPLACE VIEW aet_payment.events WITH (security_barrier = true) AS
  SELECT id, created_at, changes FROM aet_crm.audit
  WHERE kind = 'formal' AND action = 'payment_status'
    AND record_id = (SELECT id::text FROM aet_payment.cases);

REVOKE ALL ON aet_payment.member, aet_payment.cases, aet_payment.entries,
  aet_payment.notices, aet_payment.events FROM PUBLIC, anon, authenticated, aet_crm_runtime, aet_runtime;
GRANT SELECT (email) ON aet_payment.member TO aet_runtime;
GRANT SELECT ON aet_payment.cases TO aet_runtime;
GRANT INSERT ON aet_payment.entries TO aet_runtime;
COMMIT;
