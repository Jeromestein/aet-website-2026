'use client';

import { Check, Copy, MapPin } from 'lucide-react';
import { useEffect, useState, type MouseEvent, type PointerEvent } from 'react';
import { GlassTabBar, GlassTabBarPanel } from '@/components/liquid-glass/glass-tab-bar';
import '@/components/ui/glass-utilities.css';
import { useCompactLayout } from '@/components/ui/use-compact-layout';
import type { Locale } from '@/i18n/routing';
import { getOffice, officeMapEmbed } from '@/lib/contact';
import type { ContactContent } from '@/lib/contact-content';
import { OfficeCard } from './office-card';
import { regions, type USOfficeId } from './office-map-data';
import paths from './us-state-paths.json';
import styles from './office-map.module.css';

const width = 9750;
const height = 6100;
const defaultOffice = 'la';

export function OfficeMap({ content, locale }: { content: ContactContent; locale: Locale }) {
  const copy = content.map;
  const compact = useCompactLayout();
  const [selected, setSelected] = useState<USOfficeId | null>(null);
  const [preview, setPreview] = useState<USOfficeId | null>(null);
  const [copyResult, setCopyResult] = useState<{ id: USOfficeId; message: string } | null>(null);

  useEffect(() => {
    function syncHash() {
      const match = regions.find(region => '#' + region.id === window.location.hash);
      setSelected(match?.id ?? defaultOffice);
      setPreview(null);
      setCopyResult(null);
    }
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, []);

  function selectOffice(id: USOfficeId) {
    // Shareable office links without scrolling away from the map.
    if (window.location.hash !== '#' + id) window.history.pushState(null, '', '#' + id);
    setSelected(id);
    setPreview(null);
    setCopyResult(null);
  }

  function choice(id: USOfficeId) {
    return {
      'data-office': id,
      'data-active': selected === id || undefined,
      'data-preview': preview === id || undefined,
      href: '#' + id,
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'touch') setPreview(id);
      },
      onPointerLeave: () => setPreview(null),
      onClick: (event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        selectOffice(id);
      },
    };
  }

  function cityLink(id: USOfficeId) {
    return {
      ...choice(id),
      'aria-label': id === 'la' ? copy.irvineLabel : content.offices[id].name,
      'aria-current': selected === id,
      'aria-controls': 'office-details',
      onFocus: () => setPreview(id),
      onBlur: () => setPreview(null),
    };
  }

  async function copyId(id: USOfficeId, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyResult({ id, message: copy.copied });
    } catch {
      setCopyResult({ id, message: copy.copyFailed });
    }
  }

  const details = (
    <div id="office-details" className={styles.details} data-call-clearance="" data-ready={selected !== null || undefined}>
      {regions.map(({ id }) => {
        const office = getOffice(id);
        const { wechat } = office;
        const message = copyResult?.id === id ? copyResult.message : '';
        const card = <OfficeCard office={office} content={content} locale={locale}
          wechatAction={selected && wechat && <>
            <button className={styles.copy} type="button" aria-label={copy.copyId} title={copy.copyId}
              onClick={() => copyId(id, wechat)}>
              {message === copy.copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
            <small role="status">{message}</small>
          </>}
        />;
        // Stable hash targets also let the browser find an office before hydration.
        return <div key={id} id={id} data-default={id === defaultOffice || undefined}>
          {selected ? <GlassTabBarPanel value={id}>{selected === id && card}</GlassTabBarPanel> : card}
        </div>;
      })}
    </div>
  );

  return (
    <div className={styles.map} role="group" aria-labelledby="office-map-title" aria-describedby="office-map-note">
      <span id="office-map-title" className={styles.srOnly}>{copy.title}</span>
      <div className={styles.layout} data-office-glass="">
        <div className={styles.heading} data-call-clearance="">
          <h2 id="contact-offices-title">{content.officeHeading}</h2>
          <p>{content.officeHint}</p>
        </div>
        <div className={styles.plot} data-call-clearance="">
          <svg className={styles.geography} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            {regions.map(({ id, states }) =>
              <a key={id} {...choice(id)} tabIndex={-1}>
                {states.map(state => <path key={state} d={paths[state]} data-state={state} />)}
              </a>
            )}
            <g className={styles.leaders}>
              {regions.map(({ id, pin, bend, labelX }) =>
                <path key={id} data-active={id === selected || undefined} d={`M${pin} L${bend} H${labelX}`} />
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
        {selected ? <GlassTabBar<USOfficeId>
          className={styles.dock} style={{ width: '100%' }} surface="liquid" lens="liquid" tint={0.32} blur={10}
          aria-label={content.officeHeading} value={selected} onValueChange={selectOffice}
          items={regions.map(({ id }) => ({
            value: id,
            label: compact && locale !== 'zh' && (id === 'sf' || id === 'nyc') ? id.toUpperCase() : copy.cities[id],
            icon: <MapPin className={styles.marker} data-office={id} aria-hidden="true" />,
          }))}
        >
          {details}
        </GlassTabBar> : <>
          <div className={styles.fallback}>
            {regions.map(({ id }) => <a key={id} {...cityLink(id)}>{copy.cities[id]}</a>)}
          </div>
          {details}
        </>}
        <p className={styles.note} id="office-map-note">{copy.note}</p>
      </div>
      <div className={styles.streetMap}>
        {selected && <iframe
          key={selected}
          title={`Google Maps · ${content.offices[selected].name}`}
          src={officeMapEmbed(getOffice(selected), locale)}
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />}
      </div>
      <span className={styles.srOnly} role="status">{selected && content.offices[selected].name}</span>
    </div>
  );
}
