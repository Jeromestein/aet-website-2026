# CRM migration review · December 21, 2026

**Keep the old CRM available for operations.** The new list matched the
sampled records, but two upcoming deadlines were missing. Staff still need the
old workspace for several tasks, including importing orders and creating
standalone payment links.

Compared [legacy CRM](https://app.americantranslationservice.com/admin/CRM)
and [new CRM](https://www.americantranslationservice.com/admin/CRM) with the
same signed-in administrator. Evidence includes browser checks, read-only
database metadata and aggregates, and a source review against local main
`ce4b2e6` and the legacy checkout. The hosted commit was not independently
identified. No business records, permissions or production configuration
changed. No customer identifiers or documents are included here.

## First priority · deadline alerts

| Historical formal case | Legacy Estimated Completion Date | New Status |
| --- | --- | --- |
| Los Angeles, paid, submitted | December 23, 2026 · 1 day remaining | Submitted · Legacy · Read only |
| Miami, paid, submitted | December 24, 2026 · 2 days remaining | Submitted · Legacy · Read only |

Both searches by full application ID returned one matching case in each CRM.
Both legacy alerts were absent from the new desktop list. The Miami alert was
also absent on its mobile card. The remaining days above are the labels
displayed during the check. Verify calendar behavior around midnight separately.

The database had `aet.crm_history(uuid)` only. Both
`aet.crm_history_with_timing(uuid)` and `aet.crm_history_batch(uuid,jsonb)`
were absent. The [reader](../../lib/application-core/reader.ts) supplies null
timing on the original path. The [list](../../lib/crm/workspace-feed.ts)
therefore cannot compute a historical deadline. The planned
[timing function](../../scripts/database/production-crm-history.sql) and
[batch projection](../../lib/crm/history-projection.ts) include the payment
timestamp and service information needed by the [calculator](../../lib/crm/completion.ts).

An aggregate check found **75** paid historical formal cases with a payment
date, a recognized service speed and a status of Submitted (15) or Processing
(60). Miami accounts for 40, San Francisco 32 and Los Angeles 3. Only two had
payment dates in the last 30 days. These are candidates for review. An old
open status alone does not establish that work is overdue.

## Record sources and sample checks

| Source | Rows | Boston | New York | Miami | San Francisco | Los Angeles | Unassigned |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Legacy formal · `public.fce_applications` | 1,058 | 0 | 0 | 505 | 137 | 414 | 2 |
| Imports · `public.fce_external_orders` | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| Legacy preliminary · `public.aet_core_applications` | 203 | 0 | 0 | 0 | 0 | 0 | 203 |
| Current formal · `aet.aet_core_applications` | 2 | 1 | 0 | 0 | 0 | 1 | 0 |
| Current preliminary · `aet.aet_core_applications` | 2 | 0 | 0 | 0 | 0 | 1 | 1 |

One historical preliminary application also exists in the current table with
the same ID and service. The reader prefers the current record. After that
deduplication the expected all-office, unassigned-inclusive baseline is
**1,265** applications, subject to service-detail joins and staff scope.
This count is derived from the tables. A complete browser or export
reconciliation remains open.

- **Boston and New York.** The new office filter reached the end after one
  Boston case. Its ID was absent in the old list. Boston had no legacy rows
  and one current formal row. New York returned zero on both sites, consistent
  with the source counts. This addresses the administrator's visibility
  question. Restricted staff roles remain untested.
- **Miami.** With All and Newest first, the first 40 Miami IDs in the new list
  matched the first 40 Miami entries in the first 100 legacy rows in sequence. All 40
  were unique. Updated date, case status and payment status matched. A paid,
  submitted case remained in Paid and disappeared in Completed, then returned
  in All. In the Los Angeles check, closing the service drawer retained the search.
- **Pre-evaluation.** Matched the first ten new-list historical IDs against
  legacy application links. Two paid cases showed Processing as In progress.
  Eight submitted cases had blank legacy payment status and displayed Unknown.
  The old Degree Equivalency query limits its result to 100 rows. It cannot
  serve as a complete count of the 203 historical preliminary applications.

## Workflow differences

| Staff task | Old workspace | New workspace and verification boundary |
| --- | --- | --- |
| Work a historical case | Inline office, status, amount, payment status and paid-date actions | Historical records are read-only by design. The sampled drawers exposed Overview, Education, Service and Payment. |
| Review historical files and AI results | Files and AI Output controls on Degree Equivalency | The sampled paid preliminary record showed only service and purpose under Service. The [drawer](../../components/crm/live-case-drawer.tsx) skips detail fetching for preloaded history rows. Documents, Activity and AI output depend on extra detail. File existence was not checked. |
| Import existing orders | Import Orders page | More → Import orders explicitly directs staff to the previous workspace. Its New application link opens intake. |
| Manage payments | Standalone link creation and a Payment Links table with payment IDs, dates, notes and source | Payment is accessible per case. The standalone list is hidden from navigation by design. The old creation workflow still needs coverage. |
| Reconcile paid cases | Date-range totals, Excel and CSV controls | No equivalent date-range summary or Excel action was visible. The current CSV implementation has eleven columns and omits paid date and payment ID. No exports were downloaded. |
| Find an application | Column search including payment IDs, sortable payment fields and 100-row pages | Office filters, name or creation-date sorting, rolling batches and search by application ID. Payment ID is absent from the new [search predicate](../../lib/crm/workspace-feed.ts). |
| Use staff tools | GPA Calculator and Degree Equivalency AI Tester | GPA, Test and Email Templates links were visible. Test opens the Preview CRM. No equivalent standalone AI tester was visible. Individual tools were not run. |

The [design guide](../design/business-ui.md#crm-workspace) intentionally hides
some navigation. The [staff policy](../staff-auth.md) assigns password
assistance to administrators. Keep these decisions separate from accidental
regressions. At 390 px the expanded search sat above the filters. At 557 px
the inline input measured 46 px with text and clear controls present, making
long IDs difficult to review. At 1,440 px the new seven-column list fit in
the workspace. The legacy 17-column table measured 2,200 px in the narrow
window and needed horizontal scrolling.

## Timing sample

Five alternating runs per task in the same 557 × 854 in-app browser session.
The timer stopped when the specified ID was rendered, even if the user would
have to scroll to see the row. Each search was checked separately for a
single match. Times in milliseconds include automation and browser scheduling. Runs used
existing sessions and normal caches. Tab focus, cache state and network latency
were uncontrolled. This is a directional comparison, with no server timing or
cold-load measurements.

| Task | Old runs | New runs | Old median | New median |
| --- | --- | --- | ---: | ---: |
| Reload to the same first case appearing | 4282, 4410, 2551, 7418, 4493 | 6724, 2158, 2830, 6462, 2524 | 4410 | 2830 |
| Replace a search with a different full ID and wait for that case | 1268, 1370, 1288, 1391, 1299 | 1357, 1252, 1254, 1258, 1263 | 1299 | 1258 |

The reload median improved by about 36%, but the new site was slower on two
of five runs. The 41 ms search difference is too small for a firm conclusion.
Each site found the same five queries individually. The legacy table filters
loaded data locally. The new [results hook](../../components/crm/use-workspace-results.ts)
waits 180 ms before requesting the server, including on initial load and filter
changes. The old and new input and rendering costs are therefore different.

The browser successfully crossed the 20-row boundary. The database still
uses the original staff-scoped history function before the outer limit. None
of the three proposed chronological expression indexes was present. The
education and payment tables had single-column application indexes, which
differ from the [proposed composite indexes](../../scripts/database/crm-feed-indexes.sql).
Check actual plans before deciding which indexes to add.

## Acceptance plan

1. **Restore deadline visibility first.** Validate the timing projection in
   isolation, retain the existing function signature and verify permissions.
   After an approved rollout, compare paid historical and current cases on
   desktop and mobile. Include completed, cancelled, missing-speed and
   office-time-zone controls. Until then, check due dates in the old CRM.
2. **Measure the list query separately.** Compare first, second and deep
   batches using the same scoped data and sort. Check rows read and execution
   time before and after the batch function and candidate indexes. Verify
   no gaps or duplicates at equal timestamps, office changes, rapid searches
   and the final short batch. Compare ordered IDs with a full reference query.
   Measure exact-ID lookup separately and test limiting debounce to typing.
3. **Close operational gaps.** Decide which legacy actions must move, which
   retain a documented route to the old site and which can retire. Prioritize
   active-case handling, files, payment reconciliation and imports. Validate
   restricted offices and unassigned access across list, detail, export and
   file access. Compare exported totals by paid date and office.
4. **Verify writes separately.** In an isolated test environment with
   synthetic data and controlled notifications, exercise edits, imports,
   quote changes, payment links, uploads, recovery and report delivery.
   Recheck each result in the staff and customer views. Use repeated
   foreground desktop and mobile runs for medians and tail latency before
   setting release thresholds.

Local check: `pnpm exec vitest run tests/crm-*.test.ts` passed 66 tests in
11 files. This review did not exercise live writes, payment actions, message
delivery, file access, a second staff account or production query plans.

## Status verification

Local changes on shared main at `010f2e0`, using the existing development
server on port 3021. This section records follow-up work after the comparison.

- The signed-in local CRM exposed a menu for eligible cases. The live history
  preview explained its read-only mode and disabled the final action. An
  unauthenticated same-origin request returned 401. No hosted writes, grants,
  deployments, real checkout changes or messages were made.
- The in-app browser and supplemental Playwright runs exercised the workspace
  with temporary synthetic feed and save responses at 1440 × 900 and 390 × 844.
  Both layouts showed the eligible actions in the list and Overview, confirmed
  Submitted → In progress → Completed, and removed the terminal action.
  Back and Escape kept the previous status. Keyboard dismissal returned focus.
  A simulated 503 allowed retry. Search remained intact and a separate
  cancellation retained the desktop scroll offset at 975 px. The temporary
  fixture page was removed. Browser saves used simulated responses.
- `pnpm typecheck` passed. With `APPLICATION_CORE_TEST_PG_BIN` set to the
  PostgreSQL 15 binary directory, `pnpm exec vitest run tests/crm-*.test.ts
  tests/evaluation-workflow.test.ts tests/application-core-formal.test.ts`
  passed 124 tests in 15 files. Disposable databases tested persistence
  independently of the UI. The legacy suite exercised S1–S4, competing
  submissions, inactive staff, office and unassigned scope, stale state,
  same-ID isolation, shadowed history and rollback on audit failure.
  A six-table fixture exercised unpaid cancellation, paid cancellation
  rejection, document checks, synchronized processing in both current tables,
  customer readback and rejection of completion without report release.
- Legacy imports default to `completed` in the old Drizzle payment column
  and require a paid date. Status alone treats that value as settled for imports.
  The old payment value is preserved. Confirm this interpretation in hosted
  acceptance. Hosted performance and the full HTTP-to-database flow remain
  unverified. See [release tasks](../migration-checklist.md#crm-application-status-editing).

## Due Amount verification

- Local shared checkout after Status commit `373839a`, with the existing
  development server on port 3021. The in-app browser and supplemental
  Playwright checks used the real CRM components with a temporary synthetic
  feed and simulated save responses. The temporary route was removed.
- At 1440 × 900 and 390 × 844, the Payment shortcut opened the editor, a
  $100.00 → $95.50 change appeared in the drawer and list, and a paid
  submission had no edit control. Escape from Clear retained the draft and
  restored focus. Zero and Clear displayed $0.00 and N/A respectively.
  The read-only preview disabled confirmation. A simulated 503 allowed
  retry. A simulated delivery failure left the saved amount visible.
  A current evaluation required an explanation and rejected zero before
  accepting a $165.00 → $125.00 adjustment.
- `pnpm typecheck` passed. With `APPLICATION_CORE_TEST_PG_BIN` pointing to
  PostgreSQL 15, `pnpm exec vitest run tests/crm-*.test.ts
  tests/evaluation-workflow.test.ts tests/application-core-formal.test.ts
  tests/formal-email.test.ts` passed 156 tests in 17 files.
  The legacy fee route ran against disposable PostgreSQL with simulated staff
  and an intercepted email transport. Coverage included A1–A5, row locking,
  same-ID isolation, office access, stale versions, rollback, delivery failure
  and the rendered fee and Status link. No real orders, hosted database
  changes, payment links, external messages or deployments were involved.
- [A6](../crm-parity-checklist.md#2-due-amount) remains open for controlled
  hosted verification after the owner applies the database functions.

## Paid At verification

- Local shared checkout based on `610d71e`, port 3021. The in-app browser
  and supplemental Playwright checks exercised the CRM with synthetic
  applications and simulated network responses. Desktop (1440 × 900) and
  mobile (390 × 844) showed the saved time, date and time wheels, confirmation
  and readback. Widths of 320, 375 and 430 px also exercised the mobile layout.
  The full-screen drawer hides the list dock to keep the glass search control
  from overlapping Save. Closing the drawer restored the dock.
- A Pending edit retained the status and fee. An Expired case accepted a date,
  then returned to N/A after Clear. Cancel and Escape retained the original
  date. The preview disabled saving. A simulated 503 allowed retry and a stale
  save required refresh. Stripe displayed the settlement time separately from
  creation time, with no edit action. The temporary test page was removed.
- The Los Angeles spring gap rejected 02:30 on March 8. For 01:30 on November 1
  the picker offered both offsets. Selecting UTC−08:00 showed PST in the
  confirmation. Unit tests also covered Eastern time and local midnight.
- `pnpm typecheck` passed. With `APPLICATION_CORE_TEST_PG_BIN` set to the local
  PostgreSQL 15 binary directory, `pnpm exec vitest run tests/crm-*.test.ts
  tests/evaluation-workflow.test.ts tests/application-core-formal.test.ts
  tests/formal-email.test.ts tests/preeval-production.test.ts` passed 205 tests
  in 19 files. Disposable databases covered both history readers, concurrent
  submissions, previous timestamps with microseconds, staff scope, shadowed
  records, audit rollback, deadlines and locking after simulated settlement.
  Provider callbacks used test doubles. No real orders, Stripe transactions,
  customer messages, hosted database changes or deployments were involved.
- [T4](../crm-parity-checklist.md#3-paid-at) was subsequently verified below.
  T5 remains open for controlled hosted acceptance.

## Payment Status verification

- The shared checkout on `main` after `97f2610` used the existing server on
  port 3021. The in-app browser and the Playwright CLI exercised the CRM
  components with a temporary synthetic feed, in-memory payment responses
  and simulated errors. The test page was removed. Screenshots were saved
  locally as `output/playwright/crm-payment-{desktop,mobile}*.png`.
- At 1440 × 900 and 390 × 844, a Zelle payment kept the selected time,
  locked the fee and date and enabled processing. Recording the refund
  cleared the amount to N/A and left two distinct events on drawer reopen.
  The application disappeared from the Paid filter. An Expired PayPal case
  with no time showed the confirmation-time rule and a timestamp after save.
  The shared Status trigger restored the label and focus after Escape.
  The confirmation also fit 320, 375 and 430 px widths.
- Back preserved the payment. The menu was unavailable during amount or
  date editing. Preview disabled saving, a simulated 503 allowed retry and
  a 409 blocked resubmission. Completed and Cancelled paid cases, Failed,
  Refunded and current Stripe cases had no manual action.
- `pnpm typecheck` passed. The Paid At suite command above passed **222 tests
  in 20 files**. The real route handlers ran separately against disposable
  PostgreSQL 15 with synthetic staff. Tests covered P1–P4, T4, V1, mixed fee
  and payment races, duplicate submissions, original references, null and
  microsecond timestamps, office permissions, same-ID precedence, history
  read access and rollback on audit failure. No hosted database, real order,
  payment provider, email transport or deployment was used for these changes.
- [P5 and the shared hosted checks](../crm-parity-checklist.md#4-payment-status)
  remain open. Pre-existing free-text payment IDs were left as found.
  Only new manual actions produce structured history.

## Field audit evidence

**December 21, 2026.** Reviewed `aet-app` at `af97e29` and the staff CRM
in `aet-website-2026` through `a94281f`, including Payment Status
`940e850`. The customer Status page has a separate reader. Its own legacy
detail support does not populate the staff drawer. See the
[field matrix and proposed checks](../crm-parity-checklist.md#crm-field-audit).

### Read-only checks

- Matched the column names in the six `pgTable` declarations in
  `aet-app/drizzle/schema.ts` against the corresponding `public` tables in
  `information_schema.columns`. The sets matched for all six. The 78
  table/column pairs cover formal applications (32), formal education (7),
  imports (13), preliminary applications (10), preliminary education (8)
  and payments (8). Stored values were outside this check.
- Checked the corresponding current tables under `aet` and the
  `aet_crm.audit` column list. Reviewed function signatures, imported defaults
  and foreign keys via database metadata only. No application rows, customer
  files, provider requests or messages were involved.
- Of the three staff history readers checked, only `aet.crm_history(uuid)`
  was present. It returns 18 columns, including service and JSON arrays,
  without the timing field. The timed and batch signatures and the six
  scoped functions for the four editing controls were absent at this check.
  The hosted application revision was not verified in this audit.
- The import defaults are `status = processing` and `payment_status = completed`.
  Neither is a stored `paid` flag. The validated foreign key on
  `public.aet_core_payments.application_id` references
  `public.aet_core_applications.id`. Formal-only and imported IDs do not
  satisfy that foreign key. No link creation or production writes were tested.

### Legacy code inspected

Paths below are relative to `aet-app/src/app/(frontend)/(aet-app)/`.
The legacy admin entry at `src/app/(payload)/admin/CRM/page.tsx` mounts
Applications, Payments and Degree Equivalency as separate tables.

| Checklist references | Source and finding |
| --- | --- |
| F01–F13, IMP01–IMP03 | `utils/actions.tsx` 279–389 loads formal applications and educations, then maps imports with synthetic defaults. `components/FCEApplicationForm/types.ts` 128–201 distinguishes client name, evaluee, service, payment and education fields. |
| F01–F12, E01–E03 | `components/ApplicationsTable/columns.tsx` 82–995, `EducationDetailsDialog.tsx` 31–49 and `ServicesDetailsDialog.tsx` 18–43. `components/StatusCheck/SelectedServicesCard.tsx` handles saved quotes, speeds, extra degrees, delivery and quantities. |
| F07, F10, R5 | `components/ApplicationsTable/columns.tsx` 648–692 and `components/FCEApplicationForm/utils.ts` 70 onward use a supplied payment time. The [local calculator](../../lib/crm/completion.ts) also checks application status, payment time and turnaround without requiring a Paid flag for historical formal records. |
| F09–F11, IMP02–IMP03 | `components/ApplicationsTable/DueAmountSummary.tsx` 17–81 uses the applications array. `hooks/useTableSearch.ts` checks date/time, fee and payment reference. `index.tsx` 149–210 uses visible accessor columns and the paginated row model for Excel and CSV. |
| E04, PRE01–PRE04 | `utils/actions.tsx` 515–556 caps the old preliminary list at 100 and merges the first payment without an explicit payment order. `components/DegreeEquivalencyTable/columns.tsx` 110–464 reads the first education result. `hooks/useAiOutputChange.ts` 26–98 rechecks Completed and writes by education ID. `hooks/useStatusChange.ts` 44–199 queries a single payment and attempts completion email. Validate both parent and education when designing corrections. |
| F02, F12, PRE02 | `components/ApplicationsTable/FilesDialog.tsx` 17–53 and `components/DegreeEquivalencyTable/DegreeEquivalencyFilesDialog.tsx` 20–62 pass different folder keys. `components/Dropbox/Viewer.tsx`, `FileList.tsx`, `Uploader.tsx`, `api/dropbox/viewFilesListFolder/route.tsx` and `api/dropbox/upload/route.tsx` distinguish preview links, listing, uploads and archive paths. |
| PAY01–PAY04 | `utils/actions.tsx` 451–476 and `components/PaymentsTable/columns.tsx` 32–193 read payment records directly. `components/ApplicationsTable/PaymentLinkDialog.tsx` 38–55 and `components/Stripe/PaymentLinkCreator.tsx` 39–57 pass amounts and IDs through `utils/stripe/actions.tsx` 76–107. `api/stripe/create-payment-link/route.ts` 62–105 creates a single-use link before saving its ID. `api/stripe/webhook/route.ts` 37–61 writes the payment intent and paid time. |
| IMP01–IMP03 | `components/OrderImportForm/index.tsx` 41–55 and `schema.ts` define the single-order insert and historic office options. The new workflow must check staff scope independently. |

### New code inspected

| Path | Why it matters |
| --- | --- |
| [Staff workspace](../../app/api/staff-workspace/route.ts) and [reader selection](../../lib/application-core/reader.ts) | Production merges current and historical records. The separate Live mode, current Preview and old Production fallback can return different data. Only the fallback explicitly marks timing unavailable. |
| [Timed reader](../../scripts/database/production-crm-history.sql), [batch reader](../../scripts/database/crm-history-batch.ts) and [shared projection](../../lib/crm/history-projection.ts) | Both upgraded paths must stay consistent with the non-scroll reader. Formal timing is server input, imported paid time is dropped, and legacy education summaries already contain both year and month. |
| [Scroll batches](../../lib/crm/workspace-feed.ts), [snapshot and export](../../lib/crm/workspace-server.ts), [CSV fields](../../lib/crm/contracts.ts) and [row display](../../components/crm/application-records.tsx) | Compare query predicates before changing summary payloads. The UI uses the first education, while search and CSV can use more than one. |
| [Workspace selection](../../components/crm/workspace.tsx), [legacy drawer](../../components/crm/live-case-drawer.tsx), [Live details](../../lib/crm/live-server.ts) and [Live gate](../../lib/crm/live-db.ts) | A preloaded unified record skips the Live detail fetch. Local Live access and the customer lookup cannot stand in for a Production staff detail endpoint. |
| [Staff documents](../../lib/crm/documents-server.ts), [document identity](../../lib/dropbox/application.ts) and [storage paths](../../lib/dropbox/paths.ts) | The existing staff listing disables uploads. Validate original roots and stored identities separately from the current upload path. An empty projected files array does not establish folder contents. |
| [Current formal store](../../lib/application-core/formal-store.ts), [case drawer](../../components/crm/case-drawer.tsx), [deadline calculator](../../lib/crm/completion.ts) and [manual payment history](../../scripts/database/crm-payment-status.sql) | Current quote, document release, provider payment and staff audit flows each have independent fields and permissions. Preserve those distinctions. |

## List field verification

The first P0 covers formal applications in the unified staff list. The owner
approved [D8](../crm-parity-checklist.md#decisions) after the field audit
(`c921781`). It supersedes the earlier T1 expectation for a Pending date.
The [staff projection](../../lib/crm/workspace-timing.ts) applies this rule
without changing the customer Status calculator.

| Local source | Observed result |
| --- | --- |
| Original 18-column history function | The same ten authorized formal cases loaded. The list omitted `paid_at` and returned no countdown. A known null from an upgraded reader remains distinct from an unavailable field. |
| Timed, batch and restricted Live | The timed and batch lists agreed on identity, office, dates, service, mail indicator, education, status, amount and timing. An active Los Angeles historical case paid on Friday, December 18 at 13:00:01 Eastern with three business days was due Wednesday, December 23. The original six fractional digits survived. The Live projection also suppressed non-Paid deadlines. |
| Current formal | A simulated Stripe checkout had no settlement or countdown before confirmation. After the simulated callback, scroll and snapshot agreed on the payment time and saved turnaround. Partial and full refund fixtures retained settlement without a countdown. |
| Edits | A Pending or Expired preset alone produced no countdown. Confirming the payment used the original preset. A CRM refund removed the estimate and retained the instant. Missing time, missing speed, Completed and Cancelled produced no estimate. |

The [database rehearsal](../../tests/preeval-production.test.ts) used a disposable
PostgreSQL 15 cluster and synthetic accounts and orders. Historical timing
excluded an unrelated service note. Raw timing, turnaround and cursor keys
did not reach list rows. Scroll still returns up to 20 records without
per-row detail calls. The existing multi-page and indexed seek checks passed.
No claim about hosted latency follows from these checks.

The existing local server on port 3021 rendered the real CRM workspace
with the ten-row test response. The in-app browser verified the desktop
table at 1440 × 900 and cards at 390 × 844, including opening Payment from
a Paid case and a Pending case. Playwright checked the same layouts plus
320, 375 and 430 px widths without horizontal page or payment control overflow.
The temporary preview and fixture were removed. No hosted database changes,
real payment requests or mail delivery were involved.

Type checking and 259 tests across 24 suites passed. The
[hosted checks](../migration-checklist.md#crm-application-history) still require
the scoped timing function and subsequent batch verification.

## Drawer field verification

The second P0 covers [workflow 2](../crm-parity-checklist.md#acceptance-by-workflow).
The comparison used the [legacy sources](#field-audit-evidence) in `aet-app`,
especially the formal, import and pre-evaluation reads in `utils/actions.tsx`,
the Applications table shortcuts, the education and service dialogs and
`StatusCheck/SelectedServicesCard.tsx`. The list continues to supply the
header. Selecting a section adds one scoped read on a cache miss.

| Section | Synthetic result |
| --- | --- |
| Overview | Kept the client organization distinct from the evaluee. Displayed email, phone, fax, both address lines and a submitted time distinct from creation. An import showed its notes and no invented contact or Status URL. |
| Education | Two schools retained separate IDs, countries, degrees and month/year ranges. An unrelated pre-evaluation with the same application ID returned only its own school. Imports had no Education tab. |
| Service | Other retained the full notes. Five business days, another degree, domestic shipping, a paper report and two extra copies appeared with the stored $347 amount. A later saved zero stayed $0.00. |
| Payment | Displayed the original formal reference, both associated pre-evaluation attempts and the imported payment time. No order gained additional payment actions. |

The [integration tests](../../tests/crm-history-section-postgres.test.ts) used a
disposable PostgreSQL 15 cluster over a local socket, synthetic records and
a stub staff session. The real [GET handler](../../app/api/staff-workspace/history/route.ts)
ran with the runtime role against the [section function](../../scripts/database/crm-history-section.sql).
The checks covered staff and unassigned grants, revocation, actual office,
same-ID collisions across kinds, same-service precedence, stale versions,
unexpected fields and missing function. The role had no direct table read.
Neither private quote data nor education AI output reached these sections.

The in-app browser exercised the real workspace with simulated responses from
those fixtures on port 3021 at 1440 × 900 and 390 × 844. Playwright checked
direct tab entry, reuse, a failed read and retry, a slow response after a
case switch, loss of access and invalidation after a simulated amount edit.
Across 320, 375, 390, 430 and 1440 px widths the four sections had no
horizontal overflow and the tab rail stayed in place. The temporary preview
and fixture were removed.

`pnpm typecheck` and 288 tests across 25 suites passed. No hosted database,
real orders, payment provider, mail or file storage were used for this pass.
Hosted installation and acceptance remain on the
[migration checklist](../migration-checklist.md#crm-application-history).

## Formal document verification

The owner selected historical formal Evaluation files first. Pre-evaluation
files and AI Output remain deferred. Both historical drawers reuse
[CaseDocuments](../../components/crm/documents.tsx), the current
[supporting file row and return handler](../../components/crm/supporting-document-row.tsx)
and the [legacy Dropbox folder rules](../dropbox.md#historical-formal-documents-in-crm).
The [section reader](../../scripts/database/crm-history-section.sql) supplies
the server-only identity for the unified drawer. The generic history JSON
endpoint continues to reject requests for raw document identity.

- Disposable PostgreSQL 15, a synthetic staff session and simulated Dropbox
  exercised the real [route and SQL](../../tests/crm-history-section-postgres.test.ts).
  One folder page required one list call and zero per-file lookups. The click
  used a single metadata request and returned a no-store redirect to the
  encoded, renamed file. Moving the file, changing its ID, replaying the
  preview under another staff account or revoking access prevented preview.
- Missing folders returned an empty page. Missing office, stale version,
  unavailable reader, current-order precedence and provider failure were
  checked separately. No application or document index writes were needed.
- The in-app browser checked the real CRM workspace with simulated responses
  at 1440 × 900 and 390 × 844, plus a narrow 320 px check. Playwright
  exercised both history and Live formal views. It checked first load, tab
  reuse, manual refresh, paging with duplicate IDs, cancellation, denial,
  empty and retry states. Desktop and mobile clicks opened local stand-ins
  for the preview in a new tab. Simulated visibility changes refreshed the
  list once after return. No horizontal overflow at 320, 375, 390, 430 or
  1440 px. The temporary page and fixture were removed.
- `pnpm typecheck`, `node scripts/check-dropbox.cjs` and 309 tests in
  27 suites passed. No hosted database, live order or Dropbox account was
  used. Actual Dropbox file rendering remains a [hosted check](../migration-checklist.md#crm-application-history).
