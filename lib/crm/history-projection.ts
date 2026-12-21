// Shared by the restricted live reader and the production history batch function installer.
export const historyProjection = `
WITH applications AS (
    SELECT 'formal' AS kind, a.id, a.pronouns, a.first_name, a.middle_name, a.last_name,
      a.email, a.office, a.status, a.payment_status, a.created_at, a.updated_at, a.purpose,
      a.country, a.due_amount, a.service_type, a.delivery_method, a.paid_at
    FROM public.fce_applications a
    UNION ALL
    SELECT 'external', a.id, NULL, a.first_name, a.middle_name, a.last_name, NULL,
      a.office, a.status, a.payment_status, a.created_at, a.updated_at, a.purpose,
      NULL, a.due_amount, NULL, NULL, NULL
    FROM public.fce_external_orders a
    UNION ALL
    SELECT 'preeval', a.id, NULL, a.first_name, a.middle_name, a.last_name, a.email,
      NULL, a.status, NULL, a.created_at, a.updated_at, a.purpose, NULL, NULL, NULL, NULL, NULL
    FROM public.aet_core_applications a
  ), education AS NOT MATERIALIZED (
    SELECT 'formal' AS kind, e.id, e.application_id, e.school_name, e.country_of_study,
      e.degree_obtained, e.study_start_date, e.study_end_date FROM public.fce_educations e
    UNION ALL
    SELECT 'preeval', e.id, e.application_id, e.school_name, e.country_of_study,
      e.degree_obtained, e.study_start_date, e.study_end_date FROM public.aet_core_educations e
  )
  SELECT a.kind, a.id, coalesce(nullif(concat_ws(' ',
    CASE lower(rtrim(a.pronouns,'.')) WHEN 'mr' THEN 'Mr.' WHEN 'ms' THEN 'Ms.'
      WHEN 'mx' THEN 'Mx.' ELSE nullif(trim(a.pronouns),'') END,
    nullif(trim(a.first_name),''), nullif(trim(a.middle_name),''), nullif(trim(a.last_name),'')
  ),''),'Name not recorded') as name, coalesce(a.email,'') as email, a.office, 1 as "intakeVersion",
    coalesce(a.status, 'unknown') as status, coalesce(a.payment_status, (select p.payment_status from public.aet_core_payments p where a.kind='preeval' and p.application_id=a.id order by (p.payment_status='paid') desc nulls last,p.paid_at desc nulls last,p.id limit 1), 'unknown') as payment_status, a.created_at,
    a.updated_at, coalesce(a.purpose,'') as purpose, coalesce(a.country,'') as country,
    round(coalesce(a.due_amount, (select p.due_amount from public.aet_core_payments p where a.kind='preeval' and p.application_id=a.id order by (p.payment_status='paid') desc nulls last,p.paid_at desc nulls last,p.id limit 1)) * 100)::integer as amount,
    CASE a.kind WHEN 'external' THEN 'Imported order' WHEN 'preeval' THEN 'Pre-Evaluation'
      ELSE coalesce(nullif(concat_ws(', ',
        CASE WHEN coalesce(nullif(a.service_type #>> '{foreignCredentialEvaluation,firstDegree,speed}',''),nullif(a.service_type #>> '{foreignCredentialEvaluation,speed}','')) IS NOT NULL THEN 'Document by Document' END,
        CASE WHEN coalesce(nullif(a.service_type #>> '{coursebyCourse,firstDegree,speed}',''),nullif(a.service_type #>> '{coursebyCourse,speed}','')) IS NOT NULL THEN 'Course by Course' END,
        CASE WHEN coalesce(nullif(a.service_type #>> '{professionalExperience,firstDegree,speed}',''),nullif(a.service_type #>> '{professionalExperience,speed}','')) IS NOT NULL THEN 'Expert Opinion Letter' END,
        CASE WHEN coalesce(nullif(a.service_type #>> '{positionEvaluation,firstDegree,speed}',''),nullif(a.service_type #>> '{positionEvaluation,speed}','')) IS NOT NULL THEN 'Position Evaluation' END,
        CASE WHEN a.service_type #>> '{translation,required}' = 'true' THEN 'Translation' END,
        CASE WHEN a.service_type #>> '{customizedService,required}' = 'true' THEN 'Customized Evaluation' END
      ),''),'Formal evaluation') END as service,
    coalesce(a.delivery_method,'') NOT IN ('','no_delivery_needed') as "mailDelivery",
    coalesce((SELECT jsonb_agg(jsonb_build_object('degree',e.degree_obtained,'school',e.school_name,
      'country',e.country_of_study,'start',concat_ws('-',e.study_start_date->>'year',e.study_start_date->>'month'),
      'end',concat_ws('-',e.study_end_date->>'year',e.study_end_date->>'month')) ORDER BY e.id)
      FROM education e WHERE e.application_id=a.id AND e.kind=a.kind),'[]'::jsonb) as educations,
    '[]'::jsonb as files, coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'session_id',p.payment_id,
      'amount_cents',round(p.due_amount*100)::integer,'status',p.payment_status,'created_at',p.paid_at)
      order by p.paid_at desc nulls last,p.id) from public.aet_core_payments p
      where a.kind='preeval' and p.application_id=a.id),'[]'::jsonb) as payments,
    CASE WHEN a.kind='formal' AND a.paid_at IS NOT NULL THEN
      jsonb_build_object('paid_at', a.paid_at, 'service_type',
        CASE WHEN a.payment_status='paid' AND a.status NOT IN ('completed','cancelled') THEN
          CASE WHEN a.service_type->>'websiteQuote' IS NOT NULL
            THEN jsonb_build_object('websiteQuote',a.service_type->'websiteQuote')
            ELSE jsonb_strip_nulls(jsonb_build_object(
              'foreignCredentialEvaluation',jsonb_build_object('speed',coalesce(
                nullif(a.service_type #>> '{foreignCredentialEvaluation,firstDegree,speed}',''),a.service_type #>> '{foreignCredentialEvaluation,speed}')),
              'coursebyCourse',jsonb_build_object('speed',coalesce(
                nullif(a.service_type #>> '{coursebyCourse,firstDegree,speed}',''),a.service_type #>> '{coursebyCourse,speed}')),
              'professionalExperience',jsonb_build_object('speed',coalesce(
                nullif(a.service_type #>> '{professionalExperience,firstDegree,speed}',''),a.service_type #>> '{professionalExperience,speed}')),
              'positionEvaluation',jsonb_build_object('speed',coalesce(
                nullif(a.service_type #>> '{positionEvaluation,firstDegree,speed}',''),a.service_type #>> '{positionEvaluation,speed}'))
            ))
          END
        END) END as timing
  FROM applications a`;
