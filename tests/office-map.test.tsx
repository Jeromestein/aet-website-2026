import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { OfficeMap } from '@/components/offices/office-map';
import { officeMapData, regions } from '@/components/offices/office-map-data';
import paths from '@/components/offices/us-state-paths.json';
import { getOffice, officeAddress, officeHours, offices, phoneHref } from '@/lib/contact';
import { contactContent } from '@/lib/contact-content';

vi.mock('@/i18n/navigation', () => ({ getPathname: () => '/contact' }));

it('assigns each state and DC once, with separate northern and southern California areas', () => {
  const covered = regions.flatMap(region => region.states);
  expect(covered).toHaveLength(52);
  expect([...covered].sort()).toEqual(Object.keys(paths).sort());
  const byState = Object.fromEntries(regions.flatMap(({ id, states }) => states.map(state => [state, id])));
  expect(byState).toMatchObject({
    CA_N: 'sf', WA: 'sf', CA_S: 'la', TX: 'la', KS: 'la', MA: 'boston', MN: 'boston',
    NY: 'nyc', IL: 'nyc', DC: 'nyc', FL: 'miami', GA: 'miami',
  });
});

it.each(['en', 'zh', 'es'] as const)('keeps %s office contacts and anchors available before hydration', locale => {
  const c = contactContent[locale];
  const data = officeMapData(locale);
  const html = renderToStaticMarkup(<OfficeMap regions={data} copy={c.map} offices={c.offices} />);
  expect(data.map(({ id }) => id).sort()).toEqual(
    offices.filter(office => office.postalAddress.addressCountry === 'US').map(({ id }) => id).sort(),
  );
  expect(html).toContain(c.map.title);
  expect(html).toContain(c.map.note);
  expect(html).toContain('href="#bj"');
  expect(html).not.toContain('data-office="bj"');
  for (const entry of data) {
    const office = getOffice(entry.id);
    expect(entry.address).toBe(officeAddress(office, locale));
    expect(entry.hours).toBe(officeHours(office, locale));
    expect(entry.dial).toBe(phoneHref(office.phones[0]));
    expect(html).toContain(`href="#${entry.id}"`);
    expect(html).toContain(c.map.cities[entry.id]);
  }
  expect(html).toContain(`href="${phoneHref(getOffice('la').phones[0])}"`);
  expect(html).toContain(officeAddress(getOffice('la'), locale));
});
