import type { EvaluationRequest, EvaluationServiceId } from '@/lib/application/evaluation';
import type { EducationDraft } from '@/lib/application/model';
import { isCountryCode } from '@/lib/legacy-application/countries';
import { countryRules } from './countries';

type Education = Pick<EducationDraft, 'country' | 'degree' | 'school'>;

function requirements(report: EvaluationServiceId | undefined, education?: Education, index?: number) {
  const country = education?.country.trim().toUpperCase() ?? '';
  const rule = countryRules.get(country);
  return {
    index, country, school: education?.school.trim(), degree: education?.degree.trim(),
    transcript: report === 'course' ? rule?.transcript ?? 'standard' : undefined,
    translation: rule?.translation ?? 'certified',
    verification: rule?.verification ?? (isCountryCode(country) ? 'general' : undefined),
    report,
  };
}

export function resolveRequirements(
  request: EvaluationRequest | undefined,
  educations: readonly Education[],
  context: 'application' | 'status',
) {
  const selected = (['document', 'course'] as const).filter(id => request?.services[id].selected);
  const report = selected.length === 1 ? selected[0] : undefined;
  const indexes = report && request ? request.services[report].educationIndexes : [];
  const records = educations.flatMap((education, index) =>
    indexes.includes(index) ? [requirements(report, education, index)] : []);

  // Older records may lack saved associations or a reliable service type.
  // Never silently assign all schools to the order.
  if (!records.length && context === 'status') return [requirements(report)];
  return records;
}
