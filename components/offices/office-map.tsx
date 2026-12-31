'use client';

import { Check, Copy, MapPin } from 'lucide-react';
import { useEffect, useState, type MouseEvent, type PointerEvent } from 'react';
import { GlassTabBar, GlassTabBarPanel } from '@/components/liquid-glass/glass-tab-bar';
import '@/components/ui/glass-utilities.css';
import { useCompactLayout } from '@/components/ui/use-compact-layout';
import type { Locale } from '@/i18n/routing';
import { contactPath, getOffice, officeMapEmbed, type OfficeId } from '@/lib/contact';
import type { ContactContent } from '@/lib/contact-content';
import { OfficeCard, OfficeSummary, type OfficeEmailAction } from './office-card';
import { regions, type USOfficeId } from './office-map-data';
import paths from './us-state-paths.json';
import styles from './office-map.module.css';

const width = 9750;
const height = 6100;

type SharedProps = { content: ContactContent; locale: Locale };
type SelectorProps = SharedProps & { defaultOffice?: USOfficeId } & (
  | { variant?: 'full' }
  | { variant: 'compact'; idPrefix: string; action: OfficeEmailAction }
  | { variant: 'ava'; idPrefix: string; selected: USOfficeId; onSelect: (office: USOfficeId) => void }
);
type MapProps = SelectorProps | (SharedProps & { variant: 'single'; office: OfficeId });

export function OfficeMap(props: MapProps) {
  if (props.variant === 'single') {
    const { office, content, locale } = props;
    return <div className={styles.map}>
      <div className={styles.single} data-call-clearance="">
        <OfficeDetails id={office} content={content} locale={locale} standalone />
        {office !== 'bj' && <StreetMap id={office} content={content} locale={locale} />}
      </div>
    </div>;
  }
  return <OfficeSelector {...props} />;
}

function StreetMap({ id, content, locale }: SharedProps & { id: USOfficeId | null }) {
  return <div className={styles.streetMap}>
    {id && <iframe
      key={id}
      title={`Google Maps · ${content.offices[id].name}`}
      src={officeMapEmbed(getOffice(id), locale)}
      loading="lazy"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />}
  </div>;
}

function OfficeDetails({ id, content, locale, standalone }: SharedProps & { id: OfficeId; standalone?: boolean }) {
  const office = getOffice(id);
  const [message, setMessage] = useState('');
  const { copyId, copied, copyFailed } = content.map;
  const { wechat } = office;

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(copied);
    } catch {
      setMessage(copyFailed);
    }
  }

  return <OfficeCard office={office} content={content} locale={locale} standalone={standalone}
    wechatAction={wechat && <>
      <button className={styles.copy} type="button" aria-label={copyId} title={copyId}
        onClick={() => copy(wechat)}>
        {message === copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
      <small role="status">{message}</small>
    </>}
  />;
}

function OfficeSelector(props: SelectorProps) {
  const { content, locale, defaultOffice = 'la' } = props;
  const chat = props.variant === 'ava';
  const embedded = chat || props.variant === 'compact';
  const prefix = embedded ? props.idPrefix + '-' : '';
  const copy = content.map;
  const narrow = useCompactLayout();
  const [local, setSelected] = useState<USOfficeId | null>(null);
  const selected = chat ? props.selected : local;
  const [preview, setPreview] = useState<USOfficeId | null>(null);

  useEffect(() => {
    if (chat) return;
    function syncHash() {
      const match = regions.find(region => '#' + prefix + region.id === window.location.hash);
      // Section links on the host page should keep the visitor's choice.
      setSelected(current => match?.id ?? (embedded && current ? current : defaultOffice));
      setPreview(null);
    }
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, [defaultOffice, embedded, prefix, chat]);

  function selectOffice(id: USOfficeId) {
    setPreview(null);
    if (chat) return props.onSelect(id);
    // Only the directory owns the browser history.
    if (!embedded && window.location.hash !== '#' + id) window.history.pushState(null, '', '#' + id);
    setSelected(id);
  }

  function choice(id: USOfficeId) {
    return {
      'data-office': id,
      'data-active': selected === id || undefined,
      'data-preview': preview === id || undefined,
      href: chat ? contactPath(locale, id) : '#' + prefix + id,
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
      'aria-controls': prefix + 'office-details',
      onFocus: () => setPreview(id),
      onBlur: () => setPreview(null),
    };
  }

  const details = (
    <div id={prefix + 'office-details'} className={styles.details} data-call-clearance="" data-ready={selected !== null || undefined}>
      {regions.map(({ id }) => {
        const card = embedded
          ? <OfficeSummary office={getOffice(id)} content={content} locale={locale} action={chat ? undefined : props.action} titleId={prefix + id + '-title'} />
          : <OfficeDetails id={id} content={content} locale={locale} />;
        // Stable hash targets also let the browser find an office before hydration.
        return <div key={id} id={prefix + id} data-default={id === defaultOffice || undefined}>
          {selected ? <GlassTabBarPanel value={id}>{selected === id && card}</GlassTabBarPanel> : card}
        </div>;
      })}
    </div>
  );

  return (
    <div className={styles.map} role="group" aria-label={copy.title} aria-describedby={prefix + 'office-map-note'}>
      <div className={styles.layout} data-variant={props.variant} data-office-glass="">
        {!embedded && <div className={styles.heading} data-call-clearance="">
          <h2 id="contact-offices-title">{content.officeHeading}</h2>
          <p>{content.officeHint}</p>
        </div>}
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
          className={styles.dock} style={{ width: '100%' }} surface={chat ? 'hybrid' : 'liquid'} lens="liquid" tint={0.32} blur={10}
          aria-label={content.officeHeading} value={selected} onValueChange={selectOffice}
          items={regions.map(({ id }) => ({
            value: id,
            label: (narrow || chat) && locale !== 'zh' && (id === 'sf' || id === 'nyc') ? id.toUpperCase() : copy.cities[id],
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
        <p className={chat ? styles.srOnly : styles.note} id={prefix + 'office-map-note'} data-call-clearance="">{copy.note}</p>
      </div>
      {!embedded && <StreetMap id={selected} content={content} locale={locale} />}
      <span className={styles.srOnly} role="status">{selected && content.offices[selected].name}</span>
    </div>
  );
}
