-- Apply after crm-payment-access.sql. No grants on the underlying tables.
BEGIN;
GRANT UPDATE (due_amount, updated_at) ON aet_payment.cases TO aet_runtime;
GRANT SELECT, UPDATE (changes) ON aet_payment.notices TO aet_runtime;
COMMIT;
