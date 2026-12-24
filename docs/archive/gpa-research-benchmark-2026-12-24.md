# GPA research benchmark, December 24, 2026

Public research produced one additional estimate and no additional exact
matches. On these 19 cases, the cost and latency do not justify running
research by default for every eligible upload. Keep the feature in the pilot.

## Paired results

| Metric | Document loop at `c1d874d` | Research pilot | Change |
| --- | ---: | ---: | ---: |
| Exact primary GPA | 2/19 (10.53%) | 2/19 (10.53%) | 0.00 pp |
| Exact GPA and GPA credits | 2/19 | 2/19 | 0 |
| Automatic GPA | 2/19 (10.53%) | 3/19 (15.79%) | +5.26 pp |
| Within 0.10 of target | 2/19 | 3/19 | +1 |
| Incorrect GPA returned | 0 | 1 | +1 |
| No automatic GPA | 17 | 16 | −1 |
| Responses API requests | 38 | 48 | +10 |
| Hosted search actions | 0 | 43 | +43 |
| Mean seconds per file | 25.70 | 56.90 | +31.19 (+121.4%) |
| Median seconds per file | 22.59 | 56.59 | +34.00 |
| Estimated USD per file | $0.03662 | $0.30196 | +$0.26534 (+724.5%) |
| Estimated USD for 19 files | $0.69585 | $5.73724 | +$5.04139 |

The two matches, `06-2` and `28-1`, needed a single read in both runs.
For `12` the new estimate was 2.873958 over 120 GPA credits. The reference
was 2.915625 over 120. The gap is five quality points. All 21 rows had
linked conversions and required review. Matching total credits alone cannot
locate the difference in grades, weights or individual readings.

The [December 23 comparison](gpa-benchmark-2026-12-23.md) also returned two
exact GPAs with either a single call or the earlier loop. Those historical runs
averaged 20.16 s and $0.02048, and 27.67 s and $0.03884, respectively. The
primary comparison above uses a **fresh** baseline with printed-key validation.

## What changed in the rows

| Check | Document loop | Research pilot |
| --- | ---: | ---: |
| Extracted rows | 663 | 663 |
| Rows with blocking fields | 414 | 366 |
| Unmapped grades | 413 | 136 |
| Missing or invalid credits | 289 | 289 |
| Missing original grades | 45 | 44 |
| Incomplete files | 3 | 3 |

- Twelve files reached both research and adjudication. Eight received a total
  of 277 source-linked grade mappings. Two received a total of 63 source-linked
  credit conversions. The latter had readable weights already. Research and
  adjudication cost $4.08504 and $1.16127 respectively, including search fees.
- Of the 16 files still without a GPA, four had unresolved credits only, six
  had unresolved grades only, and five had both. These categories concern
  fields and can overlap an incomplete-file warning. The remaining file,
  `28-2`, returned 61 rows with no missing fields and remained incomplete.
  No manual confirmations were applied.
- For `09` and `10`, all 126 rows still lacked weights despite having grade
  mappings. Prioritize verified curriculum weights and AET conversion policies
  by institution, program and period. Check course-level weights and grade
  boundaries on `12` before promoting any public table. Do not infer equal
  weights or reverse-engineer them from the target.
- Field counts measure completeness. The fixtures have aggregate reference
  totals only. Neither matching row counts nor cited URLs prove that the
  underlying readings or conversion decisions are correct.

## Per-file measurements

Target and predictions show GPA / graded units. Time and USD pairs show the
document loop first and the research pilot second. A dash means the calculator
withheld the result. The last column counts unresolved fields in the pilot.

| ID | Target | Document loop | Research pilot | Searches | Seconds | USD | Unmapped / missing credits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 01 | 2.19 / 55.25 | — | — | 0 | 15.2 / 17.2 | 0.0192 / 0.0128 | 21 / 21 |
| 03-1 | 3.17 / 127.5 | — | — | 4 | 41.0 / 124.3 | 0.0451 / 0.5622 | 3 / 34 |
| 03-2 | 3.37 / 30 | — | — | 0 | 11.7 / 12.8 | 0.0134 / 0.0100 | 12 / 0 |
| 06-1 | 3.67 / 137.25 | — | — | 3 | 43.3 / 99.3 | 0.0758 / 0.5334 | 6 / 54 |
| 06-2 | 3.95 / 22 | 3.95 / 22 | 3.95 / 22 | 0 | 12.8 / 14.3 | 0.0122 / 0.0141 | 0 / 0 |
| 09 | 3.32 / 117.53 | — | — | 4 | 41.3 / 95.5 | 0.0603 / 0.5263 | 0 / 64 |
| 10 | 3.40 / 186 | — | — | 4 | 32.5 / 83.0 | 0.0540 / 0.5201 | 0 / 62 |
| 11-1 | 3.33 / 11.5 | — | — | 2 | 18.2 / 56.6 | 0.0236 / 0.3938 | 27 / 0 |
| 11-2 | 2.01 / 45 | — | — | 5 | 22.6 / 71.2 | 0.0288 / 0.5054 | 0 / 6 |
| 12 | 2.92 / 120 | — | 2.87 / 120 | 4 | 17.4 / 68.8 | 0.0237 / 0.4392 | 0 / 0 |
| 13 | 2.71 / 61.5 | — | — | 3 | 16.7 / 52.1 | 0.0326 / 0.4270 | 14 / 0 |
| 16-1 | 3.94 / 90 | — | — | 3 | 38.3 / 83.1 | 0.0592 / 0.4252 | 12 / 0 |
| 16-2 | 3.38 / 116 | — | — | 0 | 24.0 / 30.7 | 0.0412 / 0.0469 | 6 / 0 |
| 19 | 4.00 / 120 | — | — | 0 | 31.8 / 31.9 | 0.0332 / 0.0248 | 5 / 0 |
| 22-1 | 4.00 / 30 | — | — | 4 | 15.7 / 62.4 | 0.0231 / 0.4447 | 19 / 19 |
| 22-2 | 3.65 / 33.5 | — | — | 4 | 12.0 / 51.3 | 0.0196 / 0.3848 | 11 / 11 |
| 23 | 3.68 / 150 | — | — | 3 | 17.0 / 56.9 | 0.0228 / 0.3963 | 0 / 18 |
| 28-1 | 3.51 / 144 | 3.51 / 144 | 3.51 / 144 | 0 | 30.8 / 31.9 | 0.0317 / 0.0329 | 0 / 0 |
| 28-2 | 2.55 / 151 | — | — | 0 | 46.2 / 37.6 | 0.0763 / 0.0373 | 0 / 0 |

## Protocol and verification

- The [runner](../../scripts/gpa/benchmark.ts) checked each PDF digest in the
  [19-case redacted set](../../benchmarks/gpa/README.md). Each file was
  analyzed independently through the actual server extractor and editable
  worksheet summary. Target values, report text, IDs and private conversations
  stayed outside model input. The [scorer](../../scripts/gpa/score.mjs) compared
  primary GPAs at two decimals, including missing outputs in the denominator.
  Alternatives and historical scale overrides were excluded. The [skill](gpa-review-2026-12-24.md)
  drew on related cases, so this measures regression on familiar material.
- Each run used low-effort GPT-6.1 Sol for extraction and document-only review.
  The research pilot added academic context extraction and used high-effort
  GPT-6.3 Astra for isolated public lookup and then a tool-free file review.
  The cap remained three Responses requests and 240 seconds per file.
  The two runs used independent reads. Their difference includes model
  variation, prompt changes, search, review and calculation changes.
- Timings measure each extractor call through the worksheet summary. They
  exclude queue time, browser upload, rendering and manual corrections.
  There were up to three simultaneous files. All 86 scored requests completed
  with usage. The local run labels are `baseline-c1d874d,baseline-c1d874d-rest`
  and `research-20261224`. The baseline resumed at `19` after the process
  limit rejected that file before any request. Both baseline parts have
  identical code hashes. The first usable output was kept for every file.
- The same limit appears to have prevented a follow-up on `11-2`. An isolated
  check of that case at the pinned revision used all three calls and left the
  same six rows unresolved. Substituting that run would leave accuracy
  unchanged and raise baseline means to 26.51 s and $0.03818. This extra
  check and separate synthetic UI tests are excluded from the comparison.
- USD estimates use observed usage at [standard rates](https://developers.openai.com/api/docs/pricing/).
  Per million regular input, cached read, 30-minute write and output tokens,
  [Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/) costs
  $2 / $0.10 / $2.50 / $10 and
  [Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/)
  costs $8 / $0.40 / $10 / $40. All requests were short tier with no 12-hour
  writes. Each token counts once. The estimate adds $0.01 per
  [search action](https://developers.openai.com/api/docs/guides/tools-web-search/)
  ($0.43 total). Other tool events are excluded. Prices exclude hosting,
  taxes and account-specific adjustments. No invoice reconciliation was performed.
- A separate synthetic PDF exercised the live upload route on localhost in
  desktop and mobile layouts. Source links, conversion details and a manual
  edit from A to B were checked. The estimate changed from 4.00 to 3.50.
  After the paid run, additional validation blocked unresolved status codes
  and uncited letter substitutions via repairs. These guards were tested
  offline. The figures above describe the measured run before those guards.
