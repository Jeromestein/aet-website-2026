// Classify the pathname only. Keep the information pages shared without
// making the assistant depend on any analytics or advertising integration.
function pagePath(pathname: string) {
  return pathname.replace(/^\/(en|zh|es)(?=\/|$)/, '').replace(/\/$/, '') || '/';
}

const informationPage = /^(\/|\/(about|contact|pricing|evaluation|certified-translation|technical-translation|interpretation|expert-opinion-letters|general-translation|notarization|visa-service|institutions|career)|\/blog(?:\/[^/]+)?|\/offices\/[^/]+)$/;

export function isPublicInformationPage(pathname: string) {
  return informationPage.test(pagePath(pathname));
}

export function avaPageType(pathname: string) {
  const path = pagePath(pathname);
  if (path === '/payment' || path === '/application' || path === '/status') return 'form';
  return informationPage.test(path) ? 'information' : null;
}
