import en from '@/content/evaluation/en.json';
import zh from '@/content/evaluation/zh.json';
import es from '@/content/evaluation/es.json';
import type { Locale } from '@/i18n/routing';
import { evaluationGroups } from './pricing';

/** Reviewed, static legacy copy. No user-supplied HTML is accepted. */
export const evaluationContent = { en, zh, es } satisfies Record<Locale, typeof en>;

/** Pair each report's starting price with its standard processing time. */
export const evaluationFeeGroups = evaluationGroups.map(({ id, rates }) => {
  const standard = rates.find(rate => rate.id === 'standard');
  if (!standard?.turnaround) throw new Error(`Missing standard evaluation rate for ${id}`);
  return { id, rates, price: standard.price, turnaround: standard.turnaround };
});
