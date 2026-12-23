import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EvaluationServices } from '@/components/application/evaluation-services';
import { DocumentChecklist } from '@/components/document-requirements/checklist';
import { StatusSections } from '@/components/customer-status/sections';
import { emptyEvaluationRequest, selectEvaluationService } from '@/lib/application/evaluation';
import { evaluationCopy, savedTranslationLabel } from '@/lib/application/evaluation-copy';
import { initialDraft } from '@/lib/application/model';
import { intakeQuote } from '@/lib/application/intake';
import { projectIntakeStatus, projectStatus } from '@/lib/customer-status/model';
import { countryRules } from '@/lib/document-requirements/countries';
import { resolveRequirements } from '@/lib/document-requirements/resolve-requirements';
import { countryCodes, countryLabel } from '@/lib/legacy-application/countries';
import en from '@/messages/en.json';
import zh from '@/messages/zh.json';
import es from '@/messages/es.json';

// The help link is outside the checklist and does not need the Next.js router.
vi.mock('@/i18n/navigation', () => ({ getPathname: ({ href }: { href: string }) => href }));

const messages = { en, zh, es };
const educations = ['CN', 'IN', 'GB'].map(country => ({
  school: country + ' University', country, degree: 'Bachelor', start: '2018-09', end: '2022-06',
}));

describe('formal document checklist', () => {
  it('maps the workbook and keeps transcripts exclusive to course reports across the entire selector', () => {
    expect(countryRules.size).toBe(206);
    for (const [code, rule] of countryRules) {
      expect(countryCodes.has(code)).toBe(true);
      for (const { documentChecklist: copy } of Object.values(messages)) {
        expect(copy.verification[rule.verification]).toBeTruthy();
        expect(copy.translation[rule.translation]).toBeTruthy();
        expect(copy.transcript[rule.transcript ?? 'standard']).toBeTruthy();
      }
    }
    for (const country of countryCodes) {
      const rows = [{ ...educations[0], country }];
      const document = selectEvaluationService(emptyEvaluationRequest(), 'document', 1);
      const course = selectEvaluationService(document, 'course', 1);
      const record = resolveRequirements(document, rows, 'application')[0];
      expect(record.transcript).toBeUndefined();
      expect(record.verification).toBe(countryRules.get(country)?.verification ?? 'general');
      expect(resolveRequirements(course, rows, 'application')[0].transcript).toBeTruthy();
    }
  });

  it('uses study country codes and preserves exclusions through service changes', () => {
    const request = selectEvaluationService(emptyEvaluationRequest(), 'course', 3);
    request.services.course.educationIndexes = [2, 1];
    expect(resolveRequirements(request, educations, 'application')).toMatchObject([
      { country: 'IN', transcript: 'statements', verification: 'india' },
      { country: 'GB', transcript: 'standard', verification: 'platform' },
    ]);
    const changed = selectEvaluationService(request, 'document', 3);
    expect(resolveRequirements(changed, educations, 'application').map(r => r.index)).toEqual([1, 2]);
    changed.services.document.educationIndexes = [];
    expect(resolveRequirements(changed, educations, 'application')).toEqual([]);
    expect(resolveRequirements(emptyEvaluationRequest(), educations, 'application')).toEqual([]);
  });

  it('does not apply mainland rules to Hong Kong, Macao, Taiwan or unmapped locations', () => {
    const countries = ['cn', 'HK', 'MO', 'TW', 'AX', ''];
    const request = selectEvaluationService(emptyEvaluationRequest(), 'course', countries.length);
    const rows = countries.map(country => ({ ...educations[0], country }));
    const records = resolveRequirements(request, rows, 'status');
    expect(records.map(r => r.verification)).toEqual(['china', 'platform', 'platform', 'platform', 'general', undefined]);
    expect(records[0].translation).toBe('officialEnglish');
    expect(records[4].transcript).toBe('standard');
  });

  it('respects saved links and never infers them from historical education or pricing', () => {
    const rows = educations.map(e => ({ id: e.country, country_of_study: e.country, school_name: e.school }));
    const service = { coursebyCourse: { firstDegree: { speed: '8day' } } };
    const legacy = (websiteQuote?: object) => {
      const record = projectStatus({ service_type: { ...service, websiteQuote } }, rows);
      return resolveRequirements(record.details?.request, record.educations, 'status');
    };
    expect(legacy({ selectedEducationIds: { course: ['IN'] } })).toMatchObject([{ country: 'IN', transcript: 'statements' }]);
    expect(legacy()).toMatchObject([{ country: '', transcript: 'standard', verification: undefined }]);
    expect(resolveRequirements(undefined, educations, 'status')[0].report).toBeUndefined();
  });

  for (const locale of ['en', 'zh', 'es'] as const) {
    it(`keeps one general Status notice without inventing countries for an unlinked record in ${locale}`, () => {
      const copy = messages[locale].documentChecklist;
      const html = renderToStaticMarkup(
        <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="UTC">
          <DocumentChecklist locale={locale} context="status" educations={educations} readOnly />
        </NextIntlClientProvider>,
      );
      expect(html).toContain(copy.unknown);
      expect(html.match(/data-glass-accordion-item=/g)).toHaveLength(1);
      expect(html).toContain(copy.notice.originals);
      expect(html).toContain(copy.notice.review);
      expect(html).not.toContain('<dt>');
      expect(html).not.toContain(copy.upload);
    });

    it(`shows Egypt and Anguilla once each, including the general guidance in ${locale}`, () => {
      const copy = messages[locale].documentChecklist;
      const schools = ['EG', 'AI', 'EG', 'CN'].map(country => ({ ...educations[0], country }));
      const request = selectEvaluationService(emptyEvaluationRequest(), 'document', schools.length);
      for (const context of ['application', 'status'] as const) {
        for (const indexes of [[0, 1, 2], [1], [0, 2]]) {
          request.services.document.educationIndexes = indexes;
          const html = renderToStaticMarkup(
            <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="UTC">
              <DocumentChecklist locale={locale} context={context} request={request} educations={schools} uploadArrival={context === 'status'} />
            </NextIntlClientProvider>,
          );
          const countries = [...new Set(indexes.map(i => schools[i].country))];
          expect([...html.matchAll(/<dt>(.*?)<\/dt>/g)].map(m => m[1])).toEqual(countries.map(code => countryLabel(code, locale)));
          expect(html.includes(copy.verification.legalization)).toBe(countries.includes('EG'));
          expect(html.includes(copy.verification.general)).toBe(countries.includes('AI'));
          expect(html).not.toContain(copy.verification.china);
        }
      }
    });

    it(`follows the existing service selection and keeps the translation add-on separate in ${locale}`, () => {
      const copy = messages[locale].documentChecklist;
      const addon = evaluationCopy[locale];
      const render = (value: ReturnType<typeof emptyEvaluationRequest>, licensure = false) => renderToStaticMarkup(
        <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="UTC">
          <EvaluationServices locale={locale} value={value} licensure={licensure} errors={{}} educations={[educations[1]]} onChange={() => {}} />
        </NextIntlClientProvider>,
      );
      const empty = emptyEvaluationRequest();
      const unselected = render(empty);
      expect(unselected).not.toContain(copy.title);
      expect(unselected).toContain(copy.notice.originals);
      expect(unselected).not.toContain(copy.verification.india);
      expect(unselected).not.toContain(copy.unknown);
      expect(savedTranslationLabel(locale, empty, 'legacy')).toBe('legacy');
      const document = selectEvaluationService(empty, 'document', 1);
      const course = selectEvaluationService(document, 'course', 1);
      for (const value of [document, course]) {
        const html = render(value);
        expect(html).not.toContain('role="tab');
        const list = html.match(/<ol\b[^>]*>(.*?)<\/ol>/s)?.[1] ?? '';
        expect(list.match(/<li>/g)).toHaveLength(value === course ? 3 : 2);
        expect(list).toContain(copy.certificateHint);
        expect(list.includes(copy.transcript.statements)).toBe(value === course);
        expect(list).toContain(copy.translationTitle);
        expect(html).toContain('data-glass-accordion-item="credential-verification"');
        expect(html).toContain(copy.notice.title);
        expect(html.indexOf(addon.translation)).toBeGreaterThan(html.indexOf(copy.notice.title));
        const exam = render(value, true);
        expect(exam.match(/data-glass-accordion-item=/g)).toHaveLength(1);
        expect(exam).toContain(copy.verification.india);
        expect(exam).toContain(copy.notice.licensureVerification);
        expect(exam).not.toContain(copy.notice.paidVerification);
        expect(html).toContain(addon.translationHint);
        expect(savedTranslationLabel(locale, value, 'legacy')).toBe(addon.translation);
      }
      if (locale === 'en') {
        expect(addon.translation).toBe('Document Credential Translation');
        expect(addon.translationHint).toContain('word-for-word');
      }
    });

    it(`matches application and both Status entry points in ${locale}`, () => {
      const copy = messages[locale].documentChecklist;
      for (const report of ['document', 'course'] as const) {
        const data = { ...initialDraft('evaluation'), educations };
        data.evaluationRequest = selectEvaluationService(data.evaluationRequest, report, educations.length);
        data.evaluationRequest.services[report].educationIndexes = [0, 1];
        const record = projectIntakeStatus({ id: 'example', locale, status: 'submitted', createdAt: '',
          data, quote: intakeQuote(data), email: { recipient: '', state: 'queued', attempts: 0 }, statusPath: '' });
        record.localTest = { files: [] };
        for (const view of ['application', 'arrival', 'return']) {
          const html = renderToStaticMarkup(
            <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="UTC">
              {view === 'application'
                ? <DocumentChecklist locale={locale} context="application" request={data.evaluationRequest} educations={educations} />
                : <StatusSections locale={locale} record={record} uploadArrival={view === 'arrival'}
                    expired={false} onRefreshPayment={async () => {}} />}
            </NextIntlClientProvider>,
          );
          expect(html.split(copy.certificate)).toHaveLength(view === 'arrival' ? 4 : 3);
          expect(html.includes(copy.multi)).toBe(view === 'arrival');
          expect(html).toContain(copy.translation.officialEnglish);
          expect(html).toContain(copy.translation.certified);
          expect(html).toContain('CHSI/CSSD');
          expect(html).not.toContain(copy.verification.platform);
          expect(html.match(/data-glass-accordion-item=/g)).toHaveLength(1);
          expect(html).toContain(copy.notice.title);
          expect(html).toContain(copy.notice.originals);
          expect(html).toContain(copy.notice.confirm);
          expect(html.indexOf(copy.notice.originals)).toBeLessThan(html.indexOf(copy.verification.china));
          expect(html.includes(copy.notice.paidVerification)).toBe(view === 'application');
          expect(html.includes(copy.notice.review)).toBe(view !== 'application');
          expect(html).not.toContain(copy.notice.licensureVerification);
          if (view !== 'application') {
            const heading = html.indexOf('id="documents-heading"');
            const checklist = html.indexOf(copy.certificate);
            const verification = html.indexOf(copy.notice.title);
            const picker = html.indexOf('data-choose-files');
            expect(heading).toBeGreaterThan(-1);
            expect(checklist).toBeGreaterThan(heading);
            expect(verification).toBeGreaterThan(checklist);
            expect(picker).toBeGreaterThan(verification);
          }
          for (const label of [copy.transcript.standard, copy.transcript.statements]) {
            expect(html.includes(label)).toBe(report === 'course');
          }
        }
      }
    });
  }
});
