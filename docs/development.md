# Development and configuration

Use this reference when setting up a checkout, changing configuration or maintaining
shared website data. For current business progress, use [status](status.md);
for unfinished work, use the [migration checklist](migration-checklist.md).

- [Local development and worktrees](#local-development)
- [Environment variables and compatibility](#environment-configuration)
- [Staff authentication](#staff-authentication)
- [Validation, Preview and domain cutover](#validation-and-deployment)
- [Analytics](#analytics)
- [Service scope](#service-scope)
- [Editing and localization](#editing)
- [Pricing, offices and structured data](#shared-pricing)

Configuration instructions do not establish that a feature is deployed. Recorded
acceptance and remaining rollout gates live in the status/checklist documents.

## Local development

Requires Node.js 20.9 or newer and pnpm 9.7.1.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3021. The development port is configured in `package.json`.
For a loopback-only preview, run `pnpm dev --hostname localhost`. With
`--hostname 127.0.0.1`, Next.js 16.3.6 can treat the English staff rewrite
as a separate request to `localhost`. The staff URL canonicalization then
redirects `/en/admin/CRM` back to `/admin/CRM`, repeating the request.

### Main checkout and retired worktrees

Develop in `/Users/plusone/Desktop/Code/aet-website-2026` on `main`. Open this
folder in VS Code and run `pnpm dev` from your terminal at http://localhost:3021.
Reuse the owner's existing server; restart it after configuration changes when
required. The local `APP_ORIGIN` and `PAYMENT_SITE_URL` use port 3021.

The sibling `aet-website-2026-dev` and `aet-website-2026-eval` working directories
were removed on November 12, 2026 after checking their Git state and verifying
private local-file backups under `.local/retired-worktrees/`:

- `dev-20261112-144515`: original dev settings, database backups, test artifacts
  and the original main environment file. Dev's commits are contained in main;
  its development configuration was carried over to main with local port 3021.
- `eval-20261112-144745`: eval settings, local artifacts and a verified incremental
  Git bundle. **Four eval commits remain outside main**, including three not yet
  pushed. Keep branch `x/aet-eval`; review this feature separately before merging.
  Its bundle depends on existing repository history and is not a full repo backup.

Both branches remain available. Backup manifests contain file hashes; the backup
folder is ignored by Git and contains private configuration and data. Do not
commit or publish it. Dependency/build caches were discarded. Reopen old editor
windows and terminals in the main folder. No local application journey was rerun
as part of this directory cleanup; hosted Preview acceptance is recorded separately.

Future isolated feature worktrees should start from main. Worktrees isolate local
files, not external services or databases. Integrate reviewed features into main
and verify before an explicitly authorized push or deployment. Pushing main still
triggers Production; removing these directories does not change deployment settings.

## Environment configuration

Use one private `.env.local` in each worktree for actual local values. Keep
`.env.example` as the shared, secret-free template. Do not create a second `.env`
or service-specific secret file for the same worktree. Both files are grouped by
shared application configuration, pilot test recipient, staff
authentication, CRM, optional AI/email/payments/Dropbox and scheduled tasks.
The template origin defaults to port 3021 for the main checkout.
Organizing settings does not enable or disable their services.

Shared settings now use `APP_`, `APPLICATION_` and Dropbox-specific names.
Pre-evaluation-only settings keep `PREEVAL_`. Formal intake and some staff workflows
use the same configuration/database helpers. Marketing pages alone do not need
this entire configuration; the standalone Production expiry worker needs only
its three settings documented below.

### Temporary legacy-name compatibility

Server code and standalone scripts read through
[`lib/application-environment.mjs`](../lib/application-environment.mjs).
The new name wins whenever it is defined, including an explicit empty string;
only an absent new name falls back to its old alias. Required empty values still
fail validation instead of silently using an older connection or recipient.
Values are read at call time without copying aliases into `process.env`.

| New name | Temporary fallback |
| --- | --- |
| `APP_ENV` | `PREEVAL_ENV` |
| `APP_ORIGIN` | `PREEVAL_ORIGIN` |
| `APPLICATION_DATABASE_MODE` | `PREEVAL_DATABASE_MODE` |
| `APPLICATION_DATABASE_URL` | `PREEVAL_DATABASE_URL` |
| `APPLICATION_TEST_EMAIL` | `PREEVAL_TEST_EMAIL` |
| `DROPBOX_LEGACY_PILOT_ROOT` | `PREEVAL_DROPBOX_ROOT` |

The template and local file contain only the new names. During a later authorized
Vercel rollout, deploy the compatibility reader first using the existing aliases,
then add new names with the same environment-specific values and redeploy.
Verify the intended environment before removing old Vercel entries. Keep the
compatibility reader until all scripts/deployments have migrated. No Vercel
configuration or deployment was changed by this local rename. The cloud-setup
script reads either naming scheme and writes the new database keys going forward.

### Required and optional settings

| Variables | Requirement and current purpose |
| --- | --- |
| `APPLICATIONS_ENABLED` | Controls direct application access and APIs. See [release protection](../README.md#application-release-protection). |
| `PUBLIC_EVALUATION_LINKS_ENABLED` | Only `true` switches Production Apply links and the historical formal Status links in CRM and fee emails. Redeploy after changing this setting. |
| `APP_ENV`, `APP_ORIGIN` | Select local, configured Preview, or the six-table Production runtime and its trusted origin. See [Production runtime](pre-evaluation-local.md#production-runtime). |
| `APPLICATION_DATABASE_MODE`, `APPLICATION_DATABASE_URL` | Shared application storage. URL is required; mode defaults to local when absent, but cloud-preview must be explicit. Keep mode explicit in the template. This is separate from the live CRM connection. |
| `APPLICATION_TEST_EMAIL` | Controlled recipient for application mail and test Checkout on the six-table local/Preview runtime. Both services use the saved applicant email in Production. |
| `AVA_ENABLED`, `OPENAI_API_KEY`, `AVA_VISITOR_SECRET`, `AVA_DATABASE_URL`, `NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED` | [Ask Ava data and quota setup](ava-customer-service-data.md). Protection defaults off locally and in Production. Enabling chat in this mode keeps unmasked text and IP addresses without automatic expiry. Local chat requires a local database, signing secret and model key. Hosted Preview stays off. A main Production release requires explicit activation and uses the restricted application connection. Rebuild static footers on deployment. |
| `PREEVAL_AI_ENABLED`, `PREEVAL_OPENAI_MODEL` | Optional pre-evaluation AI capability and model override. Missing switch means off; the current model default is `gpt-6.1-sol`. The API key is required when AI is enabled. |
| `GPA_AI_ENABLED`, `GPA_OPENAI_MODEL` | The GPA pilot uses `OPENAI_API_KEY`. Local development falls back to the pre-evaluation switch when the GPA switch is absent. Configured Vercel Preview requires explicit `GPA_AI_ENABLED=true`. The model defaults to the pre-evaluation model setting, then `gpt-6.1-sol`. Production stays closed. |
| `GPA_RESEARCH_ENABLED`, `GPA_RESEARCH_MODEL` | Within the AI pilot, set `GPA_RESEARCH_ENABLED=false` to skip web lookup. Eligible unresolved grade mappings can use public search with `gpt-6.3-astra` at low reasoning effort by default. |
| `GPA_KNOWLEDGE_ENABLED` | The AI pilot checks the [AET credit rules and local grading tables](gpa-credit-knowledge.md) before public research. Set to `false` to bypass both. Disable GPA research as well for a file-only control. |
| `PREEVAL_EMAIL_ENABLED` | Optional pre-evaluation Preview/Production mail opt-in; dispatch also requires an application ID. It does not control newer formal-intake confirmation mail, and the older local-database dispatcher bypasses this flag. |
| `PREEVAL_STRIPE_MODE`, `PREEVAL_STRIPE_LIVE_WEBHOOK_SECRET` | Application payment mode and the main account's live webhook secret. Test is the default. Live requires the configured main/Production deployment. See [Boston formal payments](#boston-formal-payments) for the second account. |
| `PREEVAL_STRIPE_TEST_ENABLED` | Set to `true` to allow test Stripe calls for both services in the six-table Preview. The standalone Payment page has its own mode. |
| `DROPBOX_LEGACY_PILOT_ROOT` | Historical pilot-path compatibility. The saved-path resolver still requires it, even though new uploads use office/application folders. Retain it while those readers remain. |
| `PREEVAL_AI_DAILY_RECOVERY_ENABLED` | Optional scheduled AI recovery only; absent/false disables that endpoint's work. On-demand AI does not require this switch. |

Each GPA analysis request handles one file. The initial read and one optional
follow-up share a 240-second budget from request start. The browser allows 270
seconds and the function allows 300. Every pass counts toward the
per-process limit of 15 model calls per minute with three
concurrent calls. The JSON response reports the count in `X-GPA-Passes`.
The interactive upload stream includes `passes` in its final result. Neither
mode stores files for later use. A manual retry starts a new request.

File-bearing calls have tools disabled. Only the second call can search,
using a separate request with a filtered institution or country and structured
academic context. No file, course list, earned grades or prior response ID enter
that request. The server reads the scope and evidence sections of
`.agents/skills/aet-gpa-review/SKILL.md` at runtime. Keep this file available to
the upload function. The second request can either review the transcript
or research missing grade equivalents. The browser shows the proposed
comparison, its source and the number of applicable courses. Acceptance
and undo are local operations. The server never requests an online credit conversion.
A failed lookup preserves the document reading. Each file is limited to two
Responses calls, with up to two hosted search tool calls in a lookup.
The weight selector, corrections and recalculation require no further calls.

Local values may intentionally differ from the safe template: `APP_ENV=local`
can use `APPLICATION_DATABASE_MODE=cloud-preview` for a localhost server backed
by the restricted cloud database. Local opt-ins do not enable Vercel services.
Optional entries need not be copied into `.env.local`: missing
`PREEVAL_AI_DAILY_RECOVERY_ENABLED` disables scheduled AI recovery; missing
`STRIPE_PAYMENT_MODE` selects test only in development and disables the shared
Payment page elsewhere. Each office needs its own account key for the selected
mode; missing BOS keys leave Boston/NYC Stripe unavailable without falling back
to another office account. `STRIPE_TEST_SITE_URL` is an optional return-origin
override; see [Payment configuration](../content/payment/README.md).

The unused `PREEVAL_CODEX_BIN`, `PREEVAL_CODEX_MODEL`, `PREEVAL_PDFINFO_BIN`
and `PREEVAL_PDFTOPPM_BIN` have been removed from the local file. Current direct
API analysis does not read them. The template also omits unused Stripe publishable
keys because hosted Checkout uses server-side secret keys.

The session-based pilot runners and `scripts/legacy-test-actor.ts` are retired.
Use `APPLICATION_CORE_TEST_PG_BIN=<postgres-bin> pnpm test:evaluation:integration`
or `pnpm test:preeval:integration` with that variable set. These runners require a
local PostgreSQL toolchain and exercise disposable databases with provider doubles.
They do not read `.env.local` or call hosted services. Historical migration fixtures
may retain old session rows as data-preservation evidence; the runtime must not
issue or consume those credentials. Do not restore the old customer Cookie,
24-hour access deadline or token-exchange design from older branches.


One-off verification switches and staff-session cookies should be supplied only
to their explicit verification commands. The optional scoped email-recovery
settings are documented in [email recovery](preeval-email-recovery.md); they
are not required for normal request-scoped mail delivery and are not enabled by
this template. A blank or absent optional provider credential does not by itself
prove that all of its callers are disabled; check the applicable feature's guard.

Keep `STATUS_EXPIRY_ENABLED=false` locally. Vercel Production uses the saved
`STATUS_EXPIRY_DATABASE_URL` and `CRON_SECRET`, with its own expiry switch set
explicitly to `true` when ready. Never import the entire local file into Vercel:
origins, database modes and feature switches are environment-specific. See
[payment-expiry setup](payment-expiry.md). Real values remain Git-ignored;
restart the owner-run local server after environment edits.

## Staff authentication

The owner maintains three staff accounts and handles additions and password
assistance manually. Self-service password-reset pages and emails are not part
of the website.

The new password-based staff login at `/admin/login` uses cloud Supabase Auth
without Docker. Staff membership and office scopes are prepared administratively;
verified first login can preserve the existing email and password without another
registration or invitation. Both employee-migration and staff-cutover switches
remain off in the local preview. Staff email-link login has been removed.

Independent website administrators can already sign in with an explicitly
confirmed Supabase Auth account and private membership while both switches are
off. The owner sets the password in Supabase; the server-only
`scripts/staff/add-native-admin.mts` command assigns approved all-office access
without creating a legacy employee or sending an invitation. See
[independent administrator setup](staff-auth.md#independent-administrators-without-employee-migration).

See [the dependency inventory and rollout plan](staff-auth.md) for the
approved roster, server-only configuration, test results and remaining production
work. Authentication uses `STAFF_AUTH_DATABASE_URL`. On localhost:3021 with
`APP_ENV=local`, `APPLICATION_DATABASE_MODE=cloud-preview` and `CRM_DATA_SOURCE=live`,
the restricted `CRM_DATABASE_URL` reads history and current Production applications
through the [local Live readers](../scripts/database/crm-local-current.sql).
Sign in to the local CRM before opening a Production ID in local `/status`.
Both views enforce office access and keep Production applications read-only.
Existing supporting files show indexed metadata. Local status lookup first checks
the isolated `APPLICATION_DATABASE_URL` Preview database. An explicit
`source=preview` lookup never falls back to Production.
No Docker is needed. See [live CRM scope](staff-auth.md#shared-live-business-records).

### Local Status testing

Open the regular Status link on localhost:3021 in development. Open formal
applications from either source and open pre-evaluations from CRM Live share
the same upload queue. The local endpoint
accepts one multipart request per file. Test files stay in server memory for
up to one hour or until restart, with a shared limit of 200 MB and 200 files.
Clear test files removes only the temporary copies for this application,
office, service and source. The local route does not exercise Dropbox chunking or archiving.

For pre-evaluations, indexed files and temporary uploads count toward the
five-file and 30 MB limits together. Use PDF, JPG or PNG files up to 20 MB
each. Temporary uploads do not run page analysis or change the assessment.
Current unpaid pre-evaluations with a completed analysis, no pending uploads
and no review hold can open Stripe test checkout for the saved amount.
Test payments leave the official result locked.

An open application with a positive balance and supported office can show
test payment options. Stripe requires test mode and a test key for the office.
Checkout opens in a new tab with a test identity and returns to the test
payment result. Eligible formal applications and current pre-evaluations
also offer Zelle with a simulated recipient and a local reference.
Reset the transfer or reload to try again. Neither action updates CRM, sends
a customer email or settles the source application. Hosted verification
remains separate.

## Validation and deployment

For current business progress, read the [migration checklist](migration-checklist.md)
and [progress analysis](status.md#module-progress). They distinguish
the new intake, older local pilots, shared live CRM and remaining release gates.

```sh
pnpm check:i18n
pnpm typecheck
node scripts/check-blog-contact.cjs
node scripts/check-payment.cjs
node scripts/check-dropbox.cjs
```

Local production builds are not run under the project instructions. The owner manages deployment and the hosted production build.

Import this directory's repository into Vercel and choose the Next.js preset. The
Payment page requires the server-only `PAYPAL_BUSINESS_*` and `PAYMENT_SITE_URL`
values documented in `.env.example`. Public marketing pages need no database;
the application pilot has separate service requirements in
[the local setup guide](pre-evaluation-local.md).
Deployment is intentionally left to the owner.

### Vercel Preview

Develop on `main` and use the dedicated testing origin:
`https://aet-main-preview-meiyutechs-projects.vercel.app`.
See [main Preview acceptance](archive/main-preview-2026-11-12.md) for verified
behavior and remaining checks. The former dev deployment remains available as a
historical deployment; new testing no longer requires the dev branch.

Vercel still uses `main` as its Production branch. A Git push to main still
triggers a Production deployment; this configuration does not change that rule.
For testing without changing Production, explicitly create a Preview deployment
from reviewed main source, wait for Ready, then assign only the testing alias:

```sh
pnpm dlx vercel@65.15.0 deploy --environment preview --project aet-website-2026 --scope meiyutechs-projects
pnpm dlx vercel@65.15.0 alias set <ready-preview-deployment-url> aet-main-preview-meiyutechs-projects.vercel.app --scope meiyutechs-projects
```

Do not use the `git-main` alias for this: it belongs to the Production deployment.
Do not promote this Preview to Production. The testing alias retains the same
public Preview access as the former dev alias; employee login and office checks
still protect CRM. Unique deployment URLs retain Vercel authentication.

Vercel rejects a main-specific Preview variable override while main is the
Production branch. The former dev test configuration therefore now supplies the
**default Preview environment**, including any future Preview branches. Sensitive
variables were moved in place without exporting their values. Four identical
shared Preview/Production variables and their old dev overrides were preserved.
Production variables were not changed. Do not use these defaults for untrusted
branch deployments; existing Git fork protection remains enabled.

Required values are `APP_ENV=preview`, `APPLICATION_DATABASE_MODE=cloud-preview`,
`APPLICATION_CORE_MODE=six-preview`, and the testing HTTPS origin in `APP_ORIGIN`.
`APPLICATION_PREVIEW_ALIAS` contains that exact hostname without a scheme.
When absent, origin validation continues to use `VERCEL_BRANCH_URL`. Forms accept
only the configured origin or the exact current `VERCEL_URL`; request Host and
forwarded headers cannot supply trust. Both staff migration/cutover switches
remain `false`. These settings never enable Production applications.

Authentication, live CRM and isolated intake retain separate database connections.
`CRM_DATA_SOURCE=live` accesses shared business records. Use Test view for
synthetic work. The local read-only lookup of current Production applications
does not run on Vercel. The six Preview application tables remain in
`aet_preview_shared`. Existing native staff accounts are reused without migration.

Stripe remains in test mode. `PAYMENT_SITE_URL` and `STRIPE_TEST_SITE_URL` use the
new testing origin. Existing test endpoint `we_1UTTP2JMcR2XIhynZXyFcdYa` now points
to its `/api/pre-evaluation/stripe-webhook`; its signing secret and event list
were retained. No relay or temporary secret is needed. Production Stripe remains
unchanged. New pre-evaluation applications now use the unified `/application`
entry; the old dedicated form redirects there and saved result links remain valid.
See current status for the latest hosted acceptance boundary.

Environment changes apply to new deployments. Local `.env.local` files and server
ports were not changed. Never commit credentials or connection strings.

### Application domains and staff URLs

Use `https://www.americantranslationservice.com` as the Production site and
verify `APP_ORIGIN` before launch. The existing application and staff origin
checks still allow the bare and legacy hosts. Keep local and Preview origins
separate. Before cutover, Production CRM and fee notices link historical formal
orders to the legacy portal. After cutover, fee notices use the canonical site
and CRM opens the relative Status path with the original ID. Local and Preview
keep these records on their own host throughout.

[Public evaluation links](../lib/public-application.ts) select the formal or
pre-evaluation service on the localized `/application` page. In Vercel Production
the default remains the legacy portal until owner approval. Set
`PUBLIC_EVALUATION_LINKS_ENABLED=true` for the approved deployment, including
prerendered pages. Check the desktop and mobile headers, homepage Hero, About,
Evaluation, Institutions, Google Ads landing page, Blog and formal click event.
Local and Preview links always use the new form. Apply buttons open the selected
service directly. Preserve translation links and section anchors for instructions.

The public link setting does not enable applications, payments or employee
access. During maintenance, `/status` retains the ID in the browser URL and
offers a localized Contact link. Existing start and result aliases resolve
to their respective guarded pages. A closed workflow never redirects an
existing customer to a fresh application on the old website.

The unprefixed staff entry is `/admin/CRM`. The proxy normalizes localized and
lowercase staff links and preserves the saved customer language. Staff sign-in,
office scope and Preview checks still apply. Keep DNS and HTTPS available on
`app.americantranslationservice.com` for existing bookmarks and emails.
The separate old app owns its notices, staff redirects and tool exceptions.

For rollback, keep the new Status route accessible while resolving open orders
where possible. Follow the [payment rollback](legacy-status-payment.md#reconciliation-and-rollback)
before restoring any old checkout. Restore and verify the old application
destinations before switching marketing traffic back. Changing the public link
setting alone cannot undo the old app's migration notices or recall emails.

### Boston formal payments

The six-table application uses the saved office when creating formal Checkout.
Boston and New York use BOS. Miami, Los Angeles and San Francisco use the main
account. Pre-evaluation stays on main for every office. Retain the existing main
account settings and its `/api/pre-evaluation/stripe-webhook` destination.

| Vercel server setting | Main Preview | Production |
| --- | --- | --- |
| `APPLICATION_CORE_PROVIDER_ACCOUNT_BOS` | BOS Test Mode account ID | BOS Live account ID |
| API key | `STRIPE_TEST_SECRET_KEY_BOS` | `STRIPE_LIVE_SECRET_KEY_BOS` |
| Endpoint signing secret | `STRIPE_TEST_WEBHOOK_SECRET_BOS` | `STRIPE_LIVE_WEBHOOK_SECRET_BOS` |
| `PREEVAL_STRIPE_MODE` | `test` (default) | `live` |
| `PREEVAL_STRIPE_TEST_ENABLED` | `true` | `false` or unset |

1. In Stripe, select the Boston NYC office account. Use its **Test Mode** with
   the existing test key. A separate Sandbox has its own account and keys.
   For each restricted key, enable **Accounts → Read** (`connected_account_read`
   for `GET /v1/account`) and keep **Checkout Sessions → Write** for creating,
   retrieving, listing and expiring sessions. Verify the key can retrieve
   PaymentIntents with `latest_charge` expanded. The application reads the
   charge through this expansion. It never calls the Charges API directly or
   issues refunds. Confirm card availability and enable Alipay on BOS if needed.
2. In each mode create one **Your account** snapshot event destination. Use the
   SDK-compatible API version (`2026-09-30.endive`) with the
   [five application events](pre-evaluation-production-plan.md#stripe-destination-and-manual-refund-procedure).
   Use the exact HTTPS URL without a redirect or authentication challenge.
   - Test Mode → `https://aet-main-preview-meiyutechs-projects.vercel.app/api/stripe/webhook/bos`
   - Live → `https://www.americantranslationservice.com/api/stripe/webhook/bos`
3. Copy each destination's own `whsec_...` directly into its matching Vercel
   environment. Keep signing secrets distinct across accounts and modes.
   A missing or mismatched BOS account, missing secret or unavailable key
   blocks new BOS Checkout. Never switch to main as a workaround.
4. Deploy Preview first and point the main Preview alias at that deployment.
   Both webhook routes honor the application release gate. Test one Boston
   order and a main-account control. Verify the merchant, signed delivery
   (HTTP 200), Status, CRM, a single receipt after replay and a test refund.
   Check the Live key permissions separately before an owner-approved release.
   Enable the BOS Live destination only after the Production domain serves the
   new route and an unsigned POST returns HTTP 400 with `invalid_signature`.

Keep both account IDs and their original webhook destinations configured.
Payments use the saved `provider_account` and mode for follow-up operations.
Existing paid Boston orders on main stay there. Review open main-account Boston
links before cutover. On retry the server confirms expiry on main before giving
out a BOS link. A completed, unsettled session blocks retry and cancellation
until Stripe confirms the payment outcome. No data migration is required.

### Stripe Checkout

Stripe Checkout uses `STRIPE_PAYMENT_MODE`
(`test` or `live`) and separate server-side credentials for each account/mode.
California/Miami use `STRIPE_{TEST,LIVE}_SECRET_KEY`; Boston/NYC use the same
names with `_BOS`. No credential fallback is allowed. Live mode removes test
copy and requires an HTTPS `PAYMENT_SITE_URL`. Local development remains in test
mode. Production defaults to disabled unless its mode is explicitly configured.
See [payment integration notes](../content/payment/README.md) for setup, verification
and the manual reconciliation boundary. Git pushes do not upload `.env.local`.
Deployment is intentionally left to the owner.

## Analytics

The shared `SiteAnalytics` component mounts `@vercel/analytics/next` on public
marketing pages, including the English blog. The `beforeSend` filter checks
the event path against `isAdsMarketingPage` again and removes the entire query
string (including UTM parameters) and fragment from the page URL. Local
development logs views without sending them to Vercel.

Microsoft Clarity project `zn1wqr7nk9` loads in the document head on the
same public marketing routes listed by `isAdsMarketingPage`. Links from those
pages into payment or customer workflows use full document navigation, which
unloads the recorder.

The shared layout loads Google tag `G-7SF10M7GBE` with `next/script` after
hydration only on the production apex and www hosts. Local and Preview visits
skip the tag, its phone listener and the Blog event queue. Status/documents
pages omit the tag on fresh visits and disable it while active. Keep a single
installation. GA4 enhanced measurement must include browser-history page changes
to track client-side navigation. Only the authored Blog buttons that lead to
the Contact page send `contact_us` with article, locale, method and placement.
Same-tab links wait for the event callback or a two-second fallback. Telephone
and new-tab actions retain native behavior. A Contact-page click indicates intent
and does not confirm an inquiry.

The [GA4 browser events](../lib/ga4-browser.ts) use the same tag only on the
production www and apex hosts. The form emits `evaluation_submitted` or
`pre_evaluation_submitted` after a successful save, with a per-service session
guard for retries. A restored receipt and visits to Status send neither event.

`phone_click` measures clicks on native `tel:` links on public marketing,
application, privacy, terms and `/fce-google/` pages. It excludes Status,
documents, payment and staff routes. It cannot confirm a connected call.
The `office` parameter identifies the dial target (`other` for unknown lines).
An office card can distinguish LA from SF when both use the same line.
The `placement` parameter distinguishes the floating button (`floating`),
header or hero (`hero`), office cards (`office_card`), Blog article body
(`article`), ordinary footer links (`footer`) and remaining links (`inline`).
Use `data-phone-office` for shared office cards and `data-phone-placement`
for special hero or office sections. The floating button takes precedence
over its enclosing footer. Blog phone links use only the shared `phone_click`
listener. Run `node scripts/check-blog-contact.cjs` to test both handlers
together without sending data to Google. Keep contact values, query
strings and application identifiers out of these events.

For [application purchases](../lib/ga4-purchase.ts), configure `GA4_API_SECRET`
only in the Production server environment. Use a Measurement Protocol secret for
the existing GA4 web stream. Do not expose it via a public variable. New live
Stripe Checkouts use existing `_ga` and `_ga_7SF10M7GBE` identifiers (GS1/GS2)
when available. The temporary `aet_payments.payer_snapshot.ga4` entry is
removed on settlement, expiry or refund. Only the first verified paid transition
in either application workflow schedules `purchase` after commit. It uses the
actual USD total including processing fees, a stable hashed payment reference
and the service type. No Stripe IDs or applicant details go to GA4.

Missing credentials, missing or unrecognized cookies, test payments, manual
payments, legacy and standalone checkouts do not send purchases. Delivery is
best effort, without a durable retry queue or refund events. Reconcile revenue
against Stripe. Check event receipt separately from key-event and Ads settings.

ChatGPT Ads uses the AET Website Pixel through `OpenAiAdsPixel` and
`lib/openai-ads.ts`. It initializes once and sends `page_viewed` on public
marketing-page navigation, with pathname-only content IDs. It does not send
contact values, application IDs, query strings or completed-lead claims in event
payloads. The SDK handles the incoming `oppref` attribution reference.
Only the official website hosts in production are enabled; localhost, preview
hosts, application/payment/status/document routes and staff pages are excluded.
Debug logging is disabled. The SDK may remain loaded after public-page navigation,
but no measurement call is made on excluded routes. Website installation does
not create Ads Manager conversion goals or verify event receipt.
Run `pnpm exec vitest run tests/openai-ads.test.ts` for the measurement boundaries.

## Service scope

The Services menu retains the following services (Visa restored by owner request on October 10, 2026):

- Certified Translation
- Technical Translation
- Interpretation
- Expert Opinion Letters
- General Translation
- Notarization
- Visa Services

Editing/Proofreading and China Consular Authentication are removed
from the rebuilt website's desktop/mobile navigation, homepage service cards,
and footer wherever previously listed. Do not reintroduce their labels or links
when copying content from the legacy website. Foreign Credential Evaluation,
its evaluation types, and Pre-Evaluation Services remain available.

This scope applies to this rebuilt homepage; it does not delete legacy website
pages or change the separate application portal.

## Editing

- `app/[locale]/page.tsx`: shared homepage structure and service links.
- `messages/en.json`, `messages/zh.json`, `messages/es.json`: localized interface and homepage content.
- `i18n/routing.ts`: supported locales and locale URL behavior.
- `app/globals.css`: base responsive styles and motion. Reduced-motion preferences are respected.
- `app/reference-style.css`: shared AET surfaces, photo treatment, and logo presentation.
- `app/home-design.css`: final design-guide typography, spacing, responsive rails, and native menu styling.
- `components/card-rail.tsx`: progressive previous/next controls over native horizontal scrolling.
- `components/scroll-stories.tsx`: fact selectors and process imagery, with unpinned reduced-motion and no-JavaScript fallbacks.
- `components/navigation.tsx`: mobile navigation, language links, and progressive scroll reveals.
- `app/[locale]/layout.tsx`: localized layout and page metadata.
- `public/images/`: locally copied assets; see ASSETS.md.

Poppins, Fraunces, and Gaegu are hosted locally in `public/fonts/` and loaded through `app/fonts.css`. Font licenses and provenance are documented in ASSETS.md. Native details elements keep FAQs functional without JavaScript. Page content remains visible if JavaScript is disabled.

## Internationalization

Locale routing uses `next-intl`: `/` (English), `/zh` (Simplified Chinese), and
`/es` (Spanish). An explicit locale URL takes precedence; otherwise the saved
`AET_LOCALE` preference is used, followed by the browser language and English.
The preference cookie lasts one year. `/en` updates the preference and redirects
to `/`, so English remains selectable after visiting another locale.

The header language selector is available on desktop and mobile. Switching keeps
the current pathname, query parameters, and fragment. Home and logo links stay in
the active locale. Imported HTML uses `lib/content-links.ts` to preserve that
locale on internal page links; downloads and English-only legal URLs stay
language-neutral. Held article references retain their text without a link.
External references and the separate application portal keep their destinations.

Edit corresponding keys in all three `messages/*.json` files. Missing messages
fall back to English; development logs and `pnpm check:i18n` report omissions.
The check also validates message syntax, interpolation arguments, and preservation
of the original English testimonials. Translated reviews are labeled as translations;
brand artwork, institution names, and existing application screenshots are retained.
Localized titles, descriptions, HTML language attributes, absolute canonical URLs
and HTML alternate-language links are supplied. Alternates include only genuine
translations and always use the confirmed production host. Career and untranslated service fallbacks canonicalize to English and
use noindex outside English. Blog routes live under `app/blog`, outside the
locale proxy matcher. Configured redirects send language-prefixed blog URLs
to the static English index or article before the proxy runs.
Legal pages retain their English-only redirects.

After moving routes, run `pnpm exec next typegen` if existing generated route types
still reference the old paths, then run `pnpm typecheck`. This does not build the site.

## Legal documents

`/privacy` and `/terms` use a shared reading layout and the complete English
legacy text in `content/legal/`. Legal documents are English-only in every site
language. Footer and Payment links point to these English routes; former Chinese,
Spanish and legacy legal URLs redirect with section anchors preserved. Visiting
a legal page does not change the saved site language. See
[source provenance and launch review](../content/legal/README.md) for the operational
statements that still require owner review.

## Shared pricing

`lib/pricing.ts` is the single source for USD fees, price types (fixed, starting,
range, or quoted), units, turnaround, shipping/tracking, and minimum durations.
The baseline is the owner's September 29, 2026 updated legacy `e-fee.php`, not
the conflicting older service-page or application-form prices. The owner requested
removal of the document-language notice and Chinese-price-list link from Pricing.

`components/pricing/pricing-table.tsx` renders any catalog rate collection;
`components/pricing/pricing-section.tsx` renders a complete reusable service
section with its qualifications. Future service pages should import these
records/components rather than copying prices into page copy. Expert Opinion
Letters and Professional Experience Evaluation share the same rate records.
The homepage fee, standard turnaround, and FAQ interpolate the shared
Document-by-Document values. `lib/pricing-format.ts` handles localized price and
time display; `messages/*.json` contains wording, not fee or turnaround values.

Example: `<PricingSection section="translation" />` or
`<PricingTable rates={expertOpinion} caption={localizedTitle} showService={false} />`.

Visa fees are now included from the legacy Visa Service pages, as requested on
October 10, 2026. `visaFees` supplies the source prose, service tables, Pricing
page and structured offers. The introductory China starting fee and Q2/L starting
fee remain distinct. Consular/application charges are separate from AET fees;
Canada's application-plus-shipping total is derived. See
[Visa provenance](../content/visa-service/README.md). Other Services includes translation, proofreading, and
English writing, as confirmed by the owner. Their rates and the proofreading
discount threshold share the pricing catalog.
The unified application also consumes the shared evaluation rates. Its
2026 24-hour/same-day choices and office-local 1 pm cutoff are documented in
[the active checklist](migration-checklist.md#unified-application-and-fulfillment).
Do not copy conflicting legacy application prices into new pages.

## Shared office information

Edit `lib/contact.ts` to update public office addresses, phone numbers, email
addresses, messaging channels, or business hours. The four office detail pages,
six-office Contact directory, map directions and payment recipient mailing
addresses read this catalog. `components/offices/office-card.tsx` is the shared
contact module; office detail pages use its expanded layout. Office names and
field labels live in `content/contact/{en,zh,es}.json`, and the shared office-page
copy lives in `lib/office-content.ts`.

Imported article/service HTML passes through `lib/contact-html.ts` so reviewed
contact literals resolve against the same catalog. `content/contact/legacy-references.json`
is an immutable spelling map for imported source text, not a place to edit current
business details. Historical images are unchanged. New imports with additional
contact spellings must extend this map. Payment identities (Zelle/PayPal/bank
accounts) stay separately configured and must not follow general contact email edits.

Footer office links and Contact's Office details links use the localized office
routes. Legacy `e-office-{slug}[{-zh,-es}].php` and `.html` URLs redirect there.

## Structured data

`lib/structured-data.ts` generates Organization, LocalBusiness and Service graphs.
`components/structured-data.tsx` safely serializes them into server-rendered JSON-LD.
Homepage/About identify the organization; Contact describes all six offices; each
local office page describes its branch. Seven retained service types use the shared
provider ID. Untranslated service fallback pages omit duplicate service markup.

Office postal fields in `lib/contact.ts` also generate the existing English display
address; edit these fields when updating an address. Localized Beijing addresses
remain in the same record. Existing social links are shared with the footer through
`lib/organization.ts`; generic search links are not organization identity links.

Service offers read the visible shared rates from `lib/pricing.ts`, including
estimated/starting/range prices, units, turnaround and applicable minimums. Do not
add a second pricing table inside the schema module. Run
`python3 scripts/check-structured-data.py` against the existing local server to
check JSON parsing, Schema.org properties, entity references and visible facts.
The script uses Python's standard library and downloads the official vocabulary;
`--vocabulary /path/to/cached.json` supports a previously downloaded copy.
Google rich-result eligibility and post-deployment inspection remain separate checks.

### SEO maintenance checks

Use the existing preview. Restart it after changing the redirect configuration.
Export configured redirects without a production build:

```sh
node -e 'require("next/dist/server/config").default("phase-development-server",process.cwd()).then(async c=>require("fs").writeFileSync("/tmp/aet-redirects.json",JSON.stringify(await c.redirects())))'
python3 scripts/check-content-links.py --url http://localhost:3021
python3 scripts/test-blog-fragments.py
python3 scripts/check-blog.py --url http://localhost:3021
python3 scripts/check-preview-indexing.py
python3 scripts/check-seo.py --redirects /tmp/aet-redirects.json
python3 scripts/check-structured-data.py
python3 scripts/inventory-legacy-seo.py --redirects /tmp/aet-redirects.json
```

`check-content-links.py` checks imported HTML and localized pages and the English blog for old
body links, locale consistency, direct local destinations and valid fragments.
`check-seo.py` checks sitemap/canonical/hreflang, sharing image dimensions,
redirect destinations/queries/anchors, fallback noindex and legacy 404 behavior.
`check-structured-data.py` checks Schema.org vocabulary and visible facts.
Use `--base-url` for a different preview. The inventory script reads the sibling
legacy checkout; it does not execute PHP or alter the old site.

For public staging, pass `--expect-noindex` to `check-seo.py` and `check-blog.py`.
The indexing test uses Host headers against the local server to verify both
Vercel aliases and official-domain behavior. Blog HTTP parity uses the actual
contact renderer; static source hashes independently protect imported prose.
Avoid repeated hosted bulk crawls if Vercel responds with a security checkpoint;
record the blocked scope and complete local checks without bypassing protection.

Sharing cards are committed PNGs under `public/share`, so serving them does not
require a font service or image-generation endpoint. After page title changes,
regenerate them with `python3 scripts/generate-share-images.py` (Pillow required).
The script defaults to macOS Arial/Arial Unicode fonts; use `--font` and
`--cjk-font` with available equivalent fonts elsewhere. Fonts are rasterized,
not copied or redistributed. The unchanged AET logo follows ASSETS.md.

`content/blog/schema-images.json` selects existing inline article imagery of at
least 50,000 pixels, excluding archived reports, reviews, certificates and logos.
Recheck image relevance against the article when its content changes. Missing
verified author, image or date information stays absent from Article markup.
The publication dates continue to come from the original-source date catalog.
