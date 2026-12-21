'use client';

import { Checkbox, Radio } from '@/components/liquid-glass/controls/Checkbox';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import receiptLayout from './receipt-actions.module.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleHelp, ClipboardCheck, FileCheck2, GraduationCap, Info, Phone, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { applicationCopy } from '@/lib/application/copy';
import { evaluationCopy } from '@/lib/application/evaluation-copy';
import { removeEvaluationEducation, type EvaluationRequest } from '@/lib/application/evaluation';
import { EvaluationServices, EvaluationFees } from './evaluation-services';
import { ApplicationReviewTemplate } from './review-template';
import { ReportDeliveryFields, DeliveryReview } from './report-delivery';
import { deliveryCopy } from '@/lib/application/delivery-copy';
import type { ReportDelivery } from '@/lib/application/delivery';
import { DRAFT_KEY, emptyEducation, initialDraft, pronounIds, restoreDraft, selectService, selectableServices, serviceOffices, validateStep, type ApplicationDraft, type EducationDraft, type ServiceId } from '@/lib/application/model';
import { countryLabel, countryOptions } from '@/lib/legacy-application/countries';
import type { Locale } from '@/i18n/routing';
import { getOffice, phoneHref } from '@/lib/contact';
import { siteOrigin } from '@/lib/seo';
import { getPathname } from '@/i18n/navigation';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassButtonGroup, GlassButtonGroupItem } from '@/components/liquid-glass/glass-button-group';
import { GlassNotices } from '@/components/liquid-glass/glass-notices';
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog';
import { sidebarCardTint } from '@/components/ui/glass-presets';
import { useCompactLayout } from '@/components/ui/use-compact-layout';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import { GlassLayer } from '@/components/liquid-glass/glass-layer';
import { GlassPopover, GlassPopoverCloseIcon, GlassPopoverContent, GlassPopoverTitle, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover';
import '@/components/ui/glass-utilities.css';
import { ApplicationDatePicker } from './application-date-picker';
import { ApplicationSubmitButton, type SubmitPhase } from './submit-button';
import { playSubmitTransition } from './submit-transition';
import { ApplicationInput, ApplicationSelect } from './form-fields';
import s from './application.module.css';
import { statusPath } from '@/lib/application/intake';
import { intakeCopy } from '@/lib/application/intake-copy';
import { copy as preevaluationCopy } from '@/lib/preeval/copy';
import { BASE_CENTS, FEE_CENTS, TOTAL_CENTS, resultPath } from '@/lib/preeval/domain';
import { submissionKey, restoreSubmissionAttempt, type SubmissionAttempt, type SubmittedApplication, type ConnectedService } from '@/lib/application/submission';

const irvinePhone = getOffice('la').phones[0];

function StepOrb({ children, current = false, pulse }: { children: ReactNode; current?: boolean; pulse?: number }) {
  return <span aria-hidden="true" data-glass-host="" className={current ? `${s.stepOrb} ${s.currentOrb}` : s.stepOrb}>
    <GlassLayer material="tinted" pull={false} pulse={pulse} pulseHold={0.08} optics={{ shadowOffset: 0.22, shadowSoftness: 0.5 }} />
    <span>{children}</span>
  </span>;
}

function PreevaluationFees({ locale }: { locale: Locale }) {
  const t = preevaluationCopy(locale);
  const money = (cents: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(cents / 100);
  return <dl className={s.receiptFees}>{[[t.price, BASE_CENTS], [t.fee, FEE_CENTS], [t.total, TOTAL_CENTS]].map(([label, cents]) =>
    <div key={label}><dt>{label}</dt><dd>{money(Number(cents))}</dd></div>)}</dl>;
}

function Field({ id, label, requiredMark, className, optional, error, children }: { id: string; label: string; requiredMark?: boolean; className?: string; optional?: string; error?: string; children: ReactNode }) {
  return <div data-field-error={error ? true : undefined} className={[s.field, className].filter(Boolean).join(' ')}>
    <label htmlFor={id}>{label}{requiredMark && <span className={s.requiredMark} aria-hidden="true">*</span>}{optional && <span>{optional}</span>}</label>
    {children}
    {error && <p className={s.fieldError} id={id + '-error'}>{error}</p>}
  </div>;
}

export function GeneralApplication({ locale, initialService, production = false }: { production?: boolean; locale: Locale; initialService: ServiceId | '' }) {
  const c = applicationCopy[locale];
  const evaluationLabels = useTranslations('evaluationApplication');
  const ic = intakeCopy[locale];
  const pc = preevaluationCopy(locale);
  const router = useRouter();
  const [submitPhase, setSubmitPhase] = useState<SubmitPhase>('idle');
  const submitting = submitPhase !== 'idle';
  const [submitError, setSubmitError] = useState('');
  const sweepModule = useRef<typeof import('@/components/liquid-glass/glass-sweep') | null>(null);
  const [submitted,setSubmitted]=useState<SubmittedApplication|null>(null);
  const submitLock=useRef(false);
  const attempts = useRef<Partial<Record<ConnectedService, SubmissionAttempt>>>({});
  const ec = evaluationCopy[locale];
  const dc = deliveryCopy[locale];
  const [data, setData] = useState<ApplicationDraft>(() => initialDraft(initialService));
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step === 2 && !sweepModule.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void import('@/components/liquid-glass/glass-sweep').then(module => { sweepModule.current = module; }).catch(() => {});
    }
  }, [step]);
  const compact = useCompactLayout();
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const [restored, setRestored] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const errors = showErrors ? validateStep(data, step) : {};
  const [officeChanged, setOfficeChanged] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  const countries = countryOptions(locale);
  const labels = [c.step0, c.step1, c.step2];
  const services = {
    'pre-evaluation': { title: c.preeval, description: c.preevalDescription },
    evaluation: { title: c.evaluation, description: c.evaluationDescription },
    translation: { title: c.translation, description: c.translationDescription },
  };
  const serviceHelpLabel = c.serviceIntroduction + ' · ' + c.sampleNewTab;
  const officeNames: Record<string, string> = { miami: c.miami, boston: c.boston, la: c.la, sf: c.sf, nyc: c.nyc };
  const pronounNames: Record<string, string> = { mr: c.pronounsMr, ms: c.pronounsMs, mx: c.pronounsMx };
  const purposes = [{ value: 'uscis', label: c.purposeUscis }, { value: 'education', label: c.purposeEducation }, { value: 'employment', label: c.purposeEmployment }, { value: 'other', label: c.purposeOther }];
  const translations = [{ value: 'certified', label: c.certified }, { value: 'general', label: c.general }, { value: 'technical', label: c.technical }, { value: 'unsure', label: c.unsure }];
  const errorText = { required: c.required, email: c.invalidEmail, phone: c.invalidPhone, date: c.invalidDate, dateOrder: c.invalidOrder, country: c.invalidCountry, languages: c.invalidLanguages, office: c.invalidOffice, pronouns: c.invalidPronouns, birthDate: c.invalidBirthDate, evaluationSelection: ec.selectionError, evaluationTier: ec.tierError, evaluationEducation: ec.educationError, shipping: dc.shippingError, postal: dc.postalError, copies: dc.copiesError };

  useEffect(() => {
    try {
      for (const service of ['evaluation', 'pre-evaluation'] as const) {
        const raw = sessionStorage.getItem(submissionKey(service)) || (service === 'evaluation' ? sessionStorage.getItem(DRAFT_KEY + '-submission') : null);
        const restoredAttempt = restoreSubmissionAttempt(raw, service);
        if (restoredAttempt) attempts.current[service] = restoredAttempt;
      }
      const draft = restoreDraft(sessionStorage.getItem(DRAFT_KEY) || '');
      if (draft) {
        const changed = initialService && initialService !== draft.data.service;
        setData(changed ? selectService(draft.data, initialService) : draft.data);
        setStep(changed ? 0 : draft.step); setRestored(true);
      }
      const service = initialService || draft?.data.service;
      if (service === 'evaluation' || service === 'pre-evaluation') {
        const result = attempts.current[service]?.result;
        if (result) setSubmitted(result);
      }
    } catch { /* Draft storage is optional; the form still works without it. */ }
    setReady(true);
  }, [initialService]);
  useEffect(() => {
    if (!ready || submitted) return;
    try {
      if (!data.contactName && !data.email && !data.phone && !data.service) {
        sessionStorage.removeItem(DRAFT_KEY); setSaved(false); return;
      }
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, updatedAt: Date.now(), data, step })); setSaved(true);
    } catch { setSaved(false); }
  }, [data, step, ready, submitted]);

  function update(key: keyof ApplicationDraft, value: string) {
    setData(current => ({ ...current, [key]: value }));
  }
  function updateEducation(index: number, key: keyof EducationDraft, value: string) {
    setData(current => ({ ...current, educations: current.educations.map((education, i) => i === index ? { ...education, [key]: value } : education) }));
  }
  function chooseService(service: ServiceId) {
    const next = selectService(data, service);
    setOfficeChanged(Boolean(data.office && !next.office)); setData(next);
    const url = new URL(window.location.href); url.searchParams.set('service', service);
    window.history.replaceState(window.history.state, '', url);
  }
  function updateEvaluation(value: EvaluationRequest) {
    setData(current => ({ ...current, evaluationRequest: value }));
  }
  function updateDelivery(value: ReportDelivery) {
    setData(current => ({ ...current, evaluationDelivery: value }));
  }
  function navigate(target: number) {
    if (target < 0 || target > 2) return;
    if (target > step) {
      for (let index = 0; index < target; index++) {
        const found = validateStep(data, index);
        if (Object.keys(found).length) {
          setShowErrors(true); setStep(index);
          requestAnimationFrame(() => errorBox.current?.focus()); return;
        }
      }
    }
    setShowErrors(false); setStep(target); setRestored(false);
    requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  }
  async function submitApplication(form: HTMLFormElement) {
    const service = data.service;
    if (submitLock.current || submitted || (service !== 'evaluation' && service !== 'pre-evaluation')) return;
    for (const index of [0, 1, 2]) {
      if (Object.keys(validateStep(data, index)).length) {
        setShowErrors(true);
        setStep(index);
        requestAnimationFrame(() => errorBox.current?.focus());
        return;
      }
    }
    submitLock.current = true;
    setSubmitPhase('saving');
    setSubmitError('');
    const work = (async (): Promise<SubmittedApplication> => {
      const payload = JSON.stringify({locale,data});
      // Each service retains its own key across uncertain responses, edits and reloads.
      const attempt = attempts.current[service] ??= {requestId: crypto.randomUUID(), payload};
      attempt.payload = payload;
      try { sessionStorage.setItem(submissionKey(service), JSON.stringify(attempt)); } catch { /* In-memory retry remains available. */ }
      const endpoint = service === 'pre-evaluation' ? '/api/pre-evaluation/applications' : '/api/application-intake';
      const response = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({requestId:attempt.requestId,locale,data}), signal:AbortSignal.timeout(30000)});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (typeof result.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(result.id)) throw new Error('invalid_response');
      const receipt = { id: result.id, service };
      attempt.result = receipt;
      try { sessionStorage.setItem(submissionKey(service), JSON.stringify(attempt)); sessionStorage.removeItem(DRAFT_KEY); } catch { /* The server result is already saved. */ }
      return receipt;
    })();

    const showReceipt = async () => {
      const receipt = await work;
      if (!form.isConnected) return;
      flushSync(() => {
        setSubmitted(receipt);
        setSubmitPhase('idle');
      });
      submitLock.current = false;
      window.scrollTo({ top: 0, behavior: 'instant' });
      heading.current?.focus({ preventScroll: true });
      if (service === 'pre-evaluation') router.push(resultPath(locale, receipt.id) + '#documents');
    };

    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    try {
      await playSubmitTransition(button, sweepModule.current, work, () => setSubmitPhase('saved'), showReceipt);
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      setSubmitError(['idempotency_conflict', 'duplicate_conflict'].includes(code) ? ic.conflict : code === 'invalid_application' ? pc.invalid_application : ic.failed);
      setSubmitPhase('idle');
      submitLock.current = false;
    }
  }
  function reset() {
    attempts.current={};setSubmitted(null);setSubmitError('');try{
      sessionStorage.removeItem(DRAFT_KEY + '-submission');
      for (const service of ['evaluation', 'pre-evaluation'] as const) sessionStorage.removeItem(submissionKey(service));
    }catch{}
    setData(initialDraft()); setStep(0); setShowErrors(false); setRestored(false); setOfficeChanged(false);
    const url = new URL(window.location.href); url.searchParams.delete('service');
    window.history.replaceState(window.history.state, '', url);
    requestAnimationFrame(() => heading.current?.focus());
  }
  const accessibility = (id: string) => ({
    id, name: id, 'aria-invalid': Boolean(errors[id]),
    'aria-describedby': errors[id] ? id + '-error' : undefined,
  });
  const input = (key: keyof ApplicationDraft, label: string, options: { type?: 'email' | 'tel'; autoComplete?: string; placeholder?: string; requiredMark?: boolean; optional?: boolean } = {}) => {
    const { requiredMark, optional, ...props } = options;
    return <Field id={key} label={label} requiredMark={requiredMark} error={errors[key] && errorText[errors[key]]}>
      <ApplicationInput {...props} {...accessibility(key)} required={!optional} maxLength={key === 'email' ? 254 : data.service === 'pre-evaluation' && ['firstName', 'middleName', 'lastName'].includes(key) ? 200 : 300} value={data[key] as string} onValueChange={next => update(key, next)} />
    </Field>;
  };
  const select = (key: 'purpose' | 'translationType', label: string, placeholder: string, options: { value: string; label: string }[]) => <Field id={key} label={label} requiredMark className={key === 'purpose' ? s.inlineSelectField : undefined} error={errors[key] && errorText[errors[key]]}>
    <ApplicationSelect {...accessibility(key)} value={data[key]} required onChange={next => update(key, next)}
      placeholder={placeholder} options={options} />
  </Field>;
  const reviewRow = (label: string, value: string) => <div><dt>{label}</dt><dd>{value || '—'}</dd></div>;
  const activeEducations = data.service === 'pre-evaluation' ? data.educations.slice(0, 1) : data.educations;

  if(submitted) {
    const preeval = submitted.service === 'pre-evaluation';
    const destination = preeval ? resultPath(locale, submitted.id) + '#documents' : statusPath(submitted.id, locale);
    return <div className={s.shell}>
      <section className={s.receipt}>
        <p className={s.eyebrow}>{preeval ? pc.eyebrow : production ? ic.status : ic.test}</p>
        <h1 ref={heading} tabIndex={-1}>{ic.saved}</h1>
        <p>{ic.id}: <strong>{submitted.id}</strong></p>
        <p>{preeval ? pc.savedHint : ic.note}</p>
        {!preeval && !production && <><p>{ic.pilotNote}</p><p>{ic.next}</p></>}
        <div className={receiptLayout.actions}>
          <a className={s.primary} href={destination}>{preeval ? c.submit : ic.open}<ArrowRight size={18}/></a>
          <button type="button" className={s.secondary} onClick={reset}>{ic.newApplication}</button>
        </div>
      </section>
    </div>;
  }
  const termsField = data.service === 'evaluation' ? 'evaluationTerms' : 'preevaluationTerms';
  const applicationNotices = [
    ...(data.service === 'evaluation' ? [{
      value: 'before-apply', label: c.beforeApply, body: c.beforeApplyDescription, closeLabel: c.closeNotice,
    }] : []),
    { value: 'documents', label: c.documentsNotice, body: data.service === 'evaluation' && !production ? ic.before : c.uploadLater, closeLabel: c.closeNotice },
  ];
  const summaryDetails = <>
    <dl>{reviewRow(c.serviceLabel, data.service ? services[data.service].title : c.notSelected)}{reviewRow(c.officeLabel, data.office ? officeNames[data.office] : c.notSelected)}{reviewRow(c.contactLabel, data.contactName.trim() || c.notEntered)}</dl>
          {data.service === 'evaluation' && step > 0 && <EvaluationFees locale={locale} value={data.evaluationRequest} delivery={data.evaluationDelivery} educations={data.educations} compact />}
          {data.service === 'pre-evaluation' && <PreevaluationFees locale={locale} />}
  </>;
  return <div className={s.shell} data-application-glass="">
    <div className={s.introduction}><h1>{c.title}</h1></div>
    {((data.service === 'evaluation' && !production) || data.service === 'translation') && <div className={s.preview}><Info size={17} aria-hidden="true" /><p><strong>{data.service==='evaluation'?ic.pilot:c.preview}</strong><span>{data.service==='evaluation'?ic.pilotNote:c.previewNote}</span></p></div>}
    <nav className={s.steps} aria-label={c.progress}>
      <div className={s.stepTrack}>
        <ol>{labels.map((label, index) => <li key={label}>
          <button type="button" onClick={() => navigate(index)} aria-current={index === step ? 'step' : undefined} disabled={!ready || submitting}>
            <StepOrb>{index < step ? <Check size={18} /> : index + 1}</StepOrb>
            <span>{label}</span>
          </button>
        </li>)}</ol>
        <div aria-hidden="true" className={s.stepSlider} style={{ transform: `translateX(${step * 100}%)` }}>
          <StepOrb current pulse={step}>{step + 1}</StepOrb>
        </div>
      </div>
    </nav>
    <div className={s.layout}>
      <form className={s.entryForm} noValidate onSubmit={event => { event.preventDefault(); if (step < 2) navigate(step + 1); else void submitApplication(event.currentTarget); }}>
        {step === 1 ? (
          <h2 className={s.stepFocus} ref={heading} tabIndex={-1}>{c.step1}</h2>
        ) : <div className={s.formHeading}>
          <h2 ref={heading} tabIndex={-1}>{step === 0 ? c.heading0 : c.heading2}</h2>
          <p>{step === 0 ? c.intro0 : c.intro2}</p>
        </div>}
        <fieldset className={s.fields} disabled={!ready || submitting}>
          <legend className={s.srOnly}>{labels[step]}</legend>
          {Object.keys(errors).length > 0 && <div ref={errorBox} tabIndex={-1} className={s.errorBox} role="alert">{c.errorIntro}</div>}
          {restored && <p className={s.restored} role="status"><RotateCcw size={15} aria-hidden="true" />{c.restored}</p>}
          {step === 0 && <>
            <section className={s.section} aria-labelledby="contact-title"><h3 id="contact-title">{c.contactHeading}</h3>
              {input('contactName', c.contactName, { requiredMark: true, placeholder: c.contactPlaceholder, autoComplete: 'organization' })}
              <div className={`${s.grid} ${s.compactFields}`}>
                {input('email', c.email, { requiredMark: true, type: 'email', autoComplete: 'email', placeholder: c.emailPlaceholder })}
                {input('phone', c.phone, { requiredMark: true, type: 'tel', autoComplete: 'tel', placeholder: c.phonePlaceholder })}
              </div>
            </section>
            <fieldset className={s.section} data-field-error={errors.service ? true : undefined} aria-labelledby="service-question">
              <legend className={s.sectionLegend}>
                <span className={s.serviceQuestion}>
                  <span id="service-question">{c.serviceHeading}</span>
                  <a className={s.evaluationHelp} href={siteOrigin + getPathname({ locale, href: '/' }) + '#services'}
                    target="_blank" rel="noopener noreferrer" aria-label={serviceHelpLabel} title={serviceHelpLabel}>
                    <CircleHelp size={21} aria-hidden="true" />
                  </a>
                </span>
              </legend>
              <p className={s.sectionHint}>{c.serviceHint}</p>
              <div className={s.serviceList}>
                {selectableServices.map(id => (
                  <label key={id} className={s.serviceOption}>
                    <Radio name="service" value={id} checked={data.service === id} required
                      aria-labelledby={id + '-label'} aria-invalid={Boolean(errors.service)}
                      aria-describedby={id + '-description' + (errors.service ? ' service-error' : '')}
                      onChange={() => chooseService(id)} />
                    <span className={s.serviceOptionText}>
                      <strong id={id + '-label'} className={s.serviceName}>
                        {id === 'pre-evaluation' ? <GraduationCap aria-hidden="true" /> : <FileCheck2 aria-hidden="true" />}
                        {services[id].title}
                      </strong>
                      <span id={id + '-description'}>{services[id].description}</span>
                    </span>
                  </label>
                ))}
              </div>
              {errors.service && <p className={s.fieldError} id="service-error">{errorText[errors.service]}</p>}
            </fieldset>
            <div className={s.officeSection} data-field-error={errors.office ? true : undefined}>
              <ApplicationSelect
                className={s.officeSelect}
                name="office"
                label={c.officeHeading}
                placeholder={c.select}
                required
                disabled={!data.service || !ready || submitting}
                aria-invalid={Boolean(errors.office)}
                aria-describedby={errors.office ? 'office-hint office-error' : 'office-hint'}
                value={data.office}
                options={data.service ? serviceOffices[data.service].map(value => ({ value, label: officeNames[value] })) : []}
                onChange={value => { update('office', value); setOfficeChanged(false); }}
              />
              <p className={s.hint} id="office-hint">{data.service ? c.officeHint : c.officeEmpty}</p>
              {errors.office && <p className={s.fieldError} id="office-error">{errorText[errors.office]}</p>}
              {officeChanged && <p className={s.fieldError} role="status">{c.officeChanged}</p>}
            </div>
          </>}
          {step === 1 && <>
            {data.service === 'translation' ? <section className={s.section}>
              <div className={s.grid}>{input('sourceLanguage', c.sourceLanguage, { placeholder: c.sourcePlaceholder })}{input('targetLanguage', c.targetLanguage, { placeholder: c.targetPlaceholder })}</div>
              {select('translationType', c.translationType, c.translationSelect, translations)}
            </section> : <>
              <section className={`${s.section} ${s.compactFields}`}><h3>{c.personHeading}</h3><p className={s.sectionHint}>{c.personHint}</p>
                <div className={s.grid}>
                  <Field id="pronouns" label={c.pronouns} requiredMark error={errors.pronouns && errorText[errors.pronouns]}>
                    <ApplicationSelect {...accessibility('pronouns')} required value={data.pronouns} onChange={next => update('pronouns', next)}
                      placeholder={c.pronounsSelect} options={pronounIds.map(value => ({ value: value, label: pronounNames[value] }))} />
                  </Field>
                  <Field id="dateOfBirth" label={c.dateOfBirth}
                    error={errors.dateOfBirth && errorText[errors.dateOfBirth]}>
                    <ApplicationDatePicker mode="date" compact={compact} id="dateOfBirth" label={c.dateOfBirth} locale={locale}
                      value={data.dateOfBirth} invalid={Boolean(errors.dateOfBirth)} onChange={next => update('dateOfBirth', next)} />
                  </Field>
                </div>
                {data.service === 'pre-evaluation' && <Field id="residenceCountry" label={pc.country} requiredMark error={errors.residenceCountry && errorText[errors.residenceCountry]}>
                  <ApplicationSelect {...accessibility('residenceCountry')} required value={data.residenceCountry} onChange={next => update('residenceCountry', next)}
                    placeholder={c.select} options={countries} />
                </Field>}
                <div className={s.nameGrid}>
                  {input('firstName', c.firstName, { requiredMark: true, autoComplete: 'off' })}{input('middleName', c.middleName, { optional: true, autoComplete: 'off' })}{input('lastName', c.lastName, { requiredMark: true, autoComplete: 'off' })}
                </div>
              </section>
              <section className={s.section}><h3>{c.educationHeading}</h3><p className={s.sectionHint}>{c.educationHint}</p>
                {activeEducations.map((education, index) => <fieldset className={s.education} key={index} aria-labelledby={`qualification-title-${index}`}>
                  <legend><span className={s.educationHeader}>
                    <span id={`qualification-title-${index}`}>{c.educationRecord} {index + 1}</span>
                    {index > 0 && <button type="button" className={s.removeEducation} aria-label={`${c.remove} ${c.educationRecord} ${index + 1}`}
                      onClick={() => setData(current => ({
                        ...current,
                        educations: current.educations.filter((_, i) => i !== index),
                        evaluationRequest: removeEvaluationEducation(current.evaluationRequest, index),
                      }))}>
                      <Trash2 size={15} aria-hidden="true" />{c.remove}
                    </button>}
                  </span></legend>
                  <div className={s.grid}>{(['school', 'degree', 'country', 'start', 'end'] as const).map(key => {
                    const id = 'education.' + index + '.' + key;
                    const label = { school: c.school, country: c.studyCountry, degree: c.degree, start: c.start, end: c.end }[key];
                    return <Field key={key} id={id} label={label} requiredMark className={key === 'country' ? s.inlineSelectField : undefined} error={errors[id] && errorText[errors[id]]}>{key === 'country' ?
                      <ApplicationSelect {...accessibility(id)} required value={education[key]} onChange={next => updateEducation(index, key, next)}
                        placeholder={c.select} options={countries} /> :
                      key === 'start' || key === 'end' ? <ApplicationDatePicker mode="month" compact={compact} id={id} label={label} locale={locale}
                        invalid={Boolean(errors[id])} value={education[key]} onChange={next => updateEducation(index, key, next)} /> : <ApplicationInput {...accessibility(id)} required maxLength={data.service === 'pre-evaluation' ? 200 : 300} placeholder={key === 'school' ? c.schoolPlaceholder : c.degreePlaceholder} value={education[key]} onValueChange={next => updateEducation(index, key, next)} />}
                    </Field>;
                  })}</div>
                </fieldset>)}
                {data.service === 'evaluation' && <GlassButton size="sm" material="tinted" className={`${s.glassAction} ${s.addEducation}`} pull={false}
                  icon={<Plus aria-hidden="true" />} iconPosition="start" disabled={data.educations.length >= 10}
                  onClick={() => setData(current => ({ ...current, educations: [...current.educations, emptyEducation()] }))}>
                  {c.addEducation}
                </GlassButton>}
              </section>
              {data.service === 'evaluation' && <>
                <EvaluationServices locale={locale} value={data.evaluationRequest} educations={data.educations} errors={errors} onChange={updateEvaluation} />
                <ReportDeliveryFields locale={locale} value={data.evaluationDelivery} errors={errors} onChange={updateDelivery} />
                {select('purpose', c.purpose, c.purposeSelect, purposes)}
              </>}
              {data.service === 'pre-evaluation' && <p className={s.inlineNote}><Info size={17} aria-hidden="true" />{c.preevalNote}</p>}
            </>}
            <Field id="notes" label={c.notes} optional={c.optional}>
              <textarea id="notes" name="notes" rows={4} maxLength={3000} placeholder={data.service === 'evaluation' ? c.evaluationNotesPlaceholder : c.notesPlaceholder} aria-describedby={data.service === 'evaluation' ? 'evaluation-notes-help' : undefined} value={data.notes} onChange={event => update('notes', event.target.value)} />
              {data.service === 'evaluation' && <div id="evaluation-notes-help" className={s.notesHelp}><p>{c.evaluationNotesDescription}</p><p>{c.evaluationNotesHint}</p></div>}
            </Field>
            <GlassNotices items={applicationNotices} />
          </>}
          {step === 2 && <>
            <ApplicationReviewTemplate locale={locale} onEdit={navigate}
              contact={{ name: data.contactName, email: data.email, phone: data.phone, office: officeNames[data.office] }}
              service={data.service === 'translation' ? [
                [c.serviceLabel, c.translation], [c.translationType, translations.find(item => item.value === data.translationType)?.label],
                [c.sourceLanguage, data.sourceLanguage], [c.targetLanguage, data.targetLanguage],
              ] : [
                [c.serviceLabel, data.service && services[data.service].title], [c.pronouns, pronounNames[data.pronouns]],
                [evaluationLabels('fullName'), [data.firstName, data.middleName, data.lastName].filter(Boolean).join(' ')], [c.dateOfBirth, data.dateOfBirth],
                data.service === 'pre-evaluation' ? [pc.country, countryLabel(data.residenceCountry, locale)] : [c.purpose, purposes.find(item => item.value === data.purpose)?.label],
              ]}
              education={data.service === 'translation' ? [] : activeEducations} notes={data.notes}
              delivery={data.service === 'evaluation' && <DeliveryReview locale={locale} value={data.evaluationDelivery} email={data.email} />}
              fees={data.service === 'evaluation' && <EvaluationFees locale={locale} value={data.evaluationRequest} delivery={data.evaluationDelivery} educations={data.educations} />}
            />
            {data.service === 'pre-evaluation' && <section className={s.reviewSection}>
              <h3>{pc.total}</h3><PreevaluationFees locale={locale} /><p className={s.sectionHint}>{pc.note}</p>
            </section>}
            <GlassNotices items={[...applicationNotices, {
              value: 'after-confirmation',
              label: c.laterTitle,
              body: data.service === 'evaluation' && !production ? ic.before : [c.laterEmail, c.laterFiles].join(locale === 'zh' ? '' : ' '),
              closeLabel: c.closeNotice,
            }]} />
            {(data.service === 'evaluation' || data.service === 'pre-evaluation') && <>
              <label className={s.termsChoice} data-field-error={errors[termsField] ? true : undefined}>
                <Checkbox {...accessibility(termsField)} required checked={data[termsField]}
                  onChange={checked => setData(current => ({ ...current, [termsField]: checked }))} />
                <span>{pc.terms} <a href={getPathname({locale,href:'/terms'})} target="_blank" rel="noopener noreferrer">{pc.termsLink}</a></span>
              </label>
              {errors[termsField] && <p className={s.fieldError} id={termsField + '-error'}>{c.required}</p>}
            </>}
          </>}
        </fieldset>
        <div className={s.actions}>
          <GlassButtonGroup aria-label={c.progress} className={s.stepGroup} loop={false}>
            {step > 0 && (
              <GlassButtonGroup size="lg" className={s.stepBack}>
                <GlassButtonGroupItem reveal={c.back} disabled={submitting} onClick={() => navigate(step - 1)}>
                  <ArrowLeft aria-hidden="true" />
                </GlassButtonGroupItem>
              </GlassButtonGroup>
            )}
            {step < 2 && <GlassButtonGroup size="lg" className={s.stepForward}>
              <GlassButtonGroupItem type="submit" reveal={step === 1 ? c.review : c.next} disabled={!ready || submitting}>
                <ArrowRight aria-hidden="true" />
              </GlassButtonGroupItem>
            </GlassButtonGroup>}
          </GlassButtonGroup>
          {step === 2 && <ApplicationSubmitButton
            phase={submitPhase} label={data.service === 'evaluation' ? ic.submit : c.submit}
            pendingLabel={ic.sending} successLabel={ic.submitted} aria-describedby="submission-note"
            disabled={!ready || (data.service !== 'evaluation' && data.service !== 'pre-evaluation')}
          />}
        </div>
        {step === 2 && <p className={s.submissionNote} id="submission-note">{data.service==='evaluation'?ic.note:data.service==='pre-evaluation'?c.uploadLater:c.notConnected}</p>}{submitError&&<p className={s.errorBox} role="alert">{submitError}</p>}
        <div className={s.draftBar}>
          <span><Save size={14} aria-hidden="true" />{saved ? c.saved : c.notSaved}</span>
          <GlassDialog alert>
            <GlassButtonGroup size="lg" className={s.startOver} aria-label={c.clear}>
              <GlassDialogTrigger asChild disabled={!ready || submitting}>
                <GlassButtonGroupItem reveal={c.clear}><RotateCcw aria-hidden="true" /></GlassButtonGroupItem>
              </GlassDialogTrigger>
            </GlassButtonGroup>
            <GlassDialogContent initialFocus="[data-keep-editing]">
              <GlassDialogTitle>{c.clearQuestion}</GlassDialogTitle>
              <GlassDialogFooter>
                <GlassDialogClose data-keep-editing="">{c.cancel}</GlassDialogClose>
                <GlassDialogClose variant="destructive" onClick={reset}>{c.clearConfirm}</GlassDialogClose>
              </GlassDialogFooter>
            </GlassDialogContent>
          </GlassDialog>
        </div>
      </form>
      <aside className={s.aside}>
        {compact && step < 2 && <div className={s.summaryDock}>
          <GlassPopover>
            <GlassPopoverTrigger type="button" className={s.summaryTrigger}><ClipboardCheck aria-hidden="true" />{c.viewSummary}</GlassPopoverTrigger>
            <GlassPopoverContent over="edge" side="top" align="end" className={s.summaryPopover}>
              <div className={s.summaryHeading}>
                <GlassPopoverTitle>{c.summary}</GlassPopoverTitle>
                <GlassPopoverCloseIcon label={c.closeSummary} />
              </div>
              <div className={s.summaryBody}>{summaryDetails}</div>
            </GlassPopoverContent>
          </GlassPopover>
        </div>}
        {!compact && <GlassCard className={s.summary} tint={sidebarCardTint}><div className={s.summaryHeading}><ClipboardCheck size={22} strokeWidth={1.6} aria-hidden="true" /><h2>{c.summary}</h2></div>
          {summaryDetails}
          <p className={s.summaryNote}>{c.summaryNote}</p>
          <ol className={s.miniSteps}>{labels.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} className={index <= step ? s.miniActive : undefined}>
            <StepOrb current={index === step}>{index < step ? <Check size={13} /> : index + 1}</StepOrb>{label}
          </li>)}</ol>
        </GlassCard>}
        <section className={s.help}>
          <h3>{c.helpTitle}</h3>
          <p>{c.helpBody}</p>
          <GlassButton asChild size="sm" className={s.glassAction} icon={<Phone aria-hidden="true" />} iconPosition="start" pull={false}>
            <a href={phoneHref(irvinePhone)} aria-label={`${c.la} · ${irvinePhone}`}>{irvinePhone}</a>
          </GlassButton>
        </section>
      </aside>
    </div>
  </div>;
}
