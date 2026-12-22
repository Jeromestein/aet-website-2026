-- Owner-applied after the unified staff history schema. No new table grants.
BEGIN;

CREATE OR REPLACE FUNCTION aet.crm_history_section(
  employee uuid, source_kind text, case_id uuid, section_name text,
  expected_office text, expected_updated timestamptz
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $section$
DECLARE
  assigned text;
  version_at timestamptz;
  payload jsonb;
BEGIN
  -- Keep the list's identity rules. An import is independent of both application tables.
  IF source_kind = 'formal' THEN
    SELECT a.office,a.updated_at INTO assigned,version_at FROM public.fce_applications a
      WHERE a.id=case_id AND NOT EXISTS (SELECT FROM aet.aet_core_applications c
        WHERE c.id=a.id AND c.primary_service='evaluation');
  ELSIF source_kind = 'preeval' THEN
    SELECT NULL::text,a.updated_at INTO assigned,version_at FROM public.aet_core_applications a
      WHERE a.id=case_id AND NOT EXISTS (SELECT FROM aet.aet_core_applications c
        WHERE c.id=a.id AND c.primary_service='pre-evaluation');
  ELSIF source_kind = 'external' THEN
    SELECT a.office,a.updated_at INTO assigned,version_at FROM public.fce_external_orders a WHERE a.id=case_id;
  ELSE
    RAISE insufficient_privilege;
  END IF;
  IF NOT FOUND OR NOT EXISTS (
    SELECT FROM aet_private.staff_accounts s WHERE s.auth_user_id=employee AND s.active
      AND (assigned=ANY(s.offices) OR (assigned IS NULL AND s.include_unassigned))
  ) THEN RAISE insufficient_privilege; END IF;
  IF assigned IS DISTINCT FROM expected_office OR date_trunc('milliseconds', version_at)
      IS DISTINCT FROM date_trunc('milliseconds', expected_updated) THEN
    RAISE serialization_failure;
  END IF;

  IF section_name='overview' THEN
    IF source_kind='formal' THEN
      SELECT jsonb_build_object('name',a.name,'email',a.email,'phone',a.phone,'fax',a.fax,
        'street_address',a.street_address,'street_address2',a.street_address2,'city',a.city,
        'region',a.region,'zip_code',a.zip_code,'country',a.country,'submitted_at',a.submitted_at)
      INTO payload FROM public.fce_applications a WHERE a.id=case_id;
    ELSIF source_kind='external' THEN
      SELECT jsonb_build_object('first_name',a.first_name,'middle_name',a.middle_name,
        'last_name',a.last_name,'notes',a.notes,'purpose',a.purpose)
      INTO payload FROM public.fce_external_orders a WHERE a.id=case_id;
    ELSE
      SELECT jsonb_build_object('email',a.email,'purpose',a.purpose)
      INTO payload FROM public.aet_core_applications a WHERE a.id=case_id;
    END IF;
  ELSIF section_name='documents' AND source_kind='formal' THEN
    -- Server-only identity for the original Dropbox directory. No file index writes.
    SELECT jsonb_build_object('id',a.id,'office',a.office,'first_name',a.first_name,
      'middle_name',a.middle_name,'last_name',a.last_name,
      'submitted_at',a.submitted_at,'created_at',a.created_at)
    INTO payload FROM public.fce_applications a WHERE a.id=case_id;
  ELSIF section_name='documents' AND source_kind='preeval' THEN
    -- Omit the email fallback when the original folder could belong to more than one case.
    SELECT jsonb_build_object('id',a.id,'email',CASE WHEN NOT EXISTS (
      SELECT FROM public.aet_core_applications b WHERE b.id<>a.id AND lower(b.email)=lower(a.email)
        AND lower(concat_ws(' ',b.first_name,nullif(b.middle_name,''),b.last_name)) =
            lower(concat_ws(' ',a.first_name,nullif(a.middle_name,''),a.last_name))
      ) THEN a.email END,'first_name',a.first_name,
      'middle_name',a.middle_name,'last_name',a.last_name,'created_at',a.created_at)
    INTO payload FROM public.aet_core_applications a WHERE a.id=case_id;
  ELSIF section_name='education' AND source_kind IN ('formal','preeval') THEN
    SELECT jsonb_build_object('educations',coalesce(jsonb_agg(jsonb_build_object(
      'id',e.id,'school_name',e.school_name,'country_of_study',e.country_of_study,
      'degree_obtained',e.degree_obtained,'study_start_date',e.study_start_date,
      'study_end_date',e.study_end_date) ORDER BY e.id),'[]'::jsonb))
    INTO payload FROM (
      SELECT id,school_name,country_of_study,degree_obtained,study_start_date,study_end_date
        FROM public.fce_educations WHERE source_kind='formal' AND application_id=case_id
      UNION ALL
      SELECT id,school_name,country_of_study,degree_obtained,study_start_date,study_end_date
        FROM public.aet_core_educations WHERE source_kind='preeval' AND application_id=case_id
    ) e;
  ELSIF section_name='service' THEN
    IF source_kind='formal' THEN
      SELECT jsonb_build_object('purpose',a.purpose,'purpose_other',a.purpose_other,
        'service_type',a.service_type,'delivery_method',a.delivery_method,
        'additional_services',a.additional_services,'additional_services_quantity',a.additional_services_quantity,
        'due_amount',a.due_amount)
      INTO payload FROM public.fce_applications a WHERE a.id=case_id;
    ELSIF source_kind='external' THEN
      SELECT jsonb_build_object('purpose',purpose) INTO payload FROM public.fce_external_orders WHERE id=case_id;
    ELSE
      SELECT jsonb_build_object('purpose',purpose) INTO payload FROM public.aet_core_applications WHERE id=case_id;
    END IF;
  ELSIF section_name='payment' THEN
    IF source_kind='formal' THEN
      SELECT jsonb_build_object('payment_id',payment_id,'paid_at',paid_at)
        INTO payload FROM public.fce_applications WHERE id=case_id;
    ELSIF source_kind='external' THEN
      SELECT jsonb_build_object('paid_at',paid_at) INTO payload FROM public.fce_external_orders WHERE id=case_id;
    ELSE
      SELECT jsonb_build_object('payments',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'payment_id',p.payment_id,'paid_at',p.paid_at,'status',p.payment_status,
        'amount_cents',round(p.due_amount*100)::integer)
        ORDER BY (p.payment_status='paid') DESC NULLS LAST,p.paid_at DESC NULLS LAST,p.id),'[]'::jsonb))
      INTO payload FROM public.aet_core_payments p WHERE p.application_id=case_id;
    END IF;
  ELSE
    RAISE invalid_parameter_value;
  END IF;
  -- Return only the recorded assessment fields. Never include model traces or the full education payload.
  IF source_kind='preeval' AND section_name IN ('overview','service') THEN
    SELECT payload || jsonb_build_object('results',coalesce(jsonb_agg(jsonb_build_object(
      'school',e.school_name,
      'result',CASE WHEN jsonb_typeof(e.ai_output)='string' THEN e.ai_output #>> '{}'
        WHEN jsonb_typeof(e.ai_output->'result')='string' THEN e.ai_output->>'result' END,
      'reasoning',CASE WHEN jsonb_typeof(e.ai_output->'reasoning')='string' THEN e.ai_output->>'reasoning' END)
      ORDER BY e.id),'[]'::jsonb)) INTO payload
    FROM public.aet_core_educations e
    WHERE e.application_id=case_id AND e.ai_output IS NOT NULL
      AND e.ai_output->>'basis' IS DISTINCT FROM 'insufficient'
      AND e.ai_output #>> '{usEquivalency,level}' IS DISTINCT FROM 'undetermined';
  END IF;
  RETURN payload;
END
$section$;

REVOKE ALL ON FUNCTION aet.crm_history_section(uuid,text,uuid,text,text,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION aet.crm_history_section(uuid,text,uuid,text,text,timestamptz) TO aet_runtime;
COMMIT;
