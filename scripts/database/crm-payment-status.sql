-- Apply last. Manual settlements require the amount and timestamp column grants too.
BEGIN;
GRANT UPDATE (payment_status) ON aet_payment.cases TO aet_runtime;
GRANT SELECT ON aet_payment.events TO aet_runtime;
COMMIT;
