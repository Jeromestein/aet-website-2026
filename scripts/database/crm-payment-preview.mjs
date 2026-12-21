// Print only. Run once as owner in the authorized Preview project.
// All fixtures, grants and audit events live in one private schema.
import { readFileSync } from 'node:fs';

const load = (name) => readFileSync(new URL(`./crm-${name}.sql`, import.meta.url), 'utf8')
  .replace(/^(?:BEGIN|COMMIT);$/gm, '').replace(/^--.*\n/gm, '');
const grants = ['payment-access', 'due-amount', 'paid-at', 'payment-status'].map(load).join('\n')
  .replace('CREATE SCHEMA IF NOT EXISTS aet_payment;', '')
  .replace(/SELECT email, offices, include_unassigned[\s\S]+?FOR SHARE;/, `SELECT
    md5(nullif(current_setting('aet.payment_staff', true), '')) || '@example.invalid' AS email,
    ARRAY(SELECT jsonb_array_elements_text(nullif(current_setting('aet.payment_offices', true), '')::jsonb)) AS offices,
    false AS include_unassigned
  WHERE nullif(current_setting('aet.payment_staff', true), '') IS NOT NULL;`)
  .replaceAll('public.fce_applications', 'aet_payment.fixtures')
  .replaceAll('aet_crm.audit', 'aet_payment.audit')
  .replaceAll('aet.aet_core_applications', 'aet_preview_shared.aet_core_applications')
  .replaceAll('aet_runtime', 'aet_preview_runtime')
  .replaceAll('aet_payment', 'aet_preview_payment');

if (/\b(?:public|aet|aet_crm|aet_private|aet_payment)\.|\baet_runtime\b|CREATE SCHEMA/i.test(
  grants.replace(/'aet\.payment_(?:staff|case|offices)'/g, '')
))
  throw Error('Unexpected dependency in Preview grants');

export const previewSql = `BEGIN;
CREATE SCHEMA aet_preview_payment;
CREATE TABLE aet_preview_payment.fixtures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), office text NOT NULL, first_name text NOT NULL DEFAULT 'Payment Test',
  last_name text NOT NULL, email text NOT NULL DEFAULT 'payment@example.invalid',
  status text NOT NULL DEFAULT 'submitted', payment_status text NOT NULL, payment_id text NOT NULL,
  due_amount numeric(10,2), paid_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(), service_type jsonb NOT NULL DEFAULT '{"coursebyCourse":{"firstDegree":{"speed":"3day"}}}'
);
CREATE TABLE aet_preview_payment.audit (
  id uuid PRIMARY KEY, kind text NOT NULL, record_id text NOT NULL, actor text NOT NULL, action text NOT NULL,
  before_version text NOT NULL, after_version text NOT NULL, changes jsonb NOT NULL, created_at timestamptz NOT NULL
);
ALTER TABLE aet_preview_payment.fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE aet_preview_payment.audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON aet_preview_payment.fixtures, aet_preview_payment.audit
  FROM PUBLIC, anon, authenticated, aet_crm_runtime, aet_preview_runtime;
INSERT INTO aet_preview_payment.fixtures (office,last_name,payment_status,payment_id,due_amount) VALUES
  ('Boston','Boston','pending','TEST-BOS-REFERENCE',100),
  ('Miami','Miami','expired','TEST-MIA-REFERENCE',155.50);
${grants}
CREATE VIEW aet_preview_payment.feed WITH (security_barrier = true) AS
  SELECT 'formal'::text AS kind, a.id, a.first_name || ' ' || a.last_name AS name, a.email, a.office,
    1 AS "intakeVersion", a.status, a.payment_status, a.created_at, a.updated_at,
    'Test'::text AS purpose, ''::text AS country, (a.due_amount * 100)::integer AS amount,
    'Course by Course'::text AS service, false AS "mailDelivery", '[]'::jsonb AS educations,
    '[]'::jsonb AS files, '[]'::jsonb AS payments,
    jsonb_build_object('paid_at',a.paid_at,'service_type',a.service_type) AS timing, a.payment_id
  FROM aet_preview_payment.fixtures a
  WHERE nullif(current_setting('aet.payment_offices',true),'')::jsonb ? a.office
    AND NOT EXISTS (SELECT FROM aet_preview_shared.aet_core_applications c WHERE c.id=a.id);
REVOKE ALL ON aet_preview_payment.feed FROM PUBLIC, anon, authenticated, aet_crm_runtime, aet_preview_runtime;
GRANT SELECT ON aet_preview_payment.feed TO aet_preview_runtime;
COMMIT;`;

if (import.meta.main) console.log(previewSql);
