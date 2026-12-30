import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { publicApplicationHref } from "@/lib/public-application";
import { NavigationClient } from "./navigation-client";

export { RevealObserver } from "./navigation-client";

export function Navigation({ allowLanguageSwitch, paymentAnchor }: {
  allowLanguageSwitch?: boolean;
  paymentAnchor?: `#${string}`;
}) {
  const locale = useLocale() as Locale;
  return <NavigationClient
    applicationHref={publicApplicationHref(locale, "evaluation")}
    allowLanguageSwitch={allowLanguageSwitch}
    paymentAnchor={paymentAnchor}
  />;
}
