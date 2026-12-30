import type { ConnectedService } from './application/submission';
import { offices, phoneHref } from './contact';
import { ga4Id, isGa4Host } from './ga4';
import { isAdsMarketingPage } from './openai-ads';

type Browser = Window & {
  gtag?: (command: 'event', name: string, params: Record<string, string>) => void;
} & Partial<Record<`ga-disable-${typeof ga4Id}`, boolean>>;

const application = /^\/(?:(?:en|es|zh)\/)?application\/?$/;
const legalPage = /^\/(?:(?:en|es|zh)\/)?(?:privacy|terms)\/?$/;

function send(browser: Browser, name: string, params: Record<string, string>) {
  const { hostname, origin, pathname } = browser.location;
  if (process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview' ||
      !isGa4Host(hostname) || browser[`ga-disable-${ga4Id}`] || typeof browser.gtag !== 'function') return;
  browser.gtag('event', name, {
    ...params, send_to: ga4Id, page_location: origin + pathname, page_referrer: '',
  });
}

// Called only for a new successful response. Restoring a receipt never calls this.
export function trackSubmission(service: ConnectedService, requestId: string) {
  try {
    if (!application.test(window.location.pathname)) return;
    const key = 'aet:ga4:submitted:' + service;
    try {
      if (window.sessionStorage.getItem(key) === requestId) return;
      window.sessionStorage.setItem(key, requestId);
    } catch { /* The form still has its in-memory submission lock. */ }
    send(window, service === 'evaluation' ? 'evaluation_submitted' : 'pre_evaluation_submitted', {});
  } catch { /* Tracking must never interrupt the receipt or navigation. */ }
}

function phonePlacement(link: Element, path: string, officeCard: Element | null) {
  // The floating link is rendered inside the site footer.
  if (link.getAttribute('data-contact-action') === 'floating') return 'floating';
  if (link.closest('footer')) return 'footer';
  const placement = link.closest('[data-phone-placement]')?.getAttribute('data-phone-placement');
  if (placement === 'hero' || placement === 'office_card') return placement;
  if (officeCard) return 'office_card';
  if (link.closest('header')) return 'hero';
  if (path.includes('/blog/') && link.closest('article')) return 'article';
  return 'inline';
}

export function listenForPhoneClicks(browser: Browser) {
  function onClick(event: MouseEvent) {
    try {
      if (event.defaultPrevented || event.button !== 0) return;
      const path = browser.location.pathname;
      if (!isAdsMarketingPage(path) && !application.test(path) && !legalPage.test(path) && !/^\/fce-google\/?$/.test(path)) return;
      const link = (event.target as Element | null)?.closest?.('a[href]');
      const href = link?.getAttribute('href');
      if (!link || !href || !/^tel:\+?\d/i.test(href) || link.hasAttribute('download')) return;
      // LA and SF share a number. Only use a card ID that matches the dial target.
      const matches = offices.filter(office => office.phones.some(phone => phoneHref(phone) === href));
      const card = link.closest('[data-phone-office]');
      const office = matches.find(office => office.id === card?.getAttribute('data-phone-office')) ?? matches[0];
      send(browser, 'phone_click', {
        office: office?.id ?? 'other',
        placement: phonePlacement(link, path, card),
      });
    } catch { /* Leave native telephone navigation untouched. */ }
  }
  browser.addEventListener('click', onClick);
  return () => browser.removeEventListener('click', onClick);
}
