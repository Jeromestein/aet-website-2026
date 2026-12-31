'use client';

import { CompactAction } from '@/components/ui/compact-action';
import { DocumentChecklist } from '@/components/document-requirements/checklist';
import { Checkbox, Radio } from '@/components/ui/form-choice';
import { useTranslations } from 'next-intl';
import { getPathname } from '@/i18n/navigation';
import { CircleHelp, FileText } from 'lucide-react';
import { evaluationAdditionalDegree, hasEvaluationCutoff, pricingPolicy } from '@/lib/pricing';
import { formatMoney, formatPrice, formatTurnaround } from '@/lib/pricing-format';
import { applicationCopy } from '@/lib/application/copy';
import { evaluationCopy } from '@/lib/application/evaluation-copy';
import { evaluationSamples } from '@/lib/evaluation-samples';
import { deliveryCopy } from '@/lib/application/delivery-copy';
import { quoteDelivery, type ReportDelivery } from '@/lib/application/delivery';
import { evaluationPath, evaluationServiceGroups, quoteEvaluation, selectEvaluationService, usesEducation, type EvaluationRequest } from '@/lib/application/evaluation';
import type { EducationDraft, FormErrors } from '@/lib/application/model';
import type { Locale } from '@/i18n/routing';
import { ApplicationSelect } from './form-fields';
import { FeeHeading, FeeTotal } from './review-fees';
import s from './application.module.css';

export function EvaluationServices({ locale, value, educations, licensure, errors, onChange }: {
  locale: Locale; value: EvaluationRequest; educations: EducationDraft[]; licensure?: boolean;
  errors: FormErrors; onChange: (value: EvaluationRequest) => void;
}) {
  const c = evaluationCopy[locale];
  const common = applicationCopy[locale];
  const p = useTranslations('pricing');
  const guide = useTranslations('reportGuide');
  const quote = quoteEvaluation(value, educations.length);
  return <section className={s.section} aria-labelledby="evaluation-services-title">
    <div className={s.evaluationHeading}>
      <h3 id="evaluation-services-title">{guide('title')} <span className={s.requiredMark} aria-hidden="true">*</span></h3>
      <a className={s.evaluationHelp} href={getPathname({ locale, href: '/evaluation' }) + '#service'} target="_blank" rel="noopener noreferrer" title={c.compareServices + ' · ' + common.sampleNewTab} aria-label={c.compareServices + ' · ' + common.sampleNewTab}>
        <CircleHelp size={21} aria-hidden="true" />
      </a>
    </div>
    <p className={s.sectionHint} id="evaluation-services-hint">{c.hint}</p>
    {errors.evaluationRequest && <p className={s.fieldError} id="evaluation-services-error">{c.selectionError}</p>}
    <div className={s.evaluationOptions} data-field-error={errors.evaluationRequest ? true : undefined} aria-invalid={Boolean(errors.evaluationRequest)} role="radiogroup" aria-required="true" aria-labelledby="evaluation-services-title" aria-describedby={errors.evaluationRequest ? 'evaluation-services-error' : 'evaluation-services-hint'}>
      {evaluationServiceGroups.map(group => {
        const choice = value.services[group.id];
        const path = evaluationPath(group.id);
        const title = p('services.' + group.id);
        return <div key={group.id} className={s.evaluationOption} data-selected={choice.selected || undefined}>
          <label className={s.serviceOption}>
            <Radio id={path} name="evaluation-service" value={group.id} checked={choice.selected} required aria-label={title} aria-describedby={path + '-goal ' + path + '-rate'} aria-controls={choice.selected ? path + '-details' : undefined} onChange={() => onChange(selectEvaluationService(value, group.id, educations.length))} />
            <span className={s.serviceOptionText}>
              <strong>{title}</strong>
              <span id={path + '-goal'}>{group.id === 'document' ? c.documentGoal : c.courseGoal}</span>
            </span>
          </label>
          <div className={s.evaluationOptionMeta}>
            <label id={path + '-rate'} htmlFor={path} className={s.evaluationRate}>
              <span className={s.evaluationPrice}>{guide('from', { amount: formatPrice(group.price, locale, p) })}</span>
              <span>{c.standardTime.replace('{time}', formatTurnaround(group.turnaround, p))}</span>
            </label>
            <div className={s.sampleActions}>
              {evaluationSamples[group.id].map(({ href, country }) => {
                const label = country ? c.sampleShort + ' · ' + guide('samples.' + country) : c.sampleReport;
                const report = country ? common.courseSample : common.degreeSample + ' · PDF';
                return <CompactAction key={href} asChild className={s.glassAction} icon={<FileText aria-hidden="true" />}>
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label + ' · ' + report + ' · ' + common.sampleNewTab}>
                    {country ? label : <><span className={s.sampleFull}>{label}</span><span className={s.sampleShort}>{c.sampleShort}</span></>}
                  </a>
                </CompactAction>;
              })}
            </div>
          </div>
        </div>;
      })}
    </div>
    {evaluationServiceGroups.filter(group => value.services[group.id].selected).map(group => {
      const choice = value.services[group.id];
      const path = evaluationPath(group.id);
      const title = p('services.' + group.id);
      const line = quote.lines.find(item => item.id === group.id);
      const tierError = errors[path + '.tier'];
      const educationError = errors[path + '.educationIndexes'];
      return <div key={group.id} id={path + '-details'} className={s.evaluationDetails}>
        <div className={`${s.field} ${s.inlineSelectField}`} data-field-error={tierError ? true : undefined}>
          <label htmlFor={path + '.tier'}>{c.turnaround}<span className={s.requiredMark} aria-hidden="true">*</span></label>
          <ApplicationSelect id={path + '.tier'} name={path + '.tier'} value={choice.tier} required aria-label={title + ' · ' + c.turnaround} aria-invalid={Boolean(tierError)} aria-describedby={[path + '-cutoff', tierError ? path + '-tier-error' : ''].filter(Boolean).join(' ')} onChange={next => onChange({ ...value, services: { ...value.services, [group.id]: { ...choice, tier: next } } })}
            placeholder={c.selectTier} options={group.rates.map(rate => ({ value: rate.id, label: `${formatTurnaround(rate.turnaround!, p)}${hasEvaluationCutoff(rate) ? '*' : ''} · ${formatPrice(rate.price, locale, p)}` }))} />
          {tierError && <p className={s.fieldError} id={path + '-tier-error'}>{c.tierError}</p>}
          <p className={s.cutoffNote} id={path + '-cutoff'}>{p('notes.cutoff', { time: pricingPolicy.sameDayCutoff })}</p>
        </div>
        {usesEducation(group.id) && <fieldset className={s.qualificationChoices} data-field-error={educationError ? true : undefined} aria-describedby={educationError ? path + '-education-error' : path + '-education-hint'}>
          <legend>{c.qualifications} <span className={s.requiredMark} aria-hidden="true">*</span></legend>
          <p id={path + '-education-hint'}>{c.qualificationHint}</p>
          {educations.map((education, index) => <label key={index}>
            <Checkbox checked={choice.educationIndexes.includes(index)} aria-invalid={Boolean(educationError)} aria-label={title + ' · ' + common.educationRecord + ' ' + (index + 1)} onChange={checked => onChange({ ...value, services: { ...value.services, [group.id]: { ...choice, educationIndexes: checked ? [...choice.educationIndexes, index] : choice.educationIndexes.filter(item => item !== index) } } })} />
            <span><strong>{education.degree.trim() || common.educationRecord + ' ' + (index + 1)}</strong><small>{education.school.trim() || common.notEntered}</small></span>
          </label>)}
          {educationError && <p className={s.fieldError} id={path + '-education-error'}>{c.educationError}</p>}
          <p className={s.degreePriceNote}>{c.included} {c.additional.replace('{amount}', formatMoney(evaluationAdditionalDegree[group.id], locale))}</p>
        </fieldset>}
        <div className={s.serviceSubtotal}><span>{c.serviceTotal}</span><strong>{line?.totalCents != null ? formatMoney(line.totalCents / 100, locale) : '—'}</strong></div>
      </div>;
    })}
    <DocumentChecklist locale={locale} context="application" licensure={licensure} request={value} educations={educations} />
    <div className={s.evaluationExtras}>
      <label className={s.extraChoice}><Checkbox checked={value.translation} onChange={translation => onChange({ ...value, translation })} /><span><strong>{c.translation}</strong><small>{c.translationHint}</small></span></label>
    </div>
  </section>;
}

export function EvaluationFees({ locale, value, delivery, educations, compact = false }: { locale: Locale; value: EvaluationRequest; delivery: ReportDelivery; educations: EducationDraft[]; compact?: boolean }) {
  const c = evaluationCopy[locale];
  const dc = deliveryCopy[locale];
  const common = applicationCopy[locale];
  const p = useTranslations('pricing');
  const quote = quoteEvaluation(value, educations.length);
  const deliveryQuote = quoteDelivery(delivery);
  const money = (cents: number) => formatMoney(cents / 100, locale);
  const range = (min: number, max: number) => min === max ? money(min) : money(min) + '–' + money(max);
  return <div className={s.evaluationFees + (compact ? ' ' + s.compactFees : '')}>
    {compact && <h3>{c.fees}</h3>}
    {!quote.lines.length && !value.translation && <p className={s.feeNote}>{c.empty}</p>}
    <ul className={s.feeLines}>{quote.lines.map(line => <li key={line.id}>
      <FeeHeading label={p('services.' + line.id)} amount={line.totalCents === null ? '—' : money(line.totalCents)} />
      <p>{line.rate ? formatTurnaround(line.rate.turnaround!, p) + (hasEvaluationCutoff(line.rate) ? '*' : '') : c.selectTier}{usesEducation(line.id) && ' · ' + c.count.replace('{count}', String(line.educationIndexes.length))}</p>
      {hasEvaluationCutoff(line.rate) && <p>{p('notes.cutoff', { time: pricingPolicy.sameDayCutoff })}</p>}
      {!compact && <>
        {usesEducation(line.id) && <div className={s.linkedEducation}><span>{c.linkedEducation}</span><ul>{line.educationIndexes.map(index => <li key={index}>{educations[index].degree.trim() || common.educationRecord + ' ' + (index + 1)}<small>{educations[index].school}</small></li>)}</ul></div>}
        <dl className={s.feeBreakdown}><div><dt>{c.baseFee}</dt><dd>{line.baseCents === null ? '—' : money(line.baseCents)}</dd></div>{line.additionalCount > 0 && <div><dt>{c.additionalFees} × {line.additionalCount}</dt><dd>{money(line.additionalCents)}</dd></div>}</dl>
      </>}
    </li>)}{deliveryQuote.lines.map(line => <li key={line.rate.id}>
      <FeeHeading label={p('services.' + line.rate.label) + (line.quantity > 1 ? ' × ' + line.quantity : '')} amount={range(line.minCents, line.maxCents)} />
      {line.rate.turnaround && <p>{formatTurnaround(line.rate.turnaround, p)}</p>}
    </li>)}</ul>
    {value.translation && <ul className={s.pendingFees}>
      {value.translation && <li><span>{c.translation}</span><strong>{c.awaitingQuote}</strong></li>}
    </ul>}
    <FeeTotal label={c.subtotal} amount={quote.hasPricedServices ? range(quote.subtotalCents + deliveryQuote.minCents, quote.subtotalCents + deliveryQuote.maxCents) : '—'} />
    {quote.incomplete && <p className={s.feeNote}>{c.incomplete}</p>}
    {deliveryQuote.incomplete && <p className={s.feeNote}>{dc.incomplete}</p>}
    {deliveryQuote.needsQuote && <p className={s.feeNote}>{dc.rangeNote}</p>}
    {quote.needsQuote && quote.hasPricedServices && <p className={s.feeNote}>{c.pending}</p>}
    <p className={s.feeNote}>{c.feeScope}</p>
  </div>;
}
