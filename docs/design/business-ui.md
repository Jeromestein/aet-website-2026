# Application and CRM Design Patterns

Read the [shared design guide](README.md) first. This reference owns customer
forms, Status and staff UI. It specifies presentation and interaction, not which
backend features are enabled; use [status](../status.md) for that boundary.

| Work area | Jump to / implementation reference |
| --- | --- |
| Unified three-step application | [General application](#general-application) / [intake guide](../credential-intake-testing.md) |
| Customer Status and documents | [Customer status](#customer-status-and-documents) / [Dropbox](../dropbox.md) |
| Pre-evaluation lifecycle | [Pre-evaluation](#dedicated-pre-evaluation) / [workflow guide](../pre-evaluation-local.md) |
| Staff workspace | [CRM](#crm-workspace) / [authentication](../staff-auth.md) |
| Business email | [Email design and delivery](../email-templates.md) |

## Shared customer shell

Reuse the website `Navigation` and `SiteFooter` for pre-evaluation intake and status, formal application/access/receipt and payment-return pages.
Scope form styles to their main content so shared colors stay intact. Preserve
language/query behavior from the core guide. Retired token-only URLs show localized
recovery guidance instead of a token-exchange button.
Staff use their own English-only workspace shell.

## General application

Localized `/application` offers pre-evaluation and formal evaluation. The
service picker and URL preselection use these same two choices. Existing
standalone translation drafts reopen at service selection with contact details retained. Redirect the old dedicated
pre-evaluation form to its selected service here; retain saved application links.
Public website destinations remain controlled by the release gate.
The retired four-step formal pilot redirects here. See
[evaluation-application.md](../evaluation-application.md) for access boundaries.

### Steps and fields

1. **Contact, service and office:** client/organization name, email and phone,
   each with a visible required asterisk; then service and eligible office.
2. **Service details:** evaluee identity, education, evaluation services and
   report/delivery, followed by service-specific additional requirements.
3. **Review:** saved selections, qualification associations, fee estimate and full
   delivery details. For both evaluation services, place the required Terms of Service
   checkbox after the yellow notices and before the submit action.

Keep all three steps on the page background. In Review, group contact, service,
delivery and fees with headings and spacing. Align education and follow-up
notes with the other details and keep a single rule above the fee subtotal. Align section headings, fields
and service choices to one edge. In Step 1, place the two service choices side
by side when space allows and stack them on phones. Pair each title with a
service icon. Link the question mark beside the legend to the localized
service introduction on the official homepage. Reserve glass surfaces for controls and the summary.

| Control | Rule |
| --- | --- |
| Offices | GlassSelect, disabled until a service is chosen. Both evaluation services offer Miami, Los Angeles and San Francisco. Only Credential Evaluation also offers Boston and New York as separate choices. Exclude Beijing. Clear an ineligible office on service change/draft restore while retaining other answers. |
| Name | Require Mr./Ms./Mx. and first and last names. Require date of birth for Credential Evaluation only. Keep it optional for Pre-Evaluation. Middle name stays optional for both. Keep Chinese labels Chinese-only. Omit optional badges for middle name and date of birth. Align email and phone labels with their inputs on phones using the same layout as names. |
| Education | All education fields are required. On wide desktops, pair School with Degree, then place Country of study beside the two dates with labels above. On small screens, stack School and Degree, keep the country label beside its selector, and pair the dates with compact month labels. Include identity and education in drafts and review. |
| Dropdowns | Follow the [global field rules](README.md#interaction-accessibility-and-language): custom chevron inset 14px, 44px right text padding and a single rounded blue focus ring; preserve native select behavior. |
| Progress/actions | Use glass circles for all three steps in the progress bar and sidebar. Show numbers for current and upcoming steps and checks for completed steps. Use navy glass for the current step and pale blue glass for the others. The navy marker in the progress bar moves over 220 ms and switches instantly under reduced motion. Forward action right-aligned and green; Back black with white text throughout this form. |
| Start over | Error-red text, reset icon, no underline; open a modal confirmation with initial focus on Keep editing. Only Clear draft removes the answers. |

### Evaluation services and delivery

- Place two service rows **directly below education**. Group the selected service’s turnaround, qualifications and subtotal below both rows. Document-by-Document and
  Course-by-Course are mutually exclusive radio choices. Hide expert/position
  services and the help-choosing option in this intake. Keep the Los Angeles
  help number for every office selection. The chosen office handles the case.
- Show a short purpose cue, starting price and standard turnaround for both
  reports before selection. Let applicants select a report by clicking its name,
  purpose or rate. Keep the receiving organization's requirements visible.
- Each row has a separate, always-available sample PDF link styled as a Liquid Glass action
  with a leading document icon, no underline and a localized accessible
  name. Open separately without changing the radio. Beside the service heading,
  use a question-mark link to localized `/evaluation#service` in a new tab.
- Default the initial report type selection to its standard turnaround. When
  switching types, match the actual duration and unit across catalogs. Keep
  three business days, 24 hours or same-day service. If the duration is
  unavailable, ask the applicant to select a new one before review.
- Use shared 2026 tiers. Mark 24-hour and same-day choices with an asterisk and
  show the complete-document/payment deadline beside the selector; repeat it in
  expedited fee summaries/review: **13:00 in the handling office's local time**.
  Pricing/Evaluation tables follow the same rule, including course same-day $450.
- Select all qualifications by default, including any added later. Preserve
  manual exclusions across edits, report changes and draft recovery. Charge
  only selected qualifications, with the first included and additional ones
  at catalog rates. Translation remains an optional add-on quoted separately.
  Sidebar/review estimates must agree, include
  selected report/shipping charges and exclude payment-processing fees. Show the
  service subtotal, processing fee and amount due together before Stripe Checkout.
- Use the existing service selection to display a numbered, pale-blue list
  for each included qualification. Show it before the optional translation
  service, after fees in Review and above the Status uploader. Each qualification
  requires a diploma **or** a degree certificate. Only Course-by-Course also
  requires a transcript. Keep translation guidance conditional on document
  language. Offer **Document Credential Translation** separately as an optional
  word-for-word English translation of academic credentials, quoted after review.
- Share one yellow **Documents and Verification** pill across Service Details,
  Review and Status. Place it directly after the checklist. Explain originals,
  official electronic records and delivery first, then list each selected study
  country or territory once. Keep the general guidance available when no
  qualification is linked. In the form and Review, explain when applicants
  may choose paid degree verification. On Status, explain possible delays
  and the receiving organization's decision on accepting the report.
  On initial upload for multiple qualifications, show the common files and let
  applicants expand the details. Never infer receipt or approval from this list.
- Place Report & delivery next. Default to PDF-only; offer PDF plus one mailed
  paper report and optional extra copies. Use shared report/shipping fees and
  preserve additional-copy price ranges. Required for paper: recipient, country,
  street and city; U.S. state/valid ZIP; applicable non-U.S. province/postal code.
  Apartment/suite is optional. Filter shipping by country and clear incompatible
  methods. Switching to PDF clears mailing charges but retains the draft address.
  Review shows report format, complete address, shipping and copy count.
- Keep Additional requirements optional. For **Licensure / Exam Eligibility**,
  ask for the licensing board (e.g., CSLB) or exam and any report requirements.
  Show the reminder about originals or official electronic records sent directly
  by the issuing school under the field. In the shared pill, say that paid
  degree verification requires permission from the licensing board or exam
  authority. Keep the applicant's notes when switching purposes.
- Keep the standard example and guidance for other purposes. Show the full
  acceptance notice separately under **Read Before You Apply** for every
  formal evaluation. Keep **After Confirmation** separate in Review.
  Sample PDFs stay beside service options. These rules apply to formal evaluation only.

### Drafts and submission feedback

Keep the service and office summary visible. Start a tab-scoped draft when
the applicant selects an office or enters an answer beyond the service choice.
Show a quiet inline save status with the 24-hour limit in a popover. Confirm
before clearing a draft and briefly announce a successful restore.

Restore older answers while requesting missing required fields, including the
formal birth date and processing tier. Remove retired options and require
reselection for conflicting document/course choices while retaining contact
and education answers.

The final submit action starts as dark glass with a separate paper-plane droplet. Merge the droplet and spin while saving. On confirmation, tint the button green, draw a check and reveal the receipt with a centered Liquid Glass Sweep from the submit button. Reduced motion and unsupported browsers go directly to the result.

Disable controls while saving; preserve the submission request ID across retries
and reloads. Display a saved ID/link only after persistence succeeds. Email failure
must not look like submission failure; retain the saved application and expose the
available retry. Customer access uses the ID/confirmation link, not a new account.
Read test-recipient policy and enabled service scope from the intake guide; do not
duplicate changing provider configuration in design rules.

After a successful formal evaluation submission, open the existing Status page
at `#status-upload`. Show the saved ID with a copy action, focus the file picker
and keep the document checklist nearby. Offer **Upload later** before file
selection. It returns to the same application's summary and keeps payment
available. Pre-evaluation continues to use its own document step.

## Customer access policy

- Do not introduce customer session cookies, one-use email-link exchange, or
  arbitrary 24-hour access expiry for either application service. Do not require
  the same browser or ask customers to renew a link to continue their application.
- Reuse the accepted application-ID/confirmation-link flow. A link is an access
  credential, not proof of identity; tell staff to share it only with its applicant.
  Never describe a reusable link as single-use or say a new copy invalidates it.
- Keep employee login, office permissions, application/file ownership checks,
  payment validation, and paid/published-result gates. This rule does not retire
  employee sessions, Stripe Checkout sessions, signed upload credentials, or
  tab-scoped form draft retention.
- Retired token-only URLs show recovery guidance and remove the fragment locally;
  do not guess the application ID, recreate token tables or accept obsolete cookies.
- Future internal-only access should reuse employee authentication when implemented;
  this policy alone does not enable a gate or activate Production.

## Customer Status and documents

Use one Status layout/data contract for live and isolated test applications.
`source=preview` selects data only: show a small test label, not a separate receipt
or simplified test page. Show available saved service, education, qualification
associations, quote, delivery and mail details in shared sections; missing historical
fields remain explicitly unavailable.

Keep the lookup and result sections on the pale-blue page surface. Lead with the current status and show a released report near the summary. Use the flat Step 3 review template for saved application details. Only the draft supplies Edit actions. Read submitted fees from the saved quote and any confirmed office adjustment. Put the next-step guide beside the content on wide screens and in a bottom-right popover on narrow screens.

Organize Status into application status, supporting documents, payment and report
delivery. Gate controls by connected capabilities: never give isolated IDs a
production payment link or an invented deadline. Clearly label test payments;
keep staff notes and unreleased reports private. Implementation scope comes from
[current status](../status.md), not the older intake-only milestone.

On Status, use blue for online payment and green for Zelle bank transfer.
Pair each color with a label, icon and radio control. When both methods are
available, leave one row of space below the Zelle total so the action stays
at the same height when the card fee disappears.

Use the same uploaded-file list, drop zone, queue and upload action on customer
Status and the pre-evaluation result page. Each flow displays its own accepted
formats and limits. Ready pre-evaluation files link to the authorized download.

For formal applications with saved service details, show each selected service
with its turnaround and associated qualifications. For records that lack those details,
show the saved service name as plain text aligned with the fields below.

Omit the page-level Refresh and Check another application buttons from all
Status result footers. Keep refresh controls beside the uploaded files and
pending formal payments. Eligible pre-evaluations retain Cancel on local and
Preview result pages only.

Document selection/upload actions are orange; saved rows, checkmarks and completion
feedback are green. Keep file limits and office help compact/readable on phones.
Completion audio supplements visible feedback. Preserve the saved application's
document context through refresh and do not present a failed upload as saved.

## Dedicated pre-evaluation

New applications use the general three-step form above. Include required residence
country separately from study country, one education and the catalog price
plus a single processing fee. Show the total on Evaluation and in the application.
Review requires the existing terms and disclaimer.
Preserve per-service retry IDs, drafts and Start over. Submission opens the saved
application's document section; never show an unsaved-preview notice for this
connected service. Keep saved URLs and the `#documents` anchor. Use the formal
Status layout, summary, office request, fee breakdown and application review.
Keep the application ID on its own line. Show the original degree and institution
with the payment action or released U.S. equivalency, above the uploaded files.
Keep the reading surface flat. Use Liquid Glass for the responsive next-step
guide and document actions.

Supporting documents remain optional. Show an explicit continue-without-documents
choice only before any upload begins on a new unified application. Pending or
failed uploads and staff-requested materials must use the existing recovery flow.

Offer payment only when the current assessment is ready. Distinguish staff
review from a request for documents. Display the active message to the applicant
with its original line breaks and link to the upload section. During supplemental
uploads and reassessment, label the last paid release as a previous result until
its replacement is published. Hide both results after a full or partial refund.

Use `/application` for intake and `/status` for both services. Route by the
Application ID and show the relevant documents, payment and result controls.
On the new website, old pre-evaluation start and lookup paths redirect to these pages.

Display current and previous U.S. equivalency headings in English title case.
Preserve common degree abbreviations and keep short hyphenated words together.
Leave the stored result and the explanation unchanged.

Below a released result, group two localized Liquid Glass actions. Use navy
for the primary action and pale blue for the secondary one. Stack them at
phone widths. **Continue To Credential
Evaluation** opens `/application?service=evaluation` with formal evaluation
selected. **Learn More About Credential Evaluation** opens `/evaluation`.

Customers use the complete Application ID or reusable confirmation link. Add no
registration, password or extra email-verification step; label lookup as application
status. Keep ID/education visible and show payment/assessment progress. Release the
preliminary result automatically after confirmed payment, subject to workflow guards;
retain staff correction. Confirmation includes education/fees; result mail includes
paid equivalency/reasoning. Customer controls are multilingual; assessment text and
mail remain English. Staff sign-in is separate.

## CRM workspace

### Access and shell

- Preserve `/admin/CRM` and the intended existing app-domain address. Canonicalize
  prefixed staff URLs and lowercase `/admin/crm` to unprefixed English staff routes.
  Hide language controls and preserve the customer's saved website language.
- Login: compact email/password card, full logo, navy action, cool-white surface,
  visible labels and password visibility control. No registration, password recovery,
  email-link login or repeat invitations. The owner maintains staff accounts;
  [staff-auth.md](../staff-auth.md) owns account/permission configuration.
- Enforce office scope on the server before returning statistics, searches,
  documents, payment data or exports. Selectors show only permitted offices and
  authorized Unassigned; selecting an office never grants access.
- Formal/preliminary evaluations share the sidebar, status tabs, table/mobile
  rows and right detail drawer. Older list/detail/preview URLs open the matching
  workspace state. Keep persistence through authorized APIs, with real success/error
  feedback. Clearly explain unavailable bulk-import/payment-draft actions.
- Order the sidebar and mobile drawer as All Applications, Credential Evaluation
  and Pre-Evaluation. All Applications combines all authorized cases. Credential
  Evaluation (`view=formal`) includes formal and imported orders and excludes
  pre-evaluations. Pre-Evaluation shows only preliminary assessments.
- Show Test (`source=preview`) only to the active `tech@meiyugroup.org` staff
  account. Enforce the same rule on the server and retain office restrictions.
  Keep Payment out of navigation while preserving its direct URL and each
  application's Payment shortcut. Hide all four overview cards
  and workspace-level Documents entry/strip; Documents belongs in the case drawer.
- Start content at the heading: no breadcrumb/live-data/date/avatar top bar or empty
  statistics area. Mobile navigation sits by the heading; sidebar retains refresh
  and account controls. New application/import-dialog shortcuts use `/application`
  in both Live/Test. Test labels and unavailable delivery actions reflect capability.
- Desktop navigation uses a 72px icon rail with accessible labels/tooltips, active
  state, refresh, website and account actions. The same icon-only hamburger
  button opens navigation from the desktop rail or the mobile heading. Navigation
  and application details share a modal drawer, entering from their respective
  edges and filling the mobile viewport. Each has a top-right collapse button
  that stays visible while scrolling on mobile. Both controls have a transparent
  background, no border and a 44px square target. Respect reduced motion. Center the standalone AET emblem above
  navigation in both the desktop sidebar and mobile drawer. Refresh and Visit AET
  use the same borderless icon-and-label style as the navigation links.
- Keep the [Ava Dashboard](../ava-customer-service-data.md#staff-dashboard)
  under Tools for Tech only. Use a flat summary, daily trends and one row
  per conversation. Open the full exchange in the right detail drawer.
- GPA calculator and all other sidebar destinations use their leading feature
  icon and text only, with no trailing outbound-link arrow. Opening a new tab
  does not exempt a link from the [global arrow prohibition](README.md#interaction-accessibility-and-language).

### List and drawer

- Apply [Flat Content and Liquid Glass](README.md#flat-content-and-liquid-glass)
  to all three application lists. Place the table, stacked phone records
  and loading skeleton directly on the workspace background. Omit the outer
  card, border, rounded corners and shadow. Keep the sticky header aligned
  with the page gradient and hide scrolling rows beneath it. Separate cases
  and desktop rail groups with spacing. On hover, tint the whole row with
  translucent brand blue (5%, 16px radius) and give the targeted shortcut a
  stronger tint (9%, 10px radius). Keep keyboard focus clearly outlined.
- Use the floating `GlassTabBar` for All, Paid and Completed with icons above
  labels. Let the component draw the glass and animate selection. Use a navy
  pill for the selected filter and omit any enclosing capsule. Keep search
  separate, expanding beside the filters on wide screens and above them on
  phones. Keep the field translucent when focused or filled.
- Use Poppins 500 body / 600 names, headings and emphasis. Primary table text:
  14–15px; secondary: ≥12px; mobile client names: 16px.
- Lead with continuous row number, Updated At, then client/application information.
  Keep the first two desktop columns compact and show the full application ID
  beneath the evaluee name, wrapping long IDs across two lines.
  Load the next 20 cases as the user scrolls. Keep the filter dock accessible
  and use the full desktop viewport for the list. Updated At is `YYYY-MM-DD`, no time;
  show Created At alongside Updated At inside the overview drawer.
- Use Evaluee Name for list/drawer/search/sort/export: stored Mr./Ms./Mx., first,
  optional middle and last name. Never substitute contact name or infer a title.
- Replace initials with stable BOS/NYC/MIA/LA/SF badges, consistent office color,
  full-name accessible text/tooltip; omit a separate Office column.
- Education and Service remain separate: academic degree/institution/country/study
  period are not application purpose. Explicitly show missing records as plain text.
- Clicking a row opens its drawer; keyboard Enter/Space also works. Omit the final
  arrow column. Education, Service and Payment each open their own drawer tab.
  Use a small leading right-panel icon and blue text with a full hover/focus
  highlight and touch target. Align the three desktop targets at the top and
  their secondary lines at the bottom of each row when a title wraps.
  Keep empty education values as plain text.
  Payment precedes Status and opens its own tab; preserve payment-state colors.
  Mobile rows keep the same shortcuts, education/service and Updated At.
- The Status badge opens a GlassMenu on desktop rows, mobile rows and Overview
  when an action is available. Use a chevron only on actionable badges. Keep
  the resting list lightweight and mount the glass anchor only during use.
  Confirm a write in a GlassDialog showing the evaluee, office and status change.
  Start focus on the safe action. Use explicit wording for cancellation and
  retain the list position after saving. A document or release review opens
  Documents without changing status.
- Open Due Amount in the Payment drawer from the desktop or mobile row shortcut.
  Keep the saved fee visible while editing in a USD GlassInput. Separate Clear
  from Cancel and Save. Use a GlassDialog to compare the two values and describe
  the email effect before confirmation. Distinguish $0.00 from a cleared legacy
  amount (N/A). Replace Edit with a lock explanation after payment.
- Place Payment Status above Due Amount. Reuse the Status pill and GlassMenu
  for eligible manual actions. In a GlassDialog show the applicant, office,
  status change, amount and payment time. Label a refund as a CRM record
  and use a destructive confirmation. Keep the Stripe label and lock visible
  on current cases. Show manual events below Paid At with the latest first.
- Show Paid At below Due Amount. Use one GlassDateReel for the local date and
  24-hour time. Label the time zone and compare the saved and proposed times
  in a GlassDialog. Keep Clear separate and state which payment status remains.
  Show a lock and Stripe attribution for provider-managed timestamps.
  In the list, pair the local date with the formal payment state. Label a preset
  and identify the original paid date after a refund. Keep the full instant and
  zone in Payment. Show an additional count beside the first degree when needed.
- A small blue truck in Service indicates recorded mailing, using legacy or saved
  test delivery selection; absent/no delivery gets no icon. Narrow desktop tables
  scroll locally rather than dropping columns.
- Below Status show estimated timing with a 6px elapsed-time bar, remaining/overdue
  days and a muted completion date on one line (`Before YYYY-MM-DD`).
  Use green for more than two calendar days, amber for zero to two and red for overdue.
  Calculate elapsed time from payment to the estimated deadline. Historical formal
  orders follow the original 1 pm Eastern cutoff. New formal orders use the saved
  turnaround and the handling office's 1 pm cutoff. Only Paid qualifies for a
  countdown. Presets and refunds retain the date. Omit timing for missing payment
  dates, unknown turnaround, completed or cancelled cases, and other order types.
  Show the same timing in mobile rows and preserve the existing case notes.
- Detail drawers occupy half the desktop viewport (535px minimum) and the full
  mobile viewport. While details load, show a skeleton for the identity, badges,
  tabs and fields. Keep the close control available.
- Keep the identity header, service/status badges, tabs and open/close
  behavior shared across Live/Test. No embedded customer “Application saved” receipt.
  Matching visuals do not enable writes; gate v2 operations on the connected workflow
  capability and enforce employee/office authorization on every staff request.
- Keep five tabs in the same order across current, historical and Test applications.
  Use Overview, Education, Service, Payment and Documents. Standalone payment
  records and imported orders keep their applicable sections only.
- Keep the compact identity header, inline copy action and sticky glass rail.
  Use text-only `GlassTabs` with the hybrid surface and a navy selection.
  On smaller phones, fade only edges with hidden tabs and expose unframed
  scroll arrows. Scrolling the rail leaves the selection unchanged.
- Use the Review Summary and Status sections, borderless fields and qualification
  rows. Group content with headings and whitespace. Use two field columns on
  desktop and one on phones. Reserve Liquid Glass for interactive controls.
- Overview separates client and evaluee names, shows order information and
  folds available activity and email delivery into Activity History. Keep
  imported order notes without inventing contacts or schools.
- Keep known identity and tabs visible while historical sections load.
  Keep Payment controls in place during refresh. Offer retry alongside the
  summary if details are unavailable.
- The blue service label shows saved selections in this order: Document by
  Document, Course by Course, Expert Opinion Letter, Position Evaluation,
  Translation, Customized Evaluation, Pre-Evaluation. Join selections with
  commas and show FCE when no recognized service is present.
- Lead each Education row with the degree, followed by school, country and
  study period in month/year format. Service groups the selected work, delivery
  and applicant notes. Keep client-facing messages and staff notes in separate
  forms with their own save actions. Preserve preliminary assessment tools.
- Show saved charges and confirmed adjustments in Payment using the Status fee
  breakdown. Keep historical fee descriptions with the service they describe.
  Never reprice an application from the current catalog for display.
- Keep the Status shortcut beside the name when a customer link is available.
  Test links retain their preview context. Keep 44px touch targets.
- Documents show Dropbox names, sizes, update dates and manual refresh; open preview
  through the office account. Recheck staff application access per request. Use the
  saved office/name/application-ID resolver shared with Status; a preview database
  flag does not isolate storage accounts. [Dropbox](../dropbox.md) owns storage rules.
  For historical formal cases, use the shared supporting file row with a
  full-row preview link, modified time and a glass Refresh control. Distinguish
  an empty folder from denied or unavailable access. Keep the active tab
  visible on resize and use the existing scroll controls on narrow phones.
- Keep explicit final-report release and other workflow actions capability-gated.
  Keep the status shortcut in Overview. Requests from Documents open the
  client message form in Service. Put payment verification in Payment and
  private PDF drafts and release in Documents.
  Save feedback refreshes the drawer and list. Never expose a draft download to
  customers; publication requires paid status and a report matching current inputs.
- Customer Status shows the confirmed total and quote explanation, missing-material
  request, and released report download. Hide “awaiting quote” after confirmation;
  preserve the original estimate and paper delivery details for comparison.

### GPA calculator

Open `/admin/gpa-calculator` in the current tab. Reuse the CRM rail, navigation
drawer and staff access rules. Highlight GPA Calculator under Tools. Place course
input and summary directly on the workspace background, side by side on desktop
and stacked on phones. Keep the input boundary visible and the grading scale
collapsible. Place the navy glass Calculate GPA button directly below the
input. Show Copy summary beside the result heading once a result exists.
Editing or clearing the courses clears the previous result. Omit the course
reset button and floating toolbar.

Start each page load with AET's default scale (A+ = 4.35). Let staff edit points
inline and highlight changed values. Keep the Custom indicator visible when
collapsed. Restore defaults resets only the scale. Once calculated, update the
summary as points change. Hide the result and copy action for invalid values.

Accept one course per line with tab- or space-separated names, credits and letter
grades. Report invalid rows by line number. F and WF share one value. P, CR and T
count toward total credits only. Display and copy the same preformatted GPA
Summary from `aet-app`.
Keep all 14 grade rows, including zero counts, in order from A+ through D-
followed by F/WF and P/CR.
Preserve tabs, separator lines and six, three and two decimal places for
GPA, total credits and grade subtotals respectively.

## Internal event calendar

For `/admin/calendar`, follow the owner's Google Calendar reference: a full-width
white month grid, thin neutral dividers, centered dates and a blue circle for
today. Keep the header compact and filters secondary; omit promotional copy,
summary cards and an upcoming-events rail. Use scoped Arial/Helvetica typography
and blue/green/purple category colors within this calendar only.

Timed month entries use a colored dot, time and one-line title. Date-only source
announcements use a solid bar, with their unconfirmed time retained in details
and the schedule view. Show three entries before a more-events popover; the
popover and detail dialog expose complete titles. Phones default to Schedule,
with full titles and explicit times. Never infer a time or recurrence from an
incomplete announcement. Read only dated records from the saved event archive;
unverified leads and artificial fixtures do not enter the page. Group colors and
filters by organizer rather than inferred AICE affiliation. Preserve original time
wording when its timezone is unknown. For a series without individual session
dates, show the announced opening session and retain the full range in details.
