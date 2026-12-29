import 'server-only';
import type { Locale } from '@/i18n/routing';
import type { selectableServices } from './application/model';
import { pathFor } from './preeval/domain';
import { legacyAppOrigin } from './site-origin';

type EvaluationService = (typeof selectableServices)[number];

// Public traffic moves only after both services pass acceptance. Direct access
// and API availability remain controlled separately by applicationsEnabled().
export function legacyEvaluationLinks(production = process.env.VERCEL_ENV === 'production') {
  return production && process.env.PUBLIC_EVALUATION_LINKS_ENABLED !== 'true';
}

export function publicApplicationHref(locale: Locale, service: EvaluationService) {
  if (legacyEvaluationLinks()) {
    return legacyAppOrigin + (service === 'evaluation'
      ? '/credential-evaluation-application' : '/degree-equivalency-tool');
  }
  return pathFor(locale, '/application') + '?service=' + service;
}

/** Resolve only the two reviewed application links in checked-in article HTML. */
export function applicationContentLinks(html: string, locale: Locale) {
  return html.replace(/href="\/application\?service=(evaluation|pre-evaluation)"/g,
    (_, service: EvaluationService) => 'href="' + publicApplicationHref(locale, service) + '"');
}
