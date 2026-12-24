# GPA calculator benchmark, December 23, 2026

The same [19 redacted transcripts](../../benchmarks/gpa/README.md) went through
the single-pass extractor and the local Agent Loop independently. The score
counts exact primary GPAs to two decimal places across all 19 files, including
files with no result. No manual confirmation or corrections were applied.

Both versions returned the correct GPA and graded credits for `06-2` and
`28-1`. Neither produced a GPA for the other 17 files. The loop added
7.51 seconds and $0.01836 per file on average.

## Paired results

| Metric | Single pass | Agent Loop | Change |
| --- | ---: | ---: | ---: |
| Exact GPA | 2/19 (10.53%) | 2/19 (10.53%) | 0.00 pp |
| GPA returned | 2/19 | 2/19 | 0.00 pp |
| Incorrect GPA returned | 0 | 0 | 0 |
| No automatic GPA | 17 | 17 | 0 |
| Both GPA and graded credits correct | 2/19 | 2/19 | 0 |
| Model calls | 19 | 40 | +110.5% |
| Mean seconds per file | 20.16 | 27.67 | +37.2% |
| Median seconds per file | 18.77 | 23.61 | +25.8% |
| Sum of file times in seconds | 382.99 | 525.64 | +37.2% |
| Estimated API cost per file | $0.02048 | $0.03884 | +89.6% |
| Estimated API cost for 19 files | $0.3892 | $0.7380 | +89.6% |

### Review effect

The loop used one call for 2 files, two calls for 13 and three calls for 4.
Within the loop, the first reading matched 2/19 GPAs and the final
reading matched 2/19. The 21 additional calls took
121.44 seconds of cumulative API time and cost an estimated
$0.33209. Independent first readings can differ in latency and
output, so the change between the two versions also includes first-pass differences.

| Field checks | Single pass | Loop first reading | Loop final |
| --- | ---: | ---: | ---: |
| Extracted rows | 663 | 663 | 663 |
| Rows blocking calculation | 414 | 414 | 414 |
| Missing or invalid credits | 259 | 293 | 288 |
| Unmapped grades | 413 | 413 | 413 |
| Missing original grades | 45 | 43 | 43 |
| Missing course titles | 2 | 1 | 1 |
| Files flagged incomplete | 3 | 3 | 3 |

Rows may fail several checks. The loop ended with unmapped grades in
16 files and credit issues in 9.
A single invalid row or an incomplete file blocks the automatic estimate.
The dataset has GPA and credit targets but no complete course-level labels.
These counts do not establish course recall, correctness of each extracted
field or the number of manual edits required.

### Where review stopped

- Of 21 follow-up responses, 17 proposed no additions or repairs. For `03-1`
  review reduced missing credit fields from 38 to 33. All 52 rows still
  lacked a usable grade mapping. More populated fields alone do not prove accuracy.
- Six files had grade mapping as their only blocking field category. The
  extractor requires a printed equivalent or an explicit conversion key for
  nonstandard grades. AET credit assignment and scope decisions may still
  differ from the transcript even after resolving these fields.
- Both versions returned 61 rows for `28-2` with all required fields populated.
  The file remained marked incomplete, including after two reviews.
  The current review logic requires new rows before it can clear a prior
  incomplete reading. The benchmark did not simulate a user confirmation.

## File-level measurements

The paired columns show single pass first. A dash means no automatic GPA.
The final column lists checks still blocking the loop or its comparison outcome.

| ID | Target | Single | Loop | Loop calls | Seconds | Estimated USD | Loop outcome |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01 | 2.19 | — | — | 2 | 12.65 / 14.85 | $0.0106 / $0.0190 | credits, conversion |
| 03-1 | 3.17 | — | — | 3 | 35.44 / 58.49 | $0.0295 / $0.0649 | credits, conversion, grade, incomplete |
| 03-2 | 3.37 | — | — | 2 | 8.18 / 16.35 | $0.0070 / $0.0160 | conversion |
| 06-1 | 3.67 | — | — | 3 | 27.70 / 43.00 | $0.0292 / $0.0728 | credits, conversion |
| 06-2 | 3.95 | 3.95 | 3.95 | 1 | 7.60 / 8.98 | $0.0089 / $0.0092 | match |
| 09 | 3.32 | — | — | 2 | 34.74 / 41.61 | $0.0347 / $0.0597 | credits, conversion, title, incomplete |
| 10 | 3.40 | — | — | 2 | 30.36 / 34.33 | $0.0315 / $0.0537 | credits, conversion |
| 11-1 | 3.33 | — | — | 2 | 15.18 / 18.14 | $0.0135 / $0.0232 | conversion |
| 11-2 | 2.01 | — | — | 3 | 20.89 / 40.93 | $0.0273 / $0.0745 | credits, conversion |
| 12 | 2.92 | — | — | 2 | 14.02 / 17.44 | $0.0129 / $0.0228 | conversion |
| 13 | 2.71 | — | — | 2 | 13.72 / 19.88 | $0.0176 / $0.0333 | conversion |
| 16-1 | 3.94 | — | — | 2 | 26.71 / 30.77 | $0.0256 / $0.0413 | conversion, grade |
| 16-2 | 3.38 | — | — | 2 | 18.77 / 23.61 | $0.0238 / $0.0410 | conversion |
| 19 | 4.00 | — | — | 2 | 25.83 / 30.74 | $0.0207 / $0.0316 | conversion |
| 22-1 | 4.00 | — | — | 2 | 11.59 / 15.05 | $0.0120 / $0.0227 | credits, conversion, grade |
| 22-2 | 3.65 | — | — | 2 | 8.25 / 15.75 | $0.0100 / $0.0212 | credits, conversion, grade |
| 23 | 3.68 | — | — | 2 | 12.20 / 20.77 | $0.0122 / $0.0255 | credits, conversion |
| 28-1 | 3.51 | 3.51 | 3.51 | 1 | 28.83 / 28.91 | $0.0298 / $0.0299 | match |
| 28-2 | 2.55 | — | — | 3 | 30.36 / 46.05 | $0.0325 / $0.0757 | incomplete |

## API usage and pricing

| Version | Regular input | 30m writes | Reads | Output | Total tokens | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Single pass | 57 | 67,901 | 0 | 21,933 | 89,891 | $0.389197 |
| Agent Loop | 120 | 190,194 | 0 | 26,229 | 216,543 | $0.738015 |
| Reviews within Agent Loop | 63 | 120,583 | 0 | 3,051 | 123,697 | $0.332094 |

Each usage category is counted once. The [GPT-6.1 Sol standard rates](https://developers.openai.com/api/docs/models/gpt-6.1-sol)
per million tokens were $2 for regular input, $2.50 for 30-minute writes,
$0.10 for reads and $10 for output. [Cache writes and reads](https://developers.openai.com/api/docs/guides/prompt-caching)
are subsets of input. The estimate excludes hosting and taxes. All 59
API responses completed and provided usage. Reviews are included in the loop total.

## Method and limits

- Baseline code came from `6846809`. The working-tree loop snapshot used
  `extract.ts` (SHA-256 prefix `fd8c83c5c358`) and
  `review.ts` (`327ad7da2a0d`).
  Both used the same course validation and AET grade points.
- Each invocation read one verified PDF with high detail, low reasoning effort,
  no tools and storage disabled. The first prompt and schema differ between
  the two versions. Both received only the original PDF on the first call.
  Reviews also received the preceding rows and local audit findings. Reference
  values were used only for scoring.
- The order alternated by sample. Up to three samples ran concurrently.
  Per-file time includes extraction, any follow-up calls and local calculation.
  Browser upload, queue time and cold starts are excluded. Summed file times
  exceed batch wall time because the jobs overlap.
- This is one run per version on 19 specific files. It cannot establish
  performance on other populations. The pre-redaction baseline used different
  inputs and was excluded.
