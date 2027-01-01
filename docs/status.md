# AET Implementation Status

## Current stage

**December 31, 2026.** The [Ask Ava release](archive/ask-ava-2026-12-31.md#production-verification)
went live with website commit `6f7b3bd`. The December 29 check recorded
the AET App version as `16fa9a9`.
Direct application links preselect the requested service in English, Chinese
and Spanish. All three production homepages link to the new Credential
Evaluation form through Apply Now and Start Online Application. The old
application, Status and staff login pages remain active. The legacy Stripe
handler now filters new-site events and guards against duplicate settlement.

The local homepage hero displays the BBB A+ rating, standard evaluation
starting price, turnaround, rush availability and 30-minute email response time.
The introduction to AET’s work since 2009 sits above two equal desktop panels
with six linked service rows. The first two links highlight the matching
report on Evaluation. Expert Opinion Letters opens its dedicated page.
Mobile retains the full-width evaluation panel and
the horizontal rail for other services.
One scrolling row of 16 institution logos below the hero links to Evaluation in
the active language. Evaluation and Expert Opinion Letters show the same logos
in two rows directly on the page background with the header's localized
Apply Now button below them.
Homepage section labels and the featured evaluation card are unnumbered.
The four application steps retain their numbers.

The [shared footer](../components/site-footer.tsx) has a row of social icons
and three navigation columns on desktop. On phones, Evaluation, Payment and
Contact stay visible above three expandable groups. Blog, legal links and the
full copyright remain visible when the groups are closed.

Customer pages with the shared footer include a localized [call link](../components/floating-call.tsx)
in the lower right. Its circular button shares the tinted glass style of
[contact and quote buttons](../components/ui/contact-us-link.tsx). The link
keeps its native dial target and moves clear of nearby controls with or without
WebGL. It defaults to Irvine. The [office lookup](../app/api/call-office/route.ts)
uses Vercel's IP-based city, state and country to switch the link to Boston
for Boston and the five boroughs of New York City. The lookup stays available
when online applications are closed. Local desktop and mobile
layout checks covered all 134 sitemap URLs and 33 additional customer URLs.
Local routing tests used simulated request headers. Staff pages retain their
own layout.

The three local Contact pages show email instructions directly above
the [office map](../components/offices/office-map.tsx). The map and glass
tabs select one of five U.S. offices, starting with Irvine. Local hours and
all contact channels appear beside the selector on desktop and below it on
phones. A full-width Google map follows the selection. Other Offices
expands to show Beijing and the limited services in Taiyuan together.
Existing office links still work. Spanish retains its dedicated phone line.
The office selector appears before the homepage reviews and above the
About photo archive. The homepage quote section uses a larger map and
contact details on desktop. The quote and Email application maps keep
separate city selections and email subjects. Miami, Boston and Los Angeles
show their own contact details beside a Google map.
Beijing shows its phone, email, QQ and address without a map.

The local Evaluation hero shows the standard starting price, turnaround and
same-day option alongside a [diploma illustration](../ASSETS.md#evaluation-hero).
Its application button uses the same tinted Liquid Glass link as the
homepage hero and retains the service-specific label.
The hero link and fee summary show the $19 pre-evaluation price. The link
opens the localized application with pre-evaluation selected. The expanded
fee note explains the processing fee and total.
The definition keeps both terms in bold without Wikipedia links and ends
with the header's Apply Now button. A single index entry covers the
evaluation types and report guide. The California contractor guide follows
the fee tables and the blue View Full Pricing button. The page index tracks
the current section. Evaluation labels the [two updated PDF samples](../ASSETS.md#evaluation-report-samples)
by service in all three languages. Evaluation and the formal application
share the original URLs. Document-by-Document opens the four-page bachelor's
example and Course-by-Course opens the six-page doctoral example with GPA.
Evaluation and Expert Opinion Letters link to the same six English guides
in all three languages. The Evaluation introduction also links to four of
the guides. Evaluation highlights inline links in blue and makes each
article title a full-row link. The five AI summary links follow the article list.

Evaluation types and Why Choose AET each use four equal-width Liquid Glass
cards on desktop. Both rows scroll horizontally on mobile without arrows
or counters.
The report guide compares three common goals using standard prices and
turnaround times from the same catalog as Pricing.
On Evaluation, six [fee tables](../components/pricing/evaluation-fees.tsx)
open independently in a flat list. Closed rows show the starting or fixed fee
and the corresponding turnaround or report format. Expanded rates appear
side by side on desktop and one per row on mobile. Pricing keeps its tables open.
Why Choose AET shows four benefit cards in every language, with the
existing WES/ECE comparison below them in Chinese and Spanish.

The local homepage lists pre-evaluation results within 24 hours at less than
20% of the cost of a Credential Evaluation. The Evaluation rate table still
lists 24–48 hours.

Locally, all layouts share one fixed background with two subtle, static
CSS gradient layers.
The homepage fact cards use Liquid Glass with a translucent CSS fallback
when WebGL is unavailable.

The local homepage and Evaluation page use the same
[four-step guide](../components/scroll-stories.tsx) with
[localized screenshots](../ASSETS.md#online-application-screenshots--december-29-2026)
of the current form and Status uploader. Next.js serves optimized versions
of the [original screenshots](../components/application-screenshots.ts).
Browsers use the displayed width to select an image, with separate size
estimates for the homepage and Evaluation. Both pages use GlassLens for the
Online and Email tabs and the same Apply Now button in the introduction and
step 4. Above 760px, both align the introduction with the main heading and
the button with the tabs. Large screens pair each step with a pinned image
that changes on scroll. Both pages share numbered glass cards and four dots
below the rounded screenshot. Only the current step lights up.
Short windows and reduced motion show each image
beside its step on desktop. Mobile uses swipeable cards.
The hero application button, the guide and the pre-evaluation link share
[HomeAction](../components/ui/home-action.tsx). These tinted glass links retain
their localized destinations and solid colors without WebGL.
Both pages support keyboard navigation and show both sets of instructions
without JavaScript. Switching methods keeps the heading and tabs in place.
Email shows three steps and a PDF form link above the office map. Selecting a
city updates the local phone, email and application recipient. Boston uses
its other-services number for evaluation inquiries.

Public pages, including the Blog and campaign page, share a sticky
[Liquid Glass header](../components/navigation-panel.tsx). The main action
defaults to Apply Now. On Certified Translation, the header, illustrated hero
and introductory quote buttons link to the three steps at `#apply`. The
compact [office map](../components/offices/office-map.tsx) at `#areas`
shows one of five U.S. offices at a time. The quote button opens an email
to the selected office with a localized subject. The hero uses
the shared document rates and the Irvine phone number. Below it, the compact
[trust bar](../components/trust-bar.tsx) links to the ATA, BBB and Google
[sources](../ASSETS.md#certified-translation-credentials--december-30-2026).
Service and language menus use one glass panel each. The first paint uses
matching CSS glass until WebGL draws, or throughout the visit without WebGL.
The glass extends above the viewport so scrolling content stays behind it
all the way to the top edge.
The [navigation highlight](../components/navigation-highlight.tsx) follows
the current section. Office pages select Contact, articles select Blog and
service menus check the current link. Local checks covered initial navigation
markup on 42 URLs in three languages, desktop and mobile interactions,
delayed scripts and the mobile Apply Now link above the hidden phone button.

The [Certified Translation guide](../content/certified-translation/README.md)
shares the Evaluation page's active index, glass cards and pricing controls.
It uses the [shared carousel](../components/testimonial-carousel.tsx) with twelve undated
translation reviews and places sample PDFs alongside the rates.
Visitors can expand shipping options, language groups and seven questions.

The homepage, Certified Translation and English Google Ads landing page share the
[FAQ accordion](../components/faq-accordion.tsx) locally. The ads page starts
expanded and the other two start collapsed, including without JavaScript.
The homepage has six questions. The online application, pricing and USCIS
answers use the same [Apply Now button](../components/ui/home-action.tsx) as
the header and the online guide. The price and turnaround come from
[shared rates](../lib/pricing.ts). The homepage, service pages, office pages,
Pricing, application help, Blog and campaign page share the contact button
style. Inline links retain their text styling.

The migration routes desktop and mobile Apply Now, the campaign
header and in-page application links through [one selector](../lib/public-application.ts).
Local and Preview open the localized form with the requested service selected.
Production public cutover requires `PUBLIC_EVALUATION_LINKS_ENABLED=true`
after acceptance. The same setting moves historical formal CRM links and new
fee notices from the old portal to Status with the original ID.
The customer page retains historical file and fee handling
and offers office contact when online payment is unavailable. The production
walkthrough reached service details for each flow without submitting an order.
Live payments, delivery and the historical order handoff remain open.

Both services passed end-to-end testing on main Preview. The
[pre-evaluation check](archive/unified-preeval-preview-2026-11-12.md) covered
document transfer, AI assessment, Sandbox payment, result release and email.
The [formal evaluation check](archive/unified-credential-preview-2026-11-12.md)
covered staff review, a revised quote, Sandbox payment and publication of a
downloadable PDF. The next step is [controlled Production acceptance](#next-milestone).

The Production CRM combines new evaluation applications with historical formal
applications, imported orders and pre-evaluations. Employees can search, sort,
page and export the records visible to their offices. Historical pre-evaluations
require unassigned access because the original records have no office field.
Eligible historical formal payments can be edited in Production. New submissions use the six-table schema.
Local CRM Live includes current Production evaluations and pre-evaluations
alongside history. Local `/status` checks isolated Preview first. Production
records require active staff access to the assigned office on both pages.
The [local readers](../scripts/database/crm-local-current.sql) expose indexed
supporting file metadata. Local Status tests keep uploads and payments separate
from the original application.

The local [Status shortcut](crm-parity-checklist.md#1-status) passed desktop
and phone checks in the list and Overview. It routes current formal cases
through the existing workflow. Legacy formal and import writes require the
owner-applied function and deployment. Local live history permits a read-only
preview. Pre-evaluations keep their separate process.
The local application drawers share five tabs across new, historical and Test
records. Overview includes available activity and email history. Education and
Service reuse Review Summary sections. Payment uses the saved Status quote
when available. Documents keeps file and release actions permission-based.
Service contains separate client message/status and internal notes forms. Saving either preserves the other draft during the list refresh.
Information requests identify the applicant or test inbox when email is enabled.
Pre-evaluations retain their shorter notes limit. Their Overview shows the
saved equivalency. Service reuses the customer Status result and assessment
basis, with Edit result on eligible current cases. Documents shows upload times
for indexed files and modification times for historical Dropbox files.
Hosted history and local Live indexed previews require updated database readers.
The [Due Amount editor](crm-parity-checklist.md#2-due-amount) opens in
Payment. Legacy formal submissions lock after payment. Zero and Clear are
distinct and silent. Positive fees use the saved applicant and office.
Both local CRM drawers use the same Confirm Quote form and server pricing
limits. Translation and customized evaluation share one additional fee.
Checkout rules are unchanged.
Both formal CRM drawers share a PDF picker in Documents. Staff can review
the file name and size, change or remove the selection, then upload a draft.
Choosing a file does not upload or release it.
The [Paid At editor](crm-parity-checklist.md#3-paid-at) supports setting,
changing and clearing dates for Pending and Expired legacy formal payments.
Current Stripe timestamps are read-only.
The CRM menu and eligible Application → Payment panels share **Create payment link**.
Standalone requests use a staff-selected office, amount and description.
Linked requests recheck the saved balance and use the existing application checkout.
In local tests, reopening an unexpired linked request with a matching paid receipt
shows **Payment received** and no checkout action.
The local Live reader is read-only. [Preview verification](archive/crm-payment-links-preview-2026-12-30.md)
confirmed a Boston standalone payment and a Miami application payment with signed
Stripe test callbacks. Production still needs the [private request table](../scripts/database/crm-payment-links.sql)
and separate verification.
The [Payment Status editor](crm-parity-checklist.md#4-payment-status)
offers **Mark as paid** on eligible current and legacy formal applications.
Staff enter the payment method in Notification notes and an optional Payment ID.
Both stay in staff payment history. Current orders queue the standard receipt.
Legacy orders preserve their original reference and support recording refunds.
Payment and application status use the same GlassMenu animation. Desktop
and mobile checks with sample records confirmed the yellow Pending and
Expired controls and the green Paid control. Eligible legacy records show
the glass button while the transfer check runs. It stays disabled until
the check confirms an available action.
Locally, **Payment Activity** appears only when an application has payment
records. Staff can still read the history within their office scope. Only
`tech@meiyugroup.org` can use **Verify Stripe payment** for a pending
formal or pre-evaluation Stripe Checkout with a saved session. The staff
endpoint rechecks the current payment state before contacting Stripe.
Customer payment refresh and signed callbacks remain available.
The Payment drawer shows separate manual events and preserves the original
payment reference. Stripe status remains read-only. Legacy formal Payment
edits and audit writes now share a TypeScript transaction. Local PostgreSQL
checks passed with a restricted role. [Preview verification](archive/crm-payment-preview-2026-12-21.md)
passed with synthetic orders. [Production access and read-only verification](archive/crm-payment-production-2026-12-21.md)
passed after deployment. Production writes and delivery to controlled recipients remain untested.
Application status, payment status, due amount and payment date share a
[CRM confirmation dialog](../components/ui/README.md#confirm-a-crm-change).
Desktop and phone checks with mock records preserved the layouts, keyboard
focus and read-only behavior.
Desktop and phone checks covered a historical record in local CRM and the five
tabs with sample data. The connected local Test list remains unavailable.
All three application lists use 20-case scroll batches and render around
the visible range. The lists and loading skeleton share the workspace gradient
and use spacing between records on desktop and mobile. The desktop header
stays aligned with the gradient while scrolling. Rounded highlights distinguish
the hovered row and its Education, Service and Payment shortcuts.
The desktop list shows full application IDs below each name and keeps dates
on one line. The [December 21 Production comparison](archive/crm-parity-2026-12-21.md)
matched 40 consecutive Miami cases across the first two batches. Production
now has the staff-scoped history batch function and all six feed indexes.
The [database verification](archive/crm-feed-indexes-2026-12-21.md) matched
the second batch against full history for three staff accounts.
The local CRM uses a floating [GlassTabBar](../components/crm/workspace.tsx)
for All, Paid and Completed. Search expands beside it on desktop and above
it on phones. The [drawer](../components/crm/case-navigation.tsx) and
[standalone sample](../components/crm/crm-preview.tsx) use text-only GlassTabs
with a hybrid surface. Local checks covered both layouts, switching
sections, clearing filters and returning focus on search close.
The desktop and mobile CRM share **All Applications**, **Credential Evaluation**
(formal and imported orders) and **Pre-Evaluation**. All retain office restrictions.
GPA Calculator opens in the same tab at `/admin/gpa-calculator` and shares
the CRM sidebar. The previous CRM tool URL redirects to the new staff route.
Calculate GPA sits below the input. Staff can edit grade points for the current
page and restore the AET defaults without clearing courses. Existing results
update with the scale. The displayed and copied text share the original 14-row
GPA Summary format, including grades with zero courses.

The customer GPA pilot at `/gpa-calculator` estimates an unofficial GPA for a
single program in local and configured Preview environments. Uploads go to
OpenAI after confirmation. The server checks printed keys, attempt counts and
totals, then applies a matching [AET credit catalog](gpa-credit-knowledge.md)
rule or verified course weights where available. It can use one more request
to recheck the document or look up a public grade scale. Only public academic
context enters search. The [review skill](../.agents/skills/aet-gpa-review/SKILL.md)
informs the lookup. The server retains the usable reading if follow-up fails.
It does not store transcripts or create applications.

For unresolved marks, the worksheet can suggest a [grading table](gpa-credit-knowledge.md#grading-tables-for-user-confirmation)
based on country, school, region, level and scale. Users can check the source,
preview the intervals and confirm once for the applicable courses. Where the
denominator is unclear, the worksheet asks users to confirm percentages.
Undo preserves manual choices. Both operations run in the browser.

The worksheet chooses one consistent weight for all graded attempts. It
prefers supported US credits or Carnegie units, then original credits, then
hours of a single kind. Users can select equal weighting explicitly. Estimates
based on relative weights make no US credit claim. Missing grades, unresolved
grade mappings, incomplete files and mixed educational levels still block GPA.
Users can confirm the roster beside each missing-course warning, jump to
missing fields, edit weights separately and review the grade subtotals.
Flagged rows with valid data count toward the estimate. Changes recalculate in
the browser. The AET scale remains available in the Liquid Glass accordion.
Historical scales and repeat comparisons remain [offline](../scripts/gpa/evaluate.ts).

In the [grading table comparison](archive/gpa-scale-benchmark-2026-12-24.md),
10 of 19 group B transcripts produced automatic estimates. Simulating
acceptance of all five suggestions brought coverage to 12, with 11 exact
matches on the current AET scale. Optional equal weighting reached 16
with the same 11 exact matches. Its largest error was 0.43.
These programs informed the catalog. Test independent schools before
generalizing. [Diploma excerpts](archive/gpa-diploma-benchmark-2026-12-24.md)
remain optional. The [December 24 discussion](archive/gpa-decisions-2026-12-24.md#where-users-got-stuck)
records three cases where users needed help to get an estimate.

One Liquid Glass progress bar replaces the upload button during analysis. It
shows the current file, elapsed time and an estimated percentage for the batch
based on bytes sent, time spent reading and streamed review rounds. It reaches
100% once every file has returned course rows. The indicator then shows whether
the GPA is ready or courses need review and updates as users edit the list.

Only active staff signed in as `tech@meiyugroup.org` can open **Test** or access
its staff APIs. Production directs Test to the dedicated Preview CRM after login.
Local Test list loading is blocked by the missing legacy Preview relation
`aet_preview_evaluation.applications`. The local Live lists load independently.
The [local list](archive/crm-parity-2026-12-21.md#list-field-verification) shows
payment dates and additional degrees on desktop and mobile. Only open Paid
formal cases with a known payment time and turnaround show a countdown.
Presets and refunded times remain visible without a deadline. On December 21,
two paid historical cases showed approaching deadlines in the old CRM only.
The [timed history function](../scripts/database/production-crm-history.sql)
is now installed in Production. Hosted deadline display still needs verification.

Historical applications share one detail drawer. The [section reader](archive/crm-parity-2026-12-21.md#drawer-field-verification)
loads contacts, education, selected services and payment details on demand.
The read-only local preview maps one authorized record to the same sections.
Imported orders retain their notes and payment time. [Formal Documents](archive/crm-parity-2026-12-21.md#formal-document-verification)
loads historical Dropbox files on demand and opens a staff preview on click.
Local tests used simulated storage. Hosted access depends on
the [scoped section reader](../scripts/database/crm-history-section.sql).
See the [active checklist](migration-checklist.md) for tasks and
[documentation index](README.md) for module guides.

On main Preview, office-authorized staff can edit a formal application's final
amount in Payment until its first checkout. Customer Status, the fee update
email and Stripe Sandbox showed the revised amount in the November 20 test.
The customer Status fee breakdown now shows the office adjustment and revised
total together. The English desktop and Chinese mobile layouts passed local checks.
See the [Preview CRM](https://aet-main-preview-meiyutechs-projects.vercel.app/admin/CRM?source=preview).

The local [application form design update](archive/application-liquid-glass-2026-12-10.md) covers the first two steps. Application and Status share input styling, sidebar tint, the 850px layout switch and the mobile popover. Application and CRM share compact actions. See the [Liquid Glass README](../components/ui/README.md) for component choices, scoped styles and update checks.
Application and Status share the same close button across mobile popovers
and inline yellow notices. The icon sits directly on the panel with a 44px
touch target and a visible keyboard focus outline. In notices it aligns
with the first line of the title.
The shared [GlassInput](../components/liquid-glass/glass-input.tsx) marks
autofilled values with a translucent blue tint and inset ring across the
rounded field. Editing clears the tint. Focus remains visible, validation
errors take priority and forced colors use the browser's styling.
Date and month pickers support wheel input with reduced motion enabled.
Shared controls use the [Liquid Glass 4.0.7 baseline](archive/liquid-glass-2026-12-29.md)
with the existing liquid surface. [Checkbox and Radio](../components/ui/form-choice.tsx)
share native input handling and one check renderer. Selects scroll immediately
when wrapped or grouped options exceed the available height.
Glass controls reuse background snapshots during distant pointer movement
and omit unused WebGL depth and stencil buffers.
Glass buttons keep their shadows stable during pulls and refresh rim reflections
after nearby scrolling stops. CRM menus expand from the trigger and settle into
place. Reduced motion skips the reflection fade and menu bounce.

The local Credential Evaluation form lists New York separately from Boston.
New York orders retain their own CRM access and email routing while sharing
the BOS Stripe account and East Dropbox account with Boston. New formal
uploads use separate office folders and existing files stay in place.
Upload help shows the handling office's email. Formal downloads recover
missing content types from supported filenames. Pre-Evaluation continues
to offer Miami, Los Angeles and San Francisco.

The local Credential Evaluation form and submission API require the evaluee's
date of birth. It remains optional for Pre-Evaluation. Service Details, Review
and formal Status share a [localized checklist](../lib/document-requirements/resolve-requirements.ts)
for selected qualifications. Numbered lists follow the selected report type.
One [Documents and Verification notice](../components/document-requirements/checklist.tsx)
combines original and official electronic record requirements with guidance
for each selected study location. It uses [specific guidance](../lib/document-requirements/countries.ts)
for 206 locations and office confirmation for the rest. The form and Review
explain when paid degree verification is allowed. The Status uploader shows
the review and acceptance reminder in the same notice.
Historical records without saved education links retain general requirements
without assigning a country. Document Credential Translation is an
optional, separately quoted word-for-word translation of academic credentials.
**Licensure / Exam Eligibility** adds exam-specific guidance to the optional
notes field. Review, the receipt and Status share the localized purpose labels.
The form shows common uses, starting prices and standard processing times
for both reports before selection, using the Evaluation page's rate data.
It selects all qualifications by default, preserves manual exclusions and
retains matching turnaround times across report types. Desktop and mobile
checks passed locally. See the [remaining suggestions](migration-checklist.md#credential-evaluation-ideas-for-review).

On Preview, submitting a formal evaluation opens the upload section of the
saved application's Status page. Applicants can copy their ID, upload documents
or return to the summary and upload later using the ID or confirmation link.
Pre-evaluation retains its existing document step.

The Evaluation page and new online pre-evaluations share a USD 19.00 price.
Two [Preview checkouts](archive/preeval-preview-2026-12-22.md) confirmed a
USD 0.88 processing fee and a USD 19.88 total. Formal checkout applies one
processing fee to the latest confirmed service subtotal. Its Preview pricing
check remains open. Existing orders keep their saved amounts.

The local pre-evaluation flow now requires a valid assessment for the current
submission before opening or reusing Checkout. Inconclusive assessments enter
the existing CRM Needs information queue with a staff review flag. Status
distinguishes review from an explicit request and shows the active message
to the applicant. A supplemental upload preserves the last paid, released
result until the replacement is published. Full and partial refunds hide both
versions. Desktop and mobile checks used synthetic records. Isolated PostgreSQL
tests used simulated providers. On Preview, two document-based assessments
passed payment, release and email checks. Both matched the reference degree
levels and fields but omitted an institutional recognition qualification.
The [four hosted edge cases](migration-checklist.md#pre-evaluation-readiness-and-results)
remain open.

The [local comparison of GPT-6.1 Sol, GPT-6.2 Sol and GPT-6.3 Astra](archive/preeval-models-2026-12-22.md)
kept the same prompt and low reasoning effort across 12 calls. The December 22
Preview acceptance used `gpt-6.1-sol`. No hosted settings changed during the comparison.

The local [email gallery](email-templates.md#gallery-access) uses the shared
admin sidebar and mobile drawer. Both the page and navigation entry require the
active Tech account. The change from environment-based access is pending deployment.

## 2026 changelog (local only)

`/changelog/2026` serves the [standalone review](../public/changelog/2026/index.html)
without locale routing. It includes the integration and marketing animations,
13 English screenshot comparisons with Chinese captions, and a mobile
chapter directory. Two interactive demos follow the same fictional inquiry
from report selection to application (`#ava`) and authorized staff review
of replies, timing and estimated costs (`#ava-dashboard`). The review has no
site navigation entry and does not connect to live chat, CRM, application,
payment or analytics services. Changelog deployment is unverified.

## Credential evaluation advertising

Local code includes [GA4 measurement](development.md#analytics) for successful
formal and preliminary applications, public phone clicks and verified live
Stripe application payments. Payment reporting requires the server-side GA4
secret and web stream cookies. Local phone tracking distinguishes six button
placements and covers public legal pages. Blog phone clicks use only
`phone_click`, while `contact_us` tracks Blog buttons leading to the Contact
page. Local and Preview visits skip Google tracking. Verify the event split
and the placement parameter in GA4 after deployment.

The [English landing page](../content/evaluation/README.md#english-google-ads-page)
at `/fce-google/` has a dedicated header with an unlinked AET logo,
the Irvine phone number and Apply Now. In-page phone links also dial Irvine.
The shared [glass button](../components/liquid-glass/glass-button.tsx) resolves
links that React streams separately before reading their styles or cloning them.
The floating link follows the shared footer's city rules. The page opens the
formal or preliminary service through the public link setting.
The trust bar below the hero shares the five homepage facts and links the Google
score to the page's reviews. A compact carousel shows the 16 homepage logos in one row.
The page accepts campaign parameters without locale redirects
and uses `noindex, follow`. [Local checks](migration-checklist.md#credential-evaluation-advertising)
passed. Deployment and Google Ads activation remain separate.

### 2026-11-11 — Evaluation feed trial file

- Added `public/ads/aet-evaluation-feed.csv` with two standard evaluation
  offerings, using the website's listed estimated prices of USD 100 and USD 180
  and processing times of 7 and 8 business days. Descriptions retain the estimate
  qualification; fixed payable totals and service-category eligibility remain
  unverified. Availability reflects the services offered on the public site,
  not a verified fulfillment-capacity check.
- Validated two unique item IDs, all ten columns, UTF-8 CSV round-trip parsing,
  price formats and HTTPS URLs. Both public image URLs and the evaluation page
  returned HTTP 200; image responses were PNG.
- Prepared for the owner's manual upload trial only. No Feed upload or campaign
  activation was performed.

## Terms and document requirements — November 17

Terms of Use now states the applicant’s responsibility to confirm acceptance and
report requirements, no guarantee of acceptance, and possible original/official
electronic record requirements without state-specific limits. Both application
codebases use the general document guidance in EN/ZH/ES Status notices.
The legacy notice’s isolated local component preview passed in-app desktop and
390px mobile checks, including expand/collapse and wrapping. The website’s
`/terms` page returned 200 and displayed the new clauses in the in-app browser
when the dev server was bound to `localhost`.

## Customer access cleanup — November 17 (local only)

Removed obsolete customer session Cookies, 24-hour access expiry, one-use token
exchange and the old four-step formal form. Existing six-table application-ID
links remain reusable; retired token-only URLs now show recovery guidance.
Employee login, office permissions and file/payment/report checks remain in place.
No hosted database, migration, provider configuration or deployment was changed.
The design guide explicitly forbids restoring this customer-session design.
See [cleanup verification](archive/customer-access-cleanup-2026-11-17.md).
The subsequent test-only repair passed the full local suite: 1004 passed, no
failures, 17 historical-snapshot cases skipped without their external fixture.
Calendar, email-preview and configured main Preview test expectations are current;
Preview tests also pass in randomized order.
This local cleanup does not change the joint Production release prerequisites.

## Guarded main integration — November 12

At the November 12 integration, the guarded deployment kept Production application
workflows closed. Public application links still led to the old portal and
Calendar remained public. CRM requires employee sessions and
office authorization. Missing Production staff configuration remains fail-closed.

A dedicated [main Preview](https://aet-main-preview-meiyutechs-projects.vercel.app/zh/application)
now reuses the former dev test configuration. Formal form/review, existing synthetic
pre-evaluation lookup/result/document download and a direct Stripe test webhook
replay passed. Anonymous CRM access is blocked. After owner login, Live/Test list
loading, synthetic-record ID search, office filters and Test detail sections
passed. The current account sees three offices; its Live pre-evaluation list is
empty, consistent with the explicit Unassigned-access rule for legacy records.
No access grants were changed. No new formal submission/email or fresh payment
journey was run in that check. Unified pre-evaluation was subsequently connected
locally; that change is not covered by the earlier hosted acceptance. Production deployment, aliases and environment variables were
verified unchanged by this Preview setup. Source fix `eac0b3c` is integrated into main. See [Preview acceptance](archive/main-preview-2026-11-12.md),
[local integration verification](archive/guarded-main-integration-2026-11-12.md) and
[prior main release history](archive/main-releases-through-2026-11-12.md).

## Unified entry — main Preview accepted, November 12

New pre-evaluation applications now start at `/application?service=pre-evaluation`.
On the updated site, both services use `/status?applicationId=ID`. The ID
selects the appropriate documents, payment and results. Older pre-evaluation
start/form links redirect to the unified intake. Lookup and saved result links
redirect to Status and preserve the checkout return and upload-retry state. `/apply` redirects to the
formal choice after its existing release gate. Public Production CTAs and release
gates are unchanged.

CRM opens the site's `/status?applicationId=…` in a new tab for historical
formal applications in both the live and history drawers.
Historical and current formal IDs use the same Status review for contact,
evaluee, education, services, delivery, fees and documents. The Production
reader checks the current application first. Only a missing ID outside explicit
Preview can use the historical lookup. Saved quotes take precedence over the
historical tariff. An estimate never becomes a balance due. CRM and Status
support [both historical folder spellings](dropbox.md#historical-formal-documents-in-crm)
when an evaluee name ends in spaces. [Order payments](legacy-status-payment.md)
share the payment selector and office-specific Zelle instructions with the
standalone Payment page. Locally, Miami and California show a QR
code only for the verified recipient. Boston, New York and simulated orders
keep manual instructions. Status groups the saved Zelle amount and copyable
memo together and locks the office to the application.
The local [standalone Payment form](../content/payment/README.md#checkout-and-verification)
starts with one office dropdown and no default payee. The three payment
tabs retain the online form. For amounts over $250, the form recommends
bank transfer or Zelle without restricting checkout. The summary shows the selected office, service
and total, with a separate processing fee for Stripe using the application pricing
formula. The server verifies the displayed total before starting Checkout.
PayPal and Zelle amounts are unchanged. Local tests used mocked Stripe
requests. Office and card eligibility for a live surcharge remain unverified.
In the local Status page, Payment links in the header, mobile menu and footer
lead to the current application's payment section. Before lookup they lead
to the application ID form. The summary links to payment details when
available. Pre-evaluations without a payment section show the payment state
in the summary. Card checkout still opens on Stripe.
Switching between online payment and Zelle bank transfer keeps
the action button aligned as the fee breakdown changes.
Current Stripe settlement stays in place. Historical Stripe and
Zelle and current Zelle require Production opt-in. Historical orders retain
their existing portal until cutover. Reported transfers block new checkout
until the office confirms or dismisses the report in CRM. Desktop and mobile
checks used synthetic cases. Signed Stripe simulations and transfer review
passed against disposable PostgreSQL. Production has the private settlement
functions and the unique index for historical checkouts. Customer payment
activation and live acceptance are still pending.

The customer Status production path now also handles unmigrated
`degree-equivalency` records after a current and a historical formal miss.
It reads the original application, payments and education from public tables.
Only paid, completed cases show a saved result. Placeholders direct customers
to the original result email. Historical files are read-only and scoped to
the application ID or a unique email folder. No migration, checkout, assessment
or email is triggered. Explicit Preview stays isolated. Desktop and mobile
checks used simulated paid, missing-result and unpaid records. Hosted verification
and [old link cutover](migration-checklist.md#legacy-pre-evaluation-email-links) remain pending.

On port 3021, local Status supports temporary uploads and Stripe sandbox
checkout for eligible formal applications and current CRM Live pre-evaluations.
Both support a resettable Zelle simulation. Pre-evaluation
tests preserve the saved price and do not trigger analysis or release a result.
[Local testing](development.md#local-status-testing) preserves the original
files and payment state. Authorized staff can use current and historical
Production IDs when Live is enabled. Explicit Preview never uses Live.
With the CRM Unassigned grant, staff can open a historical pre-evaluation
from the local Live drawer's Status button in a new tab. Drafts have no link.
Status shows saved education details and the stored outcome for completed,
paid cases. Older records may lack a separate explanation. Historical
attachments are unavailable in this view.
Local request limits run in the dev process because the old Preview
rate table was retired. Desktop and mobile checks covered a historical ID
and two existing synthetic Preview records, including a released report.
[Hosted verification](migration-checklist.md#legacy-formal-status-links) is pending.

In the local unified form, Boston is available only for Credential Evaluation.
Both application types skip service-only drafts. Choosing an office or
entering an answer enables tab-scoped recovery for up to 24 hours.
The form saves contact/organization, phone, handling office, applicant identity,
residence country, one education and customer notes in existing canonical fields.
Review shows the saved pricing and requires acceptance of the terms. Successful submission opens the saved
application's document section; AI waits for upload completion or an explicit
no-documents choice on a pristine application. Failed uploads cannot be skipped.
Pre-evaluation and formal Status share the layout, progress summary, next-step
guide, office requests, order payment panel, saved application details and upload
controls. Current pre-evaluations offer Stripe and, when enabled, office-specific
Zelle instructions after the assessment is ready. A verified Stripe payment
releases the result automatically. A reported Zelle transfer pauses checkout
until office staff confirm or dismiss it in CRM. Both payment paths require a
current, ready assessment before publishing the equivalency and reasoning
below the summary. The result heading uses display-only
title case. Tinted glass links lead to formal intake and service information.
Each flow displays its own file
limits and submits to its own upload API.
Office-scoped CRM shows the saved contact fields and customer notes.

On Preview, formal Status and CRM read indexed supporting documents. Refresh
reconciles the folder, and CRM also checks on return from a Dropbox preview.
File previews resolve on click. Indexed downloads use the stored File ID.
See [Dropbox verification](archive/dropbox-indexed-preview-2026-12-21.md).

Local checks: 111 focused tests plus 31 six-table integration cases passed,
including submission retry/conflict, office visibility, upload, AI, payment,
result release and deduplicated mail using a disposable PostgreSQL database and
provider doubles. TypeScript and locale checks passed. In-app desktop/390px checks
covered the three-step form, fees, terms validation, draft restore and old-entry
redirect. Those local checks used no hosted providers.

The subsequent [main Preview acceptance](archive/unified-preeval-preview-2026-11-12.md)
passed a fresh unified application, PDF upload/download hash check, AI analysis,
USD 19.88 Stripe Sandbox payment, automatic result release, two delivered English
emails and authenticated CRM Test list/details. Existing direct test webhook is
unchanged during that Preview check. Stripe reported zero pending webhooks.
The November 12 run used the existing Production deployment and configuration. Translation submission is still deferred.

## Credential fulfillment — main Preview accepted, November 12

A new synthetic `/zh/application?service=evaluation` submission completed contact,
education, Course-by-Course selection, translation add-on and paper mailing details.
Staff requested a transcript, confirmed USD 210 catalog fees plus USD 35 translation,
and saw the real Sandbox payment update automatically through the existing signed
webhook. Processing before payment was rejected. The staff-uploaded PDF remained
private until explicit release; the customer then downloaded the identical file.
Confirmation, information request, fee update, payment and report emails each reached
the controlled test recipient once, with no office CC. No tables or cron were added.

[Acceptance evidence](archive/unified-credential-preview-2026-11-12.md) records the
synthetic ID, provider receipts, checks and limitations. Formal reports are prepared
by staff; postal dispatch remains an office task using the saved address. That November 12 run covered Preview. See the [current stage](#current-stage)
for Production acceptance.

## Module progress

| Module | Implemented / recorded evidence | Still open |
| --- | --- | --- |
| Ava AI Platform | [Architecture and access boundaries](ava-ai-platform.md). The [Customer Service benchmark](../benchmarks/ava/README.md) covers 75 synthetic inquiries across English, Chinese and Spanish. [Expanded run and separate 33-case retest](archive/ask-ava-2026-12-31.md#expanded-customer-service-benchmark) | Repeat after changes to prompts, tools, knowledge or model. |
| Ask Ava | The [Ava panel](design/ava.md) streams multilingual GPT-6.2 Sol replies using [local service knowledge](../lib/ava-knowledge.ts). The launcher also supports [Payment, Application and Status](archive/ask-ava-2026-12-31.md#customer-form-launcher) independently of advertising. Visitors can compare formal reports, estimate service fees and check documents by country with shared glass controls. Office questions open the shared five-city US directory with synchronized phone and email actions. Localized application links follow release settings. The panel preserves drafts and reading position and promotes office contact after three turns or an interruption. The [Tech-only dashboard](ava-customer-service-data.md#staff-dashboard) shows conversations, IPs, token usage and estimated costs in CRM Tools. Activity times, date filters and daily charts follow the staff browser’s local time. The shared quota resets at midnight UTC. [Local verification](archive/ask-ava-2026-12-31.md#interactive-evaluation-tools) | [Production checks](archive/ask-ava-2026-12-31.md#production-verification) passed for service recommendations, US office handoff, quota counters and the Tech dashboard. [Data protection](ava-customer-service-data.md#testing-and-manual-activation) remains off. Unmasked conversations and IP addresses have no automatic expiry. |
| Public website | Localized service pages, shared pricing, content migration and redirects. Card rails and testimonials share [scroll tracking and counters](../components/rail-controls.tsx). Card arrows stop at the ends. Home and About mix evaluation, translation and interpretation reviews. Evaluation and the three written translation pages use dedicated selections. Interpretation leads with five relevant entries and fills the remaining seven places with translation reviews. These pages share an undated [12-review carousel](../components/testimonial-carousel.tsx) with untinted Liquid Glass cards and a Google wordmark beside the rating. The carousel shows two full reviews and half the next on desktop, with a smaller preview on mobile. Both layouts use borderless avatars and horizontal scrolling without an arrow row. Left and right keys wrap at the ends when the carousel has focus. Only screen readers announce the range. The rating header contains the only Google reviews link in the carousel. The Evaluation and About page indexes link to the embedded reviews. Service pages, Pricing, Institutions, legal pages and the Blog index share a [breadcrumb](../components/breadcrumb.tsx) with a localized home link. Service, Pricing and legal pages and Blog articles share a [page index](../components/page-index-layout.tsx) with a Liquid Glass highlight that follows the current section. The desktop index stays on the right above the floating buttons. Mobile uses a collapsible list. Evaluation, Certified Translation, Expert Opinion Letters and Payment now share a shipping disclosure with desktop tables and mobile cards, verified locally in all three languages. Local checks matched page, Open Graph and Twitter titles and descriptions to the [English SEO copy](../content/seo/en-page-metadata.json) for 45 URLs on December 10 and the [Chinese SEO copy](../content/seo/zh-page-metadata.json) for 21 URLs on November 20. The local Blog has one English index and 85 English article routes outside the routing middleware. Former language-prefixed blog URLs redirect permanently. All articles share the [title area and contents](../components/blog/article-layout.tsx). The Boston pilot, imported articles and authored guides retain their own body layouts and links. [Vercel Web Analytics](development.md#analytics) passed local checks on public pages. | Confirm hosted page views after deployment, verify CDN hits and compare routing middleware invocations and active CPU against baseline. Retained-content review, official-host acceptance and ownership/indexing checks |
| ChatGPT Ads measurement | Public page-view and Blog CTA click measurement retained from main; isolated from customer/staff routes | Real Pixel receipt and Ads Manager conversion-event setup; no completed-lead instrumentation |
| Shared database | Preview and Production each have the six-table business schema for both evaluation services. The original Production tables remain in place. | Preserve the original tables long-term. Reconcile remaining historical pre-evaluations before redirecting old email links. |
| Pre-evaluation | The unified main Preview journey passed, including uploads, AI, Sandbox payment, result release and customer email. | Verify the live journey and a manual Stripe refund with its resulting customer and CRM state. |
| Failure recovery | Both fixes verified on hosted dev Preview: failed upload replacement, stale-finish rejection, paid-result read recovery and direct webhook replay without duplicates | Broader mobile/provider recovery is deferred; manual refund/state verification remains in controlled live acceptance |
| Unified `/application` | Both services share the three-step form and Status handoff. The local progress indicator uses fixed step positions and a sliding glass marker, verified on desktop and mobile. Local mock submissions verified the light-surface Sweep after confirmation on desktop and mobile, failure and retry, direct receipts without View Transitions, and the reduced-motion pre-evaluation handoff. The Production direct link is open for testing. | Verify both services in Production before switching the public Apply buttons. Translation intake stays on the legacy site. |
| Status and documents | Status and Documents share the localized application ID field and glass lookup button. Status finds either evaluation by ID. Documents also checks the application type and email. Both services share the upload controls. Result pages retain document and payment refresh controls without page-level refresh or application switching in the footer. Submitted details use the same read-only section layout as the application review. Formal status results show office requests first and support direct links to the upload picker. Desktop and mobile file selection were verified with a local fixture. Staff can download or preview supporting files from CRM. | Verify applicant uploads and downloads in both live journeys. Complete hosted recovery and East-account access checks. |
| AICE calendar | Public `/admin/calendar` (Calendar) reads 26 dated records from [saved JSON](../data/aice/README.md). Month/week/schedule and details show source-confirmed Free badges for four events; two unverified leads and one undated record remain excluded. On mobile, Schedule opens at today’s events, the next event date this month, or the last listed date if all events are past. November 25 data and desktop/mobile checks passed ([verification](archive/calendar-update-2026-11-25.md)) | Local update only; database, ingestion, OpenAI refresh and scheduling remain deferred |
| Shared form controls | Native selects share the 14px arrow inset and 44px text clearance. Composite fields have a single focus ring. Application and standalone Payment share [Liquid Glass fields and radio options](../components/application/form-fields.tsx). Status uses the same payment method selector. Round and rounded-square glass controls share the white check animation. Local desktop and mobile checks passed for these forms, CRM sample filters and the calendar. Earlier Blog focus checks passed. | Local UI only. Status payment checks used a simulated order. CRM used fictional preview records. |
| Public search | Blog and Institutions share [search controls](../components/ui/search.tsx), keyword matching and the empty state. Reset restores credential evaluation on Blog and all categories in the directory. Section links reveal filtered institutions. Calendar uses the compact search field with its own filters. | Verified locally on desktop and mobile. No hosted verification. |
| Link icon cleanup | Removed 33 diagonal outbound-arrow icons/text markers across website, CRM, Calendar, application samples, Payment and email preview; removed obsolete arrow-only table column and styling. Local desktop/mobile visual checks passed for CRM sidebar, calendar details and homepage service cards | Local source changes only; not deployed |
| CRM and staff | Employee login and office permissions govern both new and historical applications. Staff can review new orders, edit eligible quotes and publish formal reports. | Verify office ownership and report delivery in the live journeys. Validate historical deadline bars in hosted CRM. |
| Payments | [Boston and Miami formal payments](archive/stripe-formal-preview-2026-12-21.md) passed on main Preview. Both test accounts received the correct Checkout, their separate signed callbacks returned 200 and CRM Test and customer Status updated automatically. Pre-evaluation stays on main. Standalone website Payment is separate. | Check signed deliveries on both merchants after Production activation. Verify live payments and manual refunds separately. |
| Email | Both pre-evaluation emails and all five formal notifications reached the controlled recipient on Preview. The last hosted check predates the Tech-only gallery change. | Verify delivery to the applicant during live acceptance. Scheduled recovery remains deferred. |
| Fulfillment and migration | Formal PDF publication and download passed on main Preview. One historical pre-evaluation was verified in Production under its original ID, including its paid result and attachment. | Verify live delivery of a newly issued report. Staff handle postal dispatch. The [legacy email cutover](migration-checklist.md#legacy-pre-evaluation-email-links) is pending. |

## Current dev runtime verification — November 11

The new `six-production` opt-in is restricted to the configured `main` Production
deployment and private `aet` schema/`aet_runtime` role. Preview keeps its current
schema, test-only Stripe and controlled recipient. Formal fulfillment remains
closed in Production. Staff membership and office authorization are retained.

Local regression: **764 passed, 174 optional cases skipped**. The new Production
mode suite includes 34 checks, with eight cases using an owned local PostgreSQL
cluster and mocked providers. TypeScript passes. That offline run used no hosted
providers. The subsequent hosted run below used synthetic Preview data and test
payments only.

Hosted dev Preview at `d6d4aa2` subsequently passed the complete synthetic
application/upload/AI/Sandbox-payment/result/email journey. Confirmation and result
mail were delivered to the controlled test recipient; CRM agrees with the customer
page. A direct official Stripe event replay left payment, AI, result version and
mail unchanged. Desktop result and 390 px mobile result/status lookup passed.
Production configuration, live payments and real-customer mail remain untested
and unchanged. A separate full mobile payment run is not required for this first
release by the owner; its prior verification boundary is unchanged.
See [hosted runtime acceptance](archive/preeval-runtime-preview-2026-11-11.md).

See [offline runtime acceptance and exclusions](archive/preeval-production-runtime-2026-11-11.md)
and [configuration guide](pre-evaluation-local.md#production-runtime).

## Earlier shared-table hosted acceptance — November 11

Dev Preview is **Ready** with formal evaluation and pre-evaluation on the six
`aet_preview_shared` tables. `APPLICATION_CORE_MODE=six-preview` remains scoped to
Preview/dev. Four formal applications, five education rows and four Dropbox files
were migrated without changing the eight existing pre-evaluation applications.
The last twelve old formal workflow/projection tables have been deleted after a
fresh full backup, restored-copy rehearsal and hosted acceptance.
The four obsolete Preview schemas and seven unused functions have also been
removed. Preview now has one business schema, `aet_preview_shared`, containing
six tables and three active functions; staff/CRM Live and Production schemas remain.

Hosted checks cover all four formal Status links and their original quotes,
historical file discovery, CRM Test, a new idempotent formal intake, Dropbox
upload/File ID indexing and a delivered English confirmation. A browser check
identified and fixed the upload permission for `reviewing`/`needs_information`.
The existing paid pre-evaluation still passes file hash, released result, two
delivered mails, six old links and official Stripe Sandbox replay without duplicates.

The earlier real pre-evaluation payment/AI journey remains valid. Formal payment,
report release, refund ordering and concurrency were tested in isolated PostgreSQL
with provider doubles. That migration did not enable the unified v2 fulfillment UI;
the later November 12 credential acceptance above now covers it. No live charge
was performed.

Full regression: **730 passed, 174 skipped** (optional integration environments),
plus eight targeted formal cases and TypeScript. The runtime has no Production
write grants. See [formal convergence acceptance](archive/database-formal-six-preview-2026-11-11.md)
and [earlier pre-evaluation acceptance](archive/database-six-preview-2026-11-10.md).

## Earlier hosted core acceptance — November 6

Vercel dev Preview is **Ready** at `b003139`, deployment
`dpl_9CErCogfTCmRHUbR38t3KHJGwfdF`. New pre-evaluation applications use
`aet_preview_core`; existing applications continue through their compatible
readers. Isolation uses private schemas and a restricted login in the existing
Supabase project, not a separate Supabase project.

A new synthetic application completed a real Dropbox chunked upload and matching
byte download, one OpenAI analysis, USD 19.88 Stripe **Sandbox** Checkout, direct
permanent test-webhook delivery, result release and two English Resend emails
confirmed delivered. Customer results and CRM Test agree. The initial activation run retained all
nine test applications, and an older paid application's result remained accessible.
The explicit synthetic credential correctly produced “Unable to determine”; this
is workflow evidence, not an assessment-quality benchmark.

Unauthenticated protected API access returned 401 and an unsigned webhook returned
400. The runtime role has no production-table write grants. Production remains at
`fc1ab0d`, deployment `dpl_3NCtp1ZJBRYxi2puGVLg2eCuQJZR`; no Production settings,
main branch, old tables or historical records were changed.

See the [November 6 activation record](archive/database-preview-acceptance-2026-11-06.md).
The subsequent [hosted recovery run](archive/preview-recovery-acceptance-2026-11-06.md)
verified a real failed upload followed by browser replacement and one AI run.
A synthetic application-specific database fault then blocked publication after
payment without losing the saved result. Once removed, normal authorized reads
published the same result and one delivered result email; direct Stripe event
redelivery left no pending webhook or duplicate payment/analysis/mail. CRM Test
now contains 10 applications, including the recovered completed application.
No runtime patch, redeployment, cron, provider-setting change or production change
was needed. Cancellation/refund, mobile recovery, broader provider outages and
production charging remain open. Earlier checks remain in the
[October 22 record](archive/preview-acceptance-2026-10-22.md).

## Isolated convergence and the six-table launch target

The approved target is **five business tables + one AI execution table**.
After payment-event retirement, the new pre-evaluation runtime also removes
`aet_audit` and `aet_rate_limits`. It records no operation/actor history and applies
no application request-frequency quotas. No substitute table, JSON history list
or external limiter is introduced.

Current notes, result versions, material requests and confirmed test exemptions
remain on service records. The Stripe webhook, basic payment duplicate/refund
protection, saved-result recovery, staff/customer authorization and file limits
remain intact. Staff reads return an empty operation history.

The November 10 local stage had **18 tables = 6 shared + 12 formal**.
The November 11 fresh-copy formal migration and hosted cutover reduced this to **6**. The final
six-table scope excludes staff auth, legacy CMS and unrelated public/system tables.
See [six-table acceptance](archive/database-six-table-rehearsal-2026-11-10.md)
for exact checks: **389 tests across 22 files and TypeScript pass**. Earlier phase
acceptance records are historical.

Launch remains focused on application → documents → payment → result → email.
Advanced mail/payment tracking, scheduled retries and monitoring remain deferred.
Optional operation history and request limiting may be reconsidered only if future
needs justify them, without making them current launch work.

The original six-table acceptance was local-only. The November 11 hosted
acceptance above supersedes that deployment boundary: both evaluation families
use the shared tables and all 32 obsolete Preview source tables are retired.
Translation submission and Production cutover remain incomplete.

## Earlier isolated database verification

The final focused suite passes **160 tests across 12 files**, with all selected
PostgreSQL fixtures enabled, plus TypeScript. It covers phase-one backfill,
phase-two scoped reads, phase-three runtime transitions, hosted schema/role
mapping, mixed old/new cohorts, chunked upload indexing, recovery and deduplication.
These tests use disposable databases and simulated providers; the real-provider
hosted acceptance above is separate evidence.

The [phase-three runtime record](archive/database-phase3-runtime-2026-11-06.md),
[phase-two comparisons](archive/database-phase2-reads-2026-11-06.md) and
[phase-one rehearsal](archive/database-phase1-rehearsal-2026-11-06.md) retain their
original scopes. Operational AI/upload/email/session tables and the payment ledger
remain necessary. Hosted historical backfill and Production cutover have not occurred.
The explicit core opt-in is enabled only for dev Preview.

The [historical cohort rehearsal](archive/database-historical-cohort-2026-11-06.md)
used local copies of four existing synthetic Preview applications. Three with
verified Stripe payments migrated with CRM/customer/old-link parity and signed
callback/refund replay; the fourth is an audited no-charge paid-state test fixture
and remains on its old path. Four Dropbox files were reconciled read-only. The
runner now passes 30 tests across four database files, plus six tests using the
captured cohort; TypeScript passes. A v0 request-hash retry fix is local, not yet
deployed. All hosted source records and the two hosted core applications are
unchanged; this does not establish hosted historical acceptance.

## Latest integrated verification

See the [current stage](#current-stage) for the latest release evidence.
The following list preserves the earlier recovery-integration evidence.

- **Both recovery fixes are included:** result publication (`0d9a496`, merge
  `00689cf`) and upload recovery (`476413c`, merge `adc6461`). The configuration
  refactor and command-line-only legacy test actors were preserved.
- **778 tests across 51 files passed** in the recorded final integration, with
  all opt-in PostgreSQL suites enabled. Databases were disposable and providers
  were mocked. TypeScript and i18n passed (593 messages per language).
- Upload recovery had isolated desktop and 390px mobile interaction checks.
  The earlier integration-time browser check covered the pre-evaluation lookup
  page only; the later hosted primary journey is recorded separately above.
- The November 6 provider acceptance exercised real Dropbox, OpenAI, Resend and
  **Stripe Sandbox** on the deployed core runtime. A follow-up also verified hosted
  upload/publication failure recovery. Production charging remains unverified.
- The October 20 hosted acceptance predates later dev changes. A local commit
  is not proof that the same version is running on Vercel.

Evidence: [final integration record](archive/status-through-2026-10-22.md#2026-10-22--integrate-upload-recovery-into-dev),
[result-publication integration](archive/status-through-2026-10-22.md#2026-10-22--integrate-result-publication-recovery-into-dev),
[local provider journey](pre-evaluation-local.md#october-22-full-customer-journey-acceptance)
and [Stripe test payment](pre-evaluation-local.md#october-22-stripe-test-payment-acceptance).
These are existing records; documentation cleanup did not rerun those checks.

## Operational boundaries

- **Historical applications are read-only in the new CRM.** Production reads them through an office-scoped database function. The existing application still manages its original records. Intake preview schemas do not isolate Dropbox accounts or office email CC.
- **Email scheduling remains deferred by owner decision.** Keep F5 as TODO;
  reconsider only after a substantial unsent backlog or recurring failure is
  observed. Do not design, implement or activate further scheduling now.
- **Formal payment expiry is separate:** the October 22 record documents its
  Production deployment and successful dashboard-triggered runs. The first
  automatic scheduled run remains unverified in this record. The Preview
  acceptance did not inspect Production payment-expiry executions. See [payment expiry](payment-expiry.md).
- AI recovery, email recovery and payment expiry have separate switches and
  acceptance requirements. The architecture diagram is not an activation record.
- The legacy AET App remains needed until replacement coverage and cutover pass.
  No production migration, push or deployment is implied by this status page.

## Next milestone

Run one controlled Production application for each service through the direct
link. Verify document transfer, payment, applicant email and office access in
CRM. For pre-evaluation, check the released result and the state after a manual
Stripe refund. For formal evaluation, publish the staff-prepared PDF and verify
the customer download. Switch both public Apply buttons together after acceptance.
Translation stays on its existing path. See the [release checklist](migration-checklist.md#production-direct-link-release-and-remaining-acceptance).

## Documentation maintenance

The October 22 cleanup separates current status, next actions and historical
evidence. The [archived status log](archive/status-through-2026-10-22.md) retains
the prior implementation/verification history; the [archived checklist](archive/migration-checklist-2026-10-22.md)
retains the detailed page inventory and original decisions. Do not read old
unchecked boxes as newly requested work. Existing architecture diagrams remain
in [one maintained reference](migration-architecture.md).

The design entry is `docs/design/README.md`, alongside the website and business
UI patterns in the same directory; email visuals live with the existing email
guide. Service-specific Hero labels supersede the old generic pair, and changing implementation milestones
link to current status instead of being repeated in the design rules. No UI or
business behavior changed during this documentation work.

Documentation-only validation: all 51 Markdown files and 576 relative links/heading
anchors were checked with no broken destinations. The core design guide is 139
lines (previously 674); its 11 color tokens and the moved email design were
preserved, and Hero labels match the current locale source. Historical records
and architecture diagrams were preserved during the document moves. Whitespace
checks passed; runtime/provider and browser checks were not rerun for Markdown-only edits.
