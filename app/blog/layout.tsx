import { SiteDocument, siteMetadata } from "@/components/site-document";

export const dynamic = "error";

export const generateMetadata = () => siteMetadata("en");

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <SiteDocument locale="en">{children}</SiteDocument>;
}
