# AET GPA review, December 24, 2026

The [project skill](../../.agents/skills/aet-gpa-review/SKILL.md) distills
decisions from 15 AICE sample threads and two archived variants. Several
threads share earlier messages. A repeated draft does not establish a rule.
The notes below identify regression risks. The evaluator has no sample IDs,
expected totals, student details or fixed institution policies.

| Discussion | Decision to check |
| --- | --- |
| 01 | Convert each course before summing when rounding is specified. Identical two-decimal GPAs can conceal different credit totals. |
| 03, 10 | Check the actual curriculum and activity types. Do not force a target workload from a program's duration or enrollment minimum. |
| 06, 11, 22, 28 | Separate preparatory, secondary and degree work. A second transcript copy differs from a second attempt. Keep verified repeats in the primary calculation. |
| 09, 14, 27 | Keep hours, weeks and credits separate. Missing weights and contradictory records can prevent a defensible result. |
| 12, 13, 23 | Check the grade conversion authority, program years and annual versus semester weights. A draft can differ from the signed-off reference. |
| 16 | Distinguish credit-only work, graded transfers, clinical rotations and in-progress entries. Reproduce a historical scale separately. |
| 19 | Do not extend the highest printed band to a higher score. |

## Verification

- The skill validator passed. Its synthetic stdin example gave 1.50 over six
  GPA credits and 3.00 over three after retaining the highest confirmed attempt.
- A live, synthetic three-row PDF through the server extractor used one
  GPT-6.1 Sol call. Scores 93 and 82 mapped to A and B. A one-credit Pass
  raised the total to six while five credits counted toward the 3.60 GPA.
- The offline evaluator reproduced the 19 existing grade-subtotal controls,
  including the documented historical scale for one program. These controls
  exercise arithmetic only. No private conversations are model inputs.
- The [original benchmark](gpa-benchmark-2026-12-23.md) remains the baseline.
  A new extraction run and independent unseen cases are needed to measure
  accuracy after these changes.

Run `pnpm exec vitest run tests/gpa-*.test.ts benchmarks/gpa/benchmark.test.ts`
and `pnpm typecheck` from the project root. The tests do not call the model.
