# Group B after curriculum and review changes, December 24, 2026

**Eight of 19 cases matched both GPA and graded credits, up from four.**
GPA alone rose from five to eight exact matches. The other 11 cases still
needed manual input. No exact GPA was lost. The two earlier wrong estimates
had different outcomes. One became correct and one was withheld. Average
processing time fell by 11.83 seconds and estimated API spend fell by $2.05
for the batch.

## Results on the same 19 transcripts

| Measure | Previous B | Optimized B | Change |
| --- | ---: | ---: | ---: |
| Exact GPA | 5/19 (26.32%) | 8/19 (42.11%) | +15.79 pp |
| Exact GPA and graded credits | 4/19 (21.05%) | 8/19 (42.11%) | +21.05 pp |
| Estimates returned | 7/19 (36.84%) | 8/19 (42.11%) | +5.26 pp |
| Returned GPA mismatches | 2 | 0 | -2 |
| No estimate | 12 | 11 | -1 |
| Mean seconds | 56.475 | 44.646 | -20.95% |
| Median seconds | 57.336 | 35.380 | -38.29% |
| Known USD per case | $0.30419 | $0.19653 | -35.39% |
| Total known USD | $5.77952 | $3.73416 | -35.39% |
| Local rule matches | 7 | 9 | +2 |
| Web research cases | 12 | 7 | -5 |
| Search actions | 38 | 24 | -14 |
| API attempts | 47 | 40 | -7 |
| Unpriced calls | 0 | 0 | 0 |

Agreement among displayed GPAs rose from 5/7 to 8/8. All eight new
estimates had review flags. Six cases finished in one call, five in two
and eight in three, compared with three, four and twelve previously.
All requests completed with usage and no retries. Batch wall time fell
from 380.60 to 310.32 seconds. The same 663 rows were counted in each
batch, with 217 and 182 unresolved rows respectively. Missing credits
fell from 172 to 126, while missing grades rose from 31 to 48. A row
may lack more than one field. Coverage flags fell from three files to
zero. Unresolved fields still blocked all 11 cases without estimates.

## Where results changed

- **01** moved from web research to the UCAN comparison. All 21 rows
  received named plan weights, including Mineralogia. One call returned
  2.19 over 55.25 graded credits. Previously all 21 lacked weights.
- **10** used the Havana rule in both runs. All 62 weights resolved
  after extending the recognized course names. Two were missing before.
  One call returned 3.40 over 186 graded credits.
- **13** retained 2.71 and now applied the Yangon conversion to 82 local
  units, producing 61.5 graded US credits. A common multiplier can leave
  GPA unchanged even when the credit total is wrong.
- **03-1** still had 52 rows. The optimized run assigned 47 documented
  weights. Missing credits fell from 49 to five, but missing grades rose
  from one to six. Eleven rows remained blocked. The specialization total
  cannot establish five individual course weights. A clearer scan or the
  applicable specialization plan and legible marks are needed.
- **16-1** lost an estimate. The [first page](../../benchmarks/gpa/academic/transcripts/16-1.pdf#page=1)
  contains 12 ungraded transfer entries, ten at 0.50 and two at 1.00.
  Page 2 gives six semester hours per weight. These 42 transfer credits
  belong outside GPA. The rerun recorded 12 blank grades. Aggregate logs
  cannot identify which rows were blank. Even if all transfers are resolved,
  [the historical A+ convention](gpa-context-benchmark-2026-12-24.md)
  still differs from the current AET scale. Keep this case in the denominator.
- **09** went from ten to 13 missing weights. **06-1** still had 54.
  A complete roster flag alone cannot unlock GPA when fields are missing.
- **23** again had seven unmapped grades. All 18 weights were blank
  this time, up from zero missing. Neither run returned a GPA.
- **28-2** changed from 2.557285 to 2.554967 over 151 graded credits,
  crossing the rounding boundary. Both used the same Spicer rule and
  one document review after extraction. The earlier
  [diploma comparison](gpa-diploma-benchmark-2026-12-24.md) also observed
  this variation. The saved data cannot establish a reproducible fix.

## Where time and cost changed

- Two cases, **01** and **13**, moved from web research to the local
  catalog. Their combined cost fell from $0.91753 to $0.04154.
  The rerun used 130 plan weights across **01**, **03-1** and **10**.
  Earlier logs did not distinguish plan weights from converted printed units.
- **16-2**, **22-1** and **22-2** went from public research to a document
  check. The first still had six unmapped marks and the other two lacked
  all 30 individual marks. Together these three cost $0.09429 versus
  $1.37132. Public references cannot supply an individual's missing results.
- These five changes saved $2.15302 before smaller increases elsewhere.
  The seven programs that still used research cost $3.32950 in total,
  including their initial readings. Only **06-2** returned a GPA among
  them. The two configurations used 87,614 and 89,666 first-pass input
  tokens respectively. Initial prompts grew while research volume fell.

## Individual cases

Each result shows GPA / graded credits. A dash means no GPA. Arrows
compare the previous and optimized B runs. Blocked rows lack required
data. File means document-only review. Named policies can also involve
document review.

| ID | Reference | Previous B | Optimized B | Time, s | Known USD | Rows blocked | Optimized path |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01 | 2.19 / 55.25 | — | 2.19 / 55.25 | 56.978 → 18.851 | 0.4684 → 0.0184 | 21 → 0 | ucan-earth-sciences |
| 03-1 | 3.17 / 127.5 | — | — | 42.341 → 61.460 | 0.0462 → 0.0702 | 49 → 11 | matamoros-mechatronics |
| 03-2 | 3.37 / 30 | 3.37 / 30 | 3.37 / 30 | 15.856 → 14.821 | 0.0113 → 0.0109 | 0 → 0 | matamoros-industrial |
| 06-1 | 3.67 / 137.25 | — | — | 101.669 → 97.121 | 0.5704 → 0.5552 | 54 → 54 | Web |
| 06-2 | 3.95 / 22 | 3.95 / 22 | 3.95 / 22 | 39.833 → 49.307 | 0.3159 → 0.4193 | 0 → 0 | Web |
| 09 | 3.32 / 117.53 | — | — | 99.964 → 79.125 | 0.5261 → 0.4953 | 10 → 13 | Web |
| 10 | 3.40 / 186 | — | 3.40 / 186 | 36.203 → 34.533 | 0.0571 → 0.0347 | 2 → 0 | havana-medicine |
| 11-1 | 3.33 / 11.5 | — | — | 57.336 → 65.766 | 0.4050 → 0.4528 | 27 → 27 | Web |
| 11-2 | 2.01 / 45 | — | — | 70.919 → 69.845 | 0.4962 → 0.4898 | 6 → 6 | Web |
| 12 | 2.92 / 120 | 2.92 / 120 | 2.92 / 120 | 20.698 → 21.496 | 0.0180 → 0.0183 | 0 → 0 | glasgow-scqf |
| 13 | 2.71 / 61.5 | 2.71 / 82 | 2.71 / 61.5 | 64.166 → 21.625 | 0.4491 → 0.0232 | 0 → 0 | yangon-political-science |
| 16-1 | 3.94 / 90 | 4.11 / 90 | — | 48.215 → 35.380 | 0.0537 → 0.0460 | 0 → 12 | toronto-weight |
| 16-2 | 3.38 / 116 | — | — | 72.662 → 23.846 | 0.4936 → 0.0423 | 6 → 6 | File |
| 19 | 4.00 / 120 | — | — | 71.114 → 68.428 | 0.4298 → 0.4474 | 5 → 5 | Web |
| 22-1 | 4.00 / 30 | — | — | 62.539 → 22.245 | 0.4430 → 0.0279 | 19 → 19 | File |
| 22-2 | 3.65 / 33.5 | — | — | 61.182 → 17.543 | 0.4348 → 0.0241 | 11 → 11 | File |
| 23 | 3.68 / 150 | — | — | 79.587 → 75.189 | 0.4715 → 0.4697 | 7 → 18 | Web |
| 28-1 | 3.51 / 144 | 3.51 / 144 | 3.51 / 144 | 31.988 → 31.442 | 0.0321 → 0.0315 | 0 → 0 | spicer-semester |
| 28-2 | 2.55 / 151 | 2.56 / 151 | 2.55 / 151 | 39.777 → 40.257 | 0.0574 → 0.0572 | 0 → 0 | spicer-semester |

## Method

Compare the saved `academic-20261224` run against one new
`optimized-20261224` run. Both used [the B manifest](../../benchmarks/gpa/academic/inputs.json)
and 19 redacted single-program transcripts with academic context, without
diplomas. The manifest hash and individual PDF hashes match. The runner checks
the inputs and sends a generic PDF name. Reference answers, IDs, file hashes
and evaluation reports stay outside the model requests.

The earlier run used the runtime recorded at `13b3234`. The rerun used the
working tree on `bc05f88`. Four tracked runtime files changed, covering
[extraction](../../lib/gpa/extract.ts), [review](../../lib/gpa/review.ts),
[research routing](../../lib/gpa/research.ts) and
[credit knowledge](../../lib/gpa/credit-knowledge.ts). The remaining six
tracked source hashes matched, including the skill, calculator and grading
scale. Both runs used GPT-6.1 Sol for reading and document review, GPT-6.3
Astra for web research and adjudication, three workers and a maximum of
three Responses calls in 240 seconds per file. Both enabled local knowledge
and web research.

The [scorer](../../scripts/gpa/score.mjs) uses 17 reported and two derived
reference GPAs. A match requires agreement after rounding to two decimals.
The joint measure additionally requires graded credits within 0.000001.
All 19 files count, including those returning no estimate. Review flags
allow an estimate if coverage and required fields are complete. Timing
is per file, excluding worker queues, browser rendering and site upload.
Changes in percentage points use unrounded fractions.

Cost uses reported input, cache read, cache write and output tokens at
standard [Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/)
and [Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/)
rates plus [$0.01](https://developers.openai.com/api/docs/pricing/) per
[hosted search](https://developers.openai.com/api/docs/guides/tools-web-search/).
Estimated USD excludes hosting, taxes and account adjustments. Reproduce
the paired score from the saved local metrics with

```sh
node scripts/gpa/score.mjs academic-20261224 optimized-20261224
```

## Checks beyond the live run

The [catalog register](../gpa-credit-knowledge.md) links to the original
course tables and documents the separate AET conversion factors. An offline
check exercised 24 IRMAT first- and second-year entries and 47 named
IMCT-2010-229 entries with three spelling variants each. All 213 checks
reproduced the independently converted weights. The Mexican specialization
aggregate was excluded. A separate mock replay kept repeated attempts and
the same weighted result across 12 combinations of program wording, school
aliases and row order. All 12 took a single simulated call.

These checks cover deterministic behavior after recognition. Each live
configuration ran once on a small set that informed the catalog. Extraction
and web responses can vary between runs. Use repeated paired runs and
unseen schools to measure reproducibility and generalization. Neither
aggregate agreement nor a smaller unresolved count establishes row-level
accuracy.
