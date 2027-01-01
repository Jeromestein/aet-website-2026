# Ava Customer Service data and quotas

## Testing and manual activation

`NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED` is a public build flag. It contains
no secret. It defaults to **off** locally and in Production. The chat release
switch is separate. Preview cannot access these tables.

| Behavior when chat is available | Off during testing | On after manual activation |
| --- | --- | --- |
| Questions to OpenAI and stored Q&A | Unmasked, with validation and length limits | Common identifiers filtered |
| Network address | Stored per accepted turn in the private database | No address stored in the IP column |
| New conversations | No expiry or scheduled deletion | 90 days from creation and daily cleanup |
| Welcome notice in English, Chinese and Spanish | Hidden | Visible with a link to the privacy policy |
| Visitor and IP quotas, token accounting and fees | Active | Active |

**TODO after testing** — Review the unmasked records and decide how to handle
existing text and IPs before enabling protection. Set
`NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED=true` at build and runtime, rebuild
and verify masking, null IPs, the localized notice and deletion of expired
test fixtures. The flag changes new chats only. It rotates the cookie scope
so old conversations cannot be resumed in the other mode. Test rows with
`expires_at = 'infinity'` keep their original data and do not expire on
reactivation. Review the [privacy policy](../content/legal/privacy.en.json)
before each release.

## Storage boundary

Apply [the schema](../supabase/migrations/20261231195853_ava_customer_service.sql)
and [the IP migration](../supabase/migrations/20261231201221_ava_turn_ip.sql) in order.
Keep the private `aet_ava` schema outside exposed Data API schemas.
The server uses the existing restricted `aet_runtime` role. RLS is on for all
three tables. The functions run with caller privileges. Browser roles receive
no access. The application schema and its six-table startup check are unchanged.
See [Supabase access controls](https://supabase.com/docs/guides/api/securing-your-api).

| Relation | Purpose |
| --- | --- |
| `conversations` | Random ID and pseudonymous visitor UUID, agent, interface language, filtered landing path, activity and expiry |
| `turns` | Question, answer, optional backend-only `client_ip` of type `inet`, validated recommendation, usage, timing, outcome and model version |
| `rate_limits` | Shared fixed-window counters keyed by scope and keyed digest, with a constant site key |
| `daily_usage` | Invoker-rights view grouped by UTC day, model and prompt version over retained turns |

An authorized operator can read totals without opening a transcript.

```sql
select day_utc, model, attempts, completed, failed, interrupted, pending,
       input_tokens, cached_tokens, cache_write_tokens, output_tokens,
       estimated_usd, unpriced, first_token_p90_ms, duration_p90_ms
from aet_ava.daily_usage
order by day_utc desc;
```

The [estimator](../lib/ava-data.ts) uses the [GPT-6.2 Sol standard short-context
text rates](https://developers.openai.com/api/docs/models/gpt-6.2-sol).
Reads and writes are subsets of input. Unknown breakdowns and unsupported
tiers leave cost null. Compare unpriced attempts with provider billing.
Estimates exclude hosting costs. Timings measure server work to first visible
text and the terminal model event, excluding the final database update.
Review rates and bump the prompt version when changing the model or guide.

## Staff dashboard

Open **Tools → Ava Dashboard** in the CRM or visit [the staff page](../app/[locale]/admin/ava/page.tsx)
at `/admin/ava`. Only the active `tech@meiyugroup.org` membership has
access. The [read-only endpoint](../app/api/staff-ava/route.ts) checks
membership on every list and detail request. Searches use a POST body.
Responses are private and uncached. Local development reads the local Ava
store, even when staff authentication uses cloud credentials.

The default view covers seven calendar days in the staff member’s browser
time zone, including today. Last activity, individual messages, date filters
and daily charts all use that zone. The server converts each local midnight
separately so the range includes complete days across daylight saving changes.
The range limits which turns contribute to metrics.
Search matches any in-range question, answer or IP.
The language is the interface locale. Each row shows the latest in-range
status and IP. Open it for the full conversation, including earlier turns,
individual IPs, recommendations and tools. A missing IP appears as a dash.
Costs exclude unpriced turns. Cached input is already included in total
tokens. The shared daily quota resets at 00:00 UTC regardless of the
viewer’s time zone or filters.

## Admission and retention

- A signed 24-hour HTTP-only cookie identifies a browser. Losing it starts
  a new visitor identity. Shared IP and site ceilings still apply. The
  [hosting proxy address](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for)
  is hashed with a server-only secret for rate limits in both modes.
  The unmasked reservation separately records the verified address on the
  turn. It is excluded from model history, public API responses and aggregate reports.
  Local requests use loopback and ignore forwarded headers.
- Each database reservation checks the conversation owner and expected
  turn, locks follow-ups and reserves all counters before the model call.
  Rejections roll back the entire statement. An accepted attempt consumes
  quota even if the provider fails. There are three turns per conversation,
  ten requests per IP per minute and daily limits of 15 per visitor, 50 per
  IP and 200 across the site. Windows reset at UTC boundaries. Shared
  networks may reach the same IP ceiling. Log warnings fire at 70%, 90%
  and 100%. A request ceiling does not cap the exact dollar amount.
- A conflict returns 409, exhaustion returns 429 and failed storage admission
  returns 503. No paid call is made on those paths. A failed final write is
  logged without contents. A reservation left pending for over five minutes
  becomes interrupted at cleanup. The client never supplies turn history.
- With protection on, [pattern masking](../lib/ava-data.ts) runs before sending and storing the
  question and before storing an answer. Free-form names, unusual formats
  and other identifying details can remain. Treat every row as sensitive.
  Never send raw chats into analytics, support URLs or benchmark recordings.
  The [privacy section](../content/legal/privacy.en.json) distinguishes
  AET storage from [provider processing](https://developers.openai.com/api/docs/guides/your-data).
- With protection on, the daily cleanup
  removes expired conversations and dependent turns, clears old counters,
  and runs independently of the chat switch. Aggregates cover retained rows.
  Check the last successful job when diagnosing overdue records.

## Environments and checks

On a local checkout use an isolated Postgres database with the `aet_runtime`
role and both Ava migrations. Set `APP_ENV=local`, `OPENAI_API_KEY`,
`AVA_VISITOR_SECRET` and a loopback `AVA_DATABASE_URL` in the ignored local
environment. A private Unix socket directory also works with port 5432,
database `postgres` and the runtime role. Generate a unique random secret
of at least 32 bytes for each environment. Rotating it invalidates existing
cookies and changes the keyed counter identifiers.

Run [the SQL check](../tests/database/ava.sql) using `psql -v ON_ERROR_STOP=1`
against an **empty local fixture** with permission to assume `aet_runtime`.
It runs inside a transaction and rolls back. The route and masking tests
run with `pnpm exec vitest run tests/ava.test.ts tests/ava-data.test.ts`.
The [benchmark](../benchmarks/ava/README.md) runs separately.

Hosted Preview stays off. Production uses the existing verified main
release configuration and restricted `APPLICATION_DATABASE_URL`. Keep the
feature off until the owner releases it with `AVA_ENABLED=true`, a model
key and a private `AVA_VISITOR_SECRET` at build and runtime. Rebuild static
footers with that release. The [Vercel schedule](../vercel.json) calls
`/api/internal/ava/cleanup` daily at 12:15 UTC. It requires the existing
[cron bearer secret](https://vercel.com/docs/cron-jobs/manage-cron-jobs)
of at least 16 characters. With protection off it returns 204 without
running cleanup. Quota windows still reset. Verify the database effect
as well as the HTTP response after enabling protection.
Never include database credentials or cookie signing secrets in client code.
