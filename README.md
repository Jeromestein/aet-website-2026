# AET Website 2026

The public website and new application workspace for American Education and
Translation Services. Built with Next.js App Router, TypeScript and shared
English, Chinese and Spanish customer pages; staff pages are English-only.
The new system does not use Payload CMS.

Pre-evaluation and formal credential evaluation share `/application` and
`/status`. Both passed end-to-end testing on main Preview. As of November 20,
2026, the Production entry is open by direct link for testing. Public website
Apply buttons still lead to the old portal. The next release step is to verify
both services with live payments, applicant emails, document transfer and final
results before switching those buttons. See [current status](docs/status.md#current-stage).

## Start here

| Need | Read |
| --- | --- |
| Understand the current stage | [Current status](docs/status.md) |
| Decide what to do next | [Active migration checklist](docs/migration-checklist.md) |
| Find a module or historical record | [Documentation index](docs/README.md) |
| Understand the old and new systems | [Migration architecture — two English diagrams](docs/migration-architecture.md) |
| Configure or maintain the project | [Development and configuration](docs/development.md) |

## Local development

Requires Node.js 20.9 or newer and pnpm 9.7.1.

```sh
pnpm install --frozen-lockfile
```

Open the intended checkout in VS Code and run its server from your terminal:

| Checkout | Branch | Command | Preview |
| --- | --- | --- | --- |
| `/Users/plusone/Desktop/Code/aet-website-2026` | `main` | `pnpm dev` | `http://localhost:3021` |

`pnpm dev` explicitly selects port 3021. The old dev and eval working directories
were retired; continue in the main checkout. Reuse the owner's existing server.
Local configuration stays in the ignored `.env.local`, based on
[.env.example](.env.example); worktrees do not isolate external services.
See [worktree setup](docs/development.md#main-checkout-and-retired-worktrees) and
[environment configuration](docs/development.md#environment-configuration)
before enabling application, payment, email or AI integrations.

## Hosted testing from main

Use [main Preview](https://aet-main-preview-meiyutechs-projects.vercel.app/zh/application)
and its [staff login](https://aet-main-preview-meiyutechs-projects.vercel.app/admin/login).
Development no longer requires dev. Preview uses the existing test configuration;
CRM Live still shares legacy records. See [deployment instructions](docs/development.md#vercel-preview)
and [verification scope](docs/archive/main-preview-2026-11-12.md).
Pushing main still auto-deploys Production; a test deployment must explicitly
select Preview. The dedicated testing alias is separate from the Production
`git-main` alias.

## Application release protection

Development now centers on `main`; use local testing or an explicitly configured
Preview deployment before pushing. Production requires `APPLICATIONS_ENABLED=true`
and the approved runtime settings. Setting it to `false` closes the workflows in
any environment. Closed pages show local contact information and retain the URL
for retry. The application APIs return 503. Leave this variable unset for configured
local/Preview testing. The gate never migrates data or configures providers.

Production Apply links and historical formal Status links in CRM and fee emails
stay on the legacy portal until an approved deployment
sets `PUBLIC_EVALUATION_LINKS_ENABLED=true`. Local and Preview links open the
localized unified form. See [link cutover](docs/development.md#application-domains-and-staff-urls).
Staff accounts and office permissions protect CRM. `/admin/calendar` remains public.
Standalone `/payment` and the existing expiry Cron are outside the new gate.
Preview still requires its exact configured origin, restricted database role,
test payments and unchanged employee cutover settings; the branch name alone
neither permits nor denies it. Production staff login requires its own valid
configuration and does not require opening customer applications.

## Main entry points

| Entry | Purpose |
| --- | --- |
| `/` and localized service pages | Public website, prices and service information |
| `/application` | Apply for pre-evaluation or formal credential evaluation |
| `/status` | Look up either service by Application ID. Confirmation links open the matching documents, payment and results. |
| `/degree-equivalency-tool` and `/status-check` | Compatibility redirects to the unified application and status pages |
| `/admin/login` and `/admin/CRM` | Staff authentication and office-scoped CRM |
| `/admin/calendar` | Public events calendar; no employee login |
| `/payment` | Standalone website payment; not a new-intake payment integration |

Customer routes use English at `/`, Chinese at `/zh` and Spanish at `/es`.
Staff routes have no language prefix. The existing app-domain address must remain
compatible during the separately authorized migration; see
[domain planning](docs/development.md#application-domains-and-staff-urls) and
[legacy URL compatibility](docs/app-url-compatibility.md).
Before retiring the old pre-evaluation tables from active use, follow the
[checklist for preserving links in customer emails](docs/migration-checklist.md#legacy-pre-evaluation-email-links).

## Working rules

- Follow [AGENTS.md](AGENTS.md), including checkout isolation and the no-build rule.
- Read [the design guide](docs/design/README.md) before UI or copy changes; use the
  [service template](docs/service-page-template.md) for new service pages.
- Keep shared fees in `lib/pricing.ts` and office details in `lib/contact.ts`.
  See [maintenance instructions](docs/development.md#shared-pricing).
- Keep content provenance beside its source in `content/*/README.md`, and asset
  attribution in [ASSETS.md](ASSETS.md).
- Update the affected status/checklist item after verification. Keep detailed
  dated evidence in `docs/archive/`; do not append full session logs to this README.
- Never commit secrets. Push, deployment, domain changes and production cutover
  require the owner's explicit instruction.

## Checks

```sh
pnpm check:i18n
pnpm typecheck
```

Run the relevant module checks described in its guide. Frontend changes also need
desktop/mobile browser verification. Do not run `pnpm build` or another local
production-build alias. See [validation and deployment](docs/development.md#validation-and-deployment)
for additional checks and environment boundaries.
