import type { Metadata } from "next";
import { GlassSurfaceProvider } from "@/components/liquid-glass/glass-surface";
import { ClarityTag } from "@/components/clarity-tag";
import { SiteAnalytics } from "@/components/site-analytics";
import { OpenAiAdsPixel } from "@/components/openai-ads-pixel";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { siteOrigin, isPreview } from "@/lib/seo";
import "@/app/fonts.css";
import "@/app/globals.css";
import "@/app/reference-style.css";
import "@/app/scroll-stories.css";
import "@/app/home-design.css";
import "@/app/i18n.css";

export async function siteMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "metadata" });
  return {
    metadataBase: new URL(siteOrigin),
    verification: { google: "XKf9hLH-LNHkhE08prP1wMpd1Ed57WmCDBXSjqQBNbg" },
    robots: isPreview ? { index: false, follow: true } : undefined,
    manifest: "/site.webmanifest",
    title: t("title"),
    description: t("description"),
    openGraph: {
      title: t("title"),
      description: t("ogDescription"),
      type: "website",
      locale: { en: "en_US", zh: "zh_CN", es: "es" }[locale],
    },
  };
}

export function SiteDocument({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  setRequestLocale(locale);
  return (
    <html lang={locale === "zh" ? "zh-Hans" : locale}>
      <head><ClarityTag /></head>
      <body>
        <div className="site-aurora" aria-hidden="true"><span /><span /></div>
        <NextIntlClientProvider>
          <GlassSurfaceProvider surface="liquid">{children}</GlassSurfaceProvider>
        </NextIntlClientProvider>
        <SiteAnalytics />
        <OpenAiAdsPixel />
      </body>
    </html>
  );
}
