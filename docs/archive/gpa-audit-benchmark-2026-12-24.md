# GPA credit and grade audit on group B, December 24, 2026

**Nine of 19 GPAs matched on the current AET scale in both runs.**
The audit produced ten estimates, down from eleven. It withheld the previous
incorrect result for 11-1 and retained the same nine correct estimates.
All nine also matched the individual grade weights and quality points.
The remaining estimate, 16-2, is still 0.01 high. Keep the pilot under review.

## Separate the scales

| Measure | Previous B | Audited B | Change |
| --- | ---: | ---: | ---: |
| Current AET GPA | 9/19 (47.37%) | 9/19 (47.37%) | 0 pp |
| Current AET GPA and graded credits | 9/19 | 9/19 | 0 |
| Current AET matches among returned GPAs | 9/11 (81.82%) | 9/10 (90.00%) | +8.18 pp |
| Estimates returned | 11/19 (57.89%) | 10/19 (52.63%) | −5.26 pp |
| Graded credits matched numerically | 10/19 | 10/19 | 0 |
| Wrong current-scale estimates | 2 | 1 | −1 |
| Withheld | 8 | 9 | +1 |
| Historical replay | 8 known matches, 1 unknown | 9/19 (47.37%) | Undetermined |
| Historical replay on the same 18 scorable cases | 8/18 | 8/18 | 0 |
| Website GPA directly against archived GPA | 8/19 (42.11%) | 8/19 (42.11%) | 0 pp |
| Full grade audit on each respective scale | Unavailable | 9/19 | First measurement |

The primary references include 17 reported GPAs and two derived program
GPAs. All-file accuracy counts withheld estimates as misses. A direct
comparison of the website to the archive includes known differences in
grade points. Repricing the predicted grade credits and the reference
credits independently separates those differences from recognition errors.
The [previous run](gpa-workload-benchmark-2026-12-24.md) recorded full
precision GPA and graded credits but no grade distribution. It supports
a current-scale comparison across all 19 cases. Only 16-1 requires an
override to replay its report. Do not substitute its reference distribution
for the missing prior prediction.

## What changed in the results

- **11-1** previously returned 2.34 on 80 local units. The target is 3.33
  on 11.5 Carnegie units. All 27 courses remained visible. No supported credit
  ratio was applied, and all 27 grade equivalents were unresolved this time.
  Either issue blocks the estimate. A grade-only rule was tested independently
  to verify that it cannot admit local credits.
- **16-1** has 42 A+, 33 A and 15 A− credits, plus 42 transfer credits outside
  the denominator. A+ at 4.35 gives 369.45 / 90 = 4.105, displayed as 4.11.
  A+ at 4.00 gives 354.75 / 90 = 3.941667, displayed as 3.94. The same
  predicted distribution agrees with both references. Historical rates never
  enter the customer calculation.
- **16-2** has 116 graded credits and seven credit-only units. Both loops
  produced 3.39. The new distribution isolates a net one-credit difference
  between A and B. The other four graded groups match. Both calculations
  reconcile internally. Determining which course readings or weights caused
  the difference requires a separate row-level review.
- **Four files** had 115 unverified weights in total. These were 27 in 11-1,
  30 in 11-2, 40 in 19 and 18 in 23. The last three already lacked a GPA.
  Users can inspect the original values and enter supported US weights.
  Rows requiring a correction rose from 124 to 220 out of 655. The count
  includes intentionally blank US fields. It does not measure OCR errors.
  Sample 03-1 also had five missing marks, up from one.

| 16-2 grade | Reference credits | Predicted credits | Reference quality points | Predicted quality points | Difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 24 | 25 | 96 | 100 | +4 |
| B | 11 | 10 | 33 | 30 | −3 |
| Other grades | 81 | 81 | 262.95 | 262.95 | 0 |
| Total | 116 | 116 | 391.95 | 392.95 | +1 |

The change of 1 / 116 in the unrounded GPA explains 3.38 versus 3.39.
The [historical control](../../benchmarks/gpa/expected/grade-credits.json)
uses the report summary for 16-2. Its A+ is valued at 4.35.

## Runtime and estimated cost

| Measure | Previous B | Audited B | Change |
| --- | ---: | ---: | ---: |
| Mean seconds per file | 44.340 | 44.712 | +0.84% |
| Median seconds per file | 42.413 | 38.271 | −9.77% |
| Batch seconds, three workers | 307.10 | 303.92 | −1.04% |
| Estimated USD per file | $0.16846 | $0.17474 | +3.73% |
| Estimated USD for all 19 | $3.20065 | $3.32001 | +3.73% |
| API calls | 38 | 38 | 0 |
| Search actions | 19 | 20 | +1 |
| Catalog / public research / file only | 11 / 6 / 2 | 11 / 6 / 2 | Unchanged |

Research and adjudication together cost $2.58343 previously and $2.71141
this time. The 19 initial readings and seven document-only reviews together
cost $0.61722 and $0.60859. No model calls are needed for either offline
replay. Seven files took one call, five took two and seven took three in
each run. All responses completed. No retries or unpriced calls occurred.
The additional cost cannot be attributed to a single prompt or rule from
one pair of runs.

## Paired files

Values show GPA / graded credits. The report column uses the original
report scale. Both prediction columns show the website scale. A dash
indicates a withheld result. Arrows run from the previous to the audited
configuration. Blocked rows require a field correction.

| ID | Report | Previous B | Audited B | Time, s | Known USD | Rows blocked | Audited path |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01 | 2.19 / 55.25 | 2.19 / 55.25 | 2.19 / 55.25 | 15.475 → 21.073 | 0.0165 → 0.0169 | 0 → 0 | ucan-earth-sciences |
| 03-1 | 3.17 / 127.5 | — | — | 54.551 → 65.345 | 0.0654 → 0.0718 | 6 → 10 | matamoros-mechatronics |
| 03-2 | 3.37 / 30 | 3.37 / 30 | 3.37 / 30 | 15.392 → 16.094 | 0.0114 → 0.0159 | 0 → 0 | matamoros-industrial |
| 06-1 | 3.67 / 137.25 | — | — | 107.019 → 85.221 | 0.5786 → 0.5231 | 54 → 54 | Web |
| 06-2 | 3.95 / 22 | 3.95 / 22 | 3.95 / 22 | 47.822 → 52.148 | 0.3429 → 0.4582 | 0 → 0 | Web |
| 09 | 3.32 / 117.53 | — | — | 52.468 → 53.103 | 0.0685 → 0.0662 | 13 → 13 | civil-law-hours |
| 10 | 3.40 / 186 | 3.40 / 186 | 3.40 / 186 | 36.133 → 36.391 | 0.0361 → 0.0361 | 0 → 0 | havana-medicine |
| 11-1 | 3.33 / 11.5 | 2.34 / 80 | — | 62.076 → 60.807 | 0.4432 → 0.4378 | 0 → 27 | Web |
| 11-2 | 2.01 / 45 | — | — | 53.837 → 61.638 | 0.4607 → 0.4796 | 6 → 36 | Web |
| 12 | 2.92 / 120 | 2.92 / 120 | 2.92 / 120 | 23.471 → 21.999 | 0.0194 → 0.0192 | 0 → 0 | glasgow-scqf |
| 13 | 2.71 / 61.5 | 2.71 / 61.5 | 2.71 / 61.5 | 16.943 → 16.629 | 0.0197 → 0.0197 | 0 → 0 | yangon-political-science |
| 16-1 | 3.94 / 90 | 4.11 / 90 | 4.11 / 90 | 53.198 → 38.271 | 0.0568 → 0.0455 | 0 → 0 | toronto-weight |
| 16-2 | 3.38 / 116 | 3.39 / 116 | 3.39 / 116 | 29.061 → 30.469 | 0.0307 → 0.0312 | 0 → 0 | sgu-medicine |
| 19 | 4.00 / 120 | — | — | 77.697 → 72.276 | 0.4632 → 0.4743 | 5 → 40 | Web |
| 22-1 | 4.00 / 30 | — | — | 28.193 → 27.473 | 0.0332 → 0.0304 | 19 → 19 | File |
| 22-2 | 3.65 / 33.5 | — | — | 28.849 → 29.112 | 0.0315 → 0.0289 | 3 → 3 | File |
| 23 | 3.68 / 150 | — | — | 62.371 → 80.797 | 0.4285 → 0.4726 | 18 → 18 | Web |
| 28-1 | 3.51 / 144 | 3.51 / 144 | 3.51 / 144 | 35.493 → 35.676 | 0.0340 → 0.0341 | 0 → 0 | spicer-semester |
| 28-2 | 2.55 / 151 | 2.55 / 151 | 2.55 / 151 | 42.413 → 45.008 | 0.0603 → 0.0585 | 0 → 0 | spicer-semester |

## Frozen grade distributions

Each grade shows predicted GPA credits / quality points under the current
scale. The last column checks the grade distribution, credited unit, GPA
and total quality points against both sets of controls. Partial coursework
has no distribution. Credit-only units are outside the GPA denominator.

| ID | Grade credits / quality points | Credit only | Current points | Report replay GPA | Current GPA | Audit |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 01 | B 10.25 / 30.75, C 45 / 90 | 0 | 120.75 | 2.19 | 2.19 | Match |
| 03-2 | A 14 / 56, B 13 / 39, C 3 / 6 | 20 | 101 | 3.37 | 3.37 | Match |
| 06-2 | A 21 / 84, B 1 / 3 | 0 | 87 | 3.95 | 3.95 | Match |
| 10 | A 98 / 392, B 64 / 192, C 24 / 48 | 0 | 632 | 3.40 | 3.40 | Match |
| 12 | B+ 42.5 / 142.375, B 57.5 / 172.5, C 15 / 30, D 5 / 5 | 0 | 349.875 | 2.92 | 2.92 | Match |
| 13 | A 6.75 / 27, B 30 / 90, C 24.75 / 49.5 | 0 | 166.5 | 2.71 | 2.71 | Match |
| 16-1 | A+ 42 / 182.7, A 33 / 132, A- 15 / 54.75 | 42 | 369.45 | 3.94 | 4.11 | Match |
| 16-2 | A+ 1 / 4.35, A 25 / 100, A- 13 / 47.45, B+ 48 / 160.8, B 10 / 30, B- 19 / 50.35 | 7 | 392.95 | 3.39 | 3.39 | Mismatch |
| 28-1 | A 69 / 276, A- 27 / 98.55, B+ 6 / 20.1, B 23 / 69, C+ 10 / 23.5, C 9 / 18 | 0 | 505.15 | 3.51 | 3.51 | Match |
| 28-2 | A 15 / 60, A- 5 / 18.25, B+ 17 / 56.95, B 33 / 99, B- 7 / 18.55, C+ 13 / 30.55, C 37 / 74, C- 10 / 16.5, D 12 / 12, F 2 / 0 | 0 | 385.8 | 2.55 | 2.55 | Match |

## Reproduction and limitations

Compare the previous `workload-20261224` pipeline, committed as `319e471`,
with the working tree based on that commit. Both runs used the same
[19 academic PDFs](../../benchmarks/gpa/academic/inputs.json) without
diplomas. Manifest and file hashes matched. Both used GPT-6.1 Sol for the
transcript and document review and GPT-6.3 Astra for research and adjudication,
with a maximum of three calls and 240 seconds per file. Per-file latency
excludes queueing, upload and browser rendering. The batch includes queuing.
No answer keys or report decisions went to the model. Only filtered public
academic context went to web research.

The [scoring protocol](../../benchmarks/gpa/README.md#grade-and-credit-reconciliation)
preserves the previous direct comparison alongside both replays. Separate
decimal arithmetic reproduced the grade deltas, both GPA counts and usage
estimates. Costs use reported token counts including cache reads and writes
at standard [Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/)
and [Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/)
rates plus [$0.01 per search](https://developers.openai.com/api/docs/pricing/).
They exclude hosting, taxes and account adjustments. To rescore the saved
local metrics without API calls, run

```sh
node scripts/gpa/score.mjs workload-20261224 audited-20261224
```

These 19 cases informed the catalog. Use them for regressions and reserve
unseen programs for an independent accuracy estimate. Aggregate agreement
cannot establish that every row was read correctly.
