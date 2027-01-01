# AET Release Checklist

Updated December 31, 2026. The first release is **pre-evaluation and credential
evaluation together, through the unified `/application` entry**.
Develop primarily on `main`, with local or configured Preview testing.
Merging code does not activate new application workflows in Production.
The owner accepts the existing mobile checks for this release. Refunds are manual
in Stripe Dashboard; no refund feature development is planned.
Checked items mean the stated scope passed, not that Production is enabled.
Old Production tables and their data must remain long-term, with no scheduled
delete date. New-system launch or old-app shutdown does not authorize deletion;
any later destructive cleanup requires a separate explicit owner decision.

Read [status](status.md) for current capability and [database architecture](database-architecture.md)
for the six-table model. The [previous detailed checklist](archive/migration-checklist-2026-11-11-before-lean-launch.md)
preserves migration history and acceptance evidence.

## Application checkout pricing

- [x] Verify one processing fee locally for both application types, including
  office-adjusted quotes. New online pre-evaluations total USD 19.88.
  Earlier orders retain their saved totals, including USD 18.85.
- [x] Verify the [pre-evaluation fee breakdown](archive/preeval-preview-2026-12-22.md)
  and matching USD 19.88 Stripe Sandbox total on Preview.
- [ ] Verify the formal evaluation fee breakdown and matching Stripe total on Preview before rollout.

## Pre-evaluation readiness and results

- [x] Verify the shared Status layout with synthetic pre-evaluations on desktop
  and mobile. Check the document choice, assessment progress, staff review,
  document request, payment prompt, released result and formal application links.
- [x] Check title case and both Liquid Glass links on a historical result at
  desktop and phone widths, including long Spanish action labels.
- [x] Block Checkout creation and reuse until the current assessment is ready.
  Verify link expiry and a payment settling during a supplemental upload locally.
- [x] Keep the last paid release visible during supplemental uploads, abandoned
  attempts and failed analysis. Verify replacement on publication and removal on refunds.
- [x] Route insufficient or undetermined assessments to staff review without
  requesting payment, publishing a result or queuing a new result email.
- [x] Show the active CRM request on Status with its original line breaks and a
  link to Documents. Verify that internal notes and superseded requests stay private.
- [x] Verify [two document-based assessments on Preview](archive/preeval-preview-2026-12-22.md)
  through payment, release, repeat lookup and controlled email delivery.
- [x] [Compare GPT-6.1 Sol, GPT-6.2 Sol and GPT-6.3 Astra](archive/preeval-models-2026-12-22.md)
  on the same two redacted samples, including timing, cost and title consistency.
- [ ] Test early checkout, supplemental uploads, inconclusive assessments and
  CRM requests on Preview with controlled delivery and Stripe test payments.
  Refresh the [local CRM Live reader](../scripts/database/crm-local-current.sql)
  during owner rollout to mirror the review flag and previous release.

## CRM application status editing

- [x] Compare the four controls with the legacy Applications table and its save handlers. Office reassignment is excluded.
- [x] Record the approved [interaction plan and delivery order](crm-parity-checklist.md#delivery-order-and-interaction).
- [x] Verify Status on desktop and mobile with synthetic records. Test legacy transitions, scope, concurrency and current formal workflow protections on isolated PostgreSQL. See [Status verification](archive/crm-parity-2026-12-21.md#status-verification).
- [ ] Owner rollout for Status. Verify the audit schema and staff roles, review and install the [scoped function](../scripts/database/crm-application-status.sql), deploy the CRM and check S5 with designated test cases. Keep the live reader read-only.
- [x] Verify Due Amount on desktop and mobile with synthetic records, disposable PostgreSQL and intercepted email. See [Due Amount verification](archive/crm-parity-2026-12-21.md#due-amount-verification).
- [x] Unify Confirm Quote in both CRM drawers. Verify range-only, translation, customized and combined quotes locally on desktop and mobile, including fee limits and saved values.
- [x] Share the report PDF picker across both formal CRM drawers. Check desktop and mobile selection, replacement, removal and retry with simulated uploads.
- [x] Share the CRM Service status and notes forms. Verify independent drafts on desktop and mobile, notification hints, read-only records, note limits and staff-only access with synthetic data.
- [x] Move legacy Payment rules and audit writes into TypeScript. Verify scoped views, staged grants, connection reuse, stale writes and rollback on disposable PostgreSQL.
- [x] Verify [isolated CRM Payment on Preview](archive/crm-payment-preview-2026-12-21.md) with synthetic Boston and Miami records. Keep Production checks separate.
- [x] Deploy Payment and enable the [private view grants](crm-payment-access.md) for all three controls. Verify [Production access](archive/crm-payment-production-2026-12-21.md) without changing orders.
- [ ] Run Due Amount [A6](crm-parity-checklist.md#2-due-amount) with designated records and controlled recipients.
- [x] Verify legacy Paid At editing and current Stripe read-only dates with synthetic records and disposable PostgreSQL. See [Paid At verification](archive/crm-parity-2026-12-21.md#paid-at-verification).
- [ ] Verify a Paid At edit on a designated record under [T5](crm-parity-checklist.md#3-paid-at).
- [x] Record [D1–D7](crm-parity-checklist.md#decisions). Verify Payment Status, separate receipt and refund history, original references, T4 and the Stripe read-only boundary. See [Payment Status verification](archive/crm-parity-2026-12-21.md#payment-status-verification).
- [x] Check local CRM Stripe verification with synthetic formal and pre-evaluation cases. Hide empty Payment Activity, preserve staff history and restrict verification to the tech account and pending Stripe sessions. Verify desktop and mobile visibility and server authorization.
- [x] Apply the Preview portion of the [CRM payment link setup](../scripts/database/crm-payment-links.sql). Verify [Boston standalone and Miami application-linked Stripe payments](archive/crm-payment-links-preview-2026-12-30.md), signed callbacks for both merchants and reopening paid links.
- [ ] Recheck **Payment received** on a paid application link after the next Preview deployment. Test expired links and duplicate opens before payment. Apply the Production setup as owner before rollout and verify historical checkout separately under its existing production controls.
- [ ] Verify **Mark as paid** on designated current and historical formal orders after rollout. Refresh the [local Live reader](../scripts/database/crm-local-current.sql) to include manual receipts. Check staff-only notes, Payment ID, customer status and receipt delivery.
- [ ] Check Payment Status [P5](crm-parity-checklist.md#4-payment-status) on designated records. Actual refunds stay with the payment provider.
- [ ] Complete [shared hosted checks V2b and V3b](crm-parity-checklist.md#shared-acceptance-checks) for the four controls.

## Public GPA calculator pilot

- [x] Verify the English, Chinese and Spanish upload page locally on desktop
  and mobile. Check PDF, JPEG, PNG and XLSX uploads, drag and drop, removal,
  invalid files, duplicate selection and retry after a network interruption.
  Keep Production closed independently of the application release.
- [x] Exercise OpenAI extraction locally with synthetic PDF, JPEG, PNG and
  XLSX files. Verify desktop and mobile editing, source grading legends,
  missing credits, file removal, combined totals and AET GPA recalculation.
- [x] Check the missing-course warning and confirmation on desktop and mobile.
  Verify in all three languages that confirming each incomplete file includes
  valid flagged courses in the estimate. Check keyboard navigation, optional
  row confirmation, and correction of missing credits using simulated results.
- [x] Verify the original three-call limit per file, early exit, cancellation and fallback
  after a failed review. Check one-pass and two-pass synthetic PDF uploads
  locally and recover an intentionally omitted course with a live review.
- [x] Compare automatic GPA agreement, coverage, latency and API cost on
  [19 single-program transcripts](archive/gpa-benchmark-2026-12-23.md).
- [x] Validate a file-specific printed grading key and the offline review
  calculator using [synthetic cases and grade subtotals](archive/gpa-review-2026-12-24.md).
- [x] Connect public reference lookup and the evaluator within the original three-call
  limit. Verify source links and editable results on desktop and mobile and
  [compare the same 19 inputs](archive/gpa-research-benchmark-2026-12-24.md).
- [x] Check scoped AET comparisons before public research. Verify local citations,
  manual credit edits and [redacted benchmark coverage](archive/gpa-knowledge-benchmark-2026-12-24.md).
- [x] Compare [reviewed academic headers with course-only inputs](archive/gpa-context-benchmark-2026-12-24.md)
  on all 19 cases, preserving the grade references and original course images.
- [x] Compare [diploma excerpts against the academic baseline](archive/gpa-diploma-benchmark-2026-12-24.md)
  on 17 eligible programs and report two unchanged inputs separately.
- [x] Verify scoped program aliases, missing curriculum weights and review
  safeguards on the [same 19 group B transcripts](archive/gpa-optimized-benchmark-2026-12-24.md).
- [x] Check [transfer credits, workload and pending rotations](archive/gpa-workload-benchmark-2026-12-24.md)
  against group B and test manual grade corrections on the course sheet.
- [x] Require evidence for reported Carnegie units or US semester credits.
  Verify manual correction and block mixed-unit files. Compare grade credits
  and quality points on [both scales](archive/gpa-audit-benchmark-2026-12-24.md).
- [x] Separate GPA from US credit conversion. Verify the two-call cap,
  original credits, consistent hours and opt-in equal weighting on desktop
  and mobile. [Compare automatic and optional coverage on group B](archive/gpa-simple-benchmark-2026-12-24.md).
- [x] Verify [grading table recommendations and batch confirmation](archive/gpa-scale-benchmark-2026-12-24.md)
  across the three locales. Compare automatic results, confirmation and
  optional equal weighting on all 19 group B transcripts.
- [ ] Trace the intermittent one-credit A/B difference in 16-2 against
  verified course rows. Verify the original denominator, cohort comparison
  and Carnegie unit basis for 11-1 before making a formal credit claim.
- [ ] Measure course-level recall and manual corrections against verified
  course rows. The current benchmark provides aggregate grades and credits.
- [x] Verify that one estimated percentage bar replaces the GPA upload button,
  advances across files and review rounds, and reaches 100% only after all
  files return results. Check narrow screens, reduced motion, partial-batch
  retries and the transition from flagged courses to a calculated GPA.
- [x] Verify the AET grading accordion in all three languages on desktop and
  mobile. Check keyboard controls, grade points, credit rules and column dividers.

## CRM application history

- [x] Move GPA Calculator to `/admin/gpa-calculator`. Verify same-tab sidebar
  navigation, the legacy URL, inline calculation and clearing the input on
  desktop and mobile. Compare the 14-row GPA Summary and clipboard output
  with the original three-credit B+ example.
- [x] Verify editable GPA points, automatic recalculation, invalid inputs and
  restoring the default scale on desktop and mobile.
- [x] Separate All Applications, Credential Evaluation and Pre-Evaluation in both
  navigation layouts. Restrict CRM Test to the tech account on the page and APIs.
- [x] Verify the shared CRM list on the workspace gradient locally. Check
  sticky column alignment, rounded row and shortcut highlights, keyboard
  focus and spacing between mobile records.
- [ ] Reconcile local Test reads with the current Preview schema and verify that
  the authorized account can load the list without falling back to Live.
- [x] Compare the 78 legacy table fields with the unified staff CRM. See the [field audit](crm-parity-checklist.md#crm-field-audit) and [source evidence](archive/crm-parity-2026-12-21.md#field-audit-evidence).
- [x] Verify [P0 formal list fields and paid-only deadlines](archive/crm-parity-2026-12-21.md#list-field-verification) locally across original, timed, batch and current readers.
- [x] Verify [P0 on-demand drawer sections](archive/crm-parity-2026-12-21.md#drawer-field-verification) locally for formal, pre-evaluation and imported records.
- [x] Unify the historical detail drawer across the section reader and read-only live preview. Verify the local Payment layout on desktop and mobile.
- [x] Align the five application tabs across current and historical records. Check desktop and mobile layouts locally, including sample Test and pre-evaluation records, activity history and the information request shortcut.
- [x] Verify the floating CRM filter bar, separate search and inline drawer tabs
  in the signed-in local CRM on desktop and mobile. Check keyboard selection
  and filter reset when changing lists. Verify the standalone CRM sample's
  four status filters and counts after switching to GlassTabs.
- [x] Check [formal Documents and Dropbox preview](archive/crm-parity-2026-12-21.md#formal-document-verification) locally with synthetic records and simulated storage. [Trailing-space tests](../tests/legacy-formal-dropbox.test.ts) cover CRM previews, Status lists and uploads, and Los Angeles archive copies.
- [x] Verify the five Pre-Evaluation tabs on desktop and phone with current and historical samples. Check saved results, editor access and file timestamps, plus read-only file links on a real local Live historical case.
- [ ] Verify signed-in pre-evaluation previews after updating the [history reader](../scripts/database/crm-history-section.sql) and [local Live reader](../scripts/database/crm-local-current.sql). Check ambiguous name and email folders, denied offices and indexed files.
- [ ] Verify historical formal Documents after the section reader rollout. Test both Dropbox connections with approved records, including a signed-in office preview, a denied office and refresh after a rename. Confirm the current file index stays separate.
- [ ] Review and install the [history section function](../scripts/database/crm-history-section.sql) as database owner. After deployment verify each kind, direct tab entry, revoked and unassigned access, refresh after edits and summary-only fallback.
- [x] Pause formal CRM feature work after Documents (`44881de`). Track [future work](crm-parity-checklist.md#formal-evaluation-to-do) separately from hosted acceptance.
- [x] Combine historical and new applications before search, ordering, page counts and CSV export.
- [x] Enforce assigned offices and explicit unassigned access for historical applications.
- [x] Include current Production evaluations and pre-evaluations in local CRM Live and local `/status` with [office-scoped readers](../scripts/database/crm-local-current.sql). Verify a submitted formal case in both views, denied access and explicit Preview isolation.
- [x] Default to read-only history until the scoped Status function is available. Keep current application writes in the six-table schema.
- [x] Verify estimated deadlines locally in the merged CRM Status column and mobile cards for eligible paid formal orders. Confirm `Before YYYY-MM-DD` fits on one line for upcoming, due-today and overdue cases.
- [x] [December 21 Production comparison](archive/crm-parity-2026-12-21.md) confirmed the Boston count and matched two consecutive Miami batches and ten historical pre-evaluations under one administrator.
- [ ] Verify historical deadline alerts in Production with the [updated history function](../scripts/database/production-crm-history.sql). Check the two approaching deadlines in the comparison, other eligible history and a paid new order on desktop and mobile. Verify historical dates again after enabling the batch function.
- [x] Install the generated staff-scoped history batch function and all six
  [feed indexes](../scripts/database/crm-feed-indexes.sql) in Production.
  Verify the authorized second batch and its query plan on the hosted dataset.
  See the [index verification and locking approach](archive/crm-feed-indexes-2026-12-21.md).
- [ ] Before retiring the old CRM, resolve the [remaining CRM workflows](crm-parity-checklist.md#remaining-workflows) and verify the agreed replacements against the [Production comparison](archive/crm-parity-2026-12-21.md#acceptance-plan).

## Terms and document requirements

- [x] Verify the numbered formal checklist locally in EN/ZH/ES for Service
  Details, Review and Status. Cover report changes, certificate alternatives,
  course-only transcripts, the word-for-word translation option, exclusions,
  repeated countries and mixed specific and general verification guidance.
  Check the multi-qualification upload disclosure with synthetic data.
- [x] Verify one combined documents and verification notice in Service Details,
  Review and Status in EN/ZH/ES on desktop and mobile. Check originals, official
  electronic records, the conditions for paid verification including licensure,
  and the separate applicant acceptance reminder.
- [x] Add applicant acceptance checks, no acceptance guarantee and general
  original and official electronic record requirements to Terms of Use. Align
  Status guidance in EN/ZH/ES without naming states.
- [x] Verify legacy notice expand/collapse and desktop/mobile wrapping through
  an isolated local component preview without customer data.
- [x] Verify the new website `/terms` in the local browser with the development
  server bound to `localhost`.

## Customer access simplification

- [x] Remove legacy customer Cookie issuance/validation, one-use token exchange,
  24-hour access copy and retired pilot runners. Keep reusable application-ID links.
- [x] Retain employee login, office permissions, application/file scoping and
  payment/report gates; leave databases and historical migration files untouched.
- [x] Show recovery guidance for old token-only links and redirect the old formal
  form into `/application?service=evaluation`; verify desktop/mobile navigation.
- [x] Record the no-customer-session design rule and local regression evidence in
  [the cleanup record](archive/customer-access-cleanup-2026-11-17.md).
- [x] Refresh Calendar invariants, email-preview boundaries and main Preview
  fixtures; full local suite passed with 1004 tests and no failures. The 17
  historical-snapshot cases remain conditional on an external fixture. See
  [test repair acceptance](archive/customer-access-cleanup-2026-11-17.md#test-baseline-repair--follow-up).

## Staff email previews

- [x] Replace the deployment switch with a [Tech-only access check](email-templates.md#gallery-access)
  for the gallery and its CRM Tools link. Verify signed-out redirects, other staff
  restrictions and Tech access locally.
- [x] Complete the initial Preview-only acceptance with 46 focused tests,
  clean-snapshot type checking, local closed-route UI and hosted Preview CRM/gallery access.

- [x] Integrate the authenticated `/admin/email-preview` gallery into the shared
  admin sidebar and mobile drawer. Support all eight email categories, both
  information-request versions and both quote states.
- [x] Verify the hosted main Preview gallery on desktop/mobile and confirm
  Production remained on its previous deployment during the November 17 trial. See [email gallery acceptance](archive/email-gallery-preview-2026-11-17.md).

## Guarded integration into main

- [x] Verify Blog and institution search on desktop and mobile, including
  multiword queries, empty results, reset defaults and directory section links.
  Confirm compact Calendar search preserves the organizer filter when cleared.
- [x] Share the [page index](../components/page-index-layout.tsx) across service pages,
  Pricing, legal pages and Blog articles. Check anchors across 50 localized
  pages and all 85 articles, including two without contents. Verify desktop
  scrolling, floating button clearance, keyboard jumps and mobile disclosure.
- [x] Share the Blog article layout. Compare all 85 local pages for body, links,
  metadata and matching desktop/mobile contents. Check first-line numbering in
  both Boston articles, the report sample, CSLB AI and inquiry links, and pages
  without contents. Verify the education article’s lead image still opens
  `/evaluation` and its separate caption links to Wallpapers.com on desktop and mobile.
- [x] Verify [Vercel Web Analytics](development.md#analytics) locally on the
  localized homepage and English blog, including URL filtering and status exclusion.
- [ ] After deployment, confirm one Vercel page view per public navigation
  and no view for customer status or payment pages.
- [x] Check the shared breadcrumb on all five templates locally on desktop and
  mobile. Confirm localized home links, accessible labels and unchanged JSON-LD.
- [x] Use tinted glass for the floating phone link across customer pages. Check desktop and
  mobile placement, narrow window resizing, menu visibility, keyboard focus,
  collision avoidance and fallback without WebGL.
- [x] Check localized contact, quote and phone buttons on desktop and mobile.
  Verify long labels, native destinations, article click tracking, keyboard
  navigation and unchanged inline links.
- [x] Verify the short Contact email instructions without a promotional headline,
  quote button or messaging about originals. Keep the Spanish phone line,
  Taiyuan service restrictions and header and closing application links.
- [x] Check the Contact map and Liquid Glass city tabs in all three languages on
  desktop and mobile. Verify heading hierarchy, marker and tab selection,
  keyboard access and browser history. Check that each U.S. office updates
  one full-width map without a separate directions button. Keep U.S. contacts
  visible. Verify that Other Offices starts collapsed, opens both contacts
  together and expands for direct links to Beijing or Taiyuan. Check the
  [server-rendered contacts and anchors](../tests/office-map.test.tsx) for all six offices.
- [x] Reuse the compact selector above the About photo archive. Check the
  original photo links and localized office links. Verify single-office
  contact details on all four pages, with maps only for Miami, Boston and Irvine.
- [x] Check the quote map between the homepage FAQ and reviews in all three
  languages at desktop and phone sizes. Verify independent Email and quote selections,
  Boston phone numbers, map and review anchors, and narrow-screen call clearance.
- [x] Verify the floating phone link locally in all three languages.
  Check the dial target without placing a call, keyboard focus, mobile menus,
  application summary, simulated Status guide, page controls and footer links.
  Simulate Boston and all five NYC boroughs and confirm the Boston number.
  Verify the Irvine default elsewhere, without location data or JavaScript,
  and when the lookup fails. [Check the public office lookup](../tests/application-release.test.ts)
  with the Production application switch unset and explicitly disabled.
- [x] Verify shared section links, keyboard focus and numbering on local service,
  Pricing and legal pages. Check unnumbered office links, wrapped Spanish labels
  and the mobile disclosure on Terms and Privacy.
- [x] Verify shared rail controls locally on mobile and desktop. Check disabled
  card arrows at both ends, testimonial keyboard wraparound and live range labels,
  keyboard navigation, native scrolling and reduced motion.
- [x] Share the 12-card carousel across Home, About, Evaluation and language services.
  Verify original author, source office, text, photo and localized copy.
  Check the single Google reviews link in the header, opening pair, Google wordmark and screen-reader-only
  counter on desktop and mobile. Verify untinted GlassCards, equal heights,
  compact spacing without an arrow row, horizontal scrolling and keyboard wraparound.
  Check the half-card desktop preview, the final pair, the smaller mobile preview
  and circular avatars without white borders. Check the selected mix in all three languages.
  Verify both page indexes, desktop and mobile layouts, localized links to
  `#stories` and `#testimonials` when changing languages, and the About careers link.
- [x] Reuse the Status ID field and lookup button on Documents. Verify all three
  languages on mobile and desktop, including the pending state, retry and
  separate document checks with simulated responses.
- [x] Check the mobile summary close icon over the green and red actions.
  Verify the 44px target, outside taps, keyboard dismissal, focus return and
  reduced motion on the summary and the Status guide with a simulated record.
- [x] Keep yellow notices inline and reuse the popover close button. Check
  first-line alignment for short and wrapped titles on mobile and desktop.
  Verify that tapping the close icon or pressing Escape returns focus to the
  original pill, including with reduced motion enabled.
- [x] Verify native Chrome autofill on Application contact and name fields.
  Check the full rounded tint at desktop and mobile widths, keyboard focus,
  editing, error priority and forced colors.
- [x] Reuse Application controls on Payment and the same radio options on Status.
  Check desktop and mobile layouts, native form values, required fields, amount
  limits, office synchronization and consent reset when the office or provider changes.
  Verify matching checkmarks and exclusive radio selection on Application and
  Payment, plus independent education and translation checkboxes on Application.
- [x] Share the shipping disclosure across the three service pages and Payment.
  Verify both groups, six rates, localized labels, native keyboard controls and
  existing fragment links locally on desktop and mobile in English, Chinese and Spanish.
- [x] Verify the Certified Translation hero and header across all three locales
  on desktop and mobile. Check the document illustration, catalog pricing and
  turnaround, phone link and quote links to the existing email instructions.
- [x] Verify the three credentials below the Certified Translation hero,
  their source links and narrow-screen layout. Keep all five facts on the
  Google Ads page.
- [x] Verify the localized Certified Translation guide on desktop and mobile.
  Check the active index, four definition items, delivery formats, use cases,
  benefits, client excerpts, price and sample links, shipping, language groups
  and the FAQ. Verify that quote links reach the three steps at `#apply`.
- [x] Reuse the Contact map at `#areas` on Certified Translation. Check all
  five offices, their phone and email links, localized quote subjects and
  links to the full directory. Keep the section anchor when changing offices.
- [x] Prioritize South Asian, Philippine, South American and African languages
  in the ten visible examples. Omit English and keep the remaining languages
  available by region in all three locales.
- [x] Verify twelve undated translation reviews on Certified, General and Technical
  Translation. Check Interpretation's five related entries before the seven
  translation cards and preserve its client list.
- [x] Check [shared glass controls](archive/liquid-glass-2026-12-29.md) locally on
  desktop and mobile, including form validation, date wheels, popup selection,
  mock submission recovery and rendering fallbacks.
- [x] Verify the shared FAQ accordion on the localized home and Certified Translation
  pages and English Google Ads page on desktop and mobile. Check per-page defaults,
  question anchors, sample links, turnaround, keyboard toggles, multiple open
  answers, reduced motion and the native fallback without JavaScript. Check the
  homepage contact button in all three languages and verify keyboard navigation.
- [x] Verify the six homepage questions, including standard report pricing,
  the additional degree charge and USCIS guidance. Verify that all three
  Apply Now buttons match the header and open the localized evaluation form
  in English, Chinese and Spanish on desktop and mobile.
- [x] Match the homepage and Evaluation online guide to the unified form and
  Status upload sequence. Verify all four screenshots load in English, Chinese
  and Spanish on desktop and mobile, including high-density screens.
  Check Online heading and button alignment, Email instructions, stable heading size and tab
  positions when switching methods, desktop scrolling and the mobile carousel.
- [x] Replace the five office links in the shared Email guide with the map.
  Keep the PDF and acceptance note, route the localized email to the selected
  office and keep the Online application destination unchanged.
- [x] Share GlassLens method tabs and both Apply Now buttons between the
  homepage and Evaluation guide. Check click, drag, keyboard navigation,
  reduced motion, narrow layouts and the fallback without WebGL.
- [x] Remove diagonal outbound-link arrows sitewide per the design guide; verify
  local CRM sidebar, Calendar details and homepage service cards on desktop/mobile.
- [x] Retire the old dev/eval working directories after verified local backups;
  retain `x/aet-eval` and its four unmerged commits for separate review. See
  [local setup and preservation details](development.md#main-checkout-and-retired-worktrees).
- [x] Add a server-side release gate to all new customer application pages and APIs.
- [x] Keep public website application links at the legacy portal and Calendar public.
- [x] Keep staff membership/office authorization separate from customer access.
- [x] Accept explicitly configured Preview deployments without a hard-coded dev branch.
- [x] Retain the existing expiry Cron; do not register the new pre-evaluation scheduler.
- [x] Complete combined-main local/browser verification before integration; see
  [guarded-main acceptance](archive/guarded-main-integration-2026-11-12.md).
- [x] Push guarded main and verify Production remains closed for new applications.
- [x] Configure a dedicated main Preview with the existing test services; verify
  form/review, existing pre-evaluation result/document reads and direct Stripe
  test webhook delivery. See [main Preview acceptance](archive/main-preview-2026-11-12.md).
- [x] Verify main Preview authenticated CRM list loading, search, office filters
  and synthetic Test details after owner sign-in; no record writes performed.
- [ ] Confirm intended staff access to unassigned pre-evaluation records before
  relying on the current account for that queue; do not widen access implicitly.
- [x] Repeat the unified pre-evaluation application/upload/AI/Sandbox-payment/result/
  email journey on main Preview; verify CRM Test and unchanged Production.
  See [unified entry acceptance](archive/unified-preeval-preview-2026-11-12.md).

## First release — both evaluation services

Pre-evaluation: apply → upload → analyze → pay → view result → receive email.
Credential evaluation: apply → upload → staff review → pay → staff prepare and
publish a PDF → download report and receive email. Use the existing six-table
model; automated formal report generation is not required.

### Dedicated pre-evaluation — already verified on dev Preview

This historical hosted evidence covers the dedicated entry. The unified entry is
now also accepted on main Preview; see the unified entry acceptance above.

- [x] Submit and recover an application using its customer link.
- [x] Upload/download documents, replace a failed upload and reject stale completion.
- [x] Run AI analysis and retain the accepted assessment baseline.
- [x] Complete Stripe Sandbox Checkout and direct signed webhook delivery.
- [x] Release a paid result, recover saved results and avoid duplicate payment/mail.
- [x] Deliver confirmation/result mail to the controlled test recipient.
- [x] Read consistent customer and CRM data from the six shared tables.
- [x] Retire obsolete Preview business tables and schemas after backed-up rehearsal.

Latest runtime: [November 11 hosted journey](archive/preeval-runtime-preview-2026-11-11.md)
passed at `d6d4aa2`, including desktop results, mobile result/status lookup and
official Stripe test-event replay without duplicates. Full mobile intake/payment
was not separately repeated and is accepted as a non-blocker by the owner.
A manual refund/state check remains part of controlled live acceptance.

Earlier evidence: [six-table pre-evaluation](archive/database-six-preview-2026-11-10.md),
[latest shared-table acceptance](archive/database-formal-six-preview-2026-11-11.md),
[upload/publication recovery](archive/preview-recovery-acceptance-2026-11-06.md).

### Pre-evaluation Production runtime

- [x] Add explicit Production runtime configuration without activating it; keep
  local/dev Preview on isolated data, test payments and controlled recipients.
- [x] Route Production mail and Checkout receipts to the stored applicant email.
- [x] Support separately configured live Stripe keys/signatures, verify account,
  amount, application ownership and mode; preserve replay/refund protection.
- [x] Keep Production documents separate from Preview folders and retain private access.
- [x] Verify these paths with synthetic provider responses and an isolated local
  six-table database; repeat the existing regression/type checks.

Verification: [offline runtime acceptance](archive/preeval-production-runtime-2026-11-11.md).
These checks do not activate hosted Production.

### Unified application — main Preview accepted

- [x] Connect `/application` pre-evaluation submission to the existing working
  lifecycle, including customer/education/office fields, quote and recovery links.
  Preserve existing dedicated applications and links. Local API/database tests
  and desktop/mobile form checks passed; fresh hosted acceptance is linked above.
- [x] Redirect the old pre-evaluation form and `/apply` into localized `/application`;
  retain saved status/result links and existing Production release gates.
- [x] Use one customer `/status` lookup for both services, including pre-evaluation
  submission, confirmation links, Stripe returns and old result paths on the new website.
- [x] Save pre-evaluation contact/office/notes, require residence country and terms,
  display the service price, processing fee and total, defer AI until documents are ready or explicitly skipped,
  and preserve service-specific retries plus existing formal retry fingerprints.
- [x] Build the three-step credential application with shared 2026 pricing,
  exclusive document/course selection, education and mailing-address requirements.
  Verify that the desktop and mobile forms and submission API require a date
  of birth for formal evaluations only.
- [x] Show common uses, starting prices and standard turnaround times in
  both formal report options and verify selection on desktop and mobile.
- [x] Verify separate New York and Boston formal choices, draft recovery and
  removal on switching to Pre-Evaluation. Check NYC CRM scope, Status, email
  routing, separate East folders, previous NYC uploads under Boston, download
  content types and BOS payments with isolated local fixtures. Check localized
  upload help on desktop and mobile.
- [x] Verify shared turnaround times, default selection of all qualifications
  including new entries, manual exclusions and draft recovery locally.
- [x] Verify locally that service presets alone leave no draft. Check the
  inline save status, recovery and confirmed reset on desktop and mobile.
- [x] Verify Licensure / Exam Eligibility in the unified formal application
  locally. Check optional notes, exam document guidance, purpose changes and
  Review on desktop and mobile, plus persistence and localized Status labels.
- [x] Save credential intake, notify the test recipient, expose Status/uploads and CRM.
- [x] Verify the formal submission flow on Preview, including the Status upload
  section, copyable ID, option to upload later, reopening by ID and a saved PDF.
- [x] Verify [Dropbox uploads, indexed lists, refresh, staff links and downloads](archive/dropbox-indexed-preview-2026-12-21.md)
  on isolated Preview with synthetic credential records.
- [ ] Verify file rendering inside a signed-in Dropbox office account.
- [x] Connect staff review, missing-material requests, price confirmation and
  status changes to new v2 intake in the restricted six-table Preview.
- [x] Enable application-linked Checkout and signed payment reconciliation for
  new credential intake; reuse existing payment/workflow components where compatible.
- [x] Verify office-based formal Checkout, original-account reconciliation, separate
  BOS signatures, refunds and protection against duplicate payment locally.
- [x] Configure [BOS formal payments](development.md#boston-formal-payments) and
  verify [Boston and Miami on Preview](archive/stripe-formal-preview-2026-12-21.md)
  with separate Stripe accounts, signed callbacks and CRM Test payment details.
- [ ] Verify signed deliveries for both merchants after Production activation
  using separately authorized live payments or normal customer traffic.
- [x] Verify staff fee adjustments on main Preview for formal orders before first
  checkout. A USD 110.00 test order changed to USD 95.50 in CRM, customer Status
  and Stripe Sandbox. The fee email was delivered. The open Checkout blocked a
  second edit from an already-open staff page. Staff fee editing shipped in `0059f00`.
- [x] Verify the customer fee breakdown locally for increases, discounts and
  final quotes on estimates with a range. Keep one divider above the total.
- [x] Let staff upload/publish the finished PDF and notify the customer; expose
  authorized report download and retain the selected paper-delivery details.
- [x] Enable credential intake, applicant notifications, private documents, live
  Checkout and signed payment reconciliation on the isolated Production runtime.
- [x] Verify unified pre-evaluation on main Preview: selected office, customer/CRM
  agreement, document download, paid result and both delivered emails.
- [x] Verify the complete credential journey from `/application` on main Preview:
  supplement request, confirmed quote, Sandbox payment/direct webhook, private PDF
  draft, publication/download and five delivered notifications. See
  [credential acceptance](archive/unified-credential-preview-2026-11-12.md).

### Production configuration plan

- [x] Document the [Production configuration plan](pre-evaluation-production-plan.md)
  for both services, including the www origin, private six-table schema,
  account-specific webhooks and staff publication of formal reports.
- [x] Accept current mobile result/status checks as sufficient for first release;
  do not add a mandatory second mobile payment run.
- [x] Confirm Stripe Dashboard as the manual refund workflow; retain existing
  webhook/state synchronization without building a new refund module.

### Production direct-link release and remaining acceptance

- [x] Deploy main `00362c1` with `APPLICATIONS_ENABLED=true`. Verify anonymous
  English/Chinese intake, both office selectors, staff login protection and old
  public Apply links. Verify the live webhook destination, verified sender,
  AI model access and the three dedicated Dropbox office folders.
- [x] Close the Production pilot with `APPLICATIONS_ENABLED=false` on November 19.
  Verify the English and Chinese redirects, the legacy pre-evaluation destination,
  intake API rejection, and the signed-in staff CRM list (1,226 applications).
- [x] Reopen the Production direct link on November 20. Verify that English and
  Chinese applicants can see both evaluation options and that both homepages
  still point to the legacy applications.
- [x] Verify the December 29 Production deployments in order. Confirm both
  service selections in all three languages, desktop and mobile office choices,
  required fields and both service detail steps with synthetic contact data.
  Confirm switching to pre-evaluation clears Boston. Verify the old application,
  pre-evaluation and Status pages and signed-out CRM login. No order was submitted.

- [x] Prepare an additive, empty Production copy of the current accepted Preview
  six-table structure and a restricted runtime role; compare schema parity and
  verify grants/backups. Preserve old Production tables/data and Preview tables.
- [ ] Confirm the AI runtime limits during live pre-evaluation acceptance.
- [ ] Confirm the operating owner can find applications/documents and handle
  exceptional cases manually; publish contact/refund and service expectations.
- [ ] Complete one controlled Production pre-evaluation from the direct link.
  Verify upload/download, live payment, released result, applicant emails and
  office visibility. Issue a manual Stripe refund and verify the customer and
  CRM states. Both full and partial refunds currently hide the result.
- [ ] Complete one controlled Production formal evaluation from the direct link.
  Verify staff review, supporting documents, final quote, live payment, applicant
  emails and customer download of the PDF published by the assigned office.
- [x] Verify direct Apply links in the shared desktop and mobile headers, the
  campaign header and 16 page bodies (32 formal and seven pre-evaluation links).
  Cover Home, About, Evaluation and Institutions in all three languages, the
  campaign page and three Blog articles. Check the formal click measurement rule and
  the separate closed-page notice, including Status with an original ID.
- [ ] After both journeys pass, review the diff and [rollback procedure](development.md#application-domains-and-staff-urls).
  With owner approval, verify the www application origin and direct access, then
  deploy with `PUBLIC_EVALUATION_LINKS_ENABLED=true`. Recheck both services and
  formal click measurement on the published pages. Keep translation unchanged.
- [ ] At public launch, enable the deployed AET App notices with
  `AET_MIGRATION_ENABLED=true` after owner approval. Verify the notices on
  `app.americantranslationservice.com` link applicants to [Apply](https://www.americantranslationservice.com/application)
  or [Check Status](https://www.americantranslationservice.com/status) as appropriate.
  Preserve the original `applicationId` in the Status link when present.
  Coordinate the separate old app switch with [payment rollout](legacy-status-payment.md).
  Verify old login and CRM bookmarks open the new `/admin/CRM` and retained
  standalone staff tools still require their existing authentication.

### Legacy formal Status links

- [x] Verify hosted-style historical formal CRM links with a synthetic case and
  the four fee email links with a mocked transport. Confirm the original ID,
  Preview isolation, historical Dropbox context, saved amount, file retry and
  office contact when payment is unavailable. No live messages or charges.
- [ ] Before enabling `PUBLIC_EVALUATION_LINKS_ENABLED`, verify signed-out
  historical Status, file access and payment readiness or a staffed fallback
  on the main site. The same setting switches Apply links, historical formal
  CRM links and all four Status links in new fee notices.

- [x] Open Status from a historical formal case in the local CRM on desktop
  and mobile. Confirm the new tab shows the same application on the AET site.
- [x] Compare the historical ID's details, empty file list and estimated fees
  with the original portal. On desktop and mobile at `localhost:3021/zh/status`,
  verify the shared review with that ID and two synthetic Preview records
  covering multiple qualifications, saved payments, files and a released report.
  Test current-ID priority, local throttling and explicit Preview isolation.
- [x] Verify desktop and mobile Status footers for historical, current and
  synthetic pre-evaluation results. Keep file refresh and eligible cancellation
  available after removing the page-level refresh and lookup buttons.
- [x] Check the shared Payment and Status controls on desktop and mobile.
  Check that the Status action stays aligned when switching between online
  payment and Zelle bank transfer.
  Verify office selection, localized Zelle instructions, transfer reporting,
  CRM confirmation and dismissal, Stripe switching, retries, refund ordering
  and duplicate-payment guards with synthetic data and disposable PostgreSQL.
- [x] Verify the standalone Stripe fee preview and changed totals in desktop
  and mobile browsers. Check stale forms, both account routes, PayPal amounts
  and mocked Checkout line items with `node scripts/check-payment.cjs`.
- [x] Check the standalone Payment page in English, Chinese and Spanish on
  desktop and mobile. Verify no default payee, office-specific instructions,
  tab switching, preserved online fields, the summary and existing section links.
- [x] Verify one recommendation for bank transfer or Zelle above $250 on
  the online payment form in all three languages. Keep checkout limits unchanged.
- [ ] Review card type, surcharge limits and office eligibility before
  releasing the standalone Stripe fee. The current form calculates the fee
  before the customer selects a card in hosted Checkout.
- [x] Verify local Status payment links on desktop and mobile. Check the
  lookup form, current and historical applications, paid orders, reported
  transfers and keyboard focus. Use synthetic orders and intercept checkout
  requests before they reach the payment provider.
- [x] Verify local desktop and mobile Zelle instructions on Payment and Status.
  Check QR decoding without a download action for the Miami and California
  recipient, manual-only offices, simulated recipients and the saved amount
  and memo on synthetic Status orders.
- [x] Verify local Status on desktop and mobile with a temporary upload,
  reload and cleanup, Stripe sandbox checkout, Zelle instructions and reset,
  and an expired historical payment. Keep hosted files and payments unchanged.
- [x] Verify local pre-evaluation Status on desktop and mobile with an unpaid
  CRM Live application. Check the fifth upload, sixth-file limit, reload,
  cleanup, Stripe sandbox total, Zelle instructions, report and reset.
  Confirm the original files, payment records and assessment remain unchanged.
- [x] Check the shared pre-evaluation payment selector and office review UI
  on desktop and mobile. Use disposable PostgreSQL to verify Stripe settlement,
  Zelle report, dismissal and confirmation, office scope, duplicate prevention
  and the assessment publication guard.
- [x] Install the private historical payment functions and partial unique
  index in Production. Verify backend permissions, index validity and
  unchanged access for the legacy portal.
- [ ] Complete the [Status payment rollout](legacy-status-payment.md).
  Verify both signed merchant endpoints, historical portal cutover, CRM
  permissions, customer return, settlement, refund and Zelle confirmation
  on designated current and historical orders after owner activation. Include
  a current pre-evaluation with a ready, unpaid assessment for each method.
- [ ] After owner deployment, verify a signed-out lookup on `www` for a
  historical ID, a current ID and an unknown ID. Compare the original portal's
  contact, education, service, delivery, fees and files. Verify a permitted
  upload with a designated test application and the configured payment path.

### Legacy pre-evaluation email links

- [x] Open an unmigrated, paid and completed pre-evaluation from the local CRM
  Status button on desktop and mobile. Check that the new tab retains the
  original ID and the CRM drawer stays open. Confirm the stored
  conclusion appears without an empty reasoning heading. Test scope, draft,
  refund and unpaid guards separately. This check excludes hosted cutover and files.
- [x] On November 20, verify one historical Production application at `/status` with
  its original ID. The page showed the paid, completed assessment from the original
  result email. The downloaded attachment matched the original file's content hash.
- [x] Add read-only customer lookup of historical degree-equivalency records
  by original ID after current and historical formal misses. Cover the paid
  and completed release rule, refunds, placeholders and file access in tests.
- [ ] Before switching old links, verify hosted read-only lookup with original
  IDs and no migration. Compare outcomes against the original result emails.
  For a placeholder, direct the customer to the original email and have staff
  resolve discrepancies separately. Check files in ID and unique email folders
  and withhold ambiguous email folders. Keep unresolved cases accessible.
- [ ] At cutover, keep DNS and HTTPS active for `app.americantranslationservice.com`.
  Redirect `https://app.americantranslationservice.com/degree-equivalency-tool/application/success?applicationId=ID`
  to `https://www.americantranslationservice.com/status?applicationId=ID`, preserving the
  exact ID. Scope the redirect to this result path so other legacy routes still work.
- [ ] Before retiring the old pre-evaluation application, open original email
  links while signed out and look up the same IDs on the main site. Verify that a
  completed case shows the original result and downloadable files, and an unpaid
  case keeps its payment status and result restrictions. Check that visiting a
  historical case triggers no new charge, assessment or email. Retain the old
  Production tables and data after cutover.

## Credential evaluation advertising

- [x] Test [GA4 event payloads](../tests/ga4.test.ts) locally with synthetic
  inputs, including submission retries, six phone placements, protected routes and
  failures of the reporting endpoint.
- [x] Check Blog telephone and Contact-page clicks together with
  `node scripts/check-blog-contact.cjs`, including local and Preview exclusions.
- [ ] Before enabling purchase reporting, confirm the production web stream
  and [server secret](development.md#analytics). Verify both submission events,
  phone clicks and one purchase per confirmed Stripe payment in GA4.
  Check `placement` and `office` on live `phone_click` events and confirm
  their reporting dimensions. Verify that Blog phone clicks produce only
  `phone_click` and Contact-page buttons still produce `contact_us`.

- [x] Verify the [Google Ads page](../content/evaluation/README.md#english-google-ads-page)
  locally on desktop and mobile. Confirm `/fce-google/` loads directly and the
  old URL redirects with campaign parameters. Check the unlinked logo, the
  Irvine phone links in the header and body, Apply Now, shared footer,
  in-page applications, both price tables, map, mobile card controls and FAQ toggles.
  [Test the phone link](../tests/contact-us-link.test.tsx) with a separately
  streamed anchor and verify that it renders as one native link.
- [x] Check the five trust facts, review anchor and compact 16-logo row on desktop
  and mobile. Verify hover pause, keyboard scrolling and reduced motion. Confirm
  Evaluation and Expert Opinion Letters keep their two rows on a transparent
  background on desktop and mobile. Check the Apply
  Now button below both carousels against the header in all three languages
  and verify the formal evaluation selection in the local application.
- [x] Verify the shared background across the homepage, service pages, blog
  and campaign page, including print and forced colors. Confirm both gradient
  layers stay static on the desktop homepage and mobile Evaluation page.
- [x] Check the homepage glass fact cards and background at 390, 820 and
  1440px, including reduced motion, CSS fallback without WebGL, desktop
  selectors and mobile paging.
- [x] Verify the localized homepage heading, starting price and standard
  turnaround on desktop and mobile with the existing hero actions.
- [x] Verify the Evaluation hero heading, diploma illustration, standard
  price, turnaround and same-day option on desktop and mobile. Check that
  the $19 link preselects pre-evaluation in all three languages.
- [x] Match the Evaluation hero to the base pre-evaluation price. Keep the
  processing fee and total in the expanded details. Check the pricing link,
  active index, sample buttons and shipping disclosure on desktop and mobile.
- [x] Verify both service labels in all three Evaluation languages on
  desktop and mobile. Check the formal application links and confirm the
  two original URLs serve the matching owner-supplied PDFs unchanged.
- [x] Reuse the homepage Liquid Glass application link in the Evaluation
  hero. Verify the localized labels on narrow screens and confirm that
  the button opens the form with Credential Evaluation selected.
- [x] Check all three Evaluation locales for unlinked definition terms,
  the five AI links below the blog list and the California contractor
  guide below the fees, before shipping options.
- [x] Verify the shared Apply Now button below the Evaluation definition,
  preserve the other two quote links, and check the combined report types
  and selection link on desktop and mobile.
- [x] Restore the four [evaluation guides](migration-blog-inventory.md#restored-evaluation-guides)
  and link the 2026 ten-agency article. Check all six links on Evaluation
  and Expert Opinion Letters in all three languages, the four introductory
  links, related articles, mobile contents and redirects from old URLs.
- [x] Check Evaluation links without underlines on desktop and mobile,
  including wrapped article titles, keyboard focus and expanded fee notes.
- [x] Verify rounded screenshots, one active dot per pinned step, numbered
  glass cards and mobile carousel navigation on the homepage and Evaluation.
- [x] Check the four compact evaluation cards and the three-row report
  guide in all three languages. Compare prices and turnaround with Pricing.
  Verify mobile navigation, the report anchors and the reminder below the table.
- [x] Verify the six Evaluation fee summaries and 22 rates locally in English,
  Chinese and Spanish. Check side-by-side rates on desktop, one rate per row
  on mobile, independent keyboard toggles, rush cutoffs, pre-evaluation fees
  and phone clearance.
- [x] Verify four equal-width Liquid Glass cards per row for Evaluation types
  and Why Choose AET across locales. Check mobile scrolling without arrows
  or counters and preserve the Chinese and Spanish comparisons.
- [x] Use Liquid Glass from first paint across public headers, service menus
  and language menus. Check delayed scripts, native disclosures without
  JavaScript, reduced motion, short windows, localized links, Escape and
  focus return. Verify the mobile menu lock and button edges over page controls.
  Check the top pixel row as text and photos scroll behind the header on
  desktop and mobile.
- [x] Mark the current header section and service from first paint. Verify
  desktop TabBar motion, keyboard and pointer return, reduced motion and
  the stationary mobile selection.
- [x] Compact the shared footer on desktop and mobile. Check that all three
  locales retain the same destinations across layouts, including the Status
  payment anchor. Verify keyboard expansion, 44px targets and clearance for
  the floating call and application summary.
- [x] Share tinted glass links across public headers, the homepage hero, Online
  introduction, step 4 and pre-evaluation. Verify localized destinations,
  desktop and mobile layouts and first-paint styling without WebGL.
- [x] Move rush availability, email response time and the BBB rating into the
  homepage hero. Remove the evaluation benefits panel and trailing contact row.
  Check the localized introduction about AET’s work since 2009 and other contact links.
- [x] Replace the definition and separate service cards with aligned desktop
  panels. Check viewport fit, localized links and mobile service rail controls.
- [x] Verify the three evaluation links, including the selected report card
  on the mobile rail and the separate Expert Opinion Letters page.
- [x] Remove decorative numbers from the homepage service, process and review
  labels and the featured evaluation card. Verify that steps 01–04 remain.
- [x] Check the full-resolution graduation photo without a caption, single
  introduction, divider-free list and application button on desktop and mobile.
  Verify the localized turnaround, fee comparison and service name emphasis.
- [ ] Reconcile the homepage's 24-hour pre-evaluation turnaround with the
  24–48 hours in the Evaluation rate table.
- [x] Move the homepage institution logos below the hero in one scrolling row
  without visible copy. Verify desktop and mobile layout, hover pause and
  the localized Evaluation link.

## 2026 changelog

- [x] Check the static route locally on desktop and mobile, including direct
  chapter links, image zoom and isolation from the private review folder.
- [x] Verify the local Ask Ava and Ava Dashboard chapters on desktop and
  mobile, including playback, office switching and isolation from live APIs.
- [ ] After deployment, verify `/changelog/2026` and its `#payment`, `#ava`
  and `#ava-dashboard` links on the public domain, including playback and
  image loading.

## Ask Ava

- [x] Define [Ava specialty boundaries](ava-ai-platform.md) and establish the
  [Customer Service benchmark](../benchmarks/ava/README.md) with synthetic
  multilingual questions, recorded actions and response timings.
- [x] [Test complex RFEs, ambiguous needs, incorrect assumptions and mixed services](archive/ask-ava-2026-12-31.md#expanded-customer-service-benchmark)
  in all three languages. Check the US-only office directory, named cities,
  appointment notes and matching call and email links on desktop and mobile.
- [ ] Compare future Customer Service changes with the recorded baseline and
  review mismatches before release.
- [ ] Align how Ava explains the pre-evaluation starting price and online total
  across languages. See the [first comparison](archive/ask-ava-2026-12-31.md#customer-service-benchmark).
- [x] Check the localized launcher, bottom-center expansion on desktop and mobile,
  streamed replies, three-turn handoff and close-to-clear behavior
  [locally](archive/ask-ava-2026-12-31.md).
- [x] Show Ava on [Payment, Application and Status](archive/ask-ava-2026-12-31.md#customer-form-launcher)
  independently of advertising eligibility. Check that closing a dropdown restores the launcher.
- [x] Check the Ava wordmark, full-width sheen, reduced motion, typing while waiting, interrupted
  replies, scroll position and keyboard focus on return to the launcher.
- [x] Reuse the shared glass input, topic, send and contact buttons. Verify office
  link highlights on hover and keyboard focus across desktop and mobile layouts.
- [x] Verify the [fee calculator, report comparison and country checklist](archive/ask-ava-2026-12-31.md#interactive-evaluation-tools)
  locally, both from the tool switcher and from validated answers. Check
  localized layouts, report selection, progress and clearing on close.
- [x] Ground service recommendations in the website's report guide, application
  copy and shared rates. Check localized formal and pre-evaluation links, topic
  changes and fallback when online applications are closed.
- [ ] TODO: Recommend relevant AET Blog articles after the core service flow.
- [ ] TODO: Link references directly to verified service-page or article sections.
  Check localized paths and anchor IDs before showing a reference.
- [x] Provision [private production storage and verify both modes](archive/ask-ava-2026-12-31.md#customer-service-storage)
  with synthetic conversations, shared quotas, IP handling and token accounting.
- [x] Add the read-only [Ava Dashboard](ava-customer-service-data.md#staff-dashboard)
  to CRM Tools for the active Tech account only. Verify filters, usage,
  conversation details and access checks on the page and staff endpoint.
- [x] Match Ava activity and reporting dates to the CRM payment time zone
  on desktop and mobile. Check the year boundary and daylight saving changes.
  Keep the shared daily quota on UTC.
- [ ] TODO after testing — [manually enable Ava data protection](ava-customer-service-data.md#testing-and-manual-activation).
  Review previously stored text and IPs, set `NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED=true`
  and rebuild. Check masking, no new raw IPs, all three notices and the
  90-day cleanup. Existing test rows have no automatic expiry.
- [x] Verify the [Production release](archive/ask-ava-2026-12-31.md#production-verification)
  with synthetic questions. Check the application link, US office handoff,
  Tech dashboard, shared quota counters and response times. Keep Preview disconnected.

## AICE calendar — separate frontend preview

- [x] Add link-only `/admin/calendar` on dev without a public navigation entry.
  Verify month/week/schedule, mobile, search, relationship filters, timezone changes,
  details and eight events on one day. See [local evidence](archive/calendar-frontend-2026-11-12.md).
- [x] Recover historical research into [local JSON files](../data/aice/README.md),
  preserve 44 raw page captures and separate six unverified announcement leads.
- [x] Connect 26 dated records from `data/aice/events.json`; exclude two unverified
  leads and one undated announcement. Remove the artificial preview feed. Verify
  cross-month dates, source/contact details, timezone conversion and phone Schedule.
  November 16: promote the verified CHEA and Montreal leads, retain other leads,
  and rename the visible page to Calendar. November 25: add the AACRAO/AICE forum,
  confirm UKENIC26 and GDN 2027 dates, recover the GDN November 25 event and add
  source-confirmed Free badges. See [verification](archive/calendar-update-2026-11-25.md).
- [ ] Design persistence and source ingestion with the owner; then implement
  OpenAI-assisted updates and scheduling. No database or automatic refresh yet.

## Deferred — not first-release blockers

- [ ] Translation intake/fulfillment and its integration into the unified application.
- [ ] Verify historical Production access and eventual old-app shutdown
  when authorized. Follow the [pre-evaluation email link checklist](#legacy-pre-evaluation-email-links)
  for that service.
- [ ] Rich tracking, audit dashboards, analytics and extensive operational reporting.
- [ ] Scheduled email recovery/cron; reconsider only when failed mail volume warrants it.
- [ ] Further AI tuning beyond the accepted baseline; automatic formal report generation.
- [ ] Let CRM detect formal report PDFs saved in the application's Dropbox
  `_reports` folder and register each draft by File ID and revision. Only after
  staff select **Release report**, email the applicant an AET **Download Report**
  link alongside the Status link. Check ownership, payment and the released
  revision on every download. Keep Dropbox files private.
- [ ] Advanced customer accounts, additional payment methods and automated logistics.

Keep signature/amount/ownership checks, private documents, idempotency and clear
failure responses in the first release. These protect real applications and
payments; they do not require additional tracking tables or scheduled jobs.

### Credential Evaluation ideas for review

These proposals are pending a product decision. Keep the current
[service and office rules](design/business-ui.md#evaluation-services-and-delivery).

- Review whether Status should repeat the paid verification note.
- Compare the current three steps with four shorter steps for contact,
  education, services and review. Consider collapsible completed education
  records on phones.
- Consider asking about purpose earlier and tailoring guidance for other purposes.
- Focus the first invalid field. Let Review edits open the relevant section and
  return directly to Review. Highlight any qualifications excluded by the applicant.
- Display the handling office's time zone alongside the expedited cutoff.
- Assess cross-tab draft recovery, country-specific postal validation and
  support for multiple mailing addresses.
