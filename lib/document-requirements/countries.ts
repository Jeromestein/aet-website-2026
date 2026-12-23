import type messages from '@/messages/en.json';

// Source: foreign-credential-document-checklist-v2.xlsx, Country Document
// Checklist A5:F210. Delivery methods are examples subject to office review.
// AET's report rules take priority over the reference's lists of core files.
type Copy = typeof messages.documentChecklist;
type CountryRule = {
  verification: keyof Copy['verification'];
  translation: keyof Copy['translation'];
  transcript?: keyof Copy['transcript'];
};

// Group identical rows by the ISO codes used by the education selector.
// Spelling differences such as Mainland China / China are resolved here,
// never by comparing localized labels or guessing from the school name.
const groups: [codes: string, rule: CountryRule][] = [
  ['AF AL AM AO AR AZ BA BF BG BI BJ BO BR BY CD CF CG CI CL CO CR CU CV DJ DZ EC GA GE GN GQ GT GW HN HT ID IQ IR KG KH KM KP KZ LA LY MA MD ME MG MK ML MM MN MR MX MZ NE NI PA PE PY RO RS SN SR ST SV SY TD TG TJ TL TM TN UA UY UZ VE VN XK YE',
    { verification: 'legalization', translation: 'literal' }],
  ['AD AT AW BE CH CW CZ DE DK EE ES FI FR GR HR HU IL IS IT JP LI LT LU LV MC NL NO PL PT SE SI SK SM TH TR TW VA',
    { verification: 'platform', translation: 'literal' }],
  ['AG BB BS BT BW BZ DM ET FJ GD GH GM GY JM KE KI KN LC LK LR LS MU MV MW NA NP NR PG RW SB SC SL SS SZ TO TT TV TZ UG VC WS ZM ZW',
    { verification: 'board', translation: 'certified' }],
  ['AU BM CK FM GB IE KY MH MT NU NZ PW SG US ZA',
    { verification: 'platform', translation: 'certified' }],
  ['AE BH EG JO KW LB OM PS QA SA SD SO',
    { verification: 'legalization', translation: 'literal' }],
  ['BN CM ER VU', { verification: 'board', translation: 'literal' }],
  ['CA CY HK MO MY PR', { verification: 'platform', translation: 'literal' }],
  ['BD', { verification: 'bangladesh', translation: 'certified', transcript: 'marks' }],
  ['CN', { verification: 'china', translation: 'officialEnglish' }],
  ['DO', { verification: 'dominicanRepublic', translation: 'literal', transcript: 'record' }],
  ['IN', { verification: 'india', translation: 'certified', transcript: 'statements' }],
  ['KR', { verification: 'korea', translation: 'literal' }],
  ['NG', { verification: 'nigeria', translation: 'certified' }],
  ['PK', { verification: 'pakistan', translation: 'certified', transcript: 'marks' }],
  ['PH', { verification: 'philippines', translation: 'certified', transcript: 'records' }],
  ['RU', { verification: 'russia', translation: 'literal', transcript: 'supplement' }],
];

export const countryRules: ReadonlyMap<string, CountryRule> = new Map(
  groups.flatMap(([codes, rule]) => codes.split(' ').map(code => [code, rule] as const)),
);
