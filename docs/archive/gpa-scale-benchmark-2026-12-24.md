# Grading table recommendations on group B, December 24, 2026

The calculator offered a grading table on **5 of 19** transcripts. Accepting
the suggestions filled **109** grade equivalents. This produced two additional
GPAs on the same extraction, including one that the previous version already
returned automatically. The net coverage gain over the [previous run](gpa-simple-benchmark-2026-12-24.md)
was **one transcript**. Sample 11-1 came within 0.02 of its reference.

## Current AET scale

| Scenario | Returned | Exact, all 19 | Exact, returned | Within 0.10 | Within 0.20 | Full credit and grade match |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous automatic | 11 (57.89%) | 10 (52.63%) | 10/11 (90.91%) | 11 | 11 | 8 |
| Previous plus optional equal weights | 12 (63.16%) | 10 (52.63%) | 10/12 (83.33%) | 11 | 11 | 8 |
| New automatic | 10 (52.63%) | 10 (52.63%) | 10/10 (100%) | 10 | 10 | 9 |
| New plus grade confirmation | 12 (63.16%) | 11 (57.89%) | 11/12 (91.67%) | 12 | 12 | 9 |
| New plus confirmation and optional equal weights | 16 (84.21%) | 11 (57.89%) | 11/16 (68.75%) | 13 | 15 | 9 |

The benchmark simulates one acceptance wherever a table is offered. The last
scenario then uses equal weights only if GPA is still missing. All scenarios
within a run use identical readings with no manual corrections. Human acceptance,
review time and the correctness of every individual conversion remain unknown.
The new automatic path holds external suggestions for review. In particular
sample 19 now needs confirmation to reproduce its previous 4.00.

Exact agreement uses two decimals. Tolerances include their endpoints.
[Scoring](../../benchmarks/gpa/README.md#grade-and-credit-reconciliation)
reprices both grade distributions under the same scale. Replaying each
historical scale gives the same counts. Sample 16-1 matches at 4.11 today
and 3.94 under the archived scale. The strict comparison requires the US
credit unit, denominator, grade distribution and quality points to match.
Relative weights never establish such a match.

## Per-file results

The previous and new columns show automatic results. Confirmed includes files
that did not require a table. Equal shows only additional estimates after
confirmation. Dashes indicate withheld or inapplicable values. Timing and cost
compare previous and final measurements, including all model requests per file.

| ID | Target | Previous | New | Confirmed | Equal | Table × fills | Seconds | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| 01 | 2.19 | 2.19 | 2.19 | 2.19 | — | — | 21.87 → 14.01 | 0.0207 → 0.0120 |
| 03-1 | 3.17 | — | — | — | 3.00 | — | 49.60 → 45.98 | 0.0497 → 0.0465 |
| 03-2 | 3.37 | 3.37 | 3.37 | 3.37 | — | — | 16.46 → 15.91 | 0.0118 → 0.0158 |
| 06-1 | 3.67 | — | — | — | — | china × 53 | 43.33 → 37.44 | 0.1701 → 0.0521 |
| 06-2 | 3.95 | 3.95 | 3.95 | 3.95 | — | — | 15.54 → 14.29 | 0.0134 → 0.0131 |
| 09 | 3.32 | — | — | — | 3.27 | — | 53.66 → 53.33 | 0.0663 → 0.0662 |
| 10 | 3.40 | 3.40 | 3.40 | 3.40 | — | — | 37.76 → 36.01 | 0.0366 → 0.0361 |
| 11-1 | 3.33 | — | — | 3.31 | — | quebec × 27 | 23.97 → 27.85 | 0.0698 → 0.0212 |
| 11-2 | 2.01 | — | — | — | 2.44 | cegep × 6 | 31.20 → 30.63 | 0.1266 → 0.0319 |
| 12 | 2.92 | 2.92 | 2.92 | 2.92 | — | — | 23.25 → 22.81 | 0.0192 → 0.0193 |
| 13 | 2.71 | 2.71 | 2.71 | 2.71 | — | — | 26.11 → 18.12 | 0.0253 → 0.0211 |
| 16-1 | 4.11 | 4.11 | 4.11 | 4.11 | — | — | 51.58 → 37.49 | 0.0540 → 0.0315 |
| 16-2 | 3.38 | 3.39 | 3.38 | 3.38 | — | — | 30.34 → 40.65 | 0.0309 → 0.0507 |
| 19 | 4.00 | 4.00 | — | 4.00 | — | web × 5 | 39.79 → 40.70 | 0.1044 → 0.1100 |
| 22-1 | 4.00 | — | — | — | — | — | 27.82 → 28.50 | 0.0304 → 0.0220 |
| 22-2 | 3.65 | — | — | — | — | — | 23.12 → 29.49 | 0.0248 → 0.0288 |
| 23 | 3.68 | — | — | — | 3.56 | italy × 18 | 30.61 → 20.77 | 0.1161 → 0.0180 |
| 28-1 | 3.51 | 3.51 | 3.51 | 3.51 | — | — | 35.75 → 35.18 | 0.0342 → 0.0339 |
| 28-2 | 2.55 | 2.55 | 2.55 | 2.55 | — | — | 44.12 → 43.15 | 0.0565 → 0.0380 |

- **11-1** required an explicit check that the grades are percentages. The
  [Québec secondary comparison](../gpa-credit-knowledge.md#grading-tables-for-user-confirmation)
  gave 35 A, 35 B and 10 C units. Dividing 265 points by 80 original units
  gives 3.31. The reference is 3.33. The source has a different purpose and
  does not attest the 1985 cohort or a Carnegie-unit conversion.
- **19** used a cited online table for five marks. The original weights
  totalled 120. The benchmark omits raw research content, so this checks
  the resulting GPA only.
- **16-2** improved from 3.39 to 3.38. No table was offered. The previous
  one-credit A/B difference disappeared on this reading. The additional exact
  match is therefore sensitive to extraction variation.
- **03-1, 09, 11-2 and 23** had 5, 13, 6 and 18 gaps in the selected weight
  column. Equal weighting missed by 0.17, 0.05, 0.43 and 0.12 respectively.
  Sample 09 also changed from an incomplete to a complete roster. Keep this
  estimate optional.
- **06-1** retained one unmapped grade, one missing name and 54 missing
  weights. **22-1 and 22-2** lacked 19 and 3 individual grades respectively.
  Equal weights cannot supply those grades. Across the set the remaining
  unmapped count was 23, down from 132 before confirmation and 79 in the
  previous run.

## Measured runtime and estimated cost

| Measure | Previous | First iteration | Final |
| --- | ---: | ---: | ---: |
| Mean seconds per file | 32.94 | 32.59 | 31.17 |
| Median seconds per file | 30.61 | 30.88 | 30.63 |
| Elapsed seconds, three workers | 250.52 | 226.54 | 242.34 |
| Initial reads / reviews / web requests | 19 / 6 / 5 | 19 / 8 / 3 | 19 / 9 / 1 |
| Hosted searches | 5 | 3 | 1 |
| Estimated USD per file | 0.05584 | 0.03478 | 0.03517 |
| Estimated USD per 19 files | 1.06091 | 0.66077 | 0.66824 |

Final mean latency fell 5.36%. Median latency changed by 0.02 seconds.
Estimated cost fell 37.01%. The cost of public lookups fell from $0.46559
to $0.08606. Cache usage, generated tokens, scheduling and model variation can
all change the measurements. Confirmation, undo and recalculation run locally.
Timing excludes browser interaction, file upload and human review.

Prices use the observed default-tier usage for [GPT-6.1 Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/)
and [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/),
including reads and writes to the cache and [$0.01 per hosted search](https://developers.openai.com/api/docs/pricing/).
The two new benchmark runs together cost an estimated **$1.32900**. Separate
browser checks of three files are outside this total. These estimates exclude
hosting and are subject to actual billing.

## Reproduction and limits

All runs used the same 19 group B academic PDFs, without diplomas, and with
local knowledge and public research enabled. Every API call completed in
one or two requests per file. There were no retries. The runner checks
input hashes and stores anonymous metrics separately from reference data.
The benchmark suite is a regression set. It informed these rules, so it
cannot establish accuracy on unseen schools.

The first iteration offered four tables and filled 77 mappings. It returned
10 automatic GPAs (9 exact), 11 after confirmation (10 exact) and 13 with
equal weighting (10 exact). The final iteration adds explicit regional
evidence, a percentage question and additional Chinese descriptors. Each
version ran on all 19 files. The final results use only the last run.

Rescore the locally saved runs without calling the API.

```sh
node scripts/gpa/score.mjs simple-20261224 scales-20261224 regional-20261224
```

Independent decimal arithmetic reproduced each scenario's coverage, current
and historical exact matches, tolerances and strict matches. The final
runtime hashes and all PDF digests matched the tested sources. Browser checks
on the Chinese page reproduced 11-1 at 3.31, 23 at 3.56 with equal weights,
and missing grades for 22-2. The mixed-unit notice initially takes precedence
over missing marks on 22-2. Switching to equal weights still requires grades.
