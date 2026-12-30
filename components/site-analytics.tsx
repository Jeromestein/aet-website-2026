'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/next';
import { isAdsMarketingPage } from '@/lib/openai-ads';
import { filterWebAnalytics } from '@/lib/web-analytics';
import { ga4Id as id } from '@/lib/ga4';
import { listenForPhoneClicks } from '@/lib/ga4-browser';

export function SiteAnalytics() {
  const pathname = usePathname();
  const privatePage = /\/(?:status|documents|pay\/[^/]+)\/?$/.test(pathname) || /^\/(?:(?:en|zh|es)\/)?gpa-calculator\/?$/.test(pathname);
  useEffect(() => {
    Object.assign(window, { [`ga-disable-${id}`]: privatePage });
    if (!privatePage) return listenForPhoneClicks(window);
  }, [privatePage]);
  if (privatePage) return null;
  return <>
    {isAdsMarketingPage(pathname) && <Analytics beforeSend={filterWebAnalytics} />}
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
