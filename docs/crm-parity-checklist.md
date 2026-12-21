# CRM parity checklist

**December 21, 2026 · Four controls verified locally.** See the
[decisions](#decisions) for agreed behavior and the
[migration checklist](migration-checklist.md#crm-application-status-editing)
for release readiness. Hosted acceptance remains open.

| Control | Implementation | Local verification | Hosted check |
| --- | --- | --- | --- |
| Status | `373839a` | [S1–S4](archive/crm-parity-2026-12-21.md#status-verification) | S5 |
| Due Amount | `144efcc` | [A1–A5](archive/crm-parity-2026-12-21.md#due-amount-verification) | A6 |
| Paid At | `97f2610` | [T1–T3](archive/crm-parity-2026-12-21.md#paid-at-verification), [T4](archive/crm-parity-2026-12-21.md#payment-status-verification) | T5 |
| Payment Status | [Rules](../lib/crm/payment-status.ts) · [API](../app/api/staff-workspace/payment-status/route.ts) · [Database](../scripts/database/crm-payment-status.sql) | [P1–P4](archive/crm-parity-2026-12-21.md#payment-status-verification) | P5 |

## Application status editing

Use the legacy `app` CRM as the reference for the new `www` CRM. The sites
share a database and use distinct tables. Keep office visibility and
authorization in place. Office reassignment is excluded. Creating a payment
link is a separate workflow.

### Delivery order and interaction

1. **Status** — use the existing badge on the desktop list, mobile card and
   Overview. Offer eligible actions in a shared GlassMenu. Show the case and
   the change in a GlassDialog before saving. Preserve filters and scroll.
2. **Due Amount** — open Payment from the list. Edit in place with GlassInput,
   compare the old and new amounts and show the email effect before confirming.
3. **Paid At** — use GlassDateReel in Payment with an explicit time zone,
   a separate clear action and confirmation.
4. **Payment Status** — use GlassMenu in Payment and confirm the method,
   amount, retained or new timestamp and consequences before recording a change.

Keep seven list columns. Reuse the existing glass controls for the active
interaction and leave resting labels lightweight. Use the same controls in
the half-width desktop drawer and full-screen mobile drawer.

The rules below describe what the old Applications table allows staff to save.
Record origin determines where changes belong. An application's age does
not determine whether staff can edit its status.

| Record source | Legacy behavior or current constraint | Implementation |
| --- | --- | --- |
| Formal applications in `public.fce_applications` | The legacy table supports all four controls. The local live reader is read-only. | Separate scoped functions handle Status, Due Amount, Paid At and Payment Status. Each requires owner rollout. |
| Imported orders in `public.fce_external_orders` | The status handler also updates imports. The other three handlers write only to `fce_applications`. The legacy list hardcodes Paid for imports. | Use the stored payment state. Treat the importer’s default `completed` as paid for Status eligibility only. Write only to the import. |
| Pre-evaluations in `public.aet_core_applications` | The separate Degree Equivalency table checks payment records and attempts to email results on completion. | Keep this workflow separate. No shortcut is enabled. |
| Current applications in `aet.aet_core_applications` | Formal evaluations already have quote, payment, document and report-release checks. Pre-evaluations have their own fulfillment process. | Current formal cases retain the Status shortcut and versioned quotes. Stripe owns Payment Status and Paid At. Existing checkout, document and report checks still apply. |

### 1. Status

Open **Change Status** and show only the actions allowed by the saved
application and payment states. Confirm the old and new status before saving.
The legacy formal action leaves payment, amount, office and customer notifications
unchanged. Store the new status, update time and an audit entry together.
The CRM displays `processing` as **In progress**.

For current formal applications, show **Review documents** when payment is
settled and supporting documents are missing. Start processing with payment
and a ready document. **Review report for release** opens Documents where the
existing release workflow controls completion. Only eligible unpaid cases can
use the checkout-aware cancellation workflow. Keep pre-evaluations separate.
The development workspace connected to live history previews the menu and
confirmation with saving disabled.

| Application status | Payment status | Actions offered |
| --- | --- | --- |
| Submitted | Paid | Mark as Processing, Cancel Application |
| Submitted | Any other value | Cancel Application |
| Processing | Paid | Mark as Completed |
| Processing | Any other value | Cancel Application |
| Draft, Completed, Cancelled or any other status | Any | None |

- [x] **S1** Start with Submitted + Paid. Confirm Processing, reload, then confirm Completed. Reject direct Submitted → Completed.
- [x] **S2** Start with Submitted + Pending. Only cancellation is available. Verify that cancelling a Submitted + Paid case also leaves the payment and amount unchanged.
- [x] **S3** For Processing + Paid, reject cancellation. For Processing + Expired, allow cancellation and reject completion.
- [x] **S4** Reject all transitions from Draft, Completed or Cancelled, including a direct request outside the menu.

- [ ] **S5 · Hosted acceptance.** After owner rollout, verify permissions, status readback in both workspaces, the customer view and the audit with designated test cases. Confirm the imported payment mapping against hosted examples.

### 2. Due Amount

Open **Payment → Edit amount** from a row or mobile card. The old menu also
opened for Processing, but the handler only saved Submitted cases. The new
legacy editor uses the same Submitted check at entry and on save. It also
locks paid and refunded cases. Set a USD amount from 0.00 to 9,999.99 or
use **Clear** to remove it. Confirm the applicant, old and new amounts and
notification effect. A blank input never clears a value.

Current formal evaluations retain their versioned quote workflow, required
explanation, $0.50 minimum and first-checkout lock. Clear is legacy-only.
Imported orders, pre-evaluations and standalone payments have no fee editor.

- [x] **A1** Change a Submitted + Pending case from $100.00 to $95.50. Read back the stored value and capture exactly one matching fee update in the simulated transport.
- [x] **A2** Set zero, then Clear. Show $0.00 and N/A respectively. Send no email and create no payment link for either.
- [x] **A3** Accept $9,999.99. Reject negatives, $10,000.00, extra decimals, unchanged values and blank Save.
- [x] **A4** Reject edits for legacy Processing, Completed, Cancelled, Paid and Refunded cases, including payment after the editor opens.
- [x] **A5** Roll back on audit failure without emailing. Retain a committed amount after email failure and prevent duplicate writes or notices.
- [ ] **A6 · Hosted acceptance.** After owner rollout, verify permissions, CRM reload, customer Status, the audit and delivery to controlled test mailboxes including office copies. Confirm no delivery or payment link for zero or Clear.

### 3. Paid At

Open **Payment → Set date** or **Edit date** on a legacy formal application.
Only Pending and Expired payments allow manual changes. The legacy handler
does not add an application-status condition. Use the browser's local time,
confirm the old and new values with time zones, then save the instant or
clear it to null. Keep the payment status, amount and application status
unchanged. Recalculate eligible legacy deadlines using the Eastern cutoff.
Current Stripe payment times are read-only, including pending checkouts.

- [x] **T1** Save a Pending case near local midnight. Verify the stored instant, timezone conversion, drawer readback and deadline.
- [x] **T2** Replace and clear an Expired time. Verify N/A, unchanged payment state and an empty deadline.
- [x] **T3** Lock all other payment states. Check cancellation in the picker and confirmation dialog, stale writes, the preview guard and Stripe read-only display.
- [x] **T4** Save a manual time, then record a payment through the Payment Status route. Retain the original time and lock subsequent date changes.
- [ ] **T5 · Hosted acceptance.** After owner rollout, compare both CRMs, staff access, the audit and deadline after reload on designated test cases.

### 4. Payment Status

Open **Payment → Payment Status** for a legacy formal application. Use the
status menu and confirm the applicant, office, method, amount and the Paid At
effect. Record the change in the CRM only. Staff handle any actual movement
of funds separately. Send no email, create no payment link and never call a
payment provider. Current Stripe status and payment time remain read-only.
See **D4** and **D7** below for the differences from the old handler.

| Current payment | Application condition | Action and effect |
| --- | --- | --- |
| Pending or Expired | No additional application-status check in the old handler | Mark as Paid via Zelle or PayPal. Record the method, preserve an existing Paid At, otherwise use the confirmation time. |
| Paid | Application is neither Completed nor Cancelled | Mark as Refunded. Clear Due Amount and retain the existing Paid At, including a missing value. |
| Paid | Completed or Cancelled | No manual payment-state change. |
| Failed, Refunded or other values | Any | No manual payment-state change. |

- [x] **P1** Confirm a Pending payment via Zelle with no Paid At. Verify Paid, a separate method event and a newly populated timestamp. Application status stays unchanged.
- [x] **P2** Confirm an Expired payment via PayPal with a preselected Paid At. Verify the exact original time is preserved and the amount is unchanged. Repeat with the methods swapped.
- [x] **P3** Mark a Paid, Processing case as Refunded. Verify a null amount, unchanged timestamp, unchanged application status and no provider refund call. Preserve the original payment ID. Reopen Payment and verify separate method and refund events.
- [x] **P4** Reject a refund on Completed or Cancelled cases, a second refund, a second manual payment and unsupported payment methods. Validate the refund rule on the server as well as in the menu.
- [ ] **P5 · Hosted acceptance.** After owner rollout, use designated test records to check assigned offices, reload both CRMs and customer Status, verify the audit and confirm the provider was untouched. Verify the new Stripe case remains read-only.

### Decisions

Owner decisions recorded December 21, 2026. Checked decisions indicate agreement.
The scenario checkboxes above track implementation and verification separately.

- [x] **D1 · Status scope (S1–S5).** Use the source, kind and ID for every change. A current formal application takes precedence over legacy formal history with the same ID. Imported orders have their own target. Keep pre-evaluation fulfillment separate.
- [x] **D2 · Amount eligibility (A4).** The owner chose to lock amounts after payment, even for Submitted applications. Keep existing current-formal checkout protections.
- [x] **D3 · Fee notifications (A1–A2, A5).** The owner chose no email for zero and Clear. Omit the legacy helper's payment-link attempt in both cases.
- [x] **D4 · Payment references and refunds (P1–P4, T4).** The old refund path passes an empty method and writes a misleading PayPal note. Leave `payment_id` untouched, including null. Record Zelle or PayPal in a separate audit event and each refund as its own event without a method. A CRM refund clears Due Amount and preserves Paid At, including null. Show the retained time with its zone or explain that confirmation sets the time.
- [x] **D5 · Interaction and scope.** Use the delivery order above. Keep Office unchanged. Only Status changes directly in the list. Use the shared Liquid Glass controls in Payment for the other three edits on desktop and mobile.
- [x] **D6 · Payment date ownership (T1–T5).** The owner approved legacy manual dates only. Report the recorded Stripe settlement time on current orders. Never override it or substitute an attempt's creation time.
- [x] **D7 · Payment status ownership (P1–P5).** Only legacy formal applications can be marked paid or refunded manually. Leave current Stripe states, including Pending, to Stripe callbacks. Reject direct overrides, imports, pre-evaluations and standalone payments.

### Shared acceptance checks

Use the shared checkout for this review. Run local checks with synthetic
applications, disposable PostgreSQL and simulated email and payment providers.
Keep real orders and live history read-only. Record evidence in the dated notes
linked above. Hosted verification follows owner rollout.

- [x] **V1** Test an authorized office, a denied office and unassigned access. Recheck permission and the current record state on save. A stale or duplicate submission must not overwrite a newer change or send a second email.
- [x] **V2a · Local.** Cancel and confirm changes on desktop and mobile. Check list and drawer updates, independent database readback and removal from the Paid filter after a refund.
- [ ] **V2b · Hosted.** For each control, compare the list, drawer and persisted record after reload. Check search and scroll retention for matching cases and removal from every filter a case no longer satisfies.
- [x] **V3a · Local.** Exercise focus return, disabled actions, simulated failure and retry. Check persisted audit history.
- [ ] **V3b · Hosted.** Verify each customer-visible status, amount, email or deadline affected by the change with controlled test cases.

## Remaining workflows

Review one workflow at a time. Record whether to retain, simplify, replace
or retire it and how staff will complete the task. These items are discussion
topics outside the four editing controls.

- [ ] Documents and historical AI results, including preview, upload and correction rules.
- [ ] Standalone payment links and application-linked requests.
- [ ] Importing existing orders.
- [ ] Paid-date totals, payment-ID search and export columns.
- [ ] Staff tools, mobile list density, search and case navigation.
- [ ] Deadline and query performance follow-up in the [existing rollout checks](migration-checklist.md#crm-application-history).

## Source references

Legacy checkout `aet-app` at `af97e29`. Paths below the first two rows are
relative to `src/app/(frontend)/(aet-app)/components/ApplicationsTable/`
unless specified otherwise.

| Topic | File and lines |
| --- | --- |
| Record sources and imported payment display | `src/app/(frontend)/(aet-app)/utils/actions.tsx` 279–383 |
| Date and time picker | `src/components/ui/date-time-picker.tsx` 19–133 |
| Menus and confirmations | `columns.tsx` 550–619, 700–794, 803–871, 887–950 · `index.tsx` 313–349 · `ConfirmationDialogs.tsx` · `PaidAtConfirmDialog.tsx` |
| Status | `hooks/useStatusChange.ts` 34–123 · `../DegreeEquivalencyTable/hooks/useStatusChange.ts` 33–205 |
| Due Amount and email | `hooks/useDueAmountChange.ts` 21–47 · `../../utils/email/actions.tsx` 251–289 |
| Payment Status | `hooks/usePaymentStatusChange.ts` 45–119 |
| Paid At | `hooks/usePaidAtChange.ts` 40–89 |

Initial comparison of the new checkout at `ce4b2e6` · [status rules](../lib/crm/live-domain.ts),
[read-only route](../app/api/staff-records/%5Bkind%5D/%5Bid%5D/route.ts),
[quote eligibility](../lib/application-core/formal-store.ts),
[formal staff actions](../lib/application-core/formal-actions.ts) and
[amount input](../components/crm/formal-payment-summary.tsx).
