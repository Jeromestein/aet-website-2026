# CRM parity checklist

[Field audit](#crm-field-audit) · [List and detail rules](#how-to-read-the-audit)
· [Open choices](#open-choices) · [Acceptance by workflow](#acceptance-by-workflow)
· [Formal Evaluation to-do](#formal-evaluation-to-do)

**December 21, 2026 · Four controls, both P0 reads and [formal Documents](#acceptance-by-workflow) verified locally.** See the
[decisions](#decisions) for agreed behavior and the
[migration checklist](migration-checklist.md#crm-application-status-editing)
for release readiness. Hosted acceptance remains open.

| Control | Implementation | Local verification | Hosted check |
| --- | --- | --- | --- |
| Status | `373839a` | [S1–S4](archive/crm-parity-2026-12-21.md#status-verification) | S5 |
| Due Amount | `144efcc` | [A1–A5](archive/crm-parity-2026-12-21.md#due-amount-verification) | A6 |
| Paid At | `97f2610` | [T1–T3](archive/crm-parity-2026-12-21.md#paid-at-verification), [T4](archive/crm-parity-2026-12-21.md#payment-status-verification) | T5 |
| Payment Status | [Rules](../lib/crm/payment-status.ts) · [API](../app/api/staff-workspace/payment-status/route.ts) · [Access](crm-payment-access.md) | [P1–P4](archive/crm-parity-2026-12-21.md#payment-status-verification) | P5 |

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
| Formal applications in `public.fce_applications` | The legacy table supports all four controls. The local live reader is read-only. | Application Status keeps its scoped function. Due Amount, Paid At and Payment Status use [TypeScript transactions](../lib/crm/payment-store.ts) and [private view grants](crm-payment-access.md). Each requires owner rollout. |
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
unchanged. A preset does not start the clock. After payment confirmation,
calculate eligible legacy deadlines using the Eastern cutoff (D8).
Current Stripe payment times are read-only, including pending checkouts.

- [x] **T1** Save a Pending case near local midnight. Verify the stored instant, timezone conversion and drawer readback. Expect no countdown while Pending (D8).
- [x] **T2** Replace and clear an Expired time. Verify N/A, unchanged payment state and an empty deadline.
- [x] **T3** Lock all other payment states. Check cancellation in the picker and confirmation dialog, stale writes, the preview guard and Stripe read-only display.
- [x] **T4** Save a manual time, then record a payment through the Payment Status route. Retain the original time, start the eligible countdown from that instant and lock subsequent date changes.
- [ ] **T5 · Hosted acceptance.** After owner rollout, compare both CRMs, staff access, the audit and deadline after reload on designated test cases.

### 4. Payment Status

Open **Payment → Payment Status → Mark as paid** on a formal application.
Verify the deposit, office and amount. Enter the method in **Notification notes**
and the **Payment ID** if available. These fields stay in staff payment history.
The action records money already received and leaves application status unchanged.
An open current order needs an unpaid confirmed fee or a matching reported Zelle
transfer. Current orders queue the standard payment receipt. Legacy records use
the rules below and send no email. Stripe settlements remain read-only.
See **D4** and **D7** below for the differences from the old handler.

| Current payment | Application condition | Action and effect |
| --- | --- | --- |
| Pending or Expired | No additional application-status check in the old handler | Mark as paid. Record the notes and optional ID, preserve an existing Paid At, otherwise use the confirmation time. |
| Paid | Application is neither Completed nor Cancelled | Mark as Refunded. Clear Due Amount and retain the existing Paid At, including a missing value. |
| Paid | Completed or Cancelled | No manual payment-state change. |
| Failed, Refunded or other values | Any | No manual payment-state change. |

- [x] **P1** Confirm a Pending payment via Zelle with no Paid At. Verify Paid, a separate method event and a newly populated timestamp. Application status stays unchanged.
- [x] **P2** Confirm an Expired payment via PayPal with a preselected Paid At. Verify the exact original time is preserved and the amount is unchanged. Repeat with the methods swapped.
- [x] **P3** Mark a Paid, Processing case as Refunded. Verify a null amount, unchanged timestamp, no countdown, unchanged application status and no provider refund call. Preserve the original payment ID. Reopen Payment and verify separate method and refund events.
- [x] **P4** Reject a refund on Completed or Cancelled cases, a second refund, a second manual payment and unsupported payment methods. Validate the refund rule on the server as well as in the menu.
- [ ] **P5 · Hosted acceptance.** After owner rollout, use designated test records to check assigned offices, reload both CRMs and customer Status, verify the audit and confirm the provider was untouched. Verify the new Stripe case remains read-only.

### Decisions

Owner decisions recorded December 21, 2026. Checked decisions indicate agreement.
The scenario checkboxes above track implementation and verification separately.

- [x] **D1 · Status scope (S1–S5).** Use the source, kind and ID for every change. A current formal application takes precedence over legacy formal history with the same ID. Imported orders have their own target. Keep pre-evaluation fulfillment separate.
- [x] **D2 · Amount eligibility (A4).** The owner chose to lock amounts after payment, even for Submitted applications. Keep existing current-formal checkout protections.
- [x] **D3 · Fee notifications (A1–A2, A5).** The owner chose no email for zero and Clear. Omit the legacy helper's payment-link attempt in both cases.
- [x] **D4 · Payment references and refunds (P1–P4, T4).** The old refund path passes an empty method and writes a misleading PayPal note. Leave `payment_id` untouched, including null. Record manual payment details in a separate audit event and each refund as its own event without a method. A CRM refund clears Due Amount and preserves Paid At, including null. Show the retained time with its zone or explain that confirmation sets the time.
- [x] **D5 · Interaction and scope.** Use the delivery order above. Keep Office unchanged. Only Status changes directly in the list. Use the shared Liquid Glass controls in Payment for the other three edits on desktop and mobile.
- [x] **D6 · Payment date ownership (T1–T5).** The owner approved legacy manual dates only. Report the recorded Stripe settlement time on current orders. Never override it or substitute an attempt's creation time.
- [x] **D7 · Payment status ownership (P1–P5).** Authorized staff can confirm verified Zelle receipts on [current and historical formal applications](legacy-status-payment.md). Current pre-evaluations require a matching customer transfer report before staff can confirm receipt. Use the same manual receipt form for other verified payments on formal applications. Manual refund recording remains historical only. An active Stripe checkout blocks manual confirmation. Stripe owns card settlement. Reject direct overrides, imports and standalone payments.
- [x] **D8 · Deadline eligibility (R5, T1–T4, P1–P3).** Show a CRM countdown only for a Paid formal application that is neither Completed nor Cancelled and has both a valid payment time and a supported turnaround. Preserve presets on Pending and Expired and original times on refunds. Hide the countdown for all three, including partial refunds. Use the same rule on save and reload.

- [x] **D9 · Formal evaluation documents (R1a).** Reuse the existing Documents interface and Dropbox preview for historical formal cases. Keep the current indexed workflow. Historical uploads, deletion and report delivery are outside this read-only change.
- [x] **D10 · Pause after formal Documents.** The owner closed this round of CRM development at `44881de`. Keep the [remaining work](#remaining-workflows) for future review. Hosted verification is still open.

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

## CRM field audit

**December 21, 2026 · Field inventory and follow-up.** The audit covers all 78 columns
across six legacy tables. The inventory counts each reviewed column once
per table, including foreign keys and fields already covered.
[Evidence and source locations](archive/crm-parity-2026-12-21.md#field-audit-evidence)
include both checkouts, database metadata and the boundaries of this review.
The approved [D1–D10 decisions](#decisions) still apply. No rollout is implied.

**P0 reads.** The [list checks](archive/crm-parity-2026-12-21.md#list-field-verification)
cover the seven columns and mobile cards in `5674a7f`. The
[drawer checks](archive/crm-parity-2026-12-21.md#drawer-field-verification)
cover one authorized record and section at a time. Each reader needs its own
hosted rollout. [Formal documents](archive/crm-parity-2026-12-21.md#formal-document-verification)
passed a separate local check. Pre-evaluation results and reconciliation remain open.

| Find a field or gap | Legacy tables | Fields |
| --- | --- | ---: |
| [Formal applications](#formal-applications) | `fce_applications` | 32 |
| [Education and AI results](#education-and-ai-results) | `fce_educations`, `aet_core_educations` | 7 + 8 |
| [Pre-evaluation applications](#pre-evaluation-applications) | `aet_core_applications` | 10 |
| [Payments and payment links](#payments-and-payment-links) | `aet_core_payments` | 8 |
| [Imported orders](#imported-orders) | `fce_external_orders` | 13 |

- [x] Compare the legacy staff views, queries, dialogs and handlers with the
  unified feed, drawer, search, export and current application workflows.
- [x] Reconcile the six legacy column inventories with read-only database metadata.
  Separate gaps in the query, the interface, deployment and workflow.
- [x] Confirm list timing and the R5 decision. Verify the first P0 locally.
- [ ] When work resumes, review the remaining read locations and [open choices](#open-choices).
  Track implementation under [acceptance by workflow](#acceptance-by-workflow).

### How to read the audit

| Read location | What staff get | Boundary |
| --- | --- | --- |
| **List** | A 20-case batch for the seven desktop columns and mobile cards. Include keys and computed values needed for shortcuts. | Server calculations can use additional fields without sending them to the browser. Keep source, kind, ID, office, status, payment status and update time together. |
| **Detail** | Load the selected section on first open. A list row supplies the header immediately. | Request only that case and section. Reuse a response while the version is unchanged. Invalidate after a save or access change. |
| **Query** | Search, sort, filtered totals or a requested export over the authorized result set. | Filter and aggregate on the server before pagination. Return only the requested results. |
| **Hold** | No active legacy CRM requirement found. | Retain the stored value. Do not expand routine access solely because a legacy query used `*`. |

**Current** describes the unified `www` path for records created in `app`.
**Covered** means available for the named use. **Partial** means some
information survives through a label, conversion or limited UI. **Gap** means
the specified use is unavailable in that path. **Rollout** means local support
exists and the hosted dependency was absent at the metadata check. Current
six-table orders are compared [separately](#current-orders-and-shared-behavior).
A proposed move to Detail assumes the summary and search still work.

### Formal applications

`public.fce_applications` · 32 fields. The legacy table labels rows from this
source as `internal`. The unified key is historical + formal + ID.

| Ref | Legacy fields | Staff function and current coverage | Proposed read location |
| --- | --- | --- | --- |
| F01 | `id`, `office`, `status` | **Covered.** Find and open a case, copy the ID, open the site's Status page for that ID, apply office scope and determine actions. Office reassignment is excluded. | **List** and **Query**. Recheck scope on every detail request. |
| F02 | `pronouns`, `first_name`, `middle_name`, `last_name` | **Covered** as the evaluee display name. Original parts are needed to locate historical files without a title. | **List** formatted evaluee name. **Detail** server uses raw parts for Documents. |
| F03 | `created_at`, `updated_at` | **Partial.** Both instants are available. The list emphasizes Updated, the drawer shows dates, and sort uses creation time or name. Legacy time-of-day search and updated-time sort are absent. | **List** timestamps and version check. **Query** date filters, sort and export. |
| F04 | `name`, `email`, `phone`, `fax` | **Covered locally.** Overview separates the original client or organization from the evaluee and includes email, phone and available fax. | **Query** email. **Detail → Overview** contact fields. |
| F05 | `country`, `street_address`, `street_address2`, `city`, `region`, `zip_code` | **Covered locally.** Overview combines both address lines, city, region, postal code and country. Country of study stays with the school. | **Detail → Overview** and authorized delivery review. No street address in list responses. |
| F06 | `purpose`, `purpose_other` | **Covered locally.** Service displays the purpose and the full notes, including the wording behind Other. | **List** purpose label and whether more detail exists. **Detail → Service** full wording. |
| F07 | `service_type` | **Local / Rollout.** Service prefers saved quote lines and ranges. Earlier orders use the legacy speed and extra-degree selections. Deadline timing has its own rollout. | **List** calculate deadlines on the server and return a service label plus due date, days, tone and elapsed percentage. **Detail → Service** selected lines, speed, quantities and saved pricing. |
| F08 | `delivery_method`, `additional_services`, `additional_services_quantity` | **Covered locally.** Service shows the delivery option, report format, copy count and applicable charges. A recorded amount takes priority over estimates. | **List** mailing flag. **Detail → Service** exact method, options, quantities and applicable fees. Preserve the agreed amount when historical prices are unknown. |
| F09 | `due_amount`, `payment_status` | **Covered** for display and eligibility. Hosted edits require Payment view grants. Legacy decimal dollars become integer cents. | **List** amount and payment state. **Detail → Payment** confirmation, fee notices and manual history. **Query** totals and export. Keep zero, null and refunded distinct. |
| F10 | `paid_at` | **Rollout.** The original reader omits formal payment time. The timed and batch readers preserve the exact payment instant. The list distinguishes a preset, actual receipt, retained date and missing or unavailable date. | **List** exact instant for the existing shortcuts and server calculation. **Query** paid-date filtering and export. **Detail → Payment** local time with zone. Distinguish unavailable timing from a known null. |
| F11 | `payment_id` | **Covered locally.** Payment shows the original reference or free-text marker separately from staff payment events. Search and export remain open. | **Detail → Payment** original value. **Query** reference lookup and explicit export. Preserve raw notes and never infer a provider refund from them. |
| F12 | `submitted_at` | **Covered locally.** Overview shows the submission instant with its zone. Missing submissions stay missing. The old uploader uses this date for Los Angeles archive routing. | **Detail → Overview / Documents** server-side routing. Resolve missing dates explicitly before any archive write. |
| F13 | `date_of_birth`, `current_step` | **Hold.** Stored identity and form progress. Neither is an active Applications column or required for the four shortcuts. | **Hold** pending a specific identity or intake support need. Exclude from ordinary list and export. |

### Education and AI results

`public.fce_educations` · 7 fields. `public.aet_core_educations` · 8 fields.
E01–E03 apply to **each** table. E04 applies only to pre-evaluations.

| Ref | Legacy fields | Staff function and current coverage | Proposed read location |
| --- | --- | --- | --- |
| E01 | `id`, `application_id` | **Covered locally.** Each education belongs to the authorized application and kind. The section returns stable IDs in ID order. | **Detail → Education** return each stable education ID and validate its parent, kind and staff scope. Never target an edit by array position. |
| E02 | `degree_obtained`, `school_name`, `country_of_study` | **Covered.** The feed already contains all education summaries. The row shows the first degree and school plus the additional record count. | **List** primary school, degree and count. **Detail → Education** all schools, degrees and countries. **Query** search all degrees, including non-primary ones, and retain education export. |
| E03 | `study_start_date`, `study_end_date` | **Covered.** Both history projections retain year and month. The original dialog formats the same parts in a different order. | **Detail → Education** complete month/year ranges. **Query** retain existing date search behavior. Keep partial dates partial. |
| E04 | `ai_output` | **Local.** Overview summarizes saved equivalencies and Service shows each available result and assessment basis using the Status presentation. | Keep historical results read-only. Keep correction, release and email separate. |

### Pre-evaluation applications

`public.aet_core_applications` · 10 fields. These rows have no office column.
The unified staff reader requires explicit unassigned access.

| Ref | Legacy fields | Staff function and current coverage | Proposed read location |
| --- | --- | --- | --- |
| PRE01 | `id`, `first_name`, `middle_name`, `last_name` | **Local.** The drawer identifies the applicant and case ID. Status opens the corresponding pre-evaluation when supported. | **List** identity. **Detail → Overview** use View service for the assessment basis. |
| PRE02 | `email` | **Partial.** Search and the scoped Overview provide email. Copy remains under R4. Some historical Dropbox reads use this address as a folder key. | **Query** email search. **Detail → Overview** email and copy. **Detail → Documents** resolve the folder key server-side after authorization. |
| PRE03 | `purpose`, `status`, `created_at`, `updated_at` | **Partial.** Overview and Service show the recorded purpose. The header and dates use the versioned row. Completion, result release and mail remain separate. | **List** purpose, status and dates. **Detail** payment, education result and release checks before any later workflow action. **Query** date filters. |
| PRE04 | `source` | **Hold.** Available in the old row, with its old column commented out. The merged list omits it. | **Hold** unless origin reporting is requested. Keep acquisition source separate from record origin and payment source. |

### Payments and payment links

`public.aet_core_payments` · 8 fields. The old Payments table reads payments
directly, including rows with no parent. The merged historical feed only
attaches payments to pre-evaluation rows. A separate Live snapshot can add
standalone rows in the payments view.

| Ref | Legacy fields | Staff function and current coverage | Proposed read location |
| --- | --- | --- | --- |
| PAY01 | `id`, `application_id` | **Partial.** The nested payment row has its own ID. A link can occupy that ID. The hidden payments view does not reproduce the full old ledger. | **Query** a dedicated, authorized ledger including standalone payments and valid associations. **Detail → Payment** transaction and verified parent. Keep unlinked rows unlinked. |
| PAY02 | `payment_id`, `paid_at` | **Partial.** Payment shows the original reference and payment instant for each associated pre-evaluation attempt. The list aliases are insufficient for reconciliation. | **List** selected payment time only where needed. **Detail → Payment** explicit provider reference and settlement instant per attempt. **Query** ID lookup, paid-date totals and export. |
| PAY03 | `due_amount`, `payment_status` | **Partial.** The list prioritizes Paid, then the latest payment time, then ID. Payment shows all linked pre-evaluation attempts with their own amounts and states. | **List** one amount and state from the same chosen attempt. **Detail → Payment** all attempts. **Query** separate application counts and transaction totals. Confirm refund and retry rules first. |
| PAY04 | `source`, `notes` | **Gap.** The old Payments table shows both. The merged payment projection drops them. Link descriptions are stored as notes. | **Detail → Payment** source and notes. **Query** payment-specific filtering or explicitly selected report columns. Keep free text out of application batches. |

**Linking constraint.** The old formal dialog can send a formal ID to link
creation. The old handler creates the provider link before inserting the
payment. The validated foreign key for `public.aet_core_payments.application_id`
targets `public.aet_core_applications.id` only. A formal-only ID cannot satisfy
it. Matching UUID text across tables does not establish ownership. Verify the
association design before creating any link. No existing failed link is
inferred from this check.

### Imported orders

`public.fce_external_orders` · 13 fields. This independent table has no
parent application ID. The old importer accepts one order at a time.

| Ref | Legacy fields | Staff function and current coverage | Proposed read location |
| --- | --- | --- | --- |
| IMP01 | `id`, `first_name`, `middle_name`, `last_name`, `office`, `purpose`, `created_at`, `updated_at` | **Covered locally.** Overview reads the original name parts and purpose for External orders. Import entry still points staff to the old workflow. | **List** order identity, office, purpose and timestamps. **Query** filter by origin. **Detail** retain the original name parts. No fictitious contact, education, Status URL or file location. |
| IMP02 | `status`, `due_amount`, `payment_status` | **Partial.** The old list forces Paid. The stored defaults are Processing and payment `completed`. D1 treats this as paid only for application Status eligibility. | **List** stored values and amount. **Query** keep any reporting conversion explicit. No formal payment or fee controls. |
| IMP03 | `paid_at`, `notes` | **Covered locally.** Overview shows order notes and Payment shows the original payment time. Reporting remains open. | **Detail → Payment / Overview** read-only payment time and notes. **Query** paid-date reporting and export. Keep imports outside formal deadline calculations. |

### Current orders and shared behavior

The six current `aet` tables already serve the new workflows. Preserve their
ownership rules when presenting current and historical records together.

| Area | Current path and difference | Proposed read boundary |
| --- | --- | --- |
| Identity | `aet.aet_core_applications` separates `contact_name` from the evaluee and uses `primary_service`, office and version. The reader suppresses same-ID history for a matching current service. | Keep (origin, kind, ID) on every operation. Resolve same-service precedence before returning any details. Never fall back to history after access denial. |
| Service and deadlines | `aet.aet_service_detail` holds details, quotes, amounts, results and notification state. Formal deadlines use the saved turnaround and handling office. Legacy deadlines use Eastern time. | **List** summary and computed deadline. **Detail** price lines, service details, documents required for release, staff notes and customer message. Keep current quote locks. |
| Education and AI | `aet.aet_education` holds qualifications. `aet.aet_ai_runs` tracks analysis. Current results have input and result versions. A legacy education's `ai_output` has a different lifecycle. | **List** school, degree and count. **Detail** authorized education, analysis and released result separately. Do not copy a historical answer into a current run. |
| Payment | `aet.aet_payments` distinguishes checkout creation, settlement, session, intent, currency and refunds. Current lists already include attempts. | **List** chosen state and amount, plus settlement where needed. **Detail** attempt history, provider references and refunds. Keep Stripe read-only. **Query** any totals use the agreed definition and provider scope. |
| Documents | `aet.aet_documents` supplies file metadata. Current lists already carry file arrays. Historical `files: []` is a placeholder. | **List** authorized document count or readiness only where known. Preserve the supporting-document check for Status. **Detail → Documents** metadata, pagination and user-initiated preview. No per-row Dropbox requests. |
| Activity | `aet_crm.audit` records staff changes separately. The scoped manual payment history reads only payment events. The historical Activity tab requires a full detail response. | **Detail → Activity** permitted action, actor, time and changes. **Detail → Payment** separate manual events only. Never infer a missing action from a legacy text reference. |

### Unified drawer reads

[HistoryDrawer](../components/crm/history-drawer.tsx) opens the historical row
immediately and loads Overview, Education, Service or Payment on first selection.
List shortcuts go directly to the requested tab. The
[staff GET](../app/api/staff-workspace/history/route.ts) and
[read-only function](../scripts/database/crm-history-section.sql) check the
source, kind, ID, current-record precedence, staff office access and row version.
Closing the drawer, changing the record or saving a new version drops cached
sections. Requests for an earlier selection cannot populate the new one.

A temporary read failure keeps the list summary with a retry. Denied access
or a changed record clears the details and offers a workspace refresh.
Imports have no Education tab. Reads never send mail, run AI or create payments.
The [shared drawer](../components/crm/history-drawer.tsx) also displays
read-only Live records through a [section adapter](../lib/crm/live-history.ts).
Current six-table workflows retain their own readers. Historical formal cases
also use the [staff documents endpoint](../app/api/staff-records/%5Bkind%5D/%5Bid%5D/documents/route.ts)
for on-demand listing and preview. AI results and historical Activity remain separate.

| Workflow | Gap or behavior to preserve | Proposed location |
| --- | --- | --- |
| Formal files | The old viewer uses office, full evaluee name and application ID. Upload also passes submission time for Los Angeles archiving. Imports disable Files. | **Documents · covered locally.** Both historical readers use the authorized office, evaluee name and ID. List names, sizes and modification times on demand. Recheck each clicked file in its allowed folder. See [Dropbox rules](dropbox.md#historical-formal-documents-in-crm). |
| Pre-evaluation files | The old viewer uses name and email in Miami. The uploader uses name, ID and creation time. The existing storage helper supports an email fallback. The Miami folder confers no staff access. | **Documents** verify the stored identity, ID folder and any authorized legacy email fallback. Deduplicate by file identity and withhold ambiguous matches. Never probe every folder while scrolling. |
| Search and sort | Current search covers name, email, application ID, service, office/code and education. Old search also recognizes payment reference, formatted amount and date/time. Old headers offer payment ordering. Current UI sorts by name or creation date. | **Query** implement explicit reference, amount and date predicates and deterministic ordering across pages. Match scroll, batch and export semantics. Keep searching non-primary schools after reducing payloads. |
| Paid-date totals | The old Applications summary counts Paid rows with valid `paid_at` in an inclusive browser-local range and sums `due_amount` with null contributing zero. It uses the applications array, including imports. New outstanding statistics measure something else. | **Query** all authorized matching rows, with an explicit reporting zone, start-inclusive and next-day-exclusive bounds. Return count and sum separately from settlement or net-refund reporting. Never combine a parent and its payment as two receipts. |
| Export | Legacy Excel/CSV uses visible accessor columns from the table's current row model. New CSV exports up to 5,000 matching rows across pages, without paid time, reference or explicit legacy origin. | **Query** preserve the broader scope and cap. Propose origin, created time, paid time with zone and payment reference. Keep amount in USD, separate blank and zero, guard spreadsheet formulas and exclude unrestricted notes, AI and file paths. |
| Links and imports | The old workspace supports standalone links, application-prefilled links and single-order entry. New navigation hides Payment Links and directs staff to legacy tools. These are distinct workflows. | **Payment** for a verified case, **separate ledger** for standalone records, **import form** for a new external order. Resolve association and permissions before any write design. |

### Open choices

R1a and R5 are recorded in D9 and D8. R1b now covers read-only previews. The remaining decisions in R2–R4 stay deferred under D10.

- [x] **R1a · Formal documents.** The owner prioritized reading, refreshing and previewing formal supporting files. Keep the existing Liquid Glass drawer and office Dropbox account. See [D9](#decisions).
- [ ] **R1b · Pre-evaluation documents and results.** Verify hosted file previews and historical results after reader rollout. Only use a name and email folder if ownership is unambiguous. Review historical corrections and delivery separately.
- [ ] **R2 · Reconciliation.** Start with the legacy application amount and count, explicitly label the reporting time zone and separate refunds. Decide whether imported `completed` counts in that report and whether to add net settlement totals. D1 alone does not authorize a reporting conversion.
- [ ] **R3 · Payment links.** Decide the supported parents, where formal links belong and who may view standalone payments. Keep the existing provider workflow in place until those rules are agreed.
- [ ] **R4 · Staff convenience.** Review copy email, payment sort, additional export columns and Excel. Preserve seven columns and the mobile card layout.
- [x] **R5 · Deadline eligibility.** The legacy column relied on a date and speed alone. The owner chose Paid-only deadlines in the new CRM. See [D8](#decisions) and the [verification results](archive/crm-parity-2026-12-21.md#list-field-verification).

### Acceptance by workflow

| Order | Check | Acceptance with synthetic data |
| --- | --- | --- |
| 1 | [x] **P0 · List reads and deadlines (local)** · F01–F03, F07, F09–F10, E02, R5 | Exercise the original, timed and batch readers, plus a current order. Compare cutoffs, weekends, preselected and retained dates. Missing speed or payment time must produce no invented date. Verify exact time retention, including T4, and preserve the hosted checks above. |
| 2 | [x] **P0 · Drawer (local)** · F04–F08, F11–F12, E01–E03, PRE01–PRE03, linked PAY02–PAY03, IMP01–IMP03 | Open from each shortcut, switch cases during a slow request, retry failure and reload after an edit. Test different client and evaluee names, Other purpose, two schools with months, shipping and extra copies. Check imports with notes, no fake contact and no deadline. |
| 3a | [x] **Formal Documents (local)** · F01–F03, F12, R1a | [Verified](archive/crm-parity-2026-12-21.md#formal-document-verification) on-demand loading, pagination, deduplication, empty/error states, retry, office denial, revocation, rename and moved files, return from preview and responsive layout. |
| 3b | [ ] **Pre-evaluation files and results (hosted verification)** · E04, PRE01–PRE03, R1b | Test ID and email folders, duplicate files and ambiguous ownership. Check two degrees with distinct results, missing and structured output, Completed lock and no release or email on read. |
| 4 | [ ] **Reconciliation** · F09–F11, IMP02–IMP03, PAY01–PAY04, R2–R4 | Test 21+ rows, a non-primary school, blank and manual IDs, partial and full refunds, multiple attempts, midnight and DST. Compare paid-date count, totals and exported rows by office. Check the export cap, unlinked payments and rejected mismatched parent types. |
| 5 | [ ] **Permissions and performance** · all paths | Test allowed, denied, unassigned and revoked access, same-ID collisions and direct requests. Compare first, second and deep batch size, query time and visible results before and after changes. Confirm no per-row detail or Dropbox calls. Repeat on desktop and mobile. |

[Hosted deadline, drawer and formal document checks](migration-checklist.md#crm-application-history)
remain open. This local pass did not modify the hosted database.

## Remaining workflows

### Formal Evaluation to-do

Deferred under [D10](#decisions). No work is scheduled. The [field audit](#crm-field-audit)
and [acceptance scenarios](#acceptance-by-workflow) preserve the original requirements
and open questions for future review.

- [ ] **Payment summary** — Count paid applications and total their amounts by Paid At range and authorized office across all pages. Decide the time zone, imported-order treatment and refund reporting (R2).
- [ ] **Search** — Find payment references, amounts and dates across all matching applications (F09–F11).
- [ ] **Sort** — Add payment date and payment status ordering with stable pagination (R4).
- [ ] **Export** — Review CSV columns for Paid At, references and order origin. Decide whether Excel is needed (R4).
- [ ] **Activity** — Show authorized historical changes with the staff member, time and changed fields.
- [ ] **Document uploads** — Review staff uploads for historical formal applications separately from the completed read-only preview (F02, F12).
- [ ] **Payment links** — Resolve [application ownership](#payments-and-payment-links) and standalone payment access before creating links (R3).
- [ ] **Import orders** — Review manual entry of an external order and its original payment details (IMP01–IMP03).
- [ ] **Usability and performance** — Revisit mobile list density, staff shortcuts, case navigation and deep-page query performance.

Office reassignment remains excluded under D5. See [R1b](#open-choices) for
pre-evaluation preview verification and the historical write boundary.

### Hosted verification

Keep the [four control checks](migration-checklist.md#crm-application-status-editing)
and [history rollout checks](migration-checklist.md#crm-application-history) open,
including deadlines, drawer access, signed-in Dropbox previews and batch queries.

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
