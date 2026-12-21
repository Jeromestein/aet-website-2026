# CRM Payment Preview verification

The [Preview deployment](https://vercel.com/meiyutechs-projects/aet-website-2026/GPDV86sp9K6aa5gzRYqxfjrJ7yEu)
used the clean source archive of local commit `7aff124`. Only this deployment enabled
`CRM_PAYMENT_PREVIEW=true`. [CRM Test](https://aet-main-preview-meiyutechs-projects.vercel.app/admin/CRM?source=preview)
used the existing staff sign-in and two synthetic legacy records in `aet_preview_payment`.

| Case | Observed behavior after reload |
| --- | --- |
| Payment Test Boston | The fee moved from $100 to $0, then to N/A and $95.50. The first two notices were skipped. Resend accepted the last one at its test address. The Zelle receipt kept the preset Dec 20, 15:27 PST timestamp and the original reference. The paid amount and time were locked. |
| Payment Test Miami | Recording PayPal on an expired $155.50 order set Paid At to confirmation time. Recording a refund cleared the fee and kept the original timestamp and reference. A second tab with the old snapshot was refused. The drawer showed one receipt and one refund. |

The audit held five Boston changes and two Miami changes. Each version matched
the next entry's starting version, and each final version matched its order.
Both applications stayed Submitted. The existing current Stripe test orders
retained their provider-controlled status and timestamp. No charge, provider
refund, webhook replay or email to an applicant or office was performed.

All three write endpoints and the manual history endpoint returned 401 without
a staff session. The Preview role had four writable case columns, no direct
fixture or audit table grants, and no legacy Production order update or audit
insert privilege. RLS denies direct access to both test tables. Access uses the
private views. The database changes were limited to the new Preview schema.

The isolated regression suite passed 1,182 tests. The 17 tests requiring an
offline full Preview snapshot were skipped. Production activation and checks
against the old CRM and customer Status remain pending.
