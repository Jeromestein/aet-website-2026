import type { BeforeSendEvent } from '@vercel/analytics/next';
import { isAdsMarketingPage } from './openai-ads';

// The script can survive client-side navigation. Check the actual event URL too.
export function filterWebAnalytics(event: BeforeSendEvent) {
  const url = new URL(event.url);
  if (!isAdsMarketingPage(url.pathname)) return null;
  return { ...event, url: url.origin + url.pathname };
}
