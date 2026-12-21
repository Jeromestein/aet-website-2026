-- Apply after crm-payment-access.sql and the history timing reader.
GRANT UPDATE (paid_at, updated_at) ON aet_payment.cases TO aet_runtime;
