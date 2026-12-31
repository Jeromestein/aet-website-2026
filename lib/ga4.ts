export const ga4Id = 'G-7SF10M7GBE';

export function isGa4ProductionHost(hostname: string) {
  const deployment = process.env.NEXT_PUBLIC_VERCEL_ENV;
  return process.env.NODE_ENV === 'production' && (!deployment || deployment === 'production') &&
    (hostname === 'www.americantranslationservice.com' || hostname === 'americantranslationservice.com');
}

export function canSendGa4(browser: Window & Partial<Record<`ga-disable-${typeof ga4Id}`, boolean>>) {
  return isGa4ProductionHost(browser.location.hostname) && !browser[`ga-disable-${ga4Id}`];
}
