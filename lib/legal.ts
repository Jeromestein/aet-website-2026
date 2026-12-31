import privacyEn from '@/content/legal/privacy.en.json';
import termsEn from '@/content/legal/terms.en.json';
import { avaDataProtectionEnabled } from './ava-privacy';

export type LegalDocument = 'privacy' | 'terms';

const documents = {
  privacy: privacyEn,
  terms: termsEn,
};

export function getLegalContent(document: LegalDocument) {
  if (document === 'privacy' && !avaDataProtectionEnabled()) {
    return { ...privacyEn, sections: privacyEn.sections.map(section =>
      section.testingHtml ? { ...section, html: section.testingHtml } : section) };
  }
  return documents[document];
}
