# CRM payment links on Preview

December 30, 2026 · [CRM Test](https://aet-main-preview-meiyutechs-projects.vercel.app/admin/CRM?source=preview)
· [Vercel deployment](https://vercel.com/meiyutechs-projects/aet-website-2026/DKE4YSJCAiktKQkdC5WyeCFz7Ewt)
· Source `bb25bba`

The deployment used a clean archive of the commit and the dedicated Preview
alias. Only the Preview portion of the [database setup](../../scripts/database/crm-payment-links.sql)
was applied. Both payments used Stripe Checkout in sandbox mode.

| Check | CRM menu | Application → Payment |
| --- | --- | --- |
| Office and merchant | Boston · BOS | Miami · Main |
| Service + processing fee | $10.00 + $0.61 | $110.00 + $3.59 |
| Stripe amount received | $10.61 | $113.59 |
| Signed POST on Vercel (UTC) | `/api/stripe/webhook/bos` · 18:24:46 · 200 | `/api/pre-evaluation/stripe-webhook` · 18:26:36 · 200 |
| Payment recorded in Preview | One standalone receipt in `aet_preview_links.requests` | One paid Stripe row in `aet_preview_shared.aet_payments` |
| Customer return | Payment received | [Application status](https://aet-main-preview-meiyutechs-projects.vercel.app/status?source=preview&applicationId=96a05f13-4903-40f8-b109-3230d7ca4e71) showed Paid |
| Reopening the original link | Payment received | Link unavailable |

Both endpoints rejected unsigned test requests with HTTP 400. Each Checkout
Session was complete and paid. Both PaymentIntents succeeded and matched the
stored merchant, reference and USD total. The main account reported zero
pending webhooks for its completed event. The BOS test key could not list
events (403). The signed POST, stored receipt and Stripe transaction agreed.

The Miami application stayed Submitted. CRM showed Paid, locked the $110.00
amount and displayed $113.59 in Payment Activity without manual verification
or a webhook replay. Neither reopened link offered another payment.

This run did not cover link expiry, concurrent opens before payment,
historical checkout or Production.
