-- Owner rollback for the private Payment views. Keeps data and history readers intact.
BEGIN;
REVOKE ALL ON aet_payment.member, aet_payment.cases, aet_payment.entries,
  aet_payment.notices, aet_payment.events FROM aet_runtime;
REVOKE ALL ON SCHEMA aet_payment FROM aet_runtime;
COMMIT;
