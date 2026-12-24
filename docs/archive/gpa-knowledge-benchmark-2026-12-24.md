# AET credit catalog benchmark, December 24, 2026

The [catalog](../gpa-credit-knowledge.md) matched two of the 19 redacted
transcripts. One, Glasgow, returned an exact GPA and GPA credits. Toronto
still needed a review of 12 missing grades. Report agreement improved in
this run, but the catalog accounts for only one new exact GPA. On a set
this small one file changes the exact-match rate by 5.26 percentage points.

## Results on all 19 programs

| Metric | [Previous research run](gpa-research-benchmark-2026-12-24.md) | First run | With one transport retry |
| --- | ---: | ---: | ---: |
| Exact GPA, two decimals | 2/19 (10.53%) | 3/19 (15.79%) | 4/19 (21.05%) |
| Exact GPA and graded credit total | 2/19 (10.53%) | 2/19 (10.53%) | 3/19 (15.79%) |
| GPA returned without edits | 3/19 (15.79%) | 4/19 (21.05%) | 5/19 (26.32%) |
| Wrong GPA returned | 1 | 1 | 1 |
| No GPA, including failures | 16 | 15 | 14 |
| Transport failures still outstanding | 0 | 1 | 0 |
| Local matches | 0 | 2 | 2 |
| Files with web research | 12 | 10 | 10 |
| Hosted search actions | 43 | 36 | 36 |
| Responses API attempts | 48 | 47 | 48 |
| Attempts without usage | 0 | 1 | 1 |
| Mean seconds per file | 56.90 | 54.44 | 56.16 |
| Median seconds per file | 56.59 | 50.53 | 50.53 |
| Estimated USD per file with known usage | $0.30196 | $0.26232 | $0.26396 |
| Estimated USD for recorded usage | $5.73724 | $4.98409 | $5.01523 |

The first attempt on `28-1` returned a transport TypeError after 11.318 s
without an HTTP status, prediction or usage. A separate run on just this file
succeeded in 32.769 s. No successful prediction was replaced. The last column
and case table include both attempts' processing time (44.087 s for that file)
and exclude the wait between jobs. The failed call's bill is **unknown**.
The measured 12.58% reduction in known API cost may overstate actual savings.
Mean processing time decreased by 0.73 s (1.29%) including retry time.

## Where the results changed

- **12** matched the Glasgow watermark, dual credit columns and Schedule A
  marks without a visible year. The pilot flags this comparison for review.
  One read replaced three requests. Both versions reported 120 graded credits.
  The new GPA was 2.915625, rounding to 2.92. A uniform multiplier cannot
  change a weighted GPA. This result depends on the grade crosswalk in the
  adopted AET report. The comparison was 68.76 s and $0.4392 before, 21.83 s
  and $0.0175 after.
- **16-1** matched the University of Toronto course weight rule for 42 rows.
  Twelve rows still lacked grades. Verify transfer classification before
  excluding any row. Time fell from 83.14 s to 48.07 s. Cost fell from
  $0.4252 to $0.0527. Both matched files together consumed $0.0702 in the new
  run versus $0.8645 previously. The other files collectively cost more.
- **13** matched the 2.71 GPA via the web path. It retained 82 local credits
  instead of the report's 61.5 US credits. No institution was extracted.
  The Yangon rule therefore stayed inactive. GPA alone conceals the unit error.
- **23** returned 3.56 over 18 units through the web path, compared with
  3.68 over 150 US credits. There was no linked credit conversion. The annual
  examination entries and the evaluator-assigned thesis require review.
  Never present this result as verified US semester credit.
- **06-2** and **28-1** matched without any internal policy. **28-2** had
  all required fields populated but its completeness check still failed.
- The reader returned an institution on only 5 files, a program on 3 and
  a year on 6. Fourteen lacked an extracted institution. The original PDFs
  were cropped for privacy. A future test should collect independently
  confirmed institution, program, dates and unit labels with consent and
  score that assisted workflow separately from these file-only inputs.

## Input and field diagnostics

| Check after retry | Previous | Catalog enabled |
| --- | ---: | ---: |
| Extracted course rows | 663 | 663 |
| Rows with blocking fields | 366 | 290 |
| Missing or invalid credit fields | 289 | 212 |
| Unmapped marks | 136 | 196 |
| Missing original marks | 44 | 42 |
| Incomplete files | 3 | 3 |
| Rows with grade references | 277 | 217 |
| Rows with credit references | 63 | 63 |

These counts overlap. The credit-field reduction came from `03-1`, `09` and
`23`, all on the web path. A populated field may still be an unconverted hour,
local unit or annual exam. The two matched files already had readable weights.
Neither lower missing counts nor higher GPA coverage prove better course-level
accuracy. The benchmark has no complete row-level answer key.

## Per-file comparison

Values in the three GPA columns are GPA / GPA credits. A dash means no
automatic estimate. Time and cost pairs are previous / new. The last column
counts unresolved fields in the new run. File denotes document-only handling.

| ID | Target | Previous | New | Path | Seconds | Known USD | Unmapped / missing credits |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 01 | 2.19 / 55.25 | — | — | File | 17.2 / 22.6 | 0.0128 / 0.0230 | 21 / 21 |
| 03-1 | 3.17 / 127.5 | — | — | Web | 124.3 / 130.2 | 0.5622 / 0.5908 | 29 / 26 |
| 03-2 | 3.37 / 30 | — | — | File | 12.8 / 17.6 | 0.0100 / 0.0185 | 12 / 0 |
| 06-1 | 3.67 / 137.25 | — | — | Web | 99.3 / 89.2 | 0.5334 / 0.5140 | 54 / 54 |
| 06-2 | 3.95 / 22 | 3.95 / 22 | 3.95 / 22 | File | 14.3 / 13.7 | 0.0141 / 0.0121 | 0 / 0 |
| 09 | 3.32 / 117.53 | — | — | Web | 95.5 / 85.7 | 0.5263 / 0.5171 | 0 / 13 |
| 10 | 3.40 / 186 | — | — | Web | 83.0 / 80.3 | 0.5201 / 0.5087 | 0 / 62 |
| 11-1 | 3.33 / 11.5 | — | — | Web | 56.6 / 73.0 | 0.3938 / 0.3901 | 27 / 0 |
| 11-2 | 2.01 / 45 | — | — | Web | 71.2 / 68.5 | 0.5054 / 0.4696 | 0 / 6 |
| 12 | 2.92 / 120 | 2.87 / 120 | 2.92 / 120 | glasgow-scqf | 68.8 / 21.8 | 0.4392 / 0.0175 | 0 / 0 |
| 13 | 2.71 / 61.5 | — | 2.71 / 82 | Web | 52.1 / 61.4 | 0.4270 / 0.4521 | 0 / 0 |
| 16-1 | 3.94 / 90 | — | — | toronto-weight | 83.1 / 48.1 | 0.4252 / 0.0527 | 12 / 0 |
| 16-2 | 3.38 / 116 | — | — | File | 30.7 / 37.9 | 0.0469 / 0.0648 | 6 / 0 |
| 19 | 4.00 / 120 | — | — | File | 31.9 / 32.4 | 0.0248 / 0.0323 | 5 / 0 |
| 22-1 | 4.00 / 30 | — | — | Web | 62.4 / 50.5 | 0.4447 / 0.3848 | 19 / 19 |
| 22-2 | 3.65 / 33.5 | — | — | Web | 51.3 / 58.6 | 0.3848 / 0.3931 | 11 / 11 |
| 23 | 3.68 / 150 | — | 3.56 / 18 | Web | 56.9 / 83.3 | 0.3963 / 0.4667 | 0 / 0 |
| 28-1 | 3.51 / 144 | 3.51 / 144 | 3.51 / 144 | File | 31.9 / 44.1 | 0.0329 / 0.0311 | 0 / 0 |
| 28-2 | 2.55 / 151 | — | — | File | 37.6 / 48.3 | 0.0373 / 0.0761 | 0 / 0 |

## Measurement and reproduction

The [runner](../../scripts/gpa/benchmark.ts) passed only the same 19 original
redacted PDF byte streams to the extractor. Individual SHA-256 checks passed.
No filenames, target values, sample IDs, private report data, conversation text
or manually supplied school names entered the requests. The knowledge rules
were derived from related cases. This is a regression test on known material,
not an independent measure of generalization. No reviewer edits, completions
or alternate scopes entered the score.

The comparison uses the saved research run from earlier on December 24.
That run preceded two additional safeguards described in its report. The
pilot retained GPT-6.1 Sol for reading and GPT-6.3 Astra for public research
and adjudication. Updated extraction instructions, stochastic reads and
changing web evidence can affect both matches and nonmatches. There was
no randomized control or repeated-trial averaging. The per-file budget
remains three Responses requests and 240 s for each upload. File processing
time excludes waiting for worker capacity, browser upload and rendering.

All 47 returned responses supplied usage. The [scorer](../../scripts/gpa/score.mjs)
uses [standard API prices](https://developers.openai.com/api/docs/pricing/),
including regular input, cache reads, cache writes and output at the
[Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/) and
[Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/) rates.
It adds $0.01 for each hosted
[search action](https://developers.openai.com/api/docs/guides/tools-web-search/).
The 36 actions account for $0.36 of the known total. Synthetic browser uploads,
hosting, taxes and account adjustments are excluded.

Both new runs have matching runtime file hashes. Unrelated advertising commits
advanced the checkout between the first run and retry. The local metric files
are ignored by Git. On the source workstation the following scoring command is
offline.

```sh
node scripts/gpa/score.mjs research-20261224 knowledge-20261224 knowledge-20261224,knowledge-20261224-retry
```

A separate synthetic transcript tested the local upload route in the in-app
browser. The source link opened the comparison in the worksheet on desktop and
mobile. Two 20-credit courses became 10 semester credits. Changing one course
from 5 to 10 updated GPA from 3.68 to 3.57 and removed the edited credit's
reference. The Chinese worksheet fit a 390-pixel viewport after a resize.
