-- Owner-applied after the staff, CRM audit and unified history schemas exist.
-- Keep the old workspace reader read-only. Only the server role can call this function.
BEGIN;
CREATE OR REPLACE FUNCTION aet_crm.change_application_status(
  employee uuid, source_kind text, case_id uuid, expected_status text, expected_payment text,
  expected_office text, expected_updated timestamptz, next_status text
) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  member record;
  item record;
  paid boolean;
  saved_at timestamptz;
BEGIN
  SELECT email, offices, include_unassigned INTO member
    FROM aet_private.staff_accounts WHERE auth_user_id = employee AND active FOR SHARE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;

  IF source_kind = 'formal' THEN
    SELECT status, payment_status, office, updated_at INTO item
      FROM public.fce_applications WHERE id = case_id FOR UPDATE;
    IF NOT FOUND OR EXISTS (SELECT FROM aet.aet_core_applications
        WHERE id = case_id AND primary_service = 'evaluation') THEN
      RAISE insufficient_privilege;
    END IF;
  ELSIF source_kind = 'external' THEN
    SELECT status, payment_status, office, updated_at INTO item
      FROM public.fce_external_orders WHERE id = case_id FOR UPDATE;
    IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  ELSE
    RAISE insufficient_privilege;
  END IF;
  IF (CASE WHEN item.office IS NULL THEN member.include_unassigned
           ELSE item.office = ANY(member.offices) END) IS NOT TRUE THEN
    RAISE insufficient_privilege;
  END IF;

  IF item.status IS DISTINCT FROM expected_status OR item.office IS DISTINCT FROM expected_office
     OR coalesce(item.payment_status, 'unknown') IS DISTINCT FROM expected_payment
     OR expected_updated IS NULL OR date_trunc('milliseconds', item.updated_at)
        IS DISTINCT FROM date_trunc('milliseconds', expected_updated) THEN
    RAISE serialization_failure;
  END IF;
  paid := expected_payment = 'paid' OR (source_kind = 'external' AND expected_payment = 'completed');
  IF ((item.status = 'submitted' AND (next_status = 'cancelled' OR (paid AND next_status = 'processing')))
      OR (item.status = 'processing' AND next_status = CASE WHEN paid THEN 'completed' ELSE 'cancelled' END))
      IS NOT TRUE THEN
    RAISE check_violation;
  END IF;

  IF source_kind = 'formal' THEN
    UPDATE public.fce_applications SET status = next_status, updated_at = clock_timestamp()
      WHERE id = case_id RETURNING updated_at INTO STRICT saved_at;
  ELSE
    UPDATE public.fce_external_orders SET status = next_status, updated_at = clock_timestamp()
      WHERE id = case_id RETURNING updated_at INTO STRICT saved_at;
  END IF;
  INSERT INTO aet_crm.audit(kind,record_id,actor,action,before_version,after_version,changes)
    VALUES (source_kind,case_id::text,member.email,'status',item.updated_at::text,saved_at::text,
      jsonb_build_object('from',item.status,'to',next_status));
  RETURN saved_at;
END;
$function$;
REVOKE ALL ON FUNCTION aet_crm.change_application_status(uuid,text,uuid,text,text,text,timestamptz,text)
  FROM PUBLIC,anon,authenticated,aet_crm_runtime;
GRANT USAGE ON SCHEMA aet_crm TO aet_runtime;
GRANT EXECUTE ON FUNCTION aet_crm.change_application_status(uuid,text,uuid,text,text,text,timestamptz,text)
  TO aet_runtime;
COMMIT;
