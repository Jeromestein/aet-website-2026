# AET credit comparisons for a single program

The [server catalog](../lib/gpa/credit-knowledge.ts) contains scoped estimates.
The source register below records where an evaluator can verify each decision.
AET's use of a comparison in a report establishes a precedent for that scope.
It does not establish an institution's official US equivalence or a country
default. Keep all resulting estimates editable and flagged for review.

## Evidence and scope

The register uses the December 2026 AICE project discussions and the corresponding
final Phase II evaluation PDFs. Page numbers refer to the reports. Reviewers
should check the named program, period, source unit and applicable curriculum
before reusing a decision. The recorded years bound this pilot's use of the
evidence. They are not official policy start or expiry dates.

| Catalog entry | Scope and source decision | Original units and comparison |
| --- | --- | --- |
| `ucan-earth-sciences` | Catholic University of Angola, Earth Sciences and Georesources, 2022–24. Sample 01, Dec 18 review and report p. 2, sections 2–3. The discussion identifies the IRMAT course plan pp. 4–6. | Convert plan units by 16/40, then round **each course** to the nearest quarter. The earlier 15/40 draft was superseded. Use documented titles for blank weights. |
| `matamoros-mechatronics` | Instituto Tecnológico de Matamoros, Mechatronics Engineering, 2014–18. Sample 03, Dec 18 decision and report p. 3, sections 2–3. | Two Mexican credits per US semester credit. Keep AC outside the GPA. Do not assign specialization weights to unreadable rows. |
| `matamoros-industrial` | Same institute, Industrial Management master's, 2019–21. Sample 03, Dec 18 owner decision and report pp. 4–5. | The owner selected the same 2:1 comparison for the master's. AC on a thesis contributes credits only. The earlier workload proposal was superseded. |
| `havana-medicine` | University of Medical Sciences of Havana, medicine, 2015–21. Sample 10, Dec 18 owner decision and report pp. 2–4. | With no printed weights, apply the documented course categories. Selected biomedical courses receive 4, listed academic courses 3, PE and defense 1, the specialty internship 12 and the state exam 0. Other courses require review. |
| `glasgow-scqf` | University of Glasgow, 2012–16. Sample 12, Dec 12 review and report pp. 2–3, sections 2–3. | Four SCQF credits per US semester credit. Use the local column once. Apply the report's Schedule A crosswalk including E1–E3 as D. The discussion's D+ proposal required confirmation and differs from the final table. |
| `yangon-political-science` | University of Yangon, undergraduate Political Science, 2017–19. Sample 13, Dec 12 proposal and report pp. 3–4, sections 2–3. | The report adopted 0.75 US semester credits per unit. Use the institution's five-point grade classifications within this scope only. |
| `toronto-weight` | University of Toronto undergraduate course weights, 2011–14. Sample 16, Dec 18 review and report p. 3, sections 2–3. | One course weight equals six US semester credits. Preserve letters. Count explicitly ungraded transfer or advanced standing in total credits only. The historical A+ value is not a website override. |
| `spicer-semester` | Spicer Memorial College, undergraduate semester hours, 1988–94. Sample 28, Dec 18 archived review and both reports p. 3, section 2. | The transcript's own lecture/lab definition supports 1:1. Count all graded attempts. Do not collapse repeats by title. |

For grade crosswalks, prefer explicit transcript evidence. Only apply a matching
AET comparison to unresolved marks when no printed key is present. This is a
separate decision from the credit ratio. An exact GPA match cannot independently
validate either decision.

## Course weights checked on December 24, 2026

- The [IRMAT plan, pp. 4–6](https://www.irmat-ucan.com/cursos/c.terras.pdf#page=4)
  lists first- and second-year local credits in the CRED column. Mineralogy,
  hydrogeology and Ethics II carry seven each. Stratigraphic
  geology carries six. Leave an unqualified stratigraphy title unresolved.
  The institutional table supplies local units. The 16/40 factor and rounding
  come from the AET comparison.
- The Mexican education authority's [IMCT-2010-229 plan, effective August 2010](https://pabellon.tecnm.mx/ciees/archivos/EXPEDIENTE0/1OFICIOREGISTRO/OficiodeRegistro.pdf#page=3)
  lists 44 common courses worth 210 credits on PDF pages 3–4, plus social
  service, the professional residency and complementary activities. The
  specialization has a 25-credit aggregate. Do not divide it among courses.
  The [Matamoros curriculum map](https://dev.matamoros.tecnm.mx/tecnm_itm/sitio/drive/oferta_Academica/Reticula-de-Ingenieria-Mecatronica-Automatizacion-y-Robotica-Industrial.pdf)
  corroborates the base plan identifier. Its later specialization does not
  establish weights for the earlier cohort.
- The Havana comparison above accepts the verified abbreviated names for
  introductory medicine, research methods and statistics, and the vertical
  internship. These aliases retain the AET categories from report pp. 2–4.

Normalize accents, spacing and punctuation before exact comparisons. Accept
only named institution variants and level-appropriate degree prefixes.
Keep additional subjects, campus names and specialization qualifiers in
the comparison. Do not infer a program from a list of courses.

Apply a named plan weight only when the original cell is empty. Preserve
printed values including zero. Invalid nonempty cells require correction.
When all projected weights are available and disagree with a printed
attempted total, withhold the fills and keep the file incomplete. A
`:plan` suffix on the credit basis distinguishes an inferred weight from
a converted printed value. Keep both kinds flagged for review.

## Transfer, clinical and hour evidence checked December 24, 2026

- **Transfer credit.** A blank grade with a positive weight and a row-level
  transfer or advanced-standing label can carry T. An ordinary grade or a
  failed attempt takes precedence. A course name containing “transfer” is
  insufficient. See [the Toronto record, pp. 1–2](../benchmarks/gpa/academic/transcripts/16-1.pdf)
  and AET report 16, p. 3. T contributes to total credits only. The website
  retains the current AET A+ value, including when the report used 4.00.
- **`sgu-medicine`.** For medical studies in Grenada in the 2014–18
  comparison window, require the school, degree and the clause about
  doubled core rotations on the [transcript key, p. 3](../benchmarks/gpa/academic/transcripts/16-2.pdf#page=3).
  Compare with AET report 16, pp. 4–5. Divide recognized core weights by
  two. Leave other printed units alone. Preserve each explicitly pending
  IP or NG entry for editing and exclude it from both totals until a final
  grade is provided. This decision cannot fill a blank or establish that
  an unfinished rotation was completed. Check the final medical transcript.
- **`printed-hours`.** Only an explicit equality to one US semester
  credit on an hours-only record supports a document-specific rate.
  A row may combine separately identified theory and clinical hours if
  both have unique rates. Never combine a total with its components.
  Ranges, weeks, unconfirmed ratios and duplicate kinds stay unresolved.
  Course hours stay attached to the attempt through review.
- **`civil-law-hours`.** The [Russian law annex, pp. 1–2](../benchmarks/gpa/academic/transcripts/09.pdf)
  gives a discipline subtotal and an academic-hours heading. The
  [historical Ministry order 1367, p. 6](https://www.mos.ru/upload/documents/oiv/pr_mo_1367_19_12_2013_r15.pdf#page=6)
  describes 36 academic hours per Russian unit under federal standards.
  It does not determine the US ratio or establish the applicable cohort.
  AET report 09, pp. 3–4 supplies the provisional comparison of 72 hours
  per US semester credit, the local mark crosswalk, and per-course rounding
  to .00, .25, .33, .50, .66, .75 or the next integer. Require the exact named
  institution, country, undergraduate Civil Law program, undated annex,
  academic-hour heading and full reconciliation of the printed subtotal.
  Use the sum of extracted hours for this check, never a stored target.
  Confirm the year and authenticity before formal use. Leave internships,
  examinations, papers and the thesis for an evaluator.

## Separate credit evidence from GPA weights

Only native US semester credits, native Carnegie units or supported local
comparisons populate the corresponding US fields automatically. A conflicting
column, foreign semester system, ECTS, unspecified unit or local weight needs
evidence for US equivalence. The secondary workflow cannot use the printed
semester-hour rule. Users can correct converted values manually.

The public calculator tries one complete set of weights at a time, in order.

1. US semester credits or secondary Carnegie units within a single level.
2. Original credits or course weights as printed, using one unit.
3. A single consistent kind of printed instructional hour across courses.

The calculator never fills an isolated gap with a different unit. Users can
explicitly give each graded course equal weight. This option skips zero-credit
and excluded coursework, P, CR and T, and includes failures at zero points.
An unknown pass weight withholds the overall total without changing the graded
denominator. Missing grades, unresolved equivalents and incomplete rosters
still require review. The public lookup only seeks grading scales. A citation
does not establish applicability to the program or year.

## Grading tables for user confirmation

The [grading table catalog](../lib/gpa/grade-scales.ts) supplies comparisons
for the unofficial calculator. A printed key or an existing AET program
decision takes priority. For other records, use one compatible table for the
school, level and grading system. Where a school rule is unavailable, identify
the wider comparison by name. The displayed year comes from the record.
Users must check applicability to their cohort and program.

| Scope | Evidence reviewed December 24, 2026 |
| --- | --- |
| China, higher education | [Scholaro, Five-Scale](https://www.scholaro.com/db/Countries/China/Grading-System) supplies the numeric and descriptive comparison. The [Zhejiang University of Technology guide](https://www.jwc.zjut.edu.cn/_upload/article/files/1d/35/995e874f44fb956b7d244cae1e7b/be05668a-5e47-41cd-8491-20d2a7a8b0d7.pdf#page=25) illustrates short descriptors. Keep a pass-only mark distinct from the lowest passing category of a five-level system. |
| Italy, exams out of 30 | [Sapienza exam rules](https://www.uniroma1.it/en/content/examinations-qualifying-examinations-internships-other-educational-activities) explain the denominator and honours. [Scholaro, University Level](https://www.scholaro.com/db/Countries/Italy/Grading-System) supplies the US comparison. Do not use it for degree awards out of 110. |
| France, Germany and Japan, higher education | Use the respective Scholaro entries for [Francophone marks out of 20](https://www.scholaro.com/db/Countries/France/Grading-System), [German tertiary grades with 1 at the top](https://www.scholaro.com/db/Countries/Germany/Grading-System) and [Japanese percentages and descriptors](https://www.scholaro.com/db/Countries/Japan/Grading-System). |
| Québec, undergraduate and college records | [Scholaro, Québec](https://www.scholaro.com/db/Countries/Canada-Quebec/Grading-System) lists different McGill University and College/CEGEP tables. Exclude McGill law and medicine from the undergraduate suggestion. [Vanier's assessment policy](https://www.vaniercollege.qc.ca/bylaws-policies/ipesa), section 14.1.3, supports the pass threshold only. |
| Québec, secondary school | [NCAA international guide, Québec, p. 166](https://www.csus.edu/compliance/_internal/_documents/international_guide-3.pdf#page=166) gives a Secondary 3–5 comparison for eligibility. Other institutions such as [Texas State](https://www.admissions.txst.edu/future-students/international/secondary-credentials/list-by-country/canada.html) use different thresholds. Require confirmation. |

An unknown denominator can trigger a percentage question when multiple
distinct marks support that interpretation in a covered system. The maximum
observed grade never sets the denominator. A public lookup can also supply a
table if its URL appears in search results. Reject conflicting equivalents,
overlapping bands and guesses outside published ranges. Preserve missing
marks. The [worksheet and benchmark](../lib/gpa/grade-choice.ts) share the
same fill operation. It leaves the original evidence and manual edits intact.
No grade comparison establishes a US credit conversion.

## Decisions that still require an evaluator

These notes preserve conflicts and exceptions without activating them on uploads.

| Evidence | Reason to keep manual |
| --- | --- |
| Sample 06, Dec 12 draft and report pp. 3–5 | Separate the bridge year, undergraduate work, doctoral coursework and thesis. The report's Chinese course category weights do not reconcile with its stated counts. Do not add an estimated thesis or assume equal weights. |
| Sample 11, Dec 12 draft and report pp. 2, 5 | Separate secondary Carnegie units and lower-division CEGEP work. The 1.5 comparison was subject to selected course adjustments and a program cap. A blanket multiplier would misstate both attempts and weights. |
| Sample 14, Dec 12 draft and report p. 3 | The draft withheld individual weights. Later discipline and stage allocations are case-specific. No standard distribution across examinations is established. |
| Sample 19, Dec 12 discussion and report p. 3 | Documented semester credits were used 1:1. The report extended a truncated grading band. The pilot does not extend a printed band. |
| Sample 22, Dec 12 draft and report p. 3 | Secondary nursing, later postsecondary work and midwifery need separate scopes. Theory and practice use ranges of 15–16 and 45–60 contact hours per semester credit. Never copy one board result into every course. |
| Sample 23, Dec 12 draft and report p. 3 | Competing annual-exam weights and a later evaluator-assigned thesis need evidence for the specific legacy program. Do not create a thesis from the degree title. |
| Sample 27, Dec 12 discussion and report | No reusable course-weight conversion was confirmed. |

## Lookup and maintenance

1. The file reader extracts the institution as printed, program where available,
   curriculum year, level and column type. Program text stays out of public
   searches. Never derive a school from a course combination, an input file
   name, a sample ID, a digest or expected totals.
2. Require a unique normalized institution and matching scope. A conflicting
   country, year, column or level blocks the rule. Program-specific entries
   also require the printed program. Glasgow accepts an undated record only
   with the named university, local and ECTS columns and subdivided Schedule A
   marks. The undated civil-law comparison requires the additional hour
   evidence above. Inspect these highlighted estimates before relying on them.
3. Reconcile totals on raw units. Reapply the rule to the original reading after
   each accepted repair. Never convert an already converted value. A matching
   rule takes precedence over web research. Unresolved rows remain editable.
   Without a match the pilot can look up unresolved grading rules.
4. Add new rules with a source section and decision date, explicit scope,
   supported units and both match and rejection tests. Update the three
   localized rule descriptions. Keep personal records, full dialogues,
   historical answers and private file paths outside the runtime catalog.
5. Run the [GPA checks and benchmark](../benchmarks/gpa/README.md). Treat results
   on the cases used to establish rules as regression checks. Validate on
   separate unseen programs before broadening a rule.
