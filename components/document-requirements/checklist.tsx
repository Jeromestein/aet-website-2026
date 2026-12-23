import { useTranslations } from 'next-intl';
import { GlassNotices } from '@/components/liquid-glass/glass-notices';
import type { Locale } from '@/i18n/routing';
import { applicationCopy } from '@/lib/application/copy';
import type { EvaluationRequest } from '@/lib/application/evaluation';
import type { EducationDraft } from '@/lib/application/model';
import { resolveRequirements } from '@/lib/document-requirements/resolve-requirements';
import { countryLabel } from '@/lib/legacy-application/countries';
import s from './checklist.module.css';

type Props = {
  locale: Locale;
  request?: EvaluationRequest;
  educations: readonly EducationDraft[];
  context: 'application' | 'status';
  licensure?: boolean;
  readOnly?: boolean;
  uploadArrival?: boolean;
};

type Requirement = ReturnType<typeof resolveRequirements>[number];

function RequiredFiles({ transcript, translation }: Partial<Pick<Requirement, 'transcript' | 'translation'>>) {
  const t = useTranslations('documentChecklist');
  return <ol className={s.files} role="list">
    <li><div><strong>{t('certificate')}</strong><span>{t('certificateHint')}</span></div></li>
    {transcript && <li><div><strong>{t(`transcript.${transcript}`)}</strong></div></li>}
    {translation && <li><div>
      <strong>{t(translation === 'officialEnglish' ? 'englishVersionTitle' : 'translationTitle')}</strong>
      <span>{t(`translation.${translation}`)}</span>
    </div></li>}
  </ol>;
}

function RequirementsNotice({ locale, context, licensure, records }: Pick<Props, 'locale' | 'context' | 'licensure'> & { records: Requirement[] }) {
  const t = useTranslations('documentChecklist');
  const countries = new Map(records.flatMap(record =>
    record.verification ? [[record.country, record.verification] as const] : []));
  const reminder = context === 'status' ? t('notice.review')
    : licensure ? t('notice.licensureVerification') : t('notice.paidVerification');

  return <GlassNotices items={[{
    value: 'credential-verification',
    label: t('notice.title'),
    closeLabel: applicationCopy[locale].closeNotice,
    body: <div className={s.guidance}>
      <p>{t('notice.originals')}</p>
      <p>{t('notice.confirm')}</p>
      {countries.size > 0 && <dl className={s.methods}>
        {Array.from(countries, ([code, method]) => <div key={code}>
          <dt>{countryLabel(code, locale)}</dt>
          <dd>{t(`verification.${method}`)}</dd>
        </div>)}
      </dl>}
      <p>{reminder}</p>
    </div>,
  }]} />;
}

export function DocumentChecklist({ locale, request, educations, context, licensure, readOnly, uploadArrival }: Props) {
  const t = useTranslations('documentChecklist');
  const records = resolveRequirements(request, educations, context);
  const notice = <RequirementsNotice locale={locale} context={context} licensure={licensure} records={records} />;
  if (!records[0]?.report) return <div className={s.checklist}>
    {context === 'status' && <p>{t('unknown')}</p>}
    {notice}
  </div>;

  const multiple = records.length > 1;
  const heading = context === 'application'
    ? <h3 className={s.title}>{t('title')}</h3>
    : !readOnly && <p>{t('upload')}</p>;
  const checklist = records.map(record => {
    const label = [record.school, multiple && record.degree, countryLabel(record.country, locale)].filter(Boolean).join(' · ');
    return <div key={record.index ?? 'unlinked'} className={s.record}>
      <div className={s.heading}>
        {!multiple && heading}
        {record.index !== undefined && <span>{label || t('qualification', { number: record.index + 1 })}</span>}
      </div>
      <RequiredFiles transcript={record.transcript} translation={record.translation} />
    </div>;
  });

  return <div className={s.checklist}>
    {uploadArrival && multiple ? <>
      {/* Keep the uploader near the saved ID when there are many qualifications. */}
      <div className={s.overview}>
        <p>{t('multi')}</p>
        <RequiredFiles transcript={records[0].transcript ? 'standard' : undefined}
          translation={records.every(r => r.translation === records[0].translation) ? records[0].translation : undefined} />
      </div>
      <details className={s.byQualification}>
        <summary>{t('expand', { count: records.length })}</summary>
        {checklist}
      </details>
    </> : <>{multiple && heading}{checklist}</>}
    {notice}
  </div>;
}
