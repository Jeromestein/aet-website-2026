-- Apply as owner after installing CRM history with timing and the staff audit.
-- This operation only records a manual date on an existing legacy application.
BEGIN;
CREATE OR REPLACE FUNCTION aet_crm.change_paid_at(
  employee uuid, case_id uuid, expected_office text, expected_status text,
  expected_payment text, expected_updated timestamptz, previous_paid_at timestamptz,
  next_paid_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  member record;
  item record;
  saved record;
BEGIN
  SELECT email, offices, include_unassigned INTO member
    FROM aet_private.staff_accounts WHERE auth_user_id = employee AND active FOR SHARE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;

  SELECT status, payment_status, office, updated_at, paid_at INTO item
    FROM public.fce_applications WHERE id = case_id FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT FROM aet.aet_core_applications
      WHERE id = case_id AND primary_service = 'evaluation') THEN
    RAISE insufficient_privilege;
  END IF;
  IF (CASE WHEN item.office IS NULL THEN member.include_unassigned
           ELSE item.office = ANY(member.offices) END) IS NOT TRUE THEN
    RAISE insufficient_privilege;
  END IF;
  IF (item.payment_status IN ('pending','expired')) IS NOT TRUE THEN
    RAISE check_violation;
  END IF;
  IF item.office IS DISTINCT FROM expected_office OR item.status IS DISTINCT FROM expected_status
     OR item.payment_status IS DISTINCT FROM expected_payment
     OR expected_updated IS NULL OR date_trunc('milliseconds', item.updated_at)
        IS DISTINCT FROM date_trunc('milliseconds', expected_updated)
     OR item.paid_at IS DISTINCT FROM previous_paid_at THEN
    RAISE serialization_failure;
  END IF;
  IF item.paid_at IS NOT DISTINCT FROM next_paid_at OR NOT isfinite(next_paid_at) THEN
    RAISE check_violation;
  END IF;

  UPDATE public.fce_applications SET paid_at = next_paid_at, updated_at = clock_timestamp()
    WHERE id = case_id RETURNING paid_at, updated_at, status, service_type INTO STRICT saved;
  INSERT INTO aet_crm.audit(kind,record_id,actor,action,before_version,after_version,changes)
    VALUES ('formal',case_id::text,member.email,'paid_at',item.updated_at::text,saved.updated_at::text,
      jsonb_build_object('from',item.paid_at,'to',saved.paid_at));
  RETURN to_jsonb(saved);
END;
$function$;

REVOKE ALL ON FUNCTION aet_crm.change_paid_at(uuid,uuid,text,text,text,timestamptz,timestamptz,timestamptz)
  FROM PUBLIC,anon,authenticated,aet_crm_runtime;
GRANT USAGE ON SCHEMA aet_crm TO aet_runtime;
GRANT EXECUTE ON FUNCTION aet_crm.change_paid_at(uuid,uuid,text,text,text,timestamptz,timestamptz,timestamptz)
  TO aet_runtime;
COMMIT;
