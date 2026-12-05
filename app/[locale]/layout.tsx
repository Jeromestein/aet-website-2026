import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { SiteDocument, siteMetadata } from "@/components/site-document";

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

async function resolveLocale(params: Props["params"]) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return locale;
}

export async function generateMetadata({ params }: Omit<Props, "children">) {
  return siteMetadata(await resolveLocale(params));
}

export default async function LocaleLayout({ children, params }: Props) {
  return <SiteDocument locale={await resolveLocale(params)}>{children}</SiteDocument>;
}
