'use client';

import { usePathname } from 'next/navigation';
import { isAdsMarketingPage } from '@/lib/openai-ads';

export function ClarityTag() {
  const pathname = usePathname();
  if (!isAdsMarketingPage(pathname)) return null;

  return <script id="microsoft-clarity" dangerouslySetInnerHTML={{ __html: `
    (function(c,l,a,r,i,t,y){
      c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
      t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
      y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "zn1wqr7nk9");
  ` }} />;
}
