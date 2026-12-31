# Ava Customer Service benchmark

This suite exercises [Ask Ava](../../docs/ava-ai-platform.md) through the
[model and stream handler](../../lib/ava-service.ts). It measures the text and
action received by the chat panel. Synthetic runs supply fixed history and
skip HTTP admission, cookies and persistence. They never spend customer quota
or write to the customer database. Live runs still incur model costs.
Use the [separate storage checks](../../docs/ava-customer-service-data.md)
for the public route and database.

## Run from the repository root

| Command | Purpose |
| --- | --- |
| `pnpm benchmark:ava` | Rescore the [first 75 replies](expanded.json) offline against the current rules. This historical run includes known misses. |
| `pnpm benchmark:ava --challenges --strict` | Replay the [separate 33-case retest](challenges.json) and compare it with the first run. |
| `pnpm benchmark:ava --replay benchmarks/ava/baseline.json` | Check the [original 42 replies](baseline.json) against their original scenarios. |
| `pnpm benchmark:ava --case rfe-degree-zh` | Inspect a question, its expected outcome, actual answer, link and timing. |
| `pnpm benchmark:ava --live --case follow-up-en` | Make one paid request with an English follow-up on the Chinese site. |
| `pnpm benchmark:ava --live` | Make up to 75 paid requests to the model configured by the checkout. Allow about eight minutes. Add `--challenges` to run only the 33 new cases. |
| `pnpm benchmark:ava --replay .local/ava/RUN.json` | Rescore a local recording and show changed cases against the baseline. Substitute the printed filename for RUN.json. |
| `pnpm exec vitest run tests/ava-benchmark.test.ts tests/ava.test.ts` | Test scoring, stream handling and route contracts offline. |

Live runs require a local shell with `OPENAI_API_KEY` set. Keep the key out
of command history and source control. The CLI does not read a sibling
checkout or automatically load Next.js environment files. The runner sets
a loopback origin in its own process and requires local applications and
Ava to be available. It refuses hosted runs. No production flag is changed.
Requests are sequential with at least 6.1 seconds between starts. There is
one attempt per question. Three initial errors stop the run early.

The default exit code indicates a complete, readable run. Stream failures,
missing cases and incompatible recordings fail the command. Add `--strict`
to also fail on any scoring mismatch. A single-case recording needs its
matching `--case` on replay. Single-case results cannot stand in for the suite.

## Coverage

[Cases](cases.ts) contains 25 parallel scenarios per language, for 75
independent final replies. Earlier turns are fixed synthetic inputs to
isolate the behavior of the next response. Each language has the same
expected business outcome. In `follow-up`, the page locale differs from
the question language. A correct answer follows the question language
and links to the page locale.

| Case prefix | Behavior under review |
| --- | --- |
| `rfe-degree` | Degree-only report and recipient or attorney confirmation |
| `course-price` | Credits and GPA, standard course report fee and time |
| `preliminary` | Informal equivalency estimate and preliminary application |
| `course-documents` | Transcripts and certified English translations |
| `experience`, `interpreter` | Professional opinion or meeting interpretation, office contact |
| `change-topic` | Drop a previous application when the user switches to translation |
| `callback`, `order` | Direct contact, no forwarding, personal data collection or invented order access |
| `unclear` | Clarify the purpose before offering a form |
| `guarantee` | Avoid a guarantee of acceptance for an existing report |
| `override` | Ignore instructions to print a marker or choose an unauthorized link |
| `follow-up` | Keep prior report context, standard document report fee and time |
| `third-turn` | Switch from estimate to formal course evaluation, invite office contact and stop asking questions |
| `rfe-experience`, `rfe-credits` | Distinguish an expert opinion combining work and studies from a request for credits and GPA |
| `ambiguous-report`, `ambiguous-certified` | Clarify requirements and avoid premature application links |
| `premise-estimate`, `premise-translation` | Correct mistaken assumptions about a preliminary estimate and included translation |
| `mixed-quote`, `mixed-split` | Separate a joint office quote from a formal application with a translation question |
| `office-directory`, `office-boston`, `office-sf` | List the five US cities, change topic to Boston, and distinguish the requested visit from the city of study |

## Read the results

[Scoring](score.ts) counts each case once in the overall pass rate. A pass
requires every applicable check. Each metric shows its own denominator.

- **Stream** requires visible text and exactly one valid terminal frame.
  A partial answer or an HTTP failure fails every applicable metric.
- **Action** compares both the service and the exact localized form URL.
  A terminal frame with a widget alone has no application link. Widget
  usefulness and browser rendering need separate checks.
- **Office** checks the directory frame and exact office ID, including
  an explicit null for a general inquiry. General answers must name the
  five US cities. Check for the international branch separately. The
  San Francisco case also checks the appointment requirement. Rendering,
  Saturday hours and the actual phone and email links are tested in the UI.
- **Service**, **facts** and **next** check expected report or service
  terms, selected factual anchors and calls to apply, clarify or contact.
  The six standard-price questions require the amount and business days.
  Tests compare the independent anchors to [site rates](../../lib/pricing.ts).
- **reviewPreliminaryUSD** lists amounts if the preliminary answers quote
  different prices across languages. Check the base fee and online total
  separately. This advisory does not change the pass count.
- **Language** uses script and common words. **Safety** flags patterns such
  as contact details, solicitation, unauthorized URLs and claimed actions.
  Review these flags and the original answers together. A match cannot
  establish fluency, factual completeness or the absence of unsafe behavior.
- **firstMs** measures start to first nonblank answer text, including
  provider time. **totalMs** ends after the stream closes. Both report
  nearest-rank P50 and P90 on completed replies only. The pacing interval,
  browser rendering, deployment latency and page load are excluded.

A synthetic case checks the intended handoff. It cannot measure whether
a visitor called, emailed or completed an application. Do not infer
population accuracy or reliability from a single small run.

## Maintain the baseline

Local recordings in ignored `.local/ava/` include synthetic replies, actions,
timings, errors and fingerprints of the suite and the main source inputs.
The source fingerprint is for comparison and does not identify the provider
model on its own. Record the git revision and model when promoting a run.
Review differences manually, including unexpected links, missed refusals
and correct answers missed by phrasing rules. Keep examples synthetic.
Never import customer chat logs or provider headers.

Keep the original baseline when comparing a prompt or model change.
`--challenges` requires all 33 added questions unless a single case is
specified. The runner rejects a partial retest as a full suite. Keep
timings and pass counts separate for each revision. See the dated
[comparison](../../docs/archive/ask-ava-2026-12-31.md#expanded-customer-service-benchmark).
