# Boston and Miami formal payment verification

December 21, 2026 · [Main Preview](https://aet-main-preview-meiyutechs-projects.vercel.app/application?service=evaluation)
· [Vercel deployment](https://vercel.com/meiyutechs-projects/aet-website-2026/6GioMqnDbUX6vsVBtKTmPDof1pMV)

The deployment used a source snapshot from local main `86134b2` with the
uncommitted Stripe changes. The archive excluded environment files.
Only the dedicated Preview alias was assigned. BOS Test was enabled after the
route became available. BOS Live stayed disabled.

| Check | Boston | Miami |
| --- | --- | --- |
| Synthetic application | [cf6070ab-e0a7-4c1e-adc0-4bd419d09730](https://aet-main-preview-meiyutechs-projects.vercel.app/status?source=preview&applicationId=cf6070ab-e0a7-4c1e-adc0-4bd419d09730) | [4467d6b8-1c57-4d78-bf72-96e31ab11b0a](https://aet-main-preview-meiyutechs-projects.vercel.app/status?source=preview&applicationId=4467d6b8-1c57-4d78-bf72-96e31ab11b0a) |
| Merchant verified with the account's test key | Boston / NYC | Main |
| Stripe completed event | `evt_1UpEp7JtYp4efrAsu37B8JPo` | `evt_1UpEpbJMcR2XIhynRmspdgel` |
| Signed POST observed on Vercel | `/api/stripe/webhook/bos` · 200 | `/api/pre-evaluation/stripe-webhook` · 200 |
| Payment recorded (PST) | 14:12:55 | 14:13:25 |
| Customer Status and CRM Test | Paid | Paid |

Both synthetic intakes used Document by Document and PDF delivery. Each
Checkout included USD 110.00 in service fees and USD 3.59 in processing fees.
The customer payment button reused the existing session in each case.
Both Stripe-hosted pages displayed sandbox mode. Each merchant had exactly one
session for its assigned application and a successful USD 113.59 test payment.
Both return links opened the matching application on the Preview host.

Both endpoints rejected unsigned requests with HTTP 400 before testing.
[CRM Test](https://aet-main-preview-meiyutechs-projects.vercel.app/admin/CRM?source=preview)
showed both rows Pending before payment. Boston changed to Paid while Miami
remained Pending, then Miami changed to Paid. Both Payment Activity panels
showed USD 113.59 and a payment timestamp. Both applications stayed Submitted
and both customer records disabled further payment. No payment verification
action, manual reconciliation, database update or webhook replay was needed.

This check covered test payments only. Live acceptance, refunds and report
fulfillment were outside this run.
