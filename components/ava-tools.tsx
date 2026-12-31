"use client";

import { ArrowRight, Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import type { AvaView } from "@/lib/ava";
import { evaluationPreview, speedOf, type ToolOptions } from "@/lib/ava-evaluation";
import { evaluationCopy } from "@/lib/application/evaluation-copy";
import { evaluationServiceGroups } from "@/lib/application/evaluation";
import { resolveRequirements } from "@/lib/document-requirements/resolve-requirements";
import { countryOptions } from "@/lib/legacy-application/countries";
import { evaluationAdditionalDegree, hasEvaluationCutoff, pricingPolicy } from "@/lib/pricing";
import { formatMoney, formatPrice, formatTurnaround } from "@/lib/pricing-format";
import { GlassButton } from "./liquid-glass/glass-button";
import { GlassSelect } from "./liquid-glass/glass-select";
import { Checkbox, Radio } from "./ui/form-choice";
import { FormSelect } from "./ui/form-select";
import s from "./ava-tools.module.css";

type Props = {
  view: Exclude<AvaView, "chat">;
  options: ToolOptions;
  onChange: (options: ToolOptions) => void;
  onView: (view: AvaView) => void;
};

export default function AvaTools({ view, options, onChange, onView }: Props) {
  const locale = useLocale() as Locale;
  const t = useTranslations("ava.tools");
  const p = useTranslations("pricing");
  const guide = useTranslations("reportGuide");
  const docs = useTranslations("documentChecklist");
  const application = useTranslations("evaluationApplication");
  const copy = evaluationCopy[locale];
  const { country, checked } = options;

  const { id, count, request, rates, rate, line } = evaluationPreview(options);
  const money = (amount: number) => formatMoney(amount, locale);
  const [record] = resolveRequirements(request, [{ country: country ?? "", school: "", degree: "" }], "application");
  const items = [
    { key: "certificate", label: docs("certificate") },
    ...(record.transcript ? [{ key: record.transcript, label: docs(`transcript.${record.transcript}`) }] : []),
    { key: record.translation, label: docs(record.translation === "officialEnglish" ? "englishVersionTitle" : "translationTitle") },
  ];
  const ready = items.filter(item => checked[item.key]).length;

  return <section className={s.tool} aria-label={t(view)} key={view}>
    <div className={s.columns} role="radiogroup" aria-label={guide("report")}>
      {evaluationServiceGroups.map(group => <label key={group.id} className={s.report}>
        <Radio name="ava-report" value={group.id} checked={group.id === id}
          onChange={() => onChange({ ...options, report: group.id,
            speed: group.rates.some(r => speedOf(r) === options.speed) ? options.speed : null })} />
        {t(group.id)}
      </label>)}
    </div>

    {view === "fees" && <>
      <div className={s.row}>
        <span>{t("count")}</span>
        <div className={s.stepper}>
          <GlassButton size="md" pull={false} disabled={count <= 1} aria-label={t("less")}
            onClick={() => onChange({ ...options, qualifications: count - 1 })}><Minus aria-hidden="true" /></GlassButton>
          <output aria-label={t("count")}>{count}</output>
          <GlassButton size="md" pull={false} disabled={count >= 10} aria-label={t("more")}
            onClick={() => onChange({ ...options, qualifications: count + 1 })}><Plus aria-hidden="true" /></GlassButton>
        </div>
      </div>
      <div className={s.row}>
        <label htmlFor="ava-speed">{copy.turnaround}</label>
        <FormSelect name="ava-speed" id="ava-speed" className={s.speed} value={rate.id}
          options={rates.map(r => ({ value: r.id, label: formatTurnaround(r.turnaround!, p) }))}
          onChange={value => {
            const selected = rates.find(r => r.id === value);
            if (selected) onChange({ ...options, report: id, speed: speedOf(selected) });
          }} />
      </div>
      <div className={s.total}>
        <div><strong>{copy.fees}</strong>
          {line.baseCents !== null && <small>{line.additionalCount
            ? `${money(line.baseCents / 100)} + ${line.additionalCount} × ${money(evaluationAdditionalDegree[id])}`
            : copy.included}</small>}
        </div>
        <output aria-label={copy.fees}>{line.totalCents === null ? application("contact") : money(line.totalCents / 100)}</output>
      </div>
      {hasEvaluationCutoff(rate) && <p>{p("notes.cutoff", { time: pricingPolicy.sameDayCutoff })}</p>}
      <p>{t("scope")}</p>
    </>}

    {view === "compare" && <>
      <div className={s.columns}>
        {evaluationServiceGroups.map(group => <div className={s.comparison} key={group.id}>
          <strong>{formatPrice(group.price, locale, p)}</strong>
          <span>{formatTurnaround(group.turnaround, p)}</span>
          <b>{t(group.id === "course" ? "courseDetail" : "documentDetail")}</b>
          <span>{guide(`${group.id}.goal`)}</span>
        </div>)}
      </div>
      <p>{guide("note")}</p>
      <GlassButton size="md" material="tinted" pull={false} className={s.estimate}
        onClick={() => onView("fees")}>{t("estimate")}<ArrowRight aria-hidden="true" /></GlassButton>
    </>}

    {view === "documents" && <>
      <GlassSelect className={s.country} value={country} accessibleLabel={application("studyCountry")}
        options={countryOptions(locale)} placeholder={application("studyCountry")} search={application("studyCountry")}
        empty={t("empty")} onValueChange={value => onChange({ ...options, country: value, checked: {} })} />
      <div className={s.progress}>
        <strong>{docs("title")}</strong>
        <span role="status">{ready} / {items.length}</span>
      </div>
      <progress aria-label={docs("title")} max={items.length} value={ready} />
      {items.map(({ key, label }) => <label className={s.item} key={key}>
        <Checkbox checked={!!checked[key]} onChange={value => onChange({ ...options, checked: { ...checked, [key]: value } })} />
        <span>{label}{key === record.translation && <small>{docs(`translation.${record.translation}`)}</small>}</span>
      </label>)}
      {record.verification && <p>{docs(`verification.${record.verification}`)}</p>}
      <p>{docs("notice.confirm")}</p>
    </>}
  </section>;
}
