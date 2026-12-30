import { getOffice, officeAddress, officeHours, phoneHref, type OfficeId } from '@/lib/contact';
import type { Locale } from '@/i18n/routing';
import type paths from './us-state-paths.json';

export type USOfficeId = Exclude<OfficeId, 'bj'>;

// Approximate service areas for display only. All positions share the source
// map's 9750 × 6100 coordinate system, including the Alaska and Hawaii insets.
type Region = {
  id: USOfficeId;
  states: (keyof typeof paths)[];
  pin: [number, number];
  bend: [number, number];
  labelX: number;
};

export const regions: Region[] = [
  {
    id: 'sf', states: ['AK', 'CA_N', 'ID', 'MT', 'OR', 'WA'],
    pin: [345, 2661], bend: [1270, 1270], labelX: 1920,
  },
  {
    id: 'la', states: ['AZ', 'CA_S', 'CO', 'HI', 'KS', 'NE', 'NM', 'NV', 'OK', 'TX', 'UT', 'WY'],
    pin: [918, 3730], bend: [1890, 3600], labelX: 3300,
  },
  {
    id: 'boston', states: ['CT', 'IA', 'MA', 'ME', 'MI', 'MN', 'ND', 'NH', 'RI', 'SD', 'VT', 'WI'],
    pin: [9083, 1656], bend: [8510, 1110], labelX: 5380,
  },
  {
    id: 'nyc', states: ['DC', 'DE', 'IL', 'IN', 'KY', 'MD', 'MO', 'NJ', 'NY', 'OH', 'PA', 'VA', 'WV'],
    pin: [8715, 2148], bend: [7980, 2730], labelX: 6510,
  },
  {
    id: 'miami', states: ['AL', 'AR', 'FL', 'GA', 'LA', 'MS', 'NC', 'SC', 'TN'],
    pin: [8204, 5762], bend: [7320, 4380], labelX: 6670,
  },
];

export function officeMapData(locale: Locale) {
  return regions.map(region => {
    const office = getOffice(region.id);
    const { addressLocality, addressRegion } = office.postalAddress;
    return {
      ...region,
      locality: `${addressLocality}, ${addressRegion}`,
      address: officeAddress(office, locale),
      hours: officeHours(office, locale),
      phone: office.phones[0],
      dial: phoneHref(office.phones[0]),
    };
  });
}
