# Production CRM feed indexes

On December 21, 2026, the Production database had the staff-scoped
`aet.crm_history_batch` function and three single-column lookup indexes.
None of the six [feed index definitions](../../scripts/database/crm-feed-indexes.sql)
had an equivalent index.

The migration runner wraps SQL in a transaction, so PostgreSQL rejected
`CREATE INDEX CONCURRENTLY` before creating an index. The approved retry
used one ordinary index build per transaction. Each took a `SHARE` lock
with `NOWAIT` to skip an already busy table. New writers could wait until
that transaction committed. The lock timeout was 100 ms and the statement
timeout was 1.5 s. The largest table measured 1,122,304 bytes.

| Migration version (UTC) | Index |
| --- | --- |
| 20261221230329 | `fce_applications_crm_newest` |
| 20261221230333 | `fce_external_orders_crm_newest` |
| 20261221230337 | `aet_core_applications_crm_newest` |
| 20261221230343 | `fce_educations_crm_application` |
| 20261221230349 | `aet_core_educations_crm_application` |
| 20261221230354 | `aet_core_payments_crm_application` |

All six definitions matched the script and all had both `indisready` and
`indisvalid` set. Before and after creation, the second newest-first history
batch matched the full ordered history for three active staff accounts.
All 60 display rows and three lookahead rows matched, with no out-of-scope
records. An unknown staff identifier returned no rows.

The second-batch plan using the twentieth row as the cursor chose the
chronological indexes on formal applications and pre-evaluations and the
formal education lookup index. Supabase flagged the other three as
[unused at the time of the check](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).
A separate newest-first query with a current-time cutoff went from 6,400
to 369 shared buffer hits, with zero physical reads in both samples. These
measurements cover the database query only.
