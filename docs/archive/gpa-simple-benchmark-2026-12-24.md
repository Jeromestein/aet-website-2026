# GPA weighting on group B, December 24, 2026

The simplified calculator returned **11 automatic GPAs, 10 exact**. It
retained all ten earlier results and added a correct 4.00 for sample 19.
A separate opt-in calculation returned 2.88 for 03-1, below the 3.17
reference. Keep equal weighting an explicit choice.

## Current AET scale

| Measure | [Prior audit](gpa-audit-benchmark-2026-12-24.md) | Simplified, automatic | Automatic plus opt-in when available |
| --- | ---: | ---: | ---: |
| GPA coverage | 10/19 (52.63%) | 11/19 (57.89%) | 12/19 (63.16%) |
| Exact GPA, all files | 9/19 (47.37%) | 10/19 (52.63%) | 10/19 (52.63%) |
| Exact GPA, returned only | 9/10 (90.00%) | 10/11 (90.91%) | 10/12 (83.33%) |
| Within 0.10, all files | 10/19 | 11/19 | 11/19 |
| Within 0.20, all files | 10/19 | 11/19 | 11/19 |
| GPA and graded US credits correct | 9/19 | 8/19 | 8/19 |
| Full grade, credit and quality-point match | 9/19 | 8/19 | 8/19 |

The denominator includes withheld cases unless stated otherwise. Exact means
agreement to two decimals. Both tolerances include the endpoints. The last
column models accepting equal weighting **only** when automatic GPA is
unavailable. No course edits or extra requests are involved. The only new
case in that column had 51 graded attempts and 147 total points. The remaining
seven files still needed review. All eleven automatic results contained
review flags, so automatic coverage does not mean a verified evaluation.

The current scale assigns 4.35 to A+. The historical replay also matched
9/19 before and 10/19 after. Sample 16-1 scored 4.11 on the current scale and
3.94 on the historical scale, in agreement with both respective controls.
Comparing website output directly to archived numbers without repricing
gives 8/19 and 9/19. The [scoring protocol](../../benchmarks/gpa/README.md#grade-and-credit-reconciliation)
keeps the three comparisons separate.

## Cases

The target column uses current AET grade points. The method column describes
automatic results only. The last two columns show the old and new measurements.

| ID | Target | Prior | New | Method | Optional equal | Seconds | Estimated USD |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 01 | 2.19 | 2.19 | 2.19 | converted | — | 21.07 → 21.87 | 0.0169 → 0.0207 |
| 03-1 | 3.17 | — | — | — | 2.88 | 65.34 → 49.60 | 0.0718 → 0.0497 |
| 03-2 | 3.37 | 3.37 | 3.37 | converted | — | 16.09 → 16.46 | 0.0159 → 0.0118 |
| 06-1 | 3.67 | — | — | — | — | 85.22 → 43.33 | 0.5231 → 0.1701 |
| 06-2 | 3.95 | 3.95 | 3.95 | original | — | 52.15 → 15.54 | 0.4582 → 0.0134 |
| 09 | 3.32 | — | — | — | — | 53.10 → 53.66 | 0.0662 → 0.0663 |
| 10 | 3.40 | 3.40 | 3.40 | converted | — | 36.39 → 37.76 | 0.0361 → 0.0366 |
| 11-1 | 3.33 | — | — | — | — | 60.81 → 23.97 | 0.4378 → 0.0698 |
| 11-2 | 2.01 | — | — | — | — | 61.64 → 31.20 | 0.4796 → 0.1266 |
| 12 | 2.92 | 2.92 | 2.92 | converted | — | 22.00 → 23.25 | 0.0192 → 0.0192 |
| 13 | 2.71 | 2.71 | 2.71 | converted | — | 16.63 → 26.11 | 0.0197 → 0.0253 |
| 16-1 | 4.11 | 4.11 | 4.11 | converted | — | 38.27 → 51.58 | 0.0455 → 0.0540 |
| 16-2 | 3.38 | 3.39 | 3.39 | converted | — | 30.47 → 30.34 | 0.0312 → 0.0309 |
| 19 | 4.00 | — | 4.00 | original | — | 72.28 → 39.79 | 0.4743 → 0.1044 |
| 22-1 | 4.00 | — | — | — | — | 27.47 → 27.82 | 0.0304 → 0.0304 |
| 22-2 | 3.65 | — | — | — | — | 29.11 → 23.12 | 0.0289 → 0.0248 |
| 23 | 3.68 | — | — | — | — | 80.80 → 30.61 | 0.4726 → 0.1161 |
| 28-1 | 3.51 | 3.51 | 3.51 | converted | — | 35.68 → 35.75 | 0.0341 → 0.0342 |
| 28-2 | 2.55 | 2.55 | 2.55 | converted | — | 45.01 → 44.12 | 0.0585 → 0.0565 |

- **06-2 and 19** used 22 and 120 original graded units respectively. Neither
  result asserts a US credit total. Sample 06-2 previously matched on both GPA
  and converted credits. For 19, the new run also resolved five grade mappings.
  The gain cannot be attributed solely to changing the weights.
- **16-2** still has one more A credit and one fewer B credit than the control.
  The extra quality point changes 3.38 to 3.39. The other eight converted
  results agree with all grade and credit subtotals.
- **03-1** lacked five weights. **09** had 13 missing weights and an incomplete
  roster. Confirmation of the course list was never simulated.
- **06-1, 11-1, 11-2 and 23** lacked 6, 27, 6 and 18 grade mappings respectively.
  In addition, 06-1, 11-2 and 23 lacked weights in the selected column.
- **22-1 and 22-2** lacked 19 and 3 original marks respectively and had
  incompatible hour evidence. No group B file produced an automatic
  hours-based GPA. Synthetic inputs verify arithmetic and the interface only.
  Six of the eight withheld cases still had grade or mapping gaps.

## Latency and cost

| Metric | Prior | Simplified | Change |
| --- | ---: | ---: | ---: |
| Mean seconds per file | 44.71 | 32.94 | −26.33% |
| Median seconds per file | 38.27 | 30.61 | −20.02% |
| Batch seconds, three workers | 303.92 | 250.52 | −17.57% |
| Responses requests | 38 | 30 | −8 |
| Search actions | 20 | 5 | −15 |
| Total estimated USD | 3.3200 | 1.0609 | −68.04% |
| Mean estimated USD per file | 0.1747 | 0.0558 | −68.04% |

| Stage | Prior requests | New requests | Prior USD | New USD |
| --- | ---: | ---: | ---: | ---: |
| Transcript | 19 | 19 | 0.48395 | 0.49695 |
| Document review | 7 | 6 | 0.12465 | 0.09837 |
| Public grading research and prior credit research | 6 | 5 | 2.12050 | 0.46559 |
| Separate adjudication | 6 | 0 | 0.59092 | 0 |

The savings came mainly from narrowing public lookup and removing the third
request. The new run used one call on eight files and two calls on eleven.
All 30 requests completed successfully. There were no retries or unpriced
requests. Per-file latency measures extraction and local calculation, excluding
queueing, browser rendering and file upload. Batch time includes queueing.
Costs use reported input, cache and output tokens at standard
[Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/) and
[Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/) rates
plus [USD 0.01 per search action](https://developers.openai.com/api/docs/pricing/),
as in the prior run. Hosting, taxes and billing adjustments are excluded.
This estimates usage and does not reconcile an invoice.

## Reproduction and limits

The frozen baseline is `audited-20261224`. The new run `simple-20261224`
used the working tree based on `3512daf`. Both runs used the same
[academic manifest and 19 PDF hashes](../../benchmarks/gpa/academic/inputs.json)
with no diplomas. Both enabled the local catalog and public research. Only
filtered public academic context went to the search-enabled model. The new
run used GPT-6.1 Sol for reading and optional review, and GPT-6.3 Astra with
low reasoning effort for eligible grade lookups. One optional follow-up per
file shares the 240-second budget with the initial read.

The extractor received no reference totals. Scoring occurred after freezing
the predictions. A separate decimal calculation reproduced current and
historical exact counts, the grade discrepancy and usage estimates. These
programs helped develop the catalog. One paired run on 19 familiar cases
cannot predict accuracy for unseen schools or isolate model variability.

To score the saved local results without invoking a model, run

```sh
node scripts/gpa/score.mjs audited-20261224 simple-20261224
```

The in-app browser displayed the upload page on desktop and mobile. Playwright
intercepted a synthetic upload in each locale to test automatic selection,
manual mode changes and responsive layout. The Chinese flow also checked
stored edits, a missing grade, explicit equal weighting and recomputation
without additional requests. Two courses with A and B produced 3.75 with
6 and 2 original credits, 3.33 with 20 and 40 hours and 3.50 at equal weight.
