"use client";

import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/routing";
import type { USOfficeId } from "./offices/office-map-data";
import { contactContent } from "@/lib/contact-content";
import { OfficeMap } from "./offices/office-map";

export default function AvaOffices({ selected, onSelect }: {
  selected: USOfficeId;
  onSelect: (office: USOfficeId) => void;
}) {
  const locale = useLocale() as Locale;
  const content = contactContent[locale];
  return <section aria-label={content.sections.offices}>
    <OfficeMap variant="ava" idPrefix="ava" content={content} locale={locale}
      selected={selected} onSelect={onSelect} />
  </section>;
}
