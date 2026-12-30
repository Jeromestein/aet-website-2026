'use client';

import { MapPin, Phone } from 'lucide-react';
import { useEffect, useState, type MouseEvent, type PointerEvent } from 'react';
import type { ContactContent } from '@/lib/contact-content';
import type { officeMapData, USOfficeId } from './office-map-data';
import paths from './us-state-paths.json';
import styles from './office-map.module.css';

type Props = {
  regions: ReturnType<typeof officeMapData>;
  copy: ContactContent['map'];
  offices: ContactContent['offices'];
};

const width = 9750;
const height = 6100;

export function OfficeMap({ regions, copy, offices }: Props) {
  const [selected, setSelected] = useState<USOfficeId>('la');
  const [preview, setPreview] = useState<USOfficeId | null>(null);
  const current = preview ?? selected;
  const office = regions.find(region => region.id === current)!;
  const info = offices[current];

  useEffect(() => {
    function syncHash() {
      const match = regions.find(region => '#' + region.id === window.location.hash);
      if (match) {
        setSelected(match.id);
        setPreview(null);
      }
    }
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [regions]);

  // The same links reach the full office cards before hydration or without JS.
  function choice(id: USOfficeId) {
    return {
      'data-office': id,
      'data-active': current === id || undefined,
      href: '#' + id,
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'touch') setPreview(id);
      },
      onPointerLeave: () => setPreview(null),
      onClick: (event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        setSelected(id);
        setPreview(null);
      },
    };
  }

  function cityLink(id: USOfficeId) {
    return {
      ...choice(id),
      'aria-label': id === 'la' ? copy.irvineLabel : offices[id].name,
      'aria-current': selected === id,
      onFocus: () => setPreview(id),
      onBlur: () => setPreview(null),
    };
  }

  return (
    <div className={styles.map} role="group" aria-labelledby="office-map-title" aria-describedby="office-map-note">
      <h3 id="office-map-title">{copy.title}</h3>
      <div className={styles.layout}>
        <div className={styles.plot} data-call-clearance="">
          <svg className={styles.geography} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            {regions.map(({ id, states }) =>
              <a key={id} {...choice(id)} tabIndex={-1}>
                {states.map(state => <path key={state} d={paths[state]} data-state={state} />)}
              </a>
            )}
            <g className={styles.leaders}>
              {regions.map(({ id, pin, bend, labelX }) =>
                <path key={id} data-active={id === current || undefined} d={`M${pin} L${bend} H${labelX}`} />
              )}
            </g>
          </svg>
          {regions.map(({ id, pin: [x, y], bend, labelX }) =>
            <a key={id} {...cityLink(id)} className={styles.pin}
              style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }}>
              <span className={styles.dot} />
              <span className={styles.flag} style={{
                left: `calc(50% + ${(labelX - x) / width * 100}cqw)`,
                top: `calc(50% + ${(bend[1] - y) / width * 100}cqw)`,
              }}>
                {id === 'la' ? <>
                  <span className={styles.longName}>{copy.irvineLabel}</span>
                  <span className={styles.shortName}>{copy.cities.la}</span>
                </> : copy.cities[id]}
              </span>
            </a>
          )}
        </div>
        <div className={styles.list}>
          {regions.map(({ id, locality }) =>
            <a key={id} {...cityLink(id)} className={styles.row}>
              <span>
                {id === 'sf' || id === 'nyc' ? <>
                  <span className={styles.longName}>{copy.cities[id]}</span>
                  <span className={styles.shortName}>{id.toUpperCase()}</span>
                </> : copy.cities[id]}
                <small>{locality}</small>
              </span>
            </a>
          )}
        </div>
      </div>
      <p className={styles.note} id="office-map-note" data-call-clearance="">{copy.note}</p>
      <div className={styles.summary} data-call-clearance="">
        <div className={styles.head}>
          <strong>
            {current === 'miami' ? info.title : info.name}
            {current === 'la' && ` · ${copy.cities.la}`}
          </strong>
          <span className={styles.hours}>{office.hours}{info.visitNote && <b> · {info.visitNote}</b>}</span>
        </div>
        <span className={styles.address}><MapPin aria-hidden="true" size={16} />{office.address}</span>
        <a className={styles.phone} href={office.dial}><Phone aria-hidden="true" size={16} />{office.phone}</a>
      </div>
      <div className={styles.links}>
        <a href={'#' + current}>{copy.contactDetails}</a>
        <a href="#bj">{offices.bj.name}</a>
      </div>
      <span className={styles.selection} role="status">{offices[selected].name}</span>
    </div>
  );
}
