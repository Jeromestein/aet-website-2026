-- Owner-applied after the staff, CRM audit and unified history schemas exist.
-- The live reader and client roles keep their existing read-only access.
BEGIN;
CREATE OR REPLACE FUNCTION aet_crm.change_due_amount(
  employee uuid, case_id uuid, expected_office text, expected_payment text,
  expected_updated timestamptz, expected_cents integer, new_cents integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  member record;
  item record;
  saved_at timestamptz;
  event_id uuid;
BEGIN
  SELECT email, offices, include_unassigned INTO member
    FROM aet_private.staff_accounts WHERE auth_user_id = employee AND active FOR SHARE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  SELECT status, office, updated_at, payment_status, due_amount, email, first_name, last_name, service_type
    INTO item FROM public.fce_applications WHERE id = case_id FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT FROM aet.aet_core_applications
      WHERE id = case_id AND primary_service = 'evaluation') THEN
    RAISE insufficient_privilege;
  END IF;
  IF (CASE WHEN item.office IS NULL THEN member.include_unassigned
           ELSE item.office = ANY(member.offices) END) IS NOT TRUE THEN
    RAISE insufficient_privilege;
  END IF;
  IF item.status IS DISTINCT FROM 'submitted'
      OR coalesce(item.payment_status, 'unknown') NOT IN ('pending','expired','unpaid','failed','unknown','')
      OR new_cents < 0 OR new_cents > 999999 THEN
    RAISE check_violation;
  END IF;
  IF item.office IS DISTINCT FROM expected_office
     OR coalesce(item.payment_status, 'unknown') IS DISTINCT FROM expected_payment
     OR item.due_amount * 100 IS DISTINCT FROM expected_cents
     OR expected_updated IS NULL OR date_trunc('milliseconds', item.updated_at)
        IS DISTINCT FROM date_trunc('milliseconds', expected_updated) THEN
    RAISE serialization_failure;
  END IF;
  IF new_cents IS NOT DISTINCT FROM expected_cents THEN RAISE check_violation; END IF;

  UPDATE public.fce_applications SET due_amount = new_cents / 100.0, updated_at = clock_timestamp()
    WHERE id = case_id RETURNING updated_at INTO STRICT saved_at;
  INSERT INTO aet_crm.audit(kind,record_id,actor,action,before_version,after_version,changes)
    VALUES ('formal',case_id::text,member.email,'due_amount',item.updated_at::text,saved_at::text,
      jsonb_build_object('from_cents',expected_cents,'to_cents',new_cents,
        'notice',CASE WHEN new_cents > 0 THEN 'pending' ELSE 'skipped' END))
    RETURNING id INTO event_id;
  RETURN jsonb_build_object('id',case_id,'event_id',event_id,'amount',new_cents,'updated_at',saved_at,
    'email',item.email,'office',item.office,'first_name',item.first_name,'last_name',item.last_name,'service_type',item.service_type);
END;
$function$;

-- Record the outcome independently so a transport error never repeats the edit.
CREATE OR REPLACE FUNCTION aet_crm.finish_due_amount_notice(employee uuid, event_id uuid, outcome text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF outcome IS NULL OR outcome NOT IN ('sent','failed') THEN RAISE check_violation; END IF;
  UPDATE aet_crm.audit a SET changes=jsonb_set(a.changes,'{notice}',to_jsonb(outcome))
    WHERE a.id=event_id AND a.kind='formal' AND a.action='due_amount' AND a.changes->>'notice'='pending'
      AND EXISTS (SELECT FROM aet_private.staff_accounts s
        WHERE s.auth_user_id=employee AND s.active AND s.email=a.actor);
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
END;
$function$;

REVOKE ALL ON FUNCTION aet_crm.change_due_amount(uuid,uuid,text,text,timestamptz,integer,integer),
  aet_crm.finish_due_amount_notice(uuid,uuid,text) FROM PUBLIC,anon,authenticated,aet_crm_runtime;
GRANT USAGE ON SCHEMA aet_crm TO aet_runtime;
GRANT EXECUTE ON FUNCTION aet_crm.change_due_amount(uuid,uuid,text,text,timestamptz,integer,integer),
  aet_crm.finish_due_amount_notice(uuid,uuid,text) TO aet_runtime;
COMMIT;
