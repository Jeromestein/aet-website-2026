'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/next';
import { isAdsMarketingPage } from '@/lib/openai-ads';
import { filterWebAnalytics } from '@/lib/web-analytics';
import { ga4Id as id, isGa4ProductionHost } from '@/lib/ga4';
import { listenForPhoneClicks } from '@/lib/ga4-browser';

// The hostname is stable for the lifetime of a document. Static HTML has no host.
const subscribe = () => () => {};
const clientSnapshot = () => isGa4ProductionHost(window.location.hostname);
const serverSnapshot = () => false;

export function SiteAnalytics() {
  const pathname = usePathname();
  const production = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const privatePage = /\/(?:status|documents|pay\/[^/]+)\/?$/.test(pathname) || /^\/(?:(?:en|zh|es)\/)?gpa-calculator\/?$/.test(pathname);
  useEffect(() => {
    if (!production) return;
    Object.assign(window, { [`ga-disable-${id}`]: privatePage });
    if (!privatePage) return listenForPhoneClicks(window);
  }, [production, privatePage]);
  if (privatePage) return null;
  return <>
    {isAdsMarketingPage(pathname) && <Analytics beforeSend={filterWebAnalytics} />}
    {production && <GoogleTag />}
  </>;
}

function GoogleTag() {
  return <>
    <Script id="google-analytics" strategy="afterInteractive">{`
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      var analyticsPage = new URL(window.location.href);
      analyticsPage.searchParams.delete('applicationId');
      var analyticsReferrer = document.referrer ? new URL(document.referrer) : null;
      if (analyticsReferrer?.pathname.includes('/pay/')) analyticsReferrer = null;
      if (analyticsReferrer) analyticsReferrer.searchParams.delete('applicationId');
      gtag('config', '${id}', {
        page_location: analyticsPage.href,
        page_referrer: analyticsReferrer ? analyticsReferrer.href : ''
      });
    `}</Script>
    <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
  </>;
}
