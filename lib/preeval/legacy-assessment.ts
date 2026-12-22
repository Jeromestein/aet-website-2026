import { needsReview } from './readiness';

// Older education rows contain either a plain title or a structured assessment.
export function legacyAssessment(value: unknown) {
  const output = typeof value === 'string' ? { result: value } : value;
  if (!output || typeof output !== 'object' || !('result' in output) || typeof output.result !== 'string')
    return null;
  const result = output.result.trim();
  if (!result || /^evaluate degree equivalency$/i.test(result) || needsReview({ ...output, result }))
    return null;
  const reasoning =
    'reasoning' in output && typeof output.reasoning === 'string' ? output.reasoning.trim() : '';
  return { result, reasoning };
}
