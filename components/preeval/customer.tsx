"use client";
import { ApplicationReviewTemplate } from "@/components/application/review-template";
import { applicationCopy } from "@/lib/application/copy";
import { UploadRecovery } from "@/components/documents/upload-recovery";
import { PreevalDocumentUploader } from "./document-uploader";
import { FileDropzone } from "@/components/documents/upload-panel";
import documentStyles from "@/components/documents/documents.module.css";
import { useTranslations } from "next-intl";
import { ApplicationDate } from "@/components/application-date";
import { countryOptions, countryLabel } from "@/lib/legacy-application/countries";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { copy, errorText, stateLabel } from "@/lib/preeval/copy";
import { uploadDocuments, validateDocuments } from "@/lib/preeval/upload-client";
import {
  BASE_CENTS,
  pathFor,
} from "@/lib/preeval/domain";
import { checkoutTotal } from "@/lib/application/checkout-pricing";
import s from "./preeval.module.css";

export async function api(path: string, body?: unknown) {
  const res = await fetch("/api/pre-evaluation/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body instanceof FormData
        ? undefined
        : body === undefined
          ? undefined
          : { "Content-Type": "application/json" },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "service_unavailable");
  return data;
}
export function Prices({ locale, base = BASE_CENTS, total = checkoutTotal(base) }: { locale: string; base?: number; total?: number }) {
  const t = copy(locale),
    format = (n: number) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "USD",
      }).format(n / 100);
  return (
    <>
      <div className={s.summary}>
        <span>{t.price}</span>
        <strong>{format(base)}</strong>
      </div>
      <div className={s.summary}>
        <span>{t.fee}</span>
        <span>{format(total - base)}</span>
      </div>
      <div className={s.summary}>
        <strong>{t.total}</strong>
        <strong>{format(total)}</strong>
      </div>
    </>
  );
}
export function ApplicationForm({ locale }: { locale: string }) {
  const fileCopy = useTranslations("documents");
  const t = copy(locale),
    [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [values, setValues] = useState<Record<string, string>>({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    country: "",
    schoolName: "",
    countryOfStudy: "",
    degreeObtained: "",
    startDate: "",
    endDate: "",
  });
  const [terms, setTerms] = useState(false);
  const [documents, setDocuments] = useState<File[]>([]);
  const [restored, setRestored] = useState(false);
  const requestId = useRef("");
  useEffect(() => {
    requestId.current = crypto.randomUUID();
    try {
      requestId.current = sessionStorage.getItem("aet-pre-evaluation-request") || requestId.current;
      sessionStorage.setItem("aet-pre-evaluation-request", requestId.current);
      const saved = JSON.parse(sessionStorage.getItem("aet-pre-evaluation-draft") || "null");
      if (saved?.values && typeof saved.values === "object") {
        setValues(previous => Object.fromEntries(Object.keys(previous).map(key => [key, typeof saved.values[key] === "string" ? saved.values[key] : ""])));
        setStep([0, 1, 2].includes(saved.step) ? saved.step : 0);
      }
    } catch { /* The form remains usable when browser storage is unavailable. */ }
    setRestored(true);
  }, []);
  useEffect(() => {
    if (!restored) return;
    try { sessionStorage.setItem("aet-pre-evaluation-draft", JSON.stringify({ values, step })); }
    catch { /* Saving a draft is optional. */ }
  }, [values, step, restored]);
  function reset() {
    if (!confirm(t.resetPrompt)) return;
    setValues(previous => Object.fromEntries(Object.keys(previous).map(key => [key, ""])));
    setStep(0); setTerms(false); setDocuments([]); setError("");
    requestId.current = crypto.randomUUID();
    try {
      sessionStorage.removeItem("aet-pre-evaluation-draft");
      sessionStorage.setItem("aet-pre-evaluation-request", requestId.current);
    } catch { /* The form remains usable without storage. */ }
  }
  const fields =
    step === 0
      ? ["firstName", "middleName", "lastName", "email", "country"]
      : [
          "schoolName",
          "countryOfStudy",
          "degreeObtained",
          "startDate",
          "endDate",
        ];
  const submitting = useRef(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    const current = { ...values };
    if (step < 2) {
      const form = new FormData(event.currentTarget);
      for (const field of fields)
        current[field] = field.endsWith("Date") ? values[field] : String(form.get(field) || "");
      setValues(current);
    }
    if (
      step === 1 &&
      (!current.startDate ||
        !current.endDate ||
        current.startDate > current.endDate)
    ) {
      setError(t.invalid_dates);
      return;
    }
    if (step < 2) {
      setStep(step + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      if (documents.length) validateDocuments(documents);
      const data = await api("applications", {
        ...values,
        locale,
        terms,
        uploadsPending: documents.length > 0,
        requestId: requestId.current,
      });
      try {
        sessionStorage.removeItem("aet-pre-evaluation-request");
        sessionStorage.removeItem("aet-pre-evaluation-draft");
      } catch { /* Submission already succeeded. */ }
      let uploadFailed = false;
      if (documents.length) {
        try { await uploadDocuments(data.id, documents, api); }
        catch { uploadFailed = true; }
      }
      window.location.assign(data.url + (uploadFailed ? '&upload=retry' : ''));
    } catch (e) {
      setError(errorText(t, (e as Error).message));
      setBusy(false);
      submitting.current = false;
    }
  }
  return (
    <>
      <p className={s.eyebrow}>{t.eyebrow}</p>
      <h1 className={s.title}>{t.start}</h1>
      <p className={s.helper}>{t.required}</p>
      <p className={s.helper}>{t.draftHint}</p>
      <ol className={s.steps}>
        {[t.step1, t.step2, t.step3].map((label, index) => (
          <li
            key={label}
            className={index === step ? s.active : ""}
            aria-current={index === step ? "step" : undefined}
          >
            {label}
          </li>
        ))}
      </ol>
      <form onSubmit={onSubmit} className={s.card}>
        <div className={s.form}>
          {step < 2 ? (
            <>
              <h2>{step === 0 ? t.contact : t.education}</h2>
              {step === 1 && <p className={s.helper}>{t.hint}</p>}
              <div className={s.grid}>
                {fields.map((name) => (
                  <label
                    key={name}
                    className={
                      s.field +
                      (["email", "schoolName", "degreeObtained"].includes(name)
                        ? " " + s.wide
                        : "")
                    }
                  >
                    {t[name as keyof typeof t]}
                    {name.endsWith('Date') ? <ApplicationDate id={name} label={t[name as keyof typeof t]} value={values[name]} onChange={next => setValues(v => ({...v,[name]:next}))} locale={locale} /> : ['country', 'countryOfStudy'].includes(name) ? <select name={name} required value={values[name]} onChange={e => setValues(v => ({ ...v, [name]: e.target.value }))}>
                      <option value="">{t.chooseCountry}</option>
                      {countryOptions(locale).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select> : <input
                      name={name}
                      value={values[name]}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, [name]: e.target.value }))
                      }
                      required={name !== "middleName"}
                      maxLength={name === "email" ? 254 : 200}
                      type={
                        name === "email"
                          ? "email"
                          : name.endsWith("Date")
                            ? "month"
                            : "text"
                      }
                      autoComplete={
                        name === "firstName"
                          ? "given-name"
                          : name === "lastName"
                            ? "family-name"
                            : name === "middleName"
                              ? "additional-name"
                              : name === "email"
                                ? "email"
                                : name === "country"
                                  ? "country-name"
                                  : "off"
                      }
                    />}
                  </label>
                ))}
              </div>
              {step === 1 && <div className={documentStyles.embedded}><section className={documentStyles.panel}>
                <h3>{t.documents}</h3>
                <FileDropzone disabled={busy} accept=".pdf,.jpg,.jpeg,.png" rules={<span>{t.documentsBeforeSubmit}</span>}
                  onSelect={files => {
                    const selected = [...documents, ...Array.from(files)];
                    try { validateDocuments(selected); setDocuments(selected); setError(''); }
                    catch (e) { setError(errorText(t, (e as Error).message)); }
                  }} />
                {!!documents.length && <ul className={documentStyles.queue}>{documents.map((file,index) =>
                  <li key={index} className={documentStyles.headingRow}><strong className={documentStyles.fileName}>{file.name}</strong>
                    <button type="button" disabled={busy} aria-label={fileCopy('removeNamed',{name:file.name})}
                      onClick={() => setDocuments(current => current.filter((_,i) => i !== index))}>{fileCopy('remove')}</button></li>)}</ul>}
              </section></div>}
            </>
          ) : (
            <>
              <h2>{t.step3}</h2>
              <dl className={s.details}>
                {Object.entries(values)
                  .filter(([, value]) => value)
                  .map(([name, value]) => (
                    <div key={name}>
                      <dt>{t[name as keyof typeof t]}</dt>
                      <dd>{["country", "countryOfStudy"].includes(name) ? countryLabel(value, locale) : value}</dd>
                    </div>
                  ))}
              </dl>
              {documents.length > 0 && <p>{t.documents}: {documents.map(file => file.name).join(", ")}</p>}
              <Prices locale={locale} />
              <label className={s.check}>
                <input
                  type="checkbox"
                  checked={terms}
                  required
                  onChange={(e) => setTerms(e.target.checked)}
                />
                <span>
                  {t.terms}{" "}
                  <a href="/terms" target="_blank" rel="noreferrer">
                    {t.termsLink}
                  </a>
                </span>
              </label>
            </>
          )}
          {error && (
            <p role="alert" className={s.error}>
              {error}
            </p>
          )}
          <div className={s.buttons}>
            {step > 0 && (
              <button
                className={s.secondary}
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep(step - 1);
                  setError("");
                }}
              >
                {t.back}
              </button>
            )}
            <button
              className={s.button + " " + s.primary}
              disabled={busy || !restored}
              type="submit"
            >
              {busy ? (
                <LoaderCircle size={18} className={s.spinner} />
              ) : (
                <ArrowRight size={18} />
              )}{" "}
              {busy ? t.loading : step === 2 ? t.submit : t.next}
            </button>
            <button className={s.secondary} type="button" onClick={reset} disabled={busy}>{t.reset}</button>
          </div>
        </div>
      </form>
      <p className={s.note}>{t.note}</p>
    </>
  );
}
export function ApplicationResult({
  locale,
  id,
  showCancel,
  readOnlyApplication,
}: {
  locale: string;
  id: string;
  showCancel: boolean;
  readOnlyApplication?: Record<string, unknown>;
}) {
  const openedDocuments = useRef(false);
  const latestRead = useRef(0);
  const t = copy(locale),
    [app, setApp] = useState<any>(readOnlyApplication ?? null),
    [loadError, setLoadError] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(""),
    [cancelled, setCancelled] = useState(false);
  async function load() {
    const request = ++latestRead.current;
    try {
      const next = await api("applications/" + id);
      if (request !== latestRead.current) return false;
      setApp(next);
      setLoadError("");
      return true;
    } catch (e) {
      if (request !== latestRead.current) return false;
      setLoadError(errorText(t, (e as Error).message));
      return false;
    }
  }
  useEffect(() => {
    if (readOnlyApplication) return;
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    void load().then(async loaded => {
      if (loaded && active) timer = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 10000);
      if (loaded && active && new URLSearchParams(location.search).get("checkout") === "success") {
        try { await api("applications/" + id + "/reconcile", {}); if (active) await load(); }
        catch { if (active) setError(t.service_unavailable); }
      }
    });
    if (new URLSearchParams(location.search).get('upload') === 'retry') setError(t.documentRetry);
    setCancelled(
      new URLSearchParams(location.search).get("checkout") === "cancelled",
    );
    return () => { active = false; ++latestRead.current; clearInterval(timer); };
  }, [id, locale, readOnlyApplication]);
  useEffect(() => {
    if (app && !openedDocuments.current && window.location.hash === '#documents') {
      openedDocuments.current = true;
      document.getElementById('documents')?.scrollIntoView({block:'start'});
    }
  }, [app]);
  async function action(name: string, body: Record<string, unknown> = {}) {
    if (readOnlyApplication || (name === 'checkout' && !app?.can_checkout)) return;
    setBusy(name);
    setError("");
    try {
      if (name === "checkout") {
        const result = await api("applications/" + id + "/checkout", {locale});
        location.assign(result.url);
      } else {
        await api("applications/" + id + "/" + name, body);
        await load();
      }
    } catch (e) {
      if (name === 'checkout') await load();
      setError(errorText(t, (e as Error).message));
    } finally {
      setBusy("");
    }
  }
  if (!app)
    return (
      <>
        <h1 className={s.title}>{t.resultTitle}</h1>
        {(error || loadError) ? (
          <>
            <p className={s.error} role="alert">
              {error || loadError}
            </p>
            <a className={s.secondary} href={pathFor(locale, "/status")}>{t.checkAnother}</a>
          </>
        ) : (
          <p role="status">{t.loading}</p>
        )}
      </>
    );
  const reviewLocale = locale === "zh" || locale === "es" ? locale : "en";
  const c = applicationCopy[reviewLocale];
  const name = [app.first_name, app.middle_name, app.last_name].filter(Boolean).join(" ");
  const offices: Record<string, string> = {miami: c.miami, la: c.la, sf: c.sf, boston: c.boston};
  const pronouns: Record<string, string> = {mr: c.pronounsMr, ms: c.pronounsMs, mx: c.pronounsMx};
  const label = (value: string) => stateLabel(locale, value);
  const inactive = app.status === 'cancelled' || ['refunded','partially_refunded'].includes(app.payment_status);
  const review = !inactive && app.requires_review;
  const requested = !inactive && !review && app.status === 'needs_information';
  const showCheckout = !inactive && !requested && !review && app.can_checkout === true;
  const released = !inactive && !review && app.status === 'completed' && ['paid','waived'].includes(app.payment_status) && app.result;
  const previous = !inactive && app.payment_status === 'paid' && !released && app.previous_result;
  const visibleResult = released || previous;
  return (
    <>
      <p className={s.eyebrow}>{t.eyebrow}</p>
      <h1 className={s.title}>{t.resultTitle}</h1>
      <p>
        <CheckCircle2 size={18} /> {t.saved}
      </p>
      <p className={s.id}>
        {t.id}: {app.id}
      </p>
      <p className={s.helper}>{readOnlyApplication
        ? ({en:'Production application · Read only',zh:'生产环境申请 · 仅供查看',es:'Solicitud de producción · Solo lectura'})[reviewLocale]
        : t.savedHint}</p>
      <div className={s.statusbar}>
        <span className={s.badge} data-state={app.status}>
          {review ? t.reviewLabel : label(app.status)}
        </span>
        <span className={s.badge} data-state={app.payment_status}>
          {t.payment}: {label(app.payment_status)}
        </span>
        {!review && !requested && <span className={s.badge} data-state={app.ai_status}>
          {t.processing}: {label(app.ai_status)}
        </span>}
      </div>
      {!inactive && <section className={s.card} aria-live="polite">
        <h2>{requested ? t.requestHeading : review ? t.reviewLabel : t.analysisTitle}</h2>
        {requested && app.customer_message && <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',
          borderInlineStart:'3px solid var(--action-blue)',paddingInlineStart:14,marginBlockEnd:14}}>{app.customer_message}</p>}
        <p>{review ? t.reviewHint : requested ? t.requestHint :
          app.can_skip_documents ? t.analysisChoice : app.uploads_pending ? t.analysisUploads : app.ai_status === 'failed' ? (app.document_issue ? t.analysisDocuments : t.analysisFailed) :
          app.ai_status === 'running' ? t.analysisRunning : app.ai_status === 'completed' ? (released ? t.analysisResultReady : showCheckout ? t.analysisComplete : t.waiting) : t.analysisQueued}</p>
        {!readOnlyApplication && requested && <a className={s.secondary} style={{marginBlockStart:12}} href="#documents">{t.upload}</a>}
        {!readOnlyApplication && !review && !requested && !app.uploads_pending && app.ai_status === 'failed' && <button className={s.secondary} disabled={!!busy} onClick={() => action('retry-ai')}>{t.retryAnalysis}</button>}
      </section>}
      {cancelled && <p className={s.notice}>{t.cancelledCheckout}</p>}
      {(error || loadError) && (
        <p role="alert" className={s.error}>
          {error || loadError}
        </p>
      )}
      <ApplicationReviewTemplate locale={reviewLocale}
        contact={{ name: app.contact_name, email: app.email, phone: app.phone, office: offices[app.office] || app.office }}
        service={[
          [c.serviceLabel, c.preeval], [c.pronouns, pronouns[app.pronouns] || app.pronouns], [c.personHeading, name],
          [c.dateOfBirth, app.date_of_birth], [t.country, countryLabel(app.country || "", locale)],
        ]}
        education={app.education ? [{
          school: app.education.school_name, degree: app.education.degree_obtained, country: app.education.country_of_study || "",
          start: app.education.start_date, end: app.education.end_date,
        }] : []}
        notes={app.customer_notes}
      />
      {(visibleResult || inactive || showCheckout || app.payment_status === 'paid' && !review && !requested) &&
      <section className={s.card + " " + s.result}>
        <h2>{previous ? t.previousHeading : t.result}</h2>
        {visibleResult ? (
          <>
            {previous && <p>{t.previousHint}</p>}
            <strong>{visibleResult.result}</strong>
            <h3>{t.reasoning}</h3>
            <p>{visibleResult.reasoning}</p>
            <div className={s.resultActions}>
              <a className={s.button} href={pathFor(locale, '/application') + '?service=evaluation'}>
                {t.formal}
              </a>
              <a className={s.secondary} href={pathFor(locale, '/evaluation')}>
                {t.learnAboutEvaluation}
              </a>
            </div>
          </>
        ) : (
          <>
            <LockKeyhole size={26} />
            <p>
              {app.status === "cancelled"
                ? t.application_cancelled
                : ["refunded", "partially_refunded"].includes(app.payment_status)
                  ? t.refundNotice
                  : app.payment_status !== "paid"
                ? t.locked
                : app.ai_status === "failed"
                  ? t.failed
                  : t.waiting}
            </p>
            {showCheckout && (
                <>
                  <Prices locale={locale} base={app.base_cents} total={app.checkout_cents} />
                  {!readOnlyApplication && <div className={s.buttons}>
                    <button
                      className={s.button + " " + s.primary}
                      onClick={() => action("checkout")}
                      disabled={!!busy}
                    >
                      {busy === "checkout" ? t.loading : t.pay}
                    </button>
                  </div>}
                </>
              )}
          </>
        )}
      </section>}
      <section id="documents" className={s.card} style={{scrollMarginTop: 110}}>
        <h2>{locale === "en" ? "Supporting Documents" : t.documents}</h2>
        {readOnlyApplication ? <ul>{app.files.map((file:{id:string;name:string}) =>
          <li key={file.id} style={{overflowWrap:'anywhere'}}>{file.name}</li>)}</ul> : <>
        <p className={s.helper}>{t.uploadHint}</p>
        <PreevalDocumentUploader key={id} id={id} locale={locale} files={app.files} canUpload={app.status !== 'cancelled'}
          busy={busy} setBusy={setBusy} reload={load} api={api}>
          {app.can_skip_documents && <button type="button" className={s.secondary} disabled={!!busy} onClick={() => action('uploads-complete', {withoutDocuments:true})}>{t.skipDocuments}</button>}
          {!app.can_skip_documents && <UploadRecovery endpoint={`/api/pre-evaluation/applications/${id}/upload-recovery`}
            completeEndpoint={`/api/pre-evaluation/applications/${id}/uploads-complete`} revision={app} disabled={!!busy}
            onBusyChange={value => setBusy(value ? 'recovery' : '')} onChange={() => { setError(''); void load(); }} />}
        </PreevalDocumentUploader></>}
      </section>
      {!readOnlyApplication && showCancel && !["paid", "partially_refunded"].includes(app.payment_status) &&
        app.status !== "cancelled" && (
        <div className={s.buttons}>
          <button
            className={s.secondary}
            onClick={() => {
              if (confirm(t.cancelPrompt)) action("cancel");
            }}
            disabled={!!busy}
          >
            {t.cancel}
          </button>
        </div>
      )}
      <p className={s.note}>{t.note}</p>
    </>
  );
}
