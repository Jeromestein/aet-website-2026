import { describe, expect, it } from 'vitest';
import { applicationCopy } from '../lib/application/copy';
import { hasDraftAnswers, initialDraft, restoreDraft, selectService, serviceFromQuery, serviceOffices, validateStep } from '../lib/application/model';
import { emptyEvaluationRequest, selectEvaluationService } from '../lib/application/evaluation';
import { evaluationCopy } from '../lib/application/evaluation-copy';

const contact = () => ({ ...initialDraft('translation'), contactName: 'Example Organization', email: 'preview@example.com', phone: '+1 (202) 555-0148', office: 'boston' });

describe('general application preview', () => {
  it('uses the approved service-specific office lists', () => {
    expect(serviceOffices.evaluation).toEqual(['miami', 'la', 'sf', 'boston', 'nyc']);
    expect(serviceOffices['pre-evaluation']).toEqual(['miami', 'la', 'sf']);
    expect(serviceOffices.translation).toEqual(['miami', 'la', 'sf', 'nyc']);
    expect(validateStep(contact(), 0)).toHaveProperty('office');
    expect(validateStep({ ...contact(), office: 'bj' }, 0)).toHaveProperty('office');
    expect(validateStep({ ...contact(), service: 'evaluation' }, 0)).toEqual({});
    expect(validateStep({ ...contact(), service: 'pre-evaluation' }, 0)).toHaveProperty('office');
  });
  it.each(['boston', 'nyc'])('restores %s for evaluation and clears it for pre-evaluation without losing contact details', office => {
    const original = { ...contact(), service: 'evaluation' as const, office, sourceLanguage: 'Chinese', targetLanguage: 'English' };
    const draft = { version: 1, updatedAt: Date.now(), step: 1, data: original };
    expect(restoreDraft(JSON.stringify(draft))).toMatchObject({ step: 1, data: { office } });
    expect(restoreDraft(JSON.stringify({ ...draft, data: { ...original, service: 'pre-evaluation' } })))
      .toMatchObject({ step: 0, data: { office: '', email: original.email } });
    const switched = selectService(original, 'pre-evaluation');
    expect(switched.office).toBe('');
    expect(switched.email).toBe(original.email);
    expect(switched.sourceLanguage).toBe('Chinese');
    expect(original.office).toBe(office);
    expect(selectService({ ...original, office: 'miami' }, 'evaluation').office).toBe('miami');
  });
  it('validates contact information before progressing', () => {
    expect(validateStep(initialDraft(), 0)).toMatchObject({ contactName: 'required', email: 'required', phone: 'required', service: 'required' });
    expect(validateStep({ ...contact(), email: 'not-an-email', phone: 'abc123' }, 0)).toMatchObject({ email: 'email', phone: 'phone' });
  });
  it('does not require education fields for translation', () => {
    const draft = { ...contact(), sourceLanguage: 'Chinese', targetLanguage: 'English', translationType: 'certified' };
    expect(validateStep(draft, 1)).toEqual({});
    expect(validateStep({ ...draft, targetLanguage: ' chinese ' }, 1)).toHaveProperty('targetLanguage', 'languages');
  });
  it('validates active education records and chronological dates', () => {
    const draft = { ...initialDraft('pre-evaluation'), residenceCountry: 'US', pronouns: 'mx', firstName: 'Test', lastName: 'Applicant', educations: [{ school: 'Example University', country: 'CN', degree: 'Bachelor', start: '2018-09', end: '2022-06' }, { school: '', country: '', degree: '', start: '', end: '' }] };
    expect(validateStep(draft, 1)).toEqual({});
    expect(validateStep({ ...draft, service: 'evaluation' }, 1)).toHaveProperty('education.1.school');
    expect(validateStep({ ...draft, educations: [{ ...draft.educations[0], end: '2017-06' }] }, 1)).toHaveProperty('education.0.end', 'dateOrder');
  });
  it('requires pronouns, first/last names and education for evaluation services', () => {
    for (const service of ['pre-evaluation', 'evaluation'] as const) {
      const draft = initialDraft(service);
      expect(validateStep(draft, 1)).toMatchObject({ pronouns: 'required', firstName: 'required', lastName: 'required', 'education.0.school': 'required', 'education.0.country': 'required', 'education.0.degree': 'required', 'education.0.start': 'required', 'education.0.end': 'required' });
      expect(validateStep(draft, 1)).not.toHaveProperty('middleName');
      expect(validateStep({ ...draft, pronouns: 'unknown' }, 1)).toHaveProperty('pronouns', 'pronouns');
    }
  });
  it('requires a birth date only for credential evaluation', () => {
    const draft = initialDraft('evaluation');
    expect(validateStep(draft, 1)).toHaveProperty('dateOfBirth', 'required');
    expect(validateStep(selectService(draft, 'pre-evaluation'), 1)).not.toHaveProperty('dateOfBirth');
  });
  it.each(['evaluation', 'pre-evaluation'] as const)('validates a supplied birth date for %s', service => {
    const draft = initialDraft(service);
    expect(validateStep({ ...draft, dateOfBirth: '2000-02-29' }, 1)).not.toHaveProperty('dateOfBirth');
    for (const dateOfBirth of ['2001-02-29', '2000-02-30', '9999-01-01', '2000-13-01', 'not-a-date']) {
      expect(validateStep({ ...draft, dateOfBirth }, 1)).toHaveProperty('dateOfBirth', 'birthDate');
    }
  });
  it('retains formal draft answers and requests any missing pronouns or birth date before review', () => {
    const now = Date.now();
    const data = { ...contact(), service: 'evaluation', office: 'la', firstName: 'Test', lastName: 'Applicant', evaluationRequest: selectEvaluationService(emptyEvaluationRequest(), 'document', 1), purpose: 'education', educations: [{ school: 'Example University', country: 'CN', degree: 'Bachelor', start: '2018-09', end: '2022-06' }] };
    const legacyData = Object.fromEntries(Object.entries(data).filter(([key]) => !['pronouns', 'dateOfBirth'].includes(key)));
    expect(restoreDraft(JSON.stringify({ version: 1, updatedAt: now, step: 2, data: legacyData }), now)).toMatchObject({ step: 1, data: { email: data.email, firstName: 'Test', pronouns: '', dateOfBirth: '', educations: data.educations } });
    expect(restoreDraft(JSON.stringify({ version: 1, updatedAt: now, step: 2, data: { ...data, pronouns: 'ms' } }), now)).toMatchObject({ step: 1, data: { pronouns: 'ms', dateOfBirth: '', educations: data.educations } });
    expect(restoreDraft(JSON.stringify({ version: 1, updatedAt: now, step: 2, data: { ...data, pronouns: 'ms', dateOfBirth: '2000-02-29' } }), now)).toMatchObject({ step: 2, data: { pronouns: 'ms', dateOfBirth: '2000-02-29' } });
  });
  it.each(['pre-evaluation', 'evaluation'] as const)('ignores %s presets and old service-only drafts', service => {
    const preset = initialDraft(service);
    for (const data of [preset, { ...preset, contactName: '  ', phone: ' ', email: '\t' }]) {
      expect(hasDraftAnswers(data)).toBe(false);
      expect(restoreDraft(JSON.stringify({ version: 1, updatedAt: Date.now(), step: 0, data }))).toBeNull();
    }
  });
  it('keeps partial answers, including an office chosen before entering contact information', () => {
    const preset = initialDraft('evaluation');
    for (const changes of [
      { contactName: 'A' }, { email: 'x@' }, { phone: '+1' }, { office: 'miami' },
      { notes: 'Please call' }, { educations: [{ ...preset.educations[0], school: 'College' }] },
    ]) {
      const data = { ...preset, ...changes };
      expect(hasDraftAnswers(data)).toBe(true);
      expect(restoreDraft(JSON.stringify({ version: 1, updatedAt: Date.now(), step: 0, data }))?.data).toMatchObject(changes);
    }
  });
  it('restores only current, structurally valid drafts and checks earlier steps', () => {
    const now = Date.now();
    const stored = { version: 1, updatedAt: now, step: 2, data: contact() };
    expect(restoreDraft(JSON.stringify(stored), now)).toMatchObject({ step: 0, data: { service: '', office: '', contactName: stored.data.contactName, email: stored.data.email } });
    expect(restoreDraft(JSON.stringify({ ...stored, data: { ...contact(), office: 'bj' } }), now)).toMatchObject({ step: 0, data: { office: '', email: 'preview@example.com' } });
    expect(restoreDraft(JSON.stringify({ ...stored, data: initialDraft() }), now)).toBeNull();
    expect(restoreDraft(JSON.stringify({ ...stored, updatedAt: now - 86400001 }), now)).toBeNull();
    expect(restoreDraft(JSON.stringify({ ...stored, step: 3 }), now)).toBeNull();
    expect(restoreDraft('{broken', now)).toBeNull();
  });
  it('accepts only known service query parameters', () => {
    expect(serviceFromQuery('pre-evaluation')).toBe('pre-evaluation');
    expect(serviceFromQuery('evaluation')).toBe('evaluation');
    expect(serviceFromQuery('translation')).toBe('');
    expect(serviceFromQuery(['evaluation', 'translation'])).toBe('');
    expect(serviceFromQuery('unknown')).toBe('');
  });
  it('provides complete nonempty copy in all website languages', () => {
    for (const copy of Object.values(applicationCopy)) {
      expect(Object.keys(copy).sort()).toEqual(Object.keys(applicationCopy.en).sort());
      expect(Object.values(copy).every(value => value.trim().length > 0)).toBe(true);
    }
    for (const copy of Object.values(evaluationCopy)) {
      expect(Object.keys(copy).sort()).toEqual(Object.keys(evaluationCopy.en).sort());
      expect(Object.values(copy).every(value => value.trim().length > 0)).toBe(true);
    }
  });
});
