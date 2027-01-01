# Business email templates

All eight categories use code-owned React Email templates and the 2026 website
palette, complete AET logo, structured content and linked footer. Render from
current application/business records when sending; never store subject or HTML.
The Tech-only gallery is `/admin/email-preview`, linked from CRM Tools as
**Email Templates**. Open the [local gallery](http://localhost:3021/admin/email-preview) or the [Production gallery](https://www.americantranslationservice.com/admin/email-preview).
The workspace highlights **Email Templates** in the navigation rail and drawer.
Use the template list on desktop or the dropdown on narrow screens. Switching
templates preserves the selected preview width.

The gallery renders the actual React Email templates with fictional fixtures from
`lib/email/preview.ts`; it does not read customer records, queue notifications or
send emails. It supports desktop/mobile widths, confirmed/pending quotes and both
service variants of information requests. Inline frames disable scripts and their
email links are inactive. The page checks existing active staff membership before
rendering and is not indexed or shared-cached. The old development-only API URL
redirects to the protected page locally and remains unavailable on hosted builds.

| Preview kind | Business email | Legacy equivalent | Source/trigger |
| --- | --- | --- | --- |
| `intake` | Formal application confirmation | ApplicationConfirmation | Saved intake application and submitted quote snapshot |
| `payment` | Payment confirmation | PaymentConfirmation | Validated formal pilot payment transition to paid |
| `fee_update` | Service fee update | DueAmountChange | Saved formal pilot staff quote and audit reference |
| `confirmation` | Pre-evaluation application confirmation | DEApplicationConfirmation | Saved pre-evaluation application |
| `result` | Preliminary assessment | DEResultsConfirmation | Paid, currently releasable referenced result version |
| `information` | Additional information request | New workflow notification | Referenced staff request, not the latest arbitrary message |
| `access` | Customer application lookup | New workflow notification | Customer application ID and lookup link |
| `report` | Formal evaluation report ready | New workflow notification | Paid, released formal PDF and saved Status link |

Legacy templates were checked in `aet-app/src/app/(frontend)/(aet-app)/components/Email/templates`.
Thanksgiving/Christmas promotional templates are excluded at the owner's request.
Staff email-link login and password recovery remain removed.

## Gallery access

The gallery and its sidebar entry require the active `tech@meiyugroup.org`
staff account in every environment. The server checks the membership email with
`isTechStaff` before rendering any template. Signed-out visitors go to staff
sign-in with a return path to the gallery. Other staff return to CRM.
No environment switch is required.

## Planned language policy

**Owner decision — November 6, 2026; implementation pending.** All automatic
business emails use English, including confirmation, payment, fee updates,
results, additional-information requests and application-access messages.
Email subjects, template copy and actions do not depend on the selected form
language or an account preference. Submitted names/content and the requested
translation source/target languages are not rewritten by this policy.

The proposed shared application table has no `locale`. Do not persist a substitute
notification-language preference in service JSON or another business table.
Users select website language through localized URLs/browser preferences; automatic
mail must also render in English when no browser is present, such as webhook
delivery or a retry. Mail links need no per-application language setting; preserve
valid access tokens and compatibility with existing localized URLs.

This section records the target policy, not a completed renderer or database
change. Current workflow/token locale columns and their consumers remain intact
until a later implementation updates them. Preserve delivery deduplication,
content-digest review on retry and historical email references during that work.
Track acceptance in the [migration checklist](migration-checklist.md#unified-application-and-fulfillment).

## Visual design

Business emails use the blue-gradient design approved on 2026-10-20.

- Use the full transparent logo at 286px desktop/254px mobile within a compact
  white header and a 600px letter. Keep Poppins 400/600/700 and Arial/Helvetica
  fallbacks. Image/font URLs use the shared public HTTPS asset origin.
- Lead with a navy-to-blue gradient, subtle light at the top right, a short white
  Title Case heading, one explanatory sentence and one orange pill-shaped action.
  Use one or two familiar words for the button, such as “View Status” or “View Fees”.
  Keep a solid navy fallback. Headings/actions remain real HTML text, not artwork.
- Place the greeting, readable application reference, service/education details,
  compact ruled amount section, next steps and signoff in the white body. Retain
  confirmed-payment details, fee ranges, quote-pending states and result caveats.
- Use one sentence per step. Link “Review your application” to the same private
  URL as the hero. Repeat the same orange button before the signoff, except in the
  short application lookup email. Prompt “Reply All” only when the office is
  copied and “Reply” otherwise. The gallery simulates an office copy for formal
  evaluations. Pending quotes and receipts never ask for payment.
- Use a light, quiet footer with company identity and Website, Application status,
  Contact and Privacy links. Keep pilot disclosures outside the letter.
- Share this structure across all eight business email categories. Use tables and inline
  styles; responsive padding targets generated table cells. Keep pale-blue panels
  for assessment results and information requests. Promotional and staff login
  emails remain excluded. Never invent payment dates or completion estimates.

## Public email assets

All eight categories default to `EMAIL_ASSET_ORIGIN`, independently of application
and status-link origins. The fallback and example configuration are
`https://www.americantranslationservice.com`. This public host already serves the
exact header PNG and Poppins files from this repository. Localhost, HTTP, IP-based
and malformed asset-origin configuration is rejected before rendering.

The dev gallery uses this same public asset origin, so a local preview no longer
hides a localhost image URL in outgoing mail. Templates retain an explicit asset
origin override for controlled rendering, but senders use the shared public default.
Deployments should keep the logo and font paths publicly accessible without sign-in.
Changing sender domains does not change image hosting. Previously delivered email
HTML is immutable; a new send is required to verify the corrected image URL.
Application/status links remain local in the isolated pilot; this is not a payment
or application-origin cutover. Web-font support still depends on the mail client.

## Sender and office copies

Use `AET <info@americantranslationservice.com>` through the sender environment
variables. The dev worktree's local configuration and `.env.example` use these
values; production configuration has not been changed.

Formal cloud Preview confirmations, payment receipts, fee updates, information
requests and report notifications send only to the controlled test recipient, with
no office CC. Legacy/local routing retains the saved-office mapping below; it is
not a claim that Production formal mail has been activated:

| Office | CC |
| --- | --- |
| Miami | `info@americantranslationservice.com` |
| Los Angeles | `ca2@aet21.com` |
| San Francisco | `ca@aet21.com` |
| Boston | `boston@aet21.com`, `boston@americantranslationservice.com` |
| New York | `nyc@aet21.com`, `nyc@americantranslationservice.com` |

The Credential Evaluation form offers Miami, Los Angeles, San Francisco, Boston and New York. Routing
supports both saved office IDs and legacy names, excludes duplicate To recipients,
and blocks unknown offices rather than copying an unrelated team. CC is included
in the delivery digest, so changed routing requires review before retrying.
Pre-evaluation notifications do not add office CC, including unified records
that now retain a handling office. All email flows share the sender environment settings.

## Payment and fee delivery

The legacy CRM [Due Amount editor](crm-parity-checklist.md#2-due-amount)
uses the saved contact, office CC, service, amount and original order ID.
In Production, all four Status links use the legacy portal until
`PUBLIC_EVALUATION_LINKS_ENABLED=true` switches them to the main site.
Only a positive saved change triggers a fee update. The audit ID is the
delivery idempotency key. A missing or unknown office prevents sending.
The audit records the delivery outcome separately from the fee edit.
Zero and Clear skip delivery. No checkout link is created.

`evaluation.emails` contains the application ID, payment or quote-audit ID,
recipient, dedupe key and delivery/retry metadata. Payment confirmation is queued
atomically with the first successful payment transition. Replayed webhooks and
reconciliation do not create a second receipt. The recorded confirmation timestamp
is labeled **Confirmed on**; historical payment dates are not backfilled or guessed.
No estimated completion date is displayed unless explicitly supplied.

Fee delivery reads the saved confirmed quote and verifies that it matches the
referenced quote audit. A later quote, cancellation or payment invalidates the old
pending notice. The template also supports an unconfirmed quote presentation;
`scenario=pending` previews this state, but the current staff quote action only
queues confirmed quotes. A refunded payment invalidates an unsent receipt.

The worker uses stable delivery IDs, bounded retries, leases and a content digest.
Changed content on retry pauses delivery for review; no rendered body is retained.
Apply `20261020173355_formal_email_delivery_records.sql` after the existing formal
workflow and metadata migrations. The guarded migration helper can target only a
local database or the isolated preview schemas.

## Current rollout boundary

These additions are connected to the existing optional formal pilot workflow.
The cloud-preview worker remains paused; the isolated test recipient restriction
is unchanged for the To recipient; formal emails now also copy the assigned
office as requested by the owner. Latest intake-version-2 payment actions remain read-only, and the
live CRM adapter does not send these notifications. Production payment/email
cutover is separate from this template work. Owner-authorized TEST intake
confirmations verified the new sender, Miami CC and public logo; no live
payment processing was enabled. The original delivery receipt was preserved and
the additional send has metadata-only audit history.

For a safe repeatable integration check, run `pnpm test:email:formal` with the
isolated preview environment. It creates synthetic records, tests quote/payment
references and replay protection, verifies browser-role denial, and removes its
fixtures. It does not call Resend or Stripe.

Browser previews verify layout, not Gmail/Outlook inbox rendering. The synthetic
preview uses public logo assets and deliberately nonfunctional application links.
