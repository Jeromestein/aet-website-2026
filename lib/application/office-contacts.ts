// The first address is the public upload help contact. Notifications use the full list.
const recipients = {
  miami: ['info@americantranslationservice.com'],
  la: ['ca2@aet21.com'],
  sf: ['ca@aet21.com'],
  boston: ['boston@aet21.com', 'boston@americantranslationservice.com'],
  nyc: ['nyc@aet21.com', 'nyc@americantranslationservice.com'],
} as const;
const aliases = new Map([
  ['los angeles', 'la'], ['san francisco', 'sf'], ['new york', 'nyc'],
]);

export function applicationOfficeContact(office?: string | null) {
  const name = office?.trim().toLowerCase() ?? '';
  const key = aliases.get(name) ?? name;
  if (!Object.hasOwn(recipients, key)) return null;
  const id = key as keyof typeof recipients;
  return { id, emails: recipients[id] };
}
