# Academic context and GPA agreement, December 24, 2026

Adding school, country, program and study years yielded one more exact
GPA across the 19 cases. The new exact case, `03-2`, also matched graded
credits. Seven cases returned an estimate, five agreed on GPA and four
agreed on both GPA and credits. **Keep the context, but keep human review.**
The proportion of displayed GPAs matching the reports fell from 4/5
(80.0%) to 5/7 (71.4%). Six of the seven new estimates carry review flags.

## Results

| Metric | Coursework | Academic | Change |
| --- | ---: | ---: | ---: |
| Exact GPA | 4/19 (21.05%) | 5/19 (26.32%) | +5.26 pp |
| Exact GPA and graded credits | 3/19 (15.79%) | 4/19 (21.05%) | +5.26 pp |
| GPA returned before edits | 5/19 (26.32%) | 7/19 (36.84%) | +10.53 pp |
| Wrong GPA returned | 1 | 2 | +1 |
| No GPA | 14 | 12 | -2 |
| Files matching local rules | 2 | 7 | +5 |
| Files with web research | 10 | 12 | +2 |
| Hosted searches | 36 | 38 | +2 |
| API attempts | 48 | 47 | -1 |
| Unpriced attempts | 1 | 0 | -1 |
| Mean seconds per case | 56.16 | 56.48 | +0.56% |
| Median seconds per case | 50.525 | 57.336 | +13.48% |
| Mean known USD per case | $0.26396 | $0.30419 | +15.24% |
| Total known USD | $5.01523 | $5.77952 | +15.24% |

Changes in percentage points use unrounded fractions. All 47 new calls
completed with usage and no retries. The three-worker academic batch took
380.6 seconds wall time. Mean per-case processing rose 0.312 seconds.
The first baseline attempt on `28-1` lacks usage, so the measured $0.76429
increase in known spend may overstate the increase in actual charges.

- The seven cases using a local policy in the academic run cost $0.27579
  together, down from $1.29556 for the same cases. Their mean processing
  time fell from 55.77 to 33.58 seconds.
- Four cases newly triggered public research (`01`, `06-2`, `16-2`, `19`).
  They cost $1.70772 instead of $0.13209. None gained an exact GPA.
  Two cases moved off research (`03-1`, `10`). The remaining 12 web cases
  in the academic run cost $5.50373, or 95.2% of recorded spend.
- Dividing the full known spend by the number of exact GPAs gives $1.25
  before and $1.16 after. This ratio is sensitive to a single case. Check
  for missing evidence that a public source can actually resolve before
  starting a lookup.

## Case review

- **03-2** matched the industrial management policy. One request produced
  3.37 and 30 graded credits. The other exact GPAs were `06-2`, `12`,
  `13` and `28-1`. All four had already matched in the baseline.
- **13** still returned 2.71 on 82 units rather than 61.5 US credits.
  Both `13` and `01` took the web path despite supplying institution,
  program and year. In an isolated test with all other eligibility fields
  fixed, the [matcher](../../lib/gpa/credit-knowledge.ts) rejected the full
  program titles in their headers but accepted the shorter subjects
  “Political Science” and “Ciências da Terra e Geo-Recursos”. Review
  scoped program aliases. The live logs store field presence only, so
  they cannot prove which field prevented each match.
- **16-1** now returned 90 graded credits. The reference has 42 A+, 33 A
  and 15 A− credits. Using 4.35 for A+ gives 4.105, consistent with the
  displayed 4.11. With the report's 4.00 for A+ the same subtotals yield
  3.941667. The 42 ungraded transfer credits are separate. Keep this
  disagreement in the primary metric and retain the current AET scale.
- **28-2** cleared the completeness check, with 151 graded credits and
  2.557285 compared with the report's 2.554967. The gap is about 0.35
  quality points and crosses the two-decimal rounding boundary. Both the
  number of credits and the exact GPA must be checked. **23** stopped
  returning the previously incorrect 3.56 over 18 units. Seven unresolved
  marks blocked an estimate in the new run.
- **10** reduced missing credits from 62 to two. For **03-1**, all 52
  recognized rows remained exposed to a heavily patterned scan. Missing
  credits increased from 26 to 49 despite a matching policy. For **22-1**
  and **22-2**, 30 course rows still lack individual marks. Do not
  distribute aggregate examination results across courses.

## Input diagnostics

| Metric | Coursework | Academic |
| --- | ---: | ---: |
| Institution | 5 | 18 |
| Country | Unrecorded | 19 |
| Program | 3 | 19 |
| Year | 6 | 18 |
| Course rows | 663 | 663 |
| Rows with blocking fields | 290 | 217 |
| Missing credits | 212 | 172 |
| Missing grades | 42 | 31 |
| Unmapped grades | 196 | 98 |
| Incomplete files | 3 | 3 |
| Rows with a credit reference | 63 | 259 |
| Rows with a grade reference | 217 | 303 |

Field counts measure presence in the first reading. The reader left the
school blank on `11-1` and the year blank on `09`. The year on `23`
represents dated exams only. Presence does not verify the value or prove
that an exam year equals an attendance period. Blocking field counts can
overlap. The number of rows alone cannot establish course recall.

## Per-case results

GPA columns show GPA / graded credits. A dash indicates no automatic
estimate. Time and known USD are coursework / academic. The last column
counts missing credit fields and unmapped marks in the academic run.
Web denotes public research and other path labels identify local policies.

| ID | Reference | Coursework | Academic | Academic path | Seconds | Known USD | Missing credits / unmapped |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 01 | 2.19 / 55.25 | — | — | Web | 22.560 / 56.978 | 0.0230 / 0.4684 | 21 / 0 |
| 03-1 | 3.17 / 127.5 | — | — | matamoros-mechatronics | 130.206 / 42.341 | 0.5908 / 0.0462 | 49 / 1 |
| 03-2 | 3.37 / 30 | — | 3.37 / 30 | matamoros-industrial | 17.587 / 15.856 | 0.0185 / 0.0113 | 0 / 0 |
| 06-1 | 3.67 / 137.25 | — | — | Web | 89.175 / 101.669 | 0.5140 / 0.5704 | 54 / 22 |
| 06-2 | 3.95 / 22 | 3.95 / 22 | 3.95 / 22 | Web | 13.669 / 39.833 | 0.0121 / 0.3159 | 0 / 0 |
| 09 | 3.32 / 117.53 | — | — | Web | 85.711 / 99.964 | 0.5171 / 0.5261 | 10 / 0 |
| 10 | 3.40 / 186 | — | — | havana-medicine | 80.344 / 36.203 | 0.5087 / 0.0571 | 2 / 0 |
| 11-1 | 3.33 / 11.5 | — | — | Web | 73.001 / 57.336 | 0.3901 / 0.4050 | 0 / 27 |
| 11-2 | 2.01 / 45 | — | — | Web | 68.540 / 70.919 | 0.4696 / 0.4962 | 6 / 0 |
| 12 | 2.92 / 120 | 2.92 / 120 | 2.92 / 120 | glasgow-scqf | 21.829 / 20.698 | 0.0175 / 0.0180 | 0 / 0 |
| 13 | 2.71 / 61.5 | 2.71 / 82 | 2.71 / 82 | Web | 61.351 / 64.166 | 0.4521 / 0.4491 | 0 / 0 |
| 16-1 | 3.94 / 90 | — | 4.11 / 90 | toronto-weight | 48.068 / 48.215 | 0.0527 / 0.0537 | 0 / 0 |
| 16-2 | 3.38 / 116 | — | — | Web | 37.873 / 72.662 | 0.0648 / 0.4936 | 0 / 6 |
| 19 | 4.00 / 120 | — | — | Web | 32.371 / 71.114 | 0.0323 / 0.4298 | 0 / 5 |
| 22-1 | 4.00 / 30 | — | — | Web | 50.525 / 62.539 | 0.3848 / 0.4430 | 19 / 19 |
| 22-2 | 3.65 / 33.5 | — | — | Web | 58.605 / 61.182 | 0.3931 / 0.4348 | 11 / 11 |
| 23 | 3.68 / 150 | 3.56 / 18 | — | Web | 83.300 / 79.587 | 0.4667 / 0.4715 | 0 / 7 |
| 28-1 | 3.51 / 144 | 3.51 / 144 | 3.51 / 144 | spicer-semester | 44.087 / 31.988 | 0.0311 / 0.0321 | 0 / 0 |
| 28-2 | 2.55 / 151 | — | 2.56 / 151 | spicer-semester | 48.296 / 39.777 | 0.0761 / 0.0574 | 0 / 0 |

## Should a diploma be included?

Keep a separate optional certificate path for missing or conflicting program
identity. Verify that the award belongs to the same institution and course
record, then retain only the academic fields needed. The issuing authority
can differ from the teaching school (`11-1`). The Tokyo Denki study period
ended in 2005 and the award followed in 2006 (`06-2`, report p. 4).
General nursing ended in 2007 and the diploma was issued in 2009
(`22-1`, report p. 1). The Russian annex reports an award in 2025 without
attendance dates (`09`, report p. 2). Do not infer enrollment, grades,
credits or completion of in-progress courses from the diploma.

There was no diploma arm in this run. To measure incremental value, hold
the transcript constant and compare the same ambiguous cases with and
without a redacted certificate extract. Avoid repeating facts already in
the header. For missing weights, prioritize the transcript key, a clearer
credit column or a verified curriculum for the program and period.

## Inputs and measurement

The only intended treatment was a reviewed four-field header above the
unchanged course area of each first page. The [context register](../../benchmarks/gpa/academic/context.json)
records the supporting private report pages. The header uses normalized
academic facts, including program titles and years a user might supply. No
certificate, report page, grade mapping, expected credit total or reference
GPA was added. This measures assisted input on these 19 internal regression
cases. Some local policies were developed using the same reports, so this
is not a holdout test or an estimate for new schools.

All 19 PDF pairs have matching page counts. All 34 course areas rendered
identically at 144 dpi on the original page bounds. The academic versions
preserve all 95 original image and drawing streams. Inspection covered
the rendered headers, text extraction, attachments, annotations, PDF info,
upload limits and SHA-256 digests. The new headers are images. A larger
first page can still affect model vision. Combinations of institution,
program, years and coursework can be identifying. Keep both sets private.

The [coursework baseline](gpa-knowledge-benchmark-2026-12-24.md) is the
previous live run, including the single failed transport attempt on
`28-1` and its successful retry. That first attempt took 11.318 s and
returned no billable usage data. The academic run used `13b3234` with
the new benchmark input selector. All ten recorded runtime source hashes
match across the runs. Both enabled the local catalog and web research,
used the same models, and allowed up to three Responses requests and
240 seconds per attempt. The caller supplied a generic filename and a
single PDF. No manual corrections were made. Time measures processing
per case, excluding the worker queue and browser. This is a single
observation per input. Model variation and live research can affect
the differences.

The offline [scorer](../../scripts/gpa/score.mjs) keeps all 19 cases in the
denominator, including missing estimates. A correct GPA matches the primary
reference to two decimals. Joint agreement also requires the reference
GPA-bearing credit total within 0.000001. The set contains 17 reported and
two derived GPAs. Joint agreement does not verify course-level accuracy.
A returned estimate may still be flagged for human review.

Estimated costs use the recorded input, output, cache read and cache write
tokens at standard [Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/)
and [Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/)
rates, plus [$0.01](https://developers.openai.com/api/docs/pricing/) per
[search action](https://developers.openai.com/api/docs/guides/tools-web-search/).
The estimate excludes unknown attempt charges, taxes, hosting and account
adjustments. Local metrics are outside Git. Score saved runs offline with

```sh
node scripts/gpa/score.mjs knowledge-20261224,knowledge-20261224-retry academic-20261224
```
