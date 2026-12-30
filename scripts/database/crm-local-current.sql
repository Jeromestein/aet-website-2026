-- Local Live uses the restricted CRM connection. The server supplies the
-- verified Auth ID, never an office or an actor from the request body.
-- Rollback: DROP FUNCTION aet_crm.current_applications(uuid,uuid), aet_crm.superseded_applications();
CREATE OR REPLACE FUNCTION aet_crm.current_applications(actor uuid, target uuid)
RETURNS TABLE (
  kind text, id uuid, name text, email text, office text, "intakeVersion" int,
  status text, payment_status text, created_at timestamptz, updated_at timestamptz,
  purpose text, country text, amount int, service text, "mailDelivery" boolean,
  educations jsonb, files jsonb, payments jsonb, timing jsonb, detail jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  WITH scoped AS (
    SELECT a.*
    FROM aet.aet_core_applications a
    JOIN aet_private.staff_accounts m ON m.auth_user_id = actor AND m.active
      AND (a.office = ANY(m.offices) OR (a.office IS NULL AND m.include_unassigned))
    WHERE (target IS NULL OR a.id = target)
      AND a.primary_service IN ('evaluation','pre-evaluation') AND a.status <> 'draft'
  )
  SELECT CASE WHEN a.primary_service='evaluation' THEN 'formal' ELSE 'preeval' END,
    a.id, concat_ws(' ', CASE lower(rtrim(a.pronouns,'.'))
      WHEN 'mr' THEN 'Mr.' WHEN 'ms' THEN 'Ms.' WHEN 'mx' THEN 'Mx.' END,
      a.first_name, nullif(trim(a.middle_name),''), a.last_name),
    a.email, a.office, a.submission_version::int, a.status,
    CASE WHEN p.payment_status IN ('creating','open') THEN 'pending'
      WHEN p.payment_status IS NULL OR p.payment_status='expired' THEN 'unpaid'
      ELSE p.payment_status END,
    a.created_at, a.updated_at,
    CASE WHEN a.primary_service='evaluation' THEN coalesce(a.purpose,'') ELSE 'Preliminary degree equivalency' END,
    coalesce(a.residence_country,''),
    CASE WHEN a.primary_service='evaluation' THEN s.amount_cents
      WHEN p.amount_cents IS NOT NULL THEN p.amount_cents
      WHEN s.amount_cents=0 THEN 0
      ELSE round((coalesce(s.amount_cents,1900)+30)*1000::numeric/971)::int END,
    CASE WHEN a.primary_service='pre-evaluation' THEN 'Pre-Evaluation' ELSE
      concat_ws(', ',
        CASE WHEN nullif(s.details #>> '{services,document,tier}','') IS NOT NULL THEN 'Document by Document' END,
        CASE WHEN nullif(s.details #>> '{services,course,tier}','') IS NOT NULL THEN 'Course by Course' END,
        CASE WHEN nullif(s.details #>> '{services,expert,tier}','') IS NOT NULL THEN 'Expert Opinion Letter' END,
        CASE WHEN nullif(s.details #>> '{services,position,tier}','') IS NOT NULL THEN 'Position Evaluation' END,
        CASE WHEN s.details #>> '{services,translation}'='true' THEN 'Translation' END,
        CASE WHEN s.details #>> '{services,customized}'='true' THEN 'Customized Evaluation' END) END,
    coalesce(s.details #>> '{delivery,shipping}','') NOT IN ('','no_delivery_needed'),
    coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'degree',e.degree_obtained,
      'school',e.school_name,'country',e.country_of_study,
      'start',concat_ws('-',e.study_start_date->>'year',lpad(e.study_start_date->>'month',2,'0')),
      'end',concat_ws('-',e.study_end_date->>'year',lpad(e.study_end_date->>'month',2,'0')))
      ORDER BY e.sort_order,e.id) FROM aet.aet_education e WHERE e.application_id=a.id),'[]'),
    coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.id,'name',d.original_filename,
      'kind','document','bytes',d.size_bytes,'created_at',d.created_at) ORDER BY d.created_at,d.id)
      FROM aet.aet_documents d WHERE d.application_id=a.id
        AND d.access_scope='customer_input' AND d.upload_state='ready'),'[]'),
    coalesce(p.attempts,'[]'),
    jsonb_build_object('paid_at',p.paid_at,'service_type',jsonb_build_object(
      'websiteQuote',jsonb_build_object('version',1) || (s.details->'quote'))),
    CASE WHEN target IS NOT NULL THEN jsonb_build_object(
      -- Server only. The browser receives a boolean per file and the application-scoped preview URL.
      'preview_files',CASE WHEN a.primary_service='pre-evaluation' THEN
        (SELECT jsonb_object_agg(d.id,jsonb_build_object('storage_location',d.storage_location,
          'storage_file_id',d.storage_file_id)) FROM aet.aet_documents d WHERE d.application_id=a.id
          AND d.access_scope='customer_input' AND d.upload_state='ready' AND d.storage_file_id IS NOT NULL) END,
      'contact_name',a.contact_name,'phone',a.phone,'first_name',a.first_name,
      'middle_name',a.middle_name,'last_name',a.last_name,'pronouns',a.pronouns,
      'date_of_birth',a.date_of_birth,'submitted_at',a.submitted_at,
      'submitted',CASE WHEN a.primary_service='evaluation' THEN a.submitted_snapshot->'data' END,
      'locale',a.submitted_snapshot->>'locale','quote',s.details->'quote',
      'confirmed_quote',s.details->'confirmed_quote','customer_message',s.customer_message,
      'customer_notes',s.details->>'customer_notes','base_cents',s.amount_cents,
      'checkout_total',p.amount_cents,'paid',p.paid_at,'zelle_memo',p.zelle_memo,
      'ai_status',j.state,'uploads_pending',j.uploads_pending,
      'requires_review',j.error='assessment_review',
      'previous_result',CASE WHEN a.primary_service='pre-evaluation' AND p.payment_status='paid'
        AND a.status NOT IN ('completed','cancelled') AND s.status NOT IN ('completed','cancelled')
        AND s.details #>> '{previous_release,status}'='released'
        AND (s.details #>> '{previous_release,input_version}')::integer < s.input_version
        THEN jsonb_build_object('result',s.details #>> '{previous_release,content,result}',
          'reasoning',s.details #>> '{previous_release,content,reasoning}') END,
      'result',CASE WHEN a.primary_service='pre-evaluation' AND p.payment_status='paid'
        AND a.status='completed' AND s.status='completed' AND j.state='completed' AND NOT j.uploads_pending
        AND s.result->>'status'='released' AND (s.result->>'input_version')::integer=s.input_version
        THEN jsonb_build_object('result',s.result #>> '{content,result}','reasoning',s.result #>> '{content,reasoning}') END)
    END
  FROM scoped a
  JOIN aet.aet_service_detail s ON s.application_id=a.id AND s.service_type=a.primary_service
  LEFT JOIN aet.aet_ai_runs j ON j.application_id=a.id AND j.current AND j.input_version=s.input_version
  LEFT JOIN LATERAL (
    SELECT t.payment_status,t.paid_at,t.amount_cents,
      CASE WHEN t.provider='zelle' THEN t.payment_id END AS zelle_memo,
      jsonb_agg(jsonb_build_object('id',t.id,'session_id',null,'amount_cents',t.amount_cents,
        'status',t.payment_status,'created_at',t.created_at)) OVER () AS attempts
    FROM aet.aet_payments t WHERE t.application_id=a.id AND t.provider_mode='live'
      AND (t.provider='stripe' OR (a.primary_service='evaluation' AND t.provider='manual'
        AND t.currency='USD' AND t.payment_status='paid' AND t.amount_cents>0 AND t.paid_at IS NOT NULL
        AND t.payer_snapshot->>'decision'='confirm' AND nullif(t.payer_snapshot->>'reviewedBy','') IS NOT NULL)
        OR ((a.primary_service='evaluation' OR
        (a.primary_service='pre-evaluation' AND t.source='pre-evaluation' AND t.amount_cents>0
         AND (t.payment_status='pending' OR (t.paid_at IS NOT NULL AND t.payer_snapshot->>'decision'='confirm'
           AND nullif(t.payer_snapshot->>'reviewedBy','') IS NOT NULL)))) AND t.provider='zelle'
        AND t.currency='USD' AND t.payment_id IS NOT NULL AND t.payment_status IN ('pending','paid')))
      AND (t.source IS NOT DISTINCT FROM 'formal-evaluation') = (a.primary_service='evaluation')
      AND t.payment_status IN ('refunded','partially_refunded','paid','creating','open','pending','expired')
    ORDER BY array_position(ARRAY['refunded','partially_refunded','paid','creating','open','pending','expired'],t.payment_status),
      t.created_at DESC NULLS LAST,t.id LIMIT 1
  ) p ON true
$function$;
REVOKE ALL ON FUNCTION aet_crm.current_applications(uuid,uuid) FROM PUBLIC, anon, authenticated, aet_preview_runtime;
GRANT EXECUTE ON FUNCTION aet_crm.current_applications(uuid,uuid) TO aet_crm_runtime;

-- A migrated row must not fall back to its old (possibly unassigned) office.
-- Expose only matching keys already readable in the legacy CRM tables.
CREATE OR REPLACE FUNCTION aet_crm.superseded_applications()
RETURNS TABLE(kind text,id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT 'formal'::text,l.id FROM public.fce_applications l
  JOIN aet.aet_core_applications a ON a.id=l.id AND a.primary_service='evaluation'
  UNION ALL
  SELECT 'preeval'::text,l.id FROM public.aet_core_applications l
  JOIN aet.aet_core_applications a ON a.id=l.id AND a.primary_service='pre-evaluation'
$function$;
REVOKE ALL ON FUNCTION aet_crm.superseded_applications() FROM PUBLIC, anon, authenticated, aet_preview_runtime;
GRANT EXECUTE ON FUNCTION aet_crm.superseded_applications() TO aet_crm_runtime;
