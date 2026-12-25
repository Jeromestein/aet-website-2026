# GPA Calculator decisions, December 24, 2026

The free calculator should help someone with one academic program answer two
questions. What is my estimated GPA, and what information would make that
estimate more reliable? A formal US credit evaluation remains a separate
service. The pilot runs locally and in configured Preview environments.

## Why we simplified the calculator

A long review can compare several catalogs, resolve an ambiguous program and
ask for missing evidence. A short upload cannot always establish those facts.
In the [early research trial](gpa-research-benchmark-2026-12-24.md), 43 searches
added one estimate and no exact matches. The [AICE review notes](gpa-review-2026-12-24.md)
helped identify which judgments could be reused for specific programs.

- Keep the serverless request bounded. Read the transcript once, then use
  at most one more request to review the file or research missing grade
  equivalents. Only filtered academic context goes to public search.
- Apply the [local catalog](../gpa-credit-knowledge.md) within its documented
  scope. Preserve original marks and course weights. Use the country, school,
  region, level and scale to suggest a grading table. Show its source.
  One confirmation fills eligible blanks. Undo preserves manual changes.
- Estimate GPA using one consistent set of weights. Prefer verified US
  credits or Carnegie units, then original credits, then comparable hours.
  A common conversion factor cancels in a weighted average. Per-course
  rounding and different conversion factors can still change the result.
  Keep equal weights optional and label the result as an estimate.
- Preserve failures, repeats and transfer distinctions. Never spread an
  overall exam mark across courses or infer missing grades. Keep the
  [current AET and historical report comparisons](gpa-audit-benchmark-2026-12-24.md)
  separate. Check grade subtotals and quality points as well as GPA.

## What the 19 programs showed

Use [group B](gpa-context-benchmark-2026-12-24.md) for regression testing.
Its redacted transcripts retain the school, country, program and study years.
[Group C](gpa-diploma-benchmark-2026-12-24.md) added diploma excerpts for
17 eligible programs. It returned one fewer GPA and one more exact match on
those 17. Keep diplomas optional when the award or level is unclear. A
detailed transcript or grading key is more useful for missing marks.

The [weighting change](gpa-simple-benchmark-2026-12-24.md) landed in
`ad615a0`. The [grading table comparison](gpa-scale-benchmark-2026-12-24.md)
and batch confirmation landed in `f5f1df0`. These were the final results on
the current AET scale, with exact agreement measured to two decimals.

| Scenario | GPAs returned | Exact among returned | Within 0.10 of reference |
| --- | ---: | ---: | ---: |
| Previous automatic | 11/19 | 10/11 | 11/19 |
| New automatic | 10/19 | 10/10 | 10/19 |
| Accept suggested scales | 12/19 | 11/12 | 12/19 |
| Also opt into equal weights when needed | 16/19 | 11/16 | 13/19 |

The two choices were simulated on the same readings. Five suggestions filled
109 grade equivalents. Sample 19 moved from automatic to confirmation.
Sample 11-1 accounts for the net gain in coverage. The additional exact
match came from a different reading of 16-2, which used no new grading table.
Equal weighting added four estimates and no exact matches. Its largest
error was 0.43 on 11-2.

Mean processing time fell from 32.94 to 31.17 seconds per file. Median time
was nearly unchanged. Estimated API cost fell from $1.061 to $0.668 for 19
files as searches fell from five to one. These figures exclude human review.
The same programs informed our rules. Unseen schools and verified course
rows are still needed to measure generalization and extraction accuracy.

## Where users got stuck

We checked the Chinese worksheet with three redacted PDFs on localhost.
The last column records ideas from the discussion that remain unimplemented.

| Sample | What happened | Possible improvement |
| --- | --- | --- |
| 11-1 | The page asked users to complete 27 courses. One confirmation of the percentage scale gave 3.31 over 80 original units. The reference was 3.33. | Lead with the single confirmation. Count only the fields that still need manual input. |
| 23 | All 18 grades converted. Missing weights still blocked GPA. Choosing equal weights gave 3.56 against 3.68. | Make the choice between entering credits and using equal weights easier to find. Keep the limitation visible. |
| 22-2 | A mixed-hours warning appeared first. After switching to equal weights, all three original marks were still missing. The field shortcut focused the first blank grade. | Identify missing marks first and say which courses need them. Changing weights cannot recover grades. |

## Verification and open questions

The desktop and mobile checks covered confirmation, edits, undo and missing
fields. All 246 GPA tests, the type check and the English, Chinese and Spanish
message checks passed. No production release was made.

When revisiting the missing-GPA messages, replay the three cases above.
The [project checklist](../migration-checklist.md) also tracks the intermittent
one-credit A/B difference in 16-2 and the evidence needed for 11-1.
