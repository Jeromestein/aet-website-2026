# Transfers, workload and ungraded attempts on group B, December 24, 2026

**Eight of 19 exact GPAs in both runs.** The same eight matched graded
credits too. Three additional estimates disagreed with the reference.
Agreement among returned results fell from 8/8 to 8/11 (72.73%). Keep
the pilot under review. A US estimate needs independent confirmation
of both the grade mapping and the credit unit, particularly in secondary
education.

## Paired results

| Measure | Previous B | New B | Change |
| --- | ---: | ---: | ---: |
| Exact GPA | 8/19 (42.11%) | 8/19 (42.11%) | 0.00 pp |
| Exact GPA and graded credits | 8/19 (42.11%) | 8/19 (42.11%) | 0.00 pp |
| Estimates returned | 8/19 (42.11%) | 11/19 (57.89%) | +15.79 pp |
| Returned GPA mismatches | 0 | 3 | +3 |
| No estimate | 11 | 8 | -3 |
| Mean seconds | 44.646 | 44.340 | -0.69% |
| Median seconds | 35.380 | 42.413 | +19.88% |
| Known USD per case | $0.19653 | $0.16846 | -14.29% |
| Total known USD | $3.73416 | $3.20065 | -14.29% |
| Local rule matches | 9 | 11 | +2 |
| Web research cases | 7 | 6 | -1 |
| Search actions | 24 | 19 | -5 |
| API attempts | 40 | 38 | -2 |
| Unpriced calls | 0 | 0 | 0 |

Graded credits alone matched on 10/19 cases, up from 8/19. Nine of the
19 new GPAs were within 0.10 of the reference, up from eight. Every
displayed estimate had review flags. Cases with no estimate are included
in the 19-case denominator. Previously blocked rows dropped from 182
of 663 to 124 of 655. Blank marks dropped from 48 to 23, including 12
transfer entries and eight rows associated with the placement breakdown
in 22-2. These counts cannot establish accuracy on individual courses.

The three-worker batch took 307.10 seconds, down from 310.32 seconds.
Seven files used one call, five used two and seven used three. All calls
completed with usage and no retries. The mean fell by 0.31 seconds, but
the median rose by 7.03 seconds. The batch saved $0.53351, with about
$0.4268 of that decrease on 09 alone. First-pass input increased from
89,666 to 95,328 tokens. First readings and file reviews together cost
$0.61722 versus $0.57576 previously. Research and adjudication fell to
$2.58343 from $3.15840.

## Case checks

- **16-1.** [Page 1](../../benchmarks/gpa/academic/transcripts/16-1.pdf)
  shows 12 ungraded transfer rows. Ten half weights plus two full weights,
  at six credits per weight, give 42 transfer credits. The new run counted
  132 total and 90 graded credits. With the verified grade subtotals of
  42 A+, 33 A and 15 A− credits, AET's current scale yields 4.105 (4.11).
  The reference uses 4.00 for A+ and gives 3.94. Retain this mismatch.
- **16-2.** The new run halved five doubled core rotation weights and
  excluded six unfinished rotations. It matched 123 total and 116 graded
  credits. The model run produced 392.95 quality points, or 3.3875 (3.39).
  An independent offline replay using the printed marks and weights on
  [page 1](../../benchmarks/gpa/academic/transcripts/16-2.pdf) and the
  doubling rule on page 3 gave 391.95 points and 3.378879 (3.38) under
  the same current scale. The one-point gap precedes display rounding.
  The logs do not identify the individual differing row. The manual check
  does not replace the automated prediction.
- **11-1.** The public lookup mapped all 27 grades. The run returned 2.34
  on 80 units and recorded no credit conversions. The reference uses 3.33
  on 11.5 Carnegie units. Local units are insufficient for this US comparison.
  Validate secondary credit equivalence separately from mark equivalence
  before relying on a result. The same input previously had no estimate.
- **09.** The local comparison converted 51 academic-hour rows. An independent
  transcription summed to 7,390 hours and 102.28 converted discipline credits.
  Thirteen entries still need review, covering internship weeks, final
  examinations, the thesis and course papers. No full GPA was issued.
- **03-1.** Among 52 rows, missing marks fell from six to one. Five weights
  remained unresolved. Without course-level labels the recovered readings
  cannot be independently scored.
- **22-1 / 22-2.** No annual exam score was assigned to a coursework row.
  The [midwifery record](../../benchmarks/gpa/academic/transcripts/22-2.pdf)
  lists three subjects and eight placements breaking down the same clinical
  hours. Three rows were returned instead of eleven, consistent with removing
  the duplicated workload. This changes the missing-field denominator.

## Individual results

Each result shows GPA / graded credits. A dash means no automatic result.
Arrows compare the previous and new runs. A named policy can include file
review. The file-only path did not use public research.

| ID | Reference | Previous B | New B | Time, s | Known USD | Rows blocked | New path |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01 | 2.19 / 55.25 | 2.19 / 55.25 | 2.19 / 55.25 | 18.851 → 15.475 | 0.0184 → 0.0165 | 0 → 0 | ucan-earth-sciences |
| 03-1 | 3.17 / 127.5 | — | — | 61.460 → 54.551 | 0.0702 → 0.0654 | 11 → 6 | matamoros-mechatronics |
| 03-2 | 3.37 / 30 | 3.37 / 30 | 3.37 / 30 | 14.821 → 15.392 | 0.0109 → 0.0114 | 0 → 0 | matamoros-industrial |
| 06-1 | 3.67 / 137.25 | — | — | 97.121 → 107.019 | 0.5552 → 0.5786 | 54 → 54 | Web |
| 06-2 | 3.95 / 22 | 3.95 / 22 | 3.95 / 22 | 49.307 → 47.822 | 0.4193 → 0.3429 | 0 → 0 | Web |
| 09 | 3.32 / 117.53 | — | — | 79.125 → 52.468 | 0.4953 → 0.0685 | 13 → 13 | civil-law-hours |
| 10 | 3.40 / 186 | 3.40 / 186 | 3.40 / 186 | 34.533 → 36.133 | 0.0347 → 0.0361 | 0 → 0 | havana-medicine |
| 11-1 | 3.33 / 11.5 | — | 2.34 / 80 | 65.766 → 62.076 | 0.4528 → 0.4432 | 27 → 0 | Web |
| 11-2 | 2.01 / 45 | — | — | 69.845 → 53.837 | 0.4898 → 0.4607 | 6 → 6 | Web |
| 12 | 2.92 / 120 | 2.92 / 120 | 2.92 / 120 | 21.496 → 23.471 | 0.0183 → 0.0194 | 0 → 0 | glasgow-scqf |
| 13 | 2.71 / 61.5 | 2.71 / 61.5 | 2.71 / 61.5 | 21.625 → 16.943 | 0.0232 → 0.0197 | 0 → 0 | yangon-political-science |
| 16-1 | 3.94 / 90 | — | 4.11 / 90 | 35.380 → 53.198 | 0.0460 → 0.0568 | 12 → 0 | toronto-weight |
| 16-2 | 3.38 / 116 | — | 3.39 / 116 | 23.846 → 29.061 | 0.0423 → 0.0307 | 6 → 0 | sgu-medicine |
| 19 | 4.00 / 120 | — | — | 68.428 → 77.697 | 0.4474 → 0.4632 | 5 → 5 | Web |
| 22-1 | 4.00 / 30 | — | — | 22.245 → 28.193 | 0.0279 → 0.0332 | 19 → 19 | File |
| 22-2 | 3.65 / 33.5 | — | — | 17.543 → 28.849 | 0.0241 → 0.0315 | 11 → 3 | File |
| 23 | 3.68 / 150 | — | — | 75.189 → 62.371 | 0.4697 → 0.4285 | 18 → 18 | Web |
| 28-1 | 3.51 / 144 | 3.51 / 144 | 3.51 / 144 | 31.442 → 35.493 | 0.0315 → 0.0340 | 0 → 0 | spicer-semester |
| 28-2 | 2.55 / 151 | 2.55 / 151 | 2.55 / 151 | 40.257 → 42.413 | 0.0572 → 0.0603 | 0 → 0 | spicer-semester |

## Protocol and limits

Compare [the previous B batch](gpa-optimized-benchmark-2026-12-24.md)
(`optimized-20261224`) with `workload-20261224` on the working tree
based on `ac9e7ba`. The same 19 redacted academic PDFs were used without
diplomas. Manifest and individual input hashes matched. The model only
received transcript content and the production instructions under a generic
filename. Public research received only filtered educational context.
The [catalog](../gpa-credit-knowledge.md) was informed by reviewed examples.
Both runs used the current AET scale, local knowledge and optional research.
GPT-6.1 Sol read and reviewed files. GPT-6.3 Astra researched and
adjudicated conversions. Processing had a 240-second and three-call
limit per file. Times exclude worker queuing, upload and browser rendering.

The [offline scorer](../../scripts/gpa/score.mjs) uses 17 reported and
two derived GPA references, rounding to two decimals and checking graded
credits within 0.000001 separately. An independent check reproduced
the results using decimal arithmetic. USD estimates use reported tokens
including cache reads and writes at standard
[Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/) and
[Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/) rates,
plus [$0.01](https://developers.openai.com/api/docs/pricing/) per
[search action](https://developers.openai.com/api/docs/guides/tools-web-search/).
Estimates exclude hosting, taxes and account adjustments. Reproduce the
comparison using the ignored local summaries with

```sh
node scripts/gpa/score.mjs optimized-20261224 workload-20261224
```

One run per configuration cannot distinguish the effect of each change
from stochastic variation in extraction or web lookup. The QA replay
and browser checks used separate inputs and did not replace scored results.
To diagnose differences without saving student records, add anonymous
grade-credit subtotals to future runs and measure repeated predictions.
