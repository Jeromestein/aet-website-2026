# CRM Payment Production verification

Both main remotes received the Payment implementation `7aff124` and
[Preview acceptance](crm-payment-preview-2026-12-21.md) commit `b269f73`.
[Vercel Production](https://vercel.com/meiyutechs-projects/aet-website-2026/DrnkggDGqcvDDAfng2SfZZPexup1)
reached Ready on the matching SHA and served the public domain before the database grants were applied.

## Supabase

- `enable_scoped_crm_payment_views` installed the five private views and
  [feature grants](../crm-payment-access.md) together. The runtime can update
  only `due_amount`, `paid_at`, `payment_status` and `updated_at` on the cases view.
  Direct legacy order updates and direct audit writes remain denied.
- With no staff or order context, the views returned no members, orders or
  events. The client, Preview and separate CRM roles have no schema usage.
  The four backing tables retain RLS.
- `retire_explicit_legacy_payment_rpc_grants` revoked the runtime's execution
  rights on the five superseded Payment routines after the new read path was
  verified. The routines remain installed. The four history readers and
  application Status function retained their grants. Rolling back to an older
  backend that calls these routines requires restoring the old grants.

## Read-only acceptance

The signed-in CRM showed eligible payment controls on an expired formal
application and locked the date and amount on a paid one. Production request
logs showed HTTP 200 for history details and manual payment history before
and after the old grants were retired. Unauthenticated requests to all three
edit endpoints and the payment history endpoint returned HTTP 401.

The formal Payment audit count stayed at zero. No customer record was saved,
no notice was sent and no provider operation was requested. The seven Preview
events remained isolated. Production write and delivery scenarios remain open.
