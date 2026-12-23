import type { ApplicationCopy } from './copy';

const purposes = [
  { value: 'uscis', label: 'purposeUscis' },
  { value: 'education', label: 'purposeEducation' },
  { value: 'employment', label: 'purposeEmployment' },
  { value: 'licensure', label: 'purposeLicensure' },
  { value: 'other', label: 'purposeOther' },
] as const;

export function isEvaluationPurpose(value: string) {
  return purposes.some(purpose => purpose.value === value);
}

export function evaluationPurposeOptions(copy: ApplicationCopy) {
  return purposes.map(({ value, label }) => ({ value, label: copy[label] }));
}

export function evaluationPurposeLabel(value: string, copy: ApplicationCopy) {
  // Status also presents saved values with the evaluation- prefix.
  const id = value.replace(/^evaluation-/, '');
  const purpose = purposes.find(item => item.value === id);
  return purpose ? copy[purpose.label] : value;
}
