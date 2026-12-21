# CRM Payment access in Supabase

The Production scripts below require a separate owner-approved release. Local verification uses disposable PostgreSQL.

The [TypeScript backend](../lib/crm/payment-store.ts) handles eligibility, stale edits, manual receipts and refunds, audit content and payment history for **legacy formal applications**. An edit locks the staff membership and application, then saves the change and audit in one transaction. [Fee notices](../lib/crm/due-amount-server.ts) run after commit. A failed delivery never repeats the edit. A manual refund records an event in CRM and leaves the payment provider untouched.

## Preview acceptance

Use the deployment-only switch `CRM_PAYMENT_PREVIEW=true` on Vercel Preview with the existing restricted six-table Preview configuration. Run `node scripts/database/crm-payment-preview.mjs` to print the one-time fixture SQL. Inspect it before applying as owner. It creates only `aet_preview_payment`, two synthetic orders and private views for `aet_preview_runtime`. It fails if the schema already exists. Never run the Production grants for this test.

In CRM Test look for **Payment Test Boston** and **Payment Test Miami**. The server verifies staff membership as usual. The fixture views use the verified offices and a pseudonymous actor within the transaction. They do not lock the live employee table. Positive fee changes go to the [Resend test address](https://resend.com/docs/dashboard/emails/send-test-emails) without office copies. Use a new Preview deployment without the switch to hide the test records and disable fixture edits. Ordinary Preview deployments and CRM Live keep their previous restrictions.

## Before Production activation

- Check that the server-only `APPLICATION_DATABASE_URL` uses the existing `aet_runtime` role. No additional credentials, Supabase Auth settings, Stripe keys or Production Vercel variables are required. Keep the legacy live reader read-only for these actions.
- Use a trusted database owner for the schema and views. The owner must be able to read and lock `aet_private.staff_accounts`, read `aet.aet_core_applications`, read and update `public.fce_applications`, and read, insert and update `aet_crm.audit` under the existing RLS configuration. Keep RLS in place. Check the ownership of any existing `aet_payment` schema before installing.
- Keep `aet_payment` outside the Supabase Data API exposed schemas. Only the backend may use `aet_runtime`. The server authenticates staff and sets `aet.payment_staff` and `aet.payment_case` for a single transaction. These settings carry context and cannot authenticate a client. The [owner-backed views](https://www.postgresql.org/docs/15/sql-createview.html) recheck active membership, office or explicit unassigned access, and exclude IDs already used by current evaluations.
- Retain existing `USAGE` on `aet` and the runtime's `EXECUTE` on the installed staff-scoped history readers. Verify [list and timing](../scripts/database/production-crm-history.sql) (`crm_history`, `crm_history_with_timing`), [batch](../scripts/database/crm-history-batch.ts) (`crm_history_batch`) and [detail sections](../scripts/database/crm-history-section.sql) (`crm_history_section`, where installed). Check that the feed supplies `paid_at` before enabling date or settlement actions. The separate `aet_crm.change_application_status` function is independent of Payment.

## Activate in stages

Deploy the matching backend first. Missing grants keep the corresponding controls disabled. Run the **updated** SQL files in order in the intended Supabase project as the owner. The three feature files now grant view access. Earlier versions created functions.

| Step | Owner script | Permissions granted to `aet_runtime` |
| --- | --- | --- |
| 1. Base | [crm-payment-access.sql](../scripts/database/crm-payment-access.sql) | `USAGE` on `aet_payment`, `SELECT (email)` on `member`, `SELECT` on `cases`, `INSERT` on `entries`. Reapplying this resets all three feature grants. |
| 2. Due Amount | [crm-due-amount.sql](../scripts/database/crm-due-amount.sql) | `UPDATE (due_amount, updated_at)` on `cases`, `SELECT` and `UPDATE (changes)` on `notices` for the initiating member's pending notice. |
| 3. Paid At | [crm-paid-at.sql](../scripts/database/crm-paid-at.sql) | `UPDATE (paid_at, updated_at)` on `cases`. |
| 4. Payment Status and manual history | [crm-payment-status.sql](../scripts/database/crm-payment-status.sql) | `UPDATE (payment_status)` on `cases` and `SELECT` on `events`. Marking a payment or recording a refund also needs the amount and date columns. |

Do not grant direct access to the legacy tables, staff directory or audit table for this change. Keep `PUBLIC`, `anon`, `authenticated` and `aet_crm_runtime` off the private views. No new function, `CREATE`, `DELETE`, `BYPASSRLS` or service-role access is needed.

If an older deployment used `aet_crm.change_due_amount`, `finish_due_amount_notice`, `change_paid_at`, `change_payment_status` or `payment_history`, review dependencies and retire the obsolete `EXECUTE` grants after all callers have migrated. These scripts leave pre-existing functions and data intact.

## Verify and roll back

After each stage refresh CRM and check the [hosted scenarios A6, T5 and P5](crm-parity-checklist.md). Use designated cases and controlled applicant and office mailboxes. A positive fee change can send real email. Zero and Clear stay silent. Check an allowed office, a denied office, unassigned access, a stale second edit and audit history after reload. Current Stripe payment dates and statuses must remain read-only.

The following owner query lists direct column grants on the private views. After step 4 the only writable case columns should be `due_amount`, `paid_at`, `payment_status` and `updated_at`.

```sql
SELECT table_name, privilege_type, string_agg(column_name, ', ' ORDER BY column_name) AS columns
FROM information_schema.column_privileges
WHERE table_schema = 'aet_payment' AND grantee = 'aet_runtime'
GROUP BY table_name, privilege_type
ORDER BY table_name, privilege_type;
```

To stop all new Payment edits and manual event reads, run [crm-payment-disable.sql](../scripts/database/crm-payment-disable.sql) as owner. Allow in-flight work to finish and refresh CRM. Confirm the controls are disabled and ordinary history still loads. The script preserves data, the original readers and application Status. Reapply steps 1–4 to restore access.
