import type { NextConfig } from "next";
import blogRedirects from "./content/blog/redirects.json";
import { legacyEntryRedirects } from "./lib/legacy-redirects";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Only the Google Ads destination keeps its trailing slash.
  skipTrailingSlashRedirect: true,
  async headers() {
    return [{
      source: "/:path*",
      // The project's stable vercel.app alias is a production deployment too.
      // Protect every Vercel alias without blocking the official custom domain.
      has: [{ type: "host", value: ".+\\.vercel\\.app" }],
      headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
    }];
  },
  async rewrites() {
    return [{ source: "/changelog/2026", destination: "/changelog/2026/index.html" }];
  },
  async redirects() {
    return [
      { source: "/ads/credential-evaluation", destination: "/fce-google/", permanent: true },
      { source: "/:slug(fce-google$)", destination: "/fce-google/", permanent: true },
      { source: "/:path((?!fce-google/$).+)/", destination: "/:path", permanent: true },
      ...["en", "zh", "es"].map(locale => ({
        source: `/${locale}/blog/:path*`,
        destination: "/blog/:path*",
        permanent: true,
      })),
      ...blogRedirects,
      ...legacyEntryRedirects,
      { source: "/e-credential-evaluation-partners.php", destination: "/institutions", permanent: true },
      ...[
        ["e-aboutus.php", "/about"],
        ["e-aboutus-zh.php", "/zh/about"],
        ["e-aboutus-es.php", "/es/about"],
        ["e_aboutus.html", "/about"],
        ["c_aboutus.html", "/zh/about"],
      ].map(([source, destination]) => ({ source: `/${source}`, destination, permanent: true })),
      ...['miami', 'boston', 'los-angeles', 'beijing'].flatMap(slug =>
        ['php', 'html'].flatMap(extension => ['', '-zh', '-es'].map(suffix => ({
          source: `/e-office-${slug}${suffix}.${extension}`,
          destination: `${suffix ? '/' + suffix.slice(1) : ''}/offices/${slug}`,
          permanent: true,
        })))),
      ...[
        ['e-privacy-policy', 'privacy'],
        ['e-terms-of-use', 'terms'],
      ].flatMap(([source, destination]) => [
        { source: `/${source}.php`, destination: `/${destination}`, permanent: true },
        { source: `/${source}.html`, destination: `/${destination}`, permanent: true },
        { source: `/${source}-es.php`, destination: `/${destination}`, permanent: true },
        { source: `/${source}-zh.php`, destination: `/${destination}`, permanent: true },
        { source: `/es/${destination}`, destination: `/${destination}`, permanent: true },
        { source: `/zh/${destination}`, destination: `/${destination}`, permanent: true },
      ]),
      { source: "/e-contact.php", destination: "/contact", permanent: true },
      { source: "/e-careers.php", destination: "/career", permanent: true },
      { source: "/e-contact-zh.php", destination: "/zh/contact", permanent: true },
      { source: "/e-contact-es.php", destination: "/es/contact", permanent: true },
      { source: "/e-pay.php", destination: "/payment", permanent: true },
      { source: "/e-notarized.php", destination: "/certified-translation", permanent: true },
      { source: "/e-notarized-zh.php", destination: "/zh/certified-translation", permanent: true },
      { source: "/e-notarized-es.php", destination: "/es/certified-translation", permanent: true },
      { source: "/e-fee.php", destination: "/pricing", permanent: true },
      { source: "/e-evaluation.php", destination: "/evaluation", permanent: true },
      { source: "/e-evaluation-zh.php", destination: "/zh/evaluation", permanent: true },
      { source: "/e-evaluation-es.php", destination: "/es/evaluation", permanent: true },
      ...[
        ["e-tech-translation", "technical-translation"],
        ["e-interpretation", "interpretation"],
        ["e-expert-opinion-letter", "expert-opinion-letters"],
        ["e-translation", "general-translation"],
        ["e-nus", "notarization"],
      ].flatMap(([source, destination]) => [
        { source: `/${source}.php`, destination: `/${destination}`, permanent: true },
        { source: `/${source}-zh.php`, destination: `/zh/${destination}`, permanent: true },
        ...(source === 'e-expert-opinion-letter' ? [{ source: `/${source}-es.php`, destination: `/es/${destination}`, permanent: true }] : []),
      ]),
    ];
  },
  turbopack: { root: process.cwd() },
};
export default withNextIntl(nextConfig);
