import type { AvaWidget } from './ava-reply';
import { emptyEvaluationRequest, evaluationServiceGroups, quoteEvaluation, selectEvaluationService } from './application/evaluation';
import type { Rate } from './pricing';

type EvaluationOptions = Pick<AvaWidget, 'report' | 'qualifications' | 'speed'>;
export type ToolOptions = Omit<AvaWidget, 'tool'> & { checked: Record<string, boolean> };

// A three-day report is "rush" for documents but "express" for courses.
export function speedOf(rate: Rate): NonNullable<EvaluationOptions['speed']> {
  const time = rate.turnaround;
  if (time?.kind === 'sameDay') return 'sameDay';
  if (time?.kind === 'hours' && time.value === 24) return '24h';
  if (time?.kind === 'businessDays' && (time.value === 3 || time.value === 5)) return `${time.value}d`;
  return 'standard';
}

export function evaluationPreview({ report, qualifications, speed }: EvaluationOptions) {
  const id = report ?? (speed === '5d' ? 'course' : 'document');
  const count = qualifications ?? 1;
  const { rates } = evaluationServiceGroups.find(group => group.id === id)!;
  const rate = rates.find(item => speedOf(item) === speed) ?? rates[0];
  const request = selectEvaluationService(emptyEvaluationRequest(), id, count);
  request.services[id].tier = rate.id;
  const [line] = quoteEvaluation(request, count).lines;
  return { id, count, request, rates, rate, line };
}
