# Pre-evaluation on main Preview, December 22, 2026

The [Preview deployment](https://vercel.com/meiyutechs-projects/aet-website-2026/DeXChF6oNmb64wsureVhXLjXnF76)
used an archive of commit `9cf87d9`. Only the existing
[main Preview alias](https://aet-main-preview-meiyutechs-projects.vercel.app/zh/application?service=pre-evaluation)
was reassigned. Production and live payments were outside this check.

## Method

Two separate applications used synthetic contact details and one redacted PDF
each. The deployed application API and upload client handled intake. The
in-app browser covered Chinese Status, Stripe Sandbox checkout, the return to
Status and reopening each original status link. Form entry was outside this run.

The submitted education fields included school, country, attendance months and
the generic level “Bachelor's degree”. The reference evaluations were kept out
of the AI inputs. The downloaded files and AI input hashes matched the redacted
copies. Both jobs used `gpt-6.1-sol` with `preeval-direct-pages-v3`, returned
provider response IDs and completed on the first attempt. Elapsed times cover
job creation through completion.

| Sample | Pages | Elapsed | Customer result | Comparison with the AET sample evaluation |
| --- | ---: | ---: | --- | --- |
| 28-1 | 3 | 17 s | Bachelor of Business Administration with a Concentration in Accounting; Minor in Management | Correct field and minor. The reference identifies Accounting as a major. |
| 28-2 | 4 | 20 s | Bachelor of Education with a Concentration in Elementary Education | Same degree level and field. The original award was Bachelor of Elementary Education. |

## Recognition issue

Both AET reference reports describe four-year programs taught in English on
page 1. Their conclusions on page 4 explicitly compare the awards to degrees
from a U.S. institution without regional accreditation. Neither generated
title included that condition. Both explanations disclaimed recognition
verification. Both issue lists were empty and neither case entered staff review.
The comparison used the existing reports as references. This run did not
independently verify the institution's historical recognition.

## Payment and delivery

- Before payment, Status showed readiness and withheld the conclusion.
- Each order had one paid test Checkout for USD 19.00 plus USD 0.88. Stripe
  reported one completed event per order and zero pending webhooks.
- Both applications reached completed status with one released result each.
  Reopening Status showed the correct result, supporting explanation and file.
  The API no longer offered checkout.
- Resend reported all four emails delivered to the controlled recipient.
  Confirmation emails withheld the title. Result emails included it.
  Each email linked to its own Preview order.

These two successful cases leave early checkout, supplemental uploads,
inconclusive assessments and CRM requests to be exercised separately on Preview.
