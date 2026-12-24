# Single-program calculation

From the aet-website-2026 root, run the following command with a de-identified input. The evaluator reads stdin and emits JSON without uploading or storing files.

```sh
pnpm exec tsx scripts/gpa/evaluate.ts < .local/review.json
```

## Input

Use one object per program. Keep the cited ledger alongside the output. Row numbers start at one.

- `program` is a non-identifying label. `unit` is `us_semester_credit` or `carnegie_unit`. Set `complete` to false for unresolved scope or missing attempts.
- Each credit rule has a unique `id`, original `unit`, positive `from` and `to`, and a `source` identifying the evidence for this conversion. Multiply units by to / from. Use an identity rule only when justified. Omit `roundTo` unless required. Allowed string increments are `1`, `0.5`, `0.25`, `0.1` and `0.01`. Rounding is nearest per course with halves up.
- Optional `gradeKey` takes a source and non-overlapping inclusive numeric bands for this program. Use the same numeric scale throughout. Accepted forms include `80–89 = B` and `B 80–89`. For a documented one-off conversion such as a local symbol, give the course a `conversion` object with `letter` and `source`. Contradictory or out-of-band grades require review. Do not invent bands from the synthetic example.
- Each course needs `name`, `source`, `units` (number), `rule` (rule ID) and `grade` (original string). Use null for missing units, rule or grade. Mark unsupported weights, ambiguous grades or scope decisions with `review: true`. A justified `excludeReason` keeps a row visible outside both totals. Reserve this for verified exclusions. Keep passes and credit-only transfers in the ledger.
- Assign the same `repeatGroup` string only to confirmed attempts of the same course. A tie at different weights or an ungraded group requires a separate policy decision.
- Only when reproducing a known historical scale, include `historicalScale` with `source` and a `points` object keyed by the affected AET letters. Run the current scale separately. The website never accepts this override.

## Synthetic example

```json
{
  "program": "Example program",
  "unit": "us_semester_credit",
  "complete": true,
  "creditRules": [
    {"id":"local","unit":"local credit","from":2,"to":1,"source":"Example approved comparison, section 2"}
  ],
  "gradeKey": {"source":"Example transcript, p. 2","bands":["90-100 = A","80-89 = B","0-79 = F"]},
  "courses": [
    {"name":"Methods","source":"p. 1 r. 1","units":6,"rule":"local","grade":"65","repeatGroup":"M"},
    {"name":"Methods","source":"p. 1 r. 2","units":6,"rule":"local","grade":"85","repeatGroup":"M"},
    {"name":"Practicum","source":"p. 1 r. 3","units":2,"rule":"local","grade":"P"}
  ]
}
```

Expect seven converted credits, six GPA credits, nine quality points and 1.50 across all attempts. The separate highest-grade result has three GPA credits and 3.00. Exits are 0 for a result, 1 for invalid input and 2 for an unresolved calculation, no GPA credits or an ambiguous alternative. Inspect `issues`, `repeatIssue`, and `omittedRows`. A null GPA differs from a valid zero.
