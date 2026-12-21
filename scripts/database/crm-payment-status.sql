-- Owner installation after CRM history with timing and staff audit.
-- These functions only record manual settlements. Provider references remain untouched.
BEGIN;
CREATE OR REPLACE FUNCTION aet_crm.change_payment_status(
  employee uuid, case_id uuid, expected_office text, expected_status text,
  expected_payment text, expected_updated timestamptz, expected_paid_at timestamptz,
  expected_cents integer, operation text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  member record;
  item record;
  saved record;
  recorded timestamptz;
  refund boolean := operation = 'refund';
BEGIN
  SELECT email, offices, include_unassigned INTO member
    FROM aet_private.staff_accounts WHERE auth_user_id = employee AND active FOR SHARE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;

  SELECT status, payment_status, office, updated_at, paid_at, due_amount INTO item
    FROM public.fce_applications WHERE id = case_id FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT FROM aet.aet_core_applications
      WHERE id = case_id AND primary_service = 'evaluation') THEN
    RAISE insufficient_privilege;
  END IF;
  IF (CASE WHEN item.office IS NULL THEN member.include_unassigned
           ELSE item.office = ANY(member.offices) END) IS NOT TRUE THEN
    RAISE insufficient_privilege;
  END IF;
  IF item.office IS DISTINCT FROM expected_office OR item.status IS DISTINCT FROM expected_status
     OR item.payment_status IS DISTINCT FROM expected_payment
     OR expected_updated IS NULL OR date_trunc('milliseconds', item.updated_at)
        IS DISTINCT FROM date_trunc('milliseconds', expected_updated)
     OR item.paid_at IS DISTINCT FROM expected_paid_at
     OR item.due_amount * 100 IS DISTINCT FROM expected_cents THEN
    RAISE serialization_failure;
  END IF;
  IF ((operation IN ('zelle','paypal') AND item.payment_status IN ('pending','expired'))
      OR (refund AND item.payment_status = 'paid' AND item.status NOT IN ('completed','cancelled')))
      IS NOT TRUE THEN
    RAISE check_violation;
  END IF;

  recorded := clock_timestamp();
  UPDATE public.fce_applications SET
    payment_status = CASE WHEN refund THEN 'refunded' ELSE 'paid' END,
    due_amount = CASE WHEN refund THEN NULL ELSE item.due_amount END,
    paid_at = CASE WHEN refund THEN item.paid_at ELSE coalesce(item.paid_at, recorded) END,
    updated_at = recorded
    WHERE id = case_id
    RETURNING payment_status, (due_amount * 100)::integer AS amount, paid_at, updated_at, status, service_type
    INTO STRICT saved;
  INSERT INTO aet_crm.audit(kind,record_id,actor,action,before_version,after_version,created_at,changes)
    VALUES ('formal',case_id::text,member.email,'payment_status',item.updated_at::text,saved.updated_at::text,recorded,
      jsonb_build_object('from',item.payment_status,'to',saved.payment_status,
        'method',CASE WHEN NOT refund THEN operation END,
        'from_cents',expected_cents,'to_cents',saved.amount,
        'previous_paid_at',item.paid_at,'paid_at',saved.paid_at));
  RETURN to_jsonb(saved);
END;
$function$;

-- Read only the manual events for this drawer. Return NULL if access has changed.
CREATE OR REPLACE FUNCTION aet_crm.payment_history(employee uuid, case_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'at',e.created_at,'payment_status',e.changes->>'to','method',e.changes->>'method',
      'amount',e.changes->'from_cents') ORDER BY e.created_at DESC, e.id)
    FROM aet_crm.audit e
    WHERE e.kind='formal' AND e.record_id=a.id::text AND e.action='payment_status'
  ), '[]'::jsonb)
  FROM public.fce_applications a
  JOIN aet_private.staff_accounts s ON s.auth_user_id=employee AND s.active
  WHERE a.id=case_id
    AND (CASE WHEN a.office IS NULL THEN s.include_unassigned ELSE a.office=ANY(s.offices) END)
    AND NOT EXISTS (SELECT FROM aet.aet_core_applications c
      WHERE c.id=a.id AND c.primary_service='evaluation')
$function$;

REVOKE ALL ON FUNCTION aet_crm.change_payment_status(uuid,uuid,text,text,text,timestamptz,timestamptz,integer,text),
  aet_crm.payment_history(uuid,uuid) FROM PUBLIC,anon,authenticated,aet_crm_runtime;
GRANT USAGE ON SCHEMA aet_crm TO aet_runtime;
GRANT EXECUTE ON FUNCTION aet_crm.change_payment_status(uuid,uuid,text,text,text,timestamptz,timestamptz,integer,text),
  aet_crm.payment_history(uuid,uuid) TO aet_runtime;
COMMIT;
