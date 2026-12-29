'use client';

import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { ChevronLeft, ChevronRight, Menu } from 'lucide-react';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { applicationTabs } from '@/lib/crm/history-section';
import { label } from '@/lib/crm/contracts';
import '@/components/ui/glass-utilities.css';
import s from './crm.module.css';

export function CaseDetailTabs({ tabs = applicationTabs, tab, onTab }: {
  tabs?: readonly string[]; tab: string; onTab: (value: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const viewportId = useId();
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  useEffect(() => {
    const row = viewport.current;
    const track = row?.firstElementChild;
    if (!row || !track) return;
    const sync = () => {
      // The moving glass lens can temporarily extend beyond the actual tabs.
      const visible = row.getBoundingClientRect();
      const content = track.getBoundingClientRect();
      setCanScrollLeft(content.left < visible.left - 1);
      setCanScrollRight(content.right > visible.right + 1);
    };
    // Keep the selected section reachable after rotating the phone or resizing the drawer.
    const observer = new ResizeObserver(() => {
      revealSelection(row);
      sync();
    });
    observer.observe(row);
    observer.observe(track);
    row.addEventListener('scroll', sync, {passive: true});
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', sync);
    };
  }, []);
  useEffect(() => {
    if (viewport.current) revealSelection(viewport.current);
  }, [tab]);

  function revealSelection(row: HTMLDivElement) {
    const selected = row.querySelector('[aria-checked="true"]');
    if (!selected || (row.firstElementChild?.clientWidth ?? 0) <= row.clientWidth) return;
    const item = selected.getBoundingClientRect();
    const bounds = row.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(row).scrollPaddingLeft);
    if (item.right > bounds.right - inset) row.scrollLeft += item.right - bounds.right + inset;
    else if (item.left < bounds.left + inset) row.scrollLeft -= bounds.left - item.left + inset;
  }

  function scrollTabs(direction: number) {
    const row = viewport.current;
    if (row) row.scrollBy({left: direction * row.clientWidth * 0.65, behavior: 'auto'});
  }

  return <div className={s.detailTabs} data-sections={tabs.length} data-crm-glass-ui="">
    <div ref={viewport} id={viewportId} className={s.detailTabViewport}>
      <GlassTabs aria-label="Application detail sections" surface="hybrid" size="md" className={s.crmTabTrack}
        highlightClassName={s.crmTabLens} value={tab} onValueChange={onTab}
        options={tabs.map(value => ({ value, label: label(value) }))} />
    </div>
    {canScrollLeft && <button type="button" className={s.tabScrollBack} aria-label="Show earlier sections" aria-controls={viewportId} onClick={() => scrollTabs(-1)}><ChevronLeft aria-hidden="true" size={18}/></button>}
    {canScrollRight && <button type="button" className={s.tabScrollForward} aria-label="Show more sections" aria-controls={viewportId} onClick={() => scrollTabs(1)}><ChevronRight aria-hidden="true" size={18}/></button>}
  </div>;
}

export function NavigationButton({ buttonRef, open, onOpen, inRail = false }: {
  buttonRef?: Ref<HTMLButtonElement>; open: boolean; onOpen: () => void; inRail?: boolean;
}) {
  return <button type="button" ref={buttonRef} className={`${s.panelButton} ${inRail ? '' : s.mobileMenu}`}
    aria-expanded={open} aria-haspopup="dialog" aria-controls="crm-navigation"
    aria-label="Open navigation" title="Open navigation" onClick={onOpen}>
    <Menu aria-hidden="true" size={20} />
  </button>;
}
