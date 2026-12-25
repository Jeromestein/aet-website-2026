# GPA calculator benchmark

These 19 single-program cases cover one high school, 13 undergraduate and five
graduate records. Each of the 34 pages was rebuilt from selected image regions.
Some scans are hard to read, especially `03-1`. The records retain academic
terms, course combinations, institutional grading keys and some watermarks.
Treat them as internal test data even after removal of direct identifiers.

## Choose the input

- `coursework` (default) uses the original [cropped transcripts](transcripts/).
- `academic` uses the [same pages with academic context](academic/transcripts/).
  The first page has a raster header showing institution, country, program
  and years of study. Every original course image and content stream is
  retained. Neither variant includes a diploma or an evaluation report.
- `diploma` appends a [reviewed award excerpt](diploma/certificates/) to
  each eligible academic PDF. Two programs have no corresponding diploma.
  Their PDFs are unchanged and serve as repeat-run controls.

The [reviewed context](academic/context.json) contains normalized academic
facts from the source records, cross-checked against the listed pages of
each private report. Page numbers refer to the report ID in `benchmark.json`.
Only the four display fields enter the PDF. There are no student names,
dates of birth, document numbers, report labels, target results or rule IDs
in the header. Academic histories can still identify people in combination.
Keep all variants internal. The academic variant measures the effect of
supplying reliable context, including information a user might confirm.
It does not measure extraction from untouched school letterheads.

For `09`, the annex has an award year only. For `11-1`, the Québec ministry
issued the credential but the teaching school is unknown. The corresponding
fields are null. For `23`, the exam range comes from transcript page 1.
It is not an enrollment interval. `06-1` separates the preparatory year,
and `19` describes only the postsecondary division. Standard duration,
language of instruction and degree completion should not be inferred from
these fields.

### Certificate evidence for C

The [certificate register](diploma/certificates.json) gives the one-based
page in each private applicant packet, document kind and SHA-256 digest of
the reviewed JPEG. Use the parent report ID to locate a packet. For example,
both `03` programs use the same applicant packet but different award pages.
Fourteen excerpts show a diploma and three show a corresponding English
translation (`06-1`, `09`, `12`). The last is Glasgow's translation of the
degree parchment. Never use both language copies as separate awards.

Only selected academic regions were rendered into new images. The strips
preserve the issuer, printed award, field or other relevant qualification
wording where available. They omit portraits, student names, addresses,
birth information, document identifiers, signatures and verification codes.
No report interpretation, translated GPA or expected credit total is added.
The published institutional marks and unusual program combinations can
still be identifying. Do not distribute these extracts as credentials.

`01` has a statement of study. The certificate in `13` is for secondary
matriculation, outside the university course record. Both stay in the
19-case operational comparison. Use the scorer's `certificateAvailable`
group for the 17 same-program pairs and `noCertificate` for the other two.
This grouping uses availability even when the chosen input omits the award.

## Check the fixtures offline

Run from the project root with dependencies installed.

```sh
pnpm exec vitest run benchmarks/gpa/benchmark.test.ts
```

The test checks the input lists, SHA-256 digests, PDF structure, upload selection,
unchanged source streams and reference arithmetic. No API key or private files
are required. To rebuild the academic set after reviewing a change to the
context, install Poppler and run `node scripts/gpa/prepare-academic.mjs`.
The script rewrites only the academic PDFs and [input hashes](academic/inputs.json).
Review all headers after regenerating. Fonts and Poppler versions can affect raster
digests. Preserve the old manifest for prior runs when changing the input set.

Before a C run, assemble the 19 PDFs offline. This reads only B and the
reviewed JPEGs. It writes the [C manifest](diploma/inputs.json) and a
disposable `diploma/transcripts/` directory excluded from Git. The test
independently reconstructs each file in memory and checks the recorded
digests, page count, original streams and exact appended image.

```sh
node scripts/gpa/prepare-diploma.mjs
```

## Run the pilot and score saved metrics

The first three commands make paid API calls. Each uses the local AI configuration
and a fresh run label. The scoring command works offline. Pass additional labels
separated by spaces for comparisons. For a resumed run, join parts with
matching source hashes and settings with a comma. A local busy response
before any request can be skipped. A failed initial request without an
HTTP response can be retried under a new label. The scorer includes both
attempts' elapsed time, reports unpriced calls and rejects duplicate predictions.

```sh
node --env-file=.env.local --import ./scripts/register-server-only.mjs --import tsx scripts/gpa/benchmark.ts trial-01
GPA_BENCHMARK_INPUT=academic node --env-file=.env.local --import ./scripts/register-server-only.mjs --import tsx scripts/gpa/benchmark.ts trial-02
GPA_BENCHMARK_INPUT=diploma node --env-file=.env.local --import ./scripts/register-server-only.mjs --import tsx scripts/gpa/benchmark.ts trial-03
node scripts/gpa/score.mjs trial-01 trial-02 trial-03
```

For a partial run, append only the desired sample IDs after a new run label.
Keep first-attempt results and disclose all retries. Never join retries across
input variants. See the [B comparison of grading table recommendations](../../docs/archive/gpa-scale-benchmark-2026-12-24.md),
the [B comparison of GPA weighting methods](../../docs/archive/gpa-simple-benchmark-2026-12-24.md),
the [two-scale B audit](../../docs/archive/gpa-audit-benchmark-2026-12-24.md),
the [B rerun for transfers and hours](../../docs/archive/gpa-workload-benchmark-2026-12-24.md),
the [B rerun after catalog and review changes](../../docs/archive/gpa-optimized-benchmark-2026-12-24.md),
the [diploma comparison](../../docs/archive/gpa-diploma-benchmark-2026-12-24.md),
the [academic context comparison](../../docs/archive/gpa-context-benchmark-2026-12-24.md)
and the [credit catalog comparison](../../docs/archive/gpa-knowledge-benchmark-2026-12-24.md).

Set `GPA_KNOWLEDGE_ENABLED=false` to bypass local credit and grading tables.
Set `GPA_RESEARCH_ENABLED=false` as well for a file-only run. The scorer
counts files with an actual matched policy separately from web searches.
The per-file `creditsFromPlan` count records rows assigned a local curriculum
weight. Older runs do not record this count. Absence means unknown.
The workload runner also records counts of T rows, excluded rows, doubled
core rotations converted and rows converted from hours. These counters
can overlap. An unfinished core rotation is converted and excluded.
The runner records which academic fields were available as booleans. It
does not save the extracted institution, program, or curriculum year.
The runner saves timing, token usage, search counts, file digests and anonymous
summary metrics. It omits transcripts, prompts, research text and raw responses.
See the [December 24 comparison](../../docs/archive/gpa-research-benchmark-2026-12-24.md)
for the price assumptions and limitations. Update rates before scoring other
models or pricing tiers.

## Scoring protocol

1. Use `benchmark.json`, `academic/inputs.json` or `diploma/inputs.json`
   for A, B or C respectively. Resolve each `pdf_path` relative to the selected manifest.
   Keep `sample_id` as a string. Process one PDF at a time, including all pages.
   Send only that PDF to the extractor. Never send manifests, report pages,
   evaluation decisions or answer keys to the model.
2. Compare the returned GPA to the primary `gpa` in `benchmark.json` at two decimal places.
   Check `gpa_credits` separately in the specified `credit_unit`. Count missing
   GPAs in the denominator for exact match and report coverage separately.
   Score `alternative_results` only in a separate run for that scope.
3. Save raw runs under the ignored `.local/gpa-benchmark/results/`. Record the
   code revision, model, analysis mode and input digests when comparing runs.

### Grade and credit reconciliation

The runner freezes the website scale alongside the code hashes. The current
pilot uses at most two Responses requests per file. It applies the same
automatic weight selection as the browser before seeing any answers. The
`method` identifies the weight in each anonymous grade subtotal. In the saved
audit, `credits` means the chosen weight, including hours or course counts.
`gpaWeight` and `weightTotal` are the graded and overall denominators. An unknown
pass weight leaves the overall total blank. Only converted results carry
`gpaCredits`, `totalCredits` and `creditUnit`. Never compare raw weights with US
credit totals or award a strict credit match to a relative estimate.

The scorer reconciles the anonymous grade subtotals against the saved GPA
and weights. WF counts as F. P, CR and T do not enter the denominator.
`summary.methods` counts automatic results by method when reported.
`summary.withEqualFallback` separately models explicit equal-weight selection
only when the automatic GPA is unavailable. The runner calculates this option
locally on the same reading. It never selects a method by proximity to the key.
`withinPointOne` and `withinPointTwo` count absolute differences up to 0.10
and 0.20 inclusive after rounding the two GPAs to two decimals.

`summary.gradeConfirmation` simulates accepting the single proposed table
where available. It reports files offered a table, newly filled equivalents
and blanks left. Its `current` and `historical` counts include unchanged
files. Its `withEqualFallback` additionally simulates explicitly selecting
equal weights on remaining cases. These scenarios reuse the same extraction
and exclude human review time. Runs predating recommendations have zero
offers. To rescore the three frozen group B runs locally, use
`node scripts/gpa/score.mjs simple-20261224 scales-20261224 regional-20261224`.

- `summary.current` prices both distributions at the website rates used
  by that run. The old runs predate the snapshot and used the base scale
  in [report-scale.json](expected/report-scale.json).
- `summary.historical` prices both at that frozen base plus the documented
  report overrides in [grade-credits.json](expected/grade-credits.json).
  It verifies each historical reference against the primary report result.
- `summary.exact` retains the old comparison of website GPA against archived
  GPA, including scale differences. Use it for continuity only.

For each scale, `exact` counts two-decimal matches. `both` also requires
matching graded credits and rejects known unit conflicts. `strict` requires
a verified unit match, matching credits and quality points for every grade,
and matching total quality points. Use absolute tolerance below 0.000001
for unrounded comparisons. Signed differences are prediction minus control.
Count withheld GPAs as misses for all-file accuracy. Report `unscorable`
separately if a legacy prediction requires repricing but has no distribution.
Do not infer that distribution from the answer key. No reference data enters
the extraction process.

## Reference data

- `benchmark.json` has 17 reported and two derived primary GPAs. The two
  derived cases, `22-1` and `22-2`, separate the programs in a combined report.
  `report_pages` uses one-based page numbers in the private evaluation report.
  Version 1.1 replaces external report paths with `report_id` and records each
  redacted PDF's digest and page count.
- `expected/grade-credits.json` groups GPA credits by U.S. letter grade for
  each primary result. These are arithmetic controls. They do not label
  individual courses. Case `16-1` reproduces the report's 4.00 for A+ locally.
  The calculator's default A+ remains 4.35.
- `baselines/pre-redaction.json` summarizes a historical single-pass run on the
  original files. Cropping and rasterization changed the inputs. Establish a
  fresh baseline on these PDFs before measuring changes to the extractor.

Keep originals, reports, private path mappings and raw responses outside Git.
On the source workstation, `.local/gpa-benchmark/sources.json` maps sample and
report IDs to the originals. Resolve those paths relative to that private file.
For future imports, render only the required course and grading regions into
new PDFs. Inspect every page and check for hidden text, metadata, attachments
and annotations before updating the digests.
