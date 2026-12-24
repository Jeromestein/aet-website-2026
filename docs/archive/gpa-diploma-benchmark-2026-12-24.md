# Diploma evidence and GPA agreement, December 24, 2026

**Keep diplomas optional.** Among the 17 programs with a corresponding
award, C matched one more GPA and returned one fewer estimate. The one
new exact result also involved an extra review pass. A case with no change
to its input lost an exact GPA in the same batch. These observations do
not establish that adding a certificate improves accuracy. Prefer a
certificate when the institution, title or level is unclear. For missing
course marks and weights, request the detailed transcript, grading key or
applicable curriculum.

## Primary comparison on 17 eligible programs

| Measure | B | C | Change |
| --- | ---: | ---: | ---: |
| Exact GPA | 4/17 (23.53%) | 5/17 (29.41%) | +5.88 pp |
| Exact GPA and graded credits | 4/17 (23.53%) | 5/17 (29.41%) | +5.88 pp |
| Estimates returned | 6/17 (35.29%) | 5/17 (29.41%) | -5.88 pp |
| Returned GPA mismatches | 2 | 0 | -2 |
| No estimate | 11 | 12 | +1 |
| Mean seconds | 55.993 | 55.512 | -0.86% |
| Median seconds | 57.336 | 58.354 | +1.78% |
| Known USD per case | $0.28600 | $0.30954 | +8.23% |
| Total known USD | $4.86199 | $5.26221 | +8.23% |
| Local rule matches | 7 | 7 | 0 |
| Web research cases | 10 | 10 | 0 |
| Search actions | 32 | 37 | +5 |
| API attempts | 41 | 42 | +1 |
| Unpriced calls | 0 | 0 | 0 |

Changes in percentage points (pp) use unrounded fractions. The comparison
conditions on availability of a document, not successful GPA extraction.
Of the six B estimates, four matched the GPA. All five C estimates matched
both GPA and graded credits, and all five still had review flags. Twelve
of 17 C inputs had no estimate. The same seven files used local policies
and the same ten used public research. No additional case gained a local
policy. Recognition of an institution, country, program and year remained
at 16, 17, 17 and 16 respectively. These are nonempty field counts.

The 17 first readings used 79,644 input tokens in B and 99,967 in C.
The observed $0.40022 increase breaks down into $0.03802 for first
readings, $0.03445 for document review and $0.32776 for research and
adjudication. The last item includes five more hosted searches. Costs
reflect the entire processing path, including variable model and search
output. Mean latency fell by 0.48 seconds while the median rose by 1.02
seconds. There is little evidence of a speed advantage.

## All 19 programs, including the two unchanged inputs

| Measure | B | C | Change |
| --- | ---: | ---: | ---: |
| Exact GPA | 5/19 (26.32%) | 5/19 (26.32%) | 0.00 pp |
| Exact GPA and graded credits | 4/19 (21.05%) | 5/19 (26.32%) | +5.26 pp |
| Estimates returned | 7/19 (36.84%) | 5/19 (26.32%) | -10.53 pp |
| Returned GPA mismatches | 2 | 0 | -2 |
| No estimate | 12 | 14 | +2 |
| Mean seconds | 56.475 | 55.196 | -2.26% |
| Median seconds | 57.336 | 53.004 | -7.56% |
| Known USD per case | $0.30419 | $0.32147 | +5.68% |
| Total known USD | $5.77952 | $6.10795 | +5.68% |
| Local rule matches | 7 | 7 | 0 |
| Web research cases | 12 | 12 | 0 |
| Search actions | 38 | 43 | +5 |
| API attempts | 47 | 48 | +1 |
| Unpriced calls | 0 | 0 | 0 |

The three-worker batch took 380.6 seconds for B and 388.9 seconds for C.
All calls completed with usage and there were no retries. Both groups
produced 663 course rows. The unchanged controls cost $0.91753 in B and
$0.84574 in C. That difference partly offset the higher cost on the
17 certificate pairs.

## What changed

- **28-2** had 151 graded credits in both runs. Its GPA went from
  2.557285 (2.56) to 2.554967 (2.55), matching the report. Both runs
  used the Spicer rule. C used two document review passes after extraction
  instead of one. The award excerpt identifies the degree, with no course
  grades. The logs do not establish the cause of the change.
- **16-1** went from 4.11 over 90 credits to no estimate. Both runs
  found 42 rows and no required fields missing. C flagged an incomplete
  list. The reference uses a historical A+ value of 4.00 versus the current
  4.35. An abstention does not resolve that discrepancy.
- **13** received exactly the same PDF in both runs. B returned the
  reference GPA of 2.71 but used 82 local credits instead of 61.5 US
  credits. C left 21 marks unmapped and returned no estimate. This loss
  accounts for the difference between the 17-case and 19-case GPA results.
  **01**, the other control, remained without an estimate in both runs.
- **03-2**, **06-2**, **12** and **28-1** matched both measures in both
  runs. **10** still lacked two course weights. **22-1** and **22-2**
  still lacked individual marks on all 30 rows. **23** had four unmapped
  grades, down from seven, with no estimate in either run.

The new exact result and the single lost exact result each represent one
observation. These are regression cases, some used in catalog development.
The experiment does not estimate performance on unseen schools. Before
making a certificate mandatory, repeat the comparison on a separate set of
ambiguous credentials with the same review budget and multiple readings.

## Per-program comparison

GPA columns show GPA / GPA-bearing credits. A dash indicates no estimate.
Arrows show B then C. Blocked rows count invalid fields at the row level.
A separate completeness check can prevent an estimate even with zero
blocked rows. Web means public research. Other path values name local rules.

| ID | Reference | B | C | Time, s | Known USD | Rows blocked | C path |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01 | 2.19 / 55.25 | — | — | 56.978 → 53.004 | 0.4684 → 0.4137 | 21 → 21 | Web |
| 03-1 | 3.17 / 127.5 | — | — | 42.341 → 41.988 | 0.0462 → 0.0528 | 49 → 50 | matamoros-mechatronics |
| 03-2 | 3.37 / 30 | 3.37 / 30 | 3.37 / 30 | 15.856 → 14.732 | 0.0113 → 0.0141 | 0 → 0 | matamoros-industrial |
| 06-1 | 3.67 / 137.25 | — | — | 101.669 → 108.167 | 0.5704 → 0.5882 | 54 → 54 | Web |
| 06-2 | 3.95 / 22 | 3.95 / 22 | 3.95 / 22 | 39.833 → 48.479 | 0.3159 → 0.4212 | 0 → 0 | Web |
| 09 | 3.32 / 117.53 | — | — | 99.964 → 94.321 | 0.5261 → 0.5560 | 10 → 10 | Web |
| 10 | 3.40 / 186 | — | — | 36.203 → 37.624 | 0.0571 → 0.0622 | 2 → 2 | havana-medicine |
| 11-1 | 3.33 / 11.5 | — | — | 57.336 → 66.706 | 0.4050 → 0.4697 | 27 → 27 | Web |
| 11-2 | 2.01 / 45 | — | — | 70.919 → 63.551 | 0.4962 → 0.4787 | 6 → 6 | Web |
| 12 | 2.92 / 120 | 2.92 / 120 | 2.92 / 120 | 20.698 → 21.000 | 0.0180 → 0.0203 | 0 → 0 | glasgow-scqf |
| 13 | 2.71 / 61.5 | 2.71 / 82 | — | 64.166 → 52.024 | 0.4491 → 0.4320 | 0 → 21 | Web |
| 16-1 | 3.94 / 90 | 4.11 / 90 | — | 48.215 → 35.838 | 0.0537 → 0.0495 | 0 → 0 | toronto-weight |
| 16-2 | 3.38 / 116 | — | — | 72.662 → 62.395 | 0.4936 → 0.4702 | 6 → 6 | Web |
| 19 | 4.00 / 120 | — | — | 71.114 → 68.136 | 0.4298 → 0.4969 | 5 → 5 | Web |
| 22-1 | 4.00 / 30 | — | — | 62.539 → 61.550 | 0.4430 → 0.4632 | 19 → 19 | Web |
| 22-2 | 3.65 / 33.5 | — | — | 61.182 → 58.354 | 0.4348 → 0.4596 | 11 → 11 | Web |
| 23 | 3.68 / 150 | — | — | 79.587 → 83.384 | 0.4715 → 0.5369 | 7 → 4 | Web |
| 28-1 | 3.51 / 144 | 3.51 / 144 | 3.51 / 144 | 31.988 → 31.940 | 0.0321 → 0.0350 | 0 → 0 | spicer-semester |
| 28-2 | 2.55 / 151 | 2.56 / 151 | 2.55 / 151 | 39.777 → 45.533 | 0.0574 → 0.0877 | 0 → 0 | spicer-semester |

## Inputs and controls

The comparison uses the [recorded B run](gpa-context-benchmark-2026-12-24.md)
and one new live run of the same 19 cases. B already gives the reader
reviewed institution, country, program and study years where supported.
For C, the [assembler](../../scripts/gpa/prepare-diploma.mjs) appended one
image page to 17 of those PDFs. It never reads an applicant packet, a
reference GPA or an evaluation report. The runner sends one assembled file per case.
The [award register](../../benchmarks/gpa/diploma/certificates.json) records
which applicant page supplied each reviewed image. Fourteen extracts use a
diploma and three use a corresponding translation. The latter are
`06-1`, `09` and `12`, including the Glasgow degree parchment translation.

The image strips retain only selected academic wording, such as awarding
authority, institution, degree, program and relevant qualification statements.
Names of students, photographs, dates of birth, serial numbers, signatures
and verification codes were excluded. No grade conversions or target
values were added. The results apply to redacted excerpts appended to
a single program. They do not test a full certificate or the website's
handling of two separate uploads. Keep the files internal because combinations
of academic facts can identify individuals.

Two cases had no applicable diploma. `01` has a statement of study.
The matriculation certificate in `13` is for an earlier secondary award,
outside its university program. These two C files are byte-identical to
B and were independently rerun. They contribute to the 19-case operational
numbers only. The 17 eligible pairs measure the observed change on
inputs that actually gained a certificate.

The original pages rendered identically at 120 dpi. Checks covered\nSHA-256 digests, all 171 existing B image and drawing
streams across the 34 original pages, the exact 17 embedded JPEGs, visual
review of the added pages, absence of hidden text, annotations and
attachments, and the 4 MiB upload cap. The assembled set totals 51 pages.
The reviewed JPEGs and manifests are portable. The combined PDFs can be
[regenerated offline](../../benchmarks/gpa/README.md).

## Scoring and costs

Both runs enabled the knowledge base and web research, with a maximum of
three Responses requests and 240 seconds per file. All ten tracked runtime
source hashes matched. C ran on `05f3d81` with the benchmark input selector
extended to read the assembled files. Both groups used the
same generic PDF filename. There were no manual corrections, extra scoring
hints or changes to the AET grade scale.

The primary reference has 17 reported and two derived GPAs. Count every
case in its group, including those with no estimate. Exact means that GPA
matches to two decimal places. The joint metric also requires GPA credits
within 0.000001. Automatic estimates may carry review flags. No full
course-level labels are available. Latency measures processing per case,
excluding worker queue, HTTP upload to the website and browser rendering.

The [offline scorer](../../scripts/gpa/score.mjs) uses standard
[Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol/) and
[Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra/) input,
cache read, cache write and output rates, plus
[$0.01](https://developers.openai.com/api/docs/pricing/) per hosted
[search action](https://developers.openai.com/api/docs/guides/tools-web-search/).
These USD estimates exclude hosting, taxes and account adjustments.
Reproduce the comparison from the local metrics with

```sh
node scripts/gpa/score.mjs academic-20261224 diploma-20261224
```
