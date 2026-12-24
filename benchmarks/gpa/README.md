# GPA calculator benchmark

These 19 single-program cases cover one high school, 13 undergraduate and five
graduate records. Each of the 34 pages was rebuilt from selected image regions.
Some scans are hard to read, especially `03-1`. The records retain academic
terms, course combinations, institutional grading keys and some watermarks.
Treat them as internal test data even after removal of direct identifiers.

## Check the fixtures offline

Run from the project root with dependencies installed.

```sh
pnpm exec vitest run benchmarks/gpa/benchmark.test.ts
```

The test checks the file list, SHA-256 digests, PDF structure, upload selection
and reference arithmetic. It requires no API key or private files. It does not
measure transcript extraction accuracy.

## Run the pilot and score saved metrics

The first command makes paid API calls. It uses the local AI configuration
and a fresh run label. The second works offline. Pass additional labels
separated by spaces for comparisons. For a resumed run, join parts with
matching source hashes and settings with a comma. A local busy response
before any request can be skipped. A failed initial request without an
HTTP response can be retried under a new label. The scorer includes both
attempts' elapsed time, reports unpriced calls and rejects duplicate predictions.

```sh
node --env-file=.env.local --import ./scripts/register-server-only.mjs --import tsx scripts/gpa/benchmark.ts trial-01
node scripts/gpa/score.mjs trial-01
```

For a partial run, append only the desired sample IDs after a new run label.
Keep first-attempt results and disclose all retries. See the
[credit catalog comparison](../../docs/archive/gpa-knowledge-benchmark-2026-12-24.md).

Set `GPA_KNOWLEDGE_ENABLED=false` to bypass the local credit catalog.
Set `GPA_RESEARCH_ENABLED=false` as well for a file-only run. The scorer
counts files with an actual matched policy separately from web searches.
The runner records which academic fields were available as booleans. It
does not save the extracted institution, program, or curriculum year.
The runner saves timing, token usage, search counts, file digests and anonymous
summary metrics. It omits transcripts, prompts, research text and raw responses.
See the [December 24 comparison](../../docs/archive/gpa-research-benchmark-2026-12-24.md)
for the price assumptions and limitations. Update rates before scoring other
models or pricing tiers.

## Scoring protocol

1. Read `benchmark.json`. Resolve each `pdf_path` relative to that file.
   Keep `sample_id` as a string. Process one PDF at a time, including all pages.
   Send only that PDF to the extractor. Keep the manifest, report information
   and grade totals out of the model input.
2. Compare the returned GPA to the primary `gpa` at two decimal places.
   Check `gpa_credits` separately in the specified `credit_unit`. Count missing
   GPAs in the denominator for exact match and report coverage separately.
   Score `alternative_results` only in a separate run for that scope.
3. Save raw runs under the ignored `.local/gpa-benchmark/results/`. Record the
   code revision, model, analysis mode and input digests when comparing runs.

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
