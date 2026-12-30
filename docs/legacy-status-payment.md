# Application payments on Status

## Eligibility and amounts

Current pre-evaluations and current and historical formal applications share
the Status payment panel.
The standalone [Payment page](../content/payment/README.md) shares the method
selector and Zelle guide. Its card form still accepts a customer-entered amount.
Status uses the application checkout and reads the saved fee and office on the
server. A change to either invalidates the previous transfer instructions.
Pre-evaluations keep their own settlement and result publication workflow.

Current formal applications retain their Stripe settlement and account routing.
Positive, confirmed fees on open applications qualify for Zelle when enabled.
The hosted six-table Preview uses a simulated recipient and hides the QR code.
[Local Status testing](development.md#local-status-testing) uses Stripe test
Checkout and a resettable Zelle simulation. The source records stay read-only.

For a historical formal ID, Status checks the saved handling office, submission
time, application status and positive `due_amount` in USD. The server locks and
rechecks the case before reserving payment. An ID in the current application
table takes precedence. The [48-hour window](payment-expiry.md) starts at
submission. Only submitted and processing cases are eligible.

- Pending cases support Zelle and Stripe. A failed card payment can retry
  Stripe. Manual Zelle confirmation follows the existing CRM eligibility rules.
- Stripe uses the current formal processing fee and a 31-minute session.
  A new session must fit the remaining window and meet the card minimum.
  See [Stripe Checkout session creation](https://docs.stripe.com/api/checkout/sessions/create).

## Current pre-evaluations

An eligible six-table order needs a completed assessment for the latest inputs
and no outstanding upload or review hold. Stripe uses the existing main
account and saved checkout total. A verified payment releases the result
automatically. Zelle uses the saved base amount without a card fee.

After **I sent the transfer**, the pending receipt blocks another checkout.
In **CRM → Payment**, office staff match the deposit, amount and memo before
selecting **Mark paid via Zelle** and confirming. This action requires the
customer report. **Dismiss report** reopens eligible payment options.
Confirmation runs the same publication checks as Stripe. If new material
arrived, release waits for the updated assessment. The result email follows
the existing publication workflow.

## Zelle on formal applications

Status shows the saved balance without a card fee. The selected Payment office
determines the bank and email in `content/payment/bank-details.json`. The six
instructions and bank directory link are available in English, Chinese and
Spanish. Only the Miami and California recipient has a verified QR code.
Use the displayed `AET-` memo to match the transfer without sharing the
private application link. The memo alone never proves receipt.

1. Opening the instructions does not reserve a transfer. If a Stripe Checkout
   is active, the customer can resume it or request a switch. The server must
   verify expiry before showing Zelle details. Completed payments reconcile
   through Stripe.
2. After sending through the bank, the customer selects **I sent the transfer**.
   A single pending receipt blocks repeat checkout. Status shows the memo,
   the pending confirmation and a refresh control. No report is released.
3. Authorized staff open **CRM → Payment**, check the deposit at the assigned
   office and match its amount and memo. Select **Payment Status → Mark as paid**.
   Reported transfers prefill **Zelle** in the staff notes. Staff can also record
   a verified transfer if the applicant forgot to report it and there is no
   active checkout. Enter the method and optional transaction ID for staff use.
4. Current orders store the reviewer on the receipt and queue the existing
   payment email. Historical orders update the legacy case and audit entry in
   one transaction, preserving any preset payment time. For a reported transfer
   the same transaction settles its receipt. **Dismiss report** records the
   reviewer and releases an incorrect report without recording money received.
   Verify the bank before dismissing. Eligibility still controls any retry.

## Owner release

1. Leave `STATUS_ZELLE_ENABLED=false` (current formal and pre-evaluation applications) and
   `STATUS_LEGACY_PAYMENTS=false` (both methods for historical applications)
   during initial rollout. Local and
   Preview cannot create live historical checkouts. Keep existing application
   release and database settings unchanged.
2. Confirm the Production application origin serves the new Status page.
   Verify both live merchant accounts, keys and independent signing secrets.
   The main account serves pre-evaluations and formal applications for Miami,
   Los Angeles and San Francisco through `/api/pre-evaluation/stripe-webhook`.
   Formal applications for Boston and New York use the Boston
   account through `/api/stripe/webhook/bos`. Both handlers need Checkout
   completion and expiry events, asynchronous success and failure events and
   `charge.refunded`. Verify access to retrieve the account, Checkout session,
   PaymentIntent and latest charge, and create and expire Checkout sessions.
3. Production migration `20261229170008` installed the
   [historical payment functions and index](../scripts/database/legacy-status-payment.sql).
   Verify the index is valid and the backend can execute both functions.
   Keep the schema outside the public API. The functions reject end-user JWT
   contexts. The backend needs no direct grants on legacy tables.
   Verify the [CRM payment grants](crm-payment-access.md) for staff. Refresh
   [the local Live reader](../scripts/database/crm-local-current.sql) to
   include current Zelle receipts in the restricted read-only projection.
4. Confirm the previous portal no longer offers parallel checkout for these
   IDs and reconcile any outstanding sessions. Ensure the previous Stripe
   consumer ignores events marked `source=legacy-formal-status`, including
   refunds. Confirm the Zelle recipient for every office before enabling.
5. Enable `STATUS_ZELLE_ENABLED=true` for current applications and
   `STATUS_LEGACY_PAYMENTS=true` for historical applications only in an
   authorized Production release.
   Verify a designated case for each merchant, including the amount, payment
   confirmation, cancellation, duplicate callback, refund and CRM record.
   Verify a separate Zelle case through staff confirmation. Any actual payment
   or refund needs owner authorization.

## Reconciliation and rollback

The historical receipt uses `aet.aet_payments.source = 'legacy-formal-status'`, a null
current application foreign key and `payer_snapshot.legacyId` for the historical
ID. Checkout and PaymentIntent carry `source`, `receipt` and `legacy_id`.
The signed webhook and customer refresh use provider data. A success URL
alone never marks a payment paid.

Verified card receipts update the matching historical payment status,
PaymentIntent reference and payment time. A staff preset time is preserved.
Partial refunds remain paid in the historical table and appear as partially
refunded on Status. A full refund marks the historical payment refunded.
Use Stripe for card refunds. A conflicting office, balance, previous payment
or application state leaves the receipt for manual review with the note
`Legacy payment requires office review`. Check those receipts before making
any further collection attempt. This path adds no automatic staff alert.

To pause these options, disable the corresponding flags. Keep the database functions, merchant
configuration and signed endpoints in place for callbacks and refunds. Reconcile
open payments before resuming the old portal or manual edits. Do not drop
receipts or clear the partial unique index during rollback.
