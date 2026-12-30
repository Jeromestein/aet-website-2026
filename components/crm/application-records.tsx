'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useVirtualizer, useWindowVirtualizer } from '@tanstack/react-virtual';
import { CheckCheck, PanelRight, Truck } from 'lucide-react';
import { date, label, money, officeCodes, purposeLabel, type WorkspaceRow } from '@/lib/crm/contracts';
import { dueLabel } from '@/lib/crm/due-amount';
import { formatPaymentTime } from '@/lib/crm/paid-at';
import { SiteAurora } from '@/components/site-aurora';
import { ApplicationStatus, useLegacyCaption } from './application-status';
import { OfficeBadge } from './ui';
import CompletionProgress from './completion-progress';
import s from './crm.module.css';

function mobileUpdatedDate(value: string) {
  const day = date(value);
  if (day === 'Not recorded') return day;
  return new Date(value).toLocaleDateString('en-US', {
    timeZone: 'America/Los_Angeles',
    month: 'short',
    day: 'numeric',
    year: day.slice(0, 4) === date(new Date().toISOString()).slice(0, 4) ? undefined : 'numeric',
  });
}

function DetailTrigger({
  row,
  section,
  onOpen,
  compact = false,
}: {
  compact?: boolean;
  row: WorkspaceRow;
  section: 'education' | 'service';
  onOpen: () => void;
}) {
  const title = section === 'education' ? row.educations[0]?.degree || 'Not provided' : row.service;
  const hint =
    section === 'education' ? row.educations[0]?.school || 'No education records' : purposeLabel(row.purpose);
  if (section === 'education' && !row.educations.length)
    return (
      <div className={s.detailCellEmpty}>
        <span className={s.cellTitle}>{title}</span>
        {!compact && <small className={s.cellHint}>{hint}</small>}
      </div>
    );
  return (
    <button
      type="button"
      className={s.detailCell}
      aria-label={`View ${section} for ${row.name}`}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className={s.cellTitle}>
        {!compact && <PanelRight size={14} aria-hidden="true" />}
        <span>
          {title}
          {section === 'education' && row.educations.length > 1 && (
            <span className={s.educationCount} title={`${row.educations.length} education records`}>
              +{row.educations.length - 1}
            </span>
          )}
          {section === 'service' && row.mailDelivery && (
            <span
              className={s.mailIcon}
              title="Need to mail hard copy"
              role="img"
              aria-label="Mail delivery requested"
            >
              <Truck size={17} />
            </span>
          )}
        </span>
      </span>
      {(!compact || (section === 'education' && row.educations[0]?.school)) && (
        <small className={s.cellHint}>{hint}</small>
      )}
    </button>
  );
}

// Match the local time in the Payment drawer. The server applies the office cutoff separately.
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

function PaymentDate({ row }: { row: WorkspaceRow }) {
  if (row.kind !== 'formal') return null;
  const { paid_at, payment_status } = row;
  if (!paid_at || !Number.isFinite(Date.parse(paid_at))) {
    if (payment_status !== 'paid') return null;
    return <span className={s.paymentDate}>{paid_at === null ? 'No paid date' : 'Date unavailable'}</span>;
  }
  const day = new Date(paid_at);
  const formatter = day.getFullYear() === new Date().getFullYear() ? shortDate : fullDate;
  const prefix =
    payment_status === 'paid' ? '' :
    payment_status === 'pending' || payment_status === 'expired' ? 'Preset ' :
    payment_status === 'refunded' || payment_status === 'partially_refunded' ? 'Paid ' : 'Recorded ';
  return (
    <time className={s.paymentDate} dateTime={paid_at} title={formatPaymentTime(paid_at)}>
      {prefix}
      {formatter.format(day)}
    </time>
  );
}

function PaymentTrigger({
  row,
  liveData,
  onOpen,
  compact = false,
}: {
  compact?: boolean;
  row: WorkspaceRow;
  liveData?: boolean;
  onOpen: () => void;
}) {
  const description = useId();
  return (
    <button
      type="button"
      className={`${s.detailCell} ${s.paymentTrigger}`}
      aria-label={`View payment for ${row.name}`}
      aria-describedby={description}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className={s.cellTitle}>
        {!compact && <PanelRight size={14} aria-hidden="true" />}
        <span className={s.amount}>
          {row.kind === 'formal' ? dueLabel(row.amount, !!((liveData && !row.localCurrent) || row.historical))
            : (liveData || row.historical) && row.amount === null ? 'Not recorded' : money(row.amount)}
        </span>
      </span>
      <small id={description} className={row.payment_status === 'paid' ? s.paymentPaid : s.paymentPending}>
        <span>
          {!compact && row.payment_status === 'paid' && <CheckCheck size={12} />}
          {label(row.payment_status)}
        </span>
        <PaymentDate row={row} />
      </small>
    </button>
  );
}

function subscribeLayout(onChange: () => void) {
  const queries = ['(max-width: 760px)', '(min-height: 600px)'].map((query) => window.matchMedia(query));
  queries.forEach((query) => query.addEventListener('change', onChange));
  return () => queries.forEach((query) => query.removeEventListener('change', onChange));
}
function layout() {
  return window.matchMedia('(max-width: 760px)').matches
    ? 'cards'
    : window.matchMedia('(min-height: 600px)').matches
      ? 'panel'
      : 'page';
}
function Spacer({ height }: { height: number }) {
  return (
    <tr aria-hidden="true">
      <td colSpan={7} style={{ height, padding: 0, border: 0 }} />
    </tr>
  );
}

type Props = {
  rows: WorkspaceRow[];
  liveData?: boolean;
  documentHint: (row: WorkspaceRow) => string;
  open: (row: WorkspaceRow, tab?: string) => void;
  hasMore: boolean;
  appending: boolean;
  moreError: string;
  loadMore: () => void;
};
export function ApplicationRecords({
  rows,
  liveData,
  documentHint,
  open,
  hasMore,
  appending,
  moreError,
  loadMore,
}: Props) {
  const legacyCaption = useLegacyCaption();
  const hint = (row: WorkspaceRow) => row.historical ? legacyCaption(row.kind) : documentHint(row);
  const mode = useSyncExternalStore(subscribeLayout, layout, () => 'panel');
  const scrollRef = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  const getItemKey = useCallback((index: number) => rows[index].kind + rows[index].id, [rows]);
  const options = {
    count: rows.length,
    getItemKey,
    estimateSize: () => (mode === 'cards' ? 260 : 128),
    overscan: 4,
    scrollMargin: margin,
  };
  const panel = useVirtualizer({
    ...options,
    enabled: mode === 'panel',
    getScrollElement: () => scrollRef.current,
  });
  const page = useWindowVirtualizer({ ...options, enabled: mode !== 'panel' });
  const virtual = mode === 'panel' ? panel : page;
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    let width = element.clientWidth;
    function measure() {
      if (!element) return;
      const header = element.querySelector('thead')?.getBoundingClientRect().height || 0;
      setMargin(header + (mode === 'panel' ? 0 : element.getBoundingClientRect().top + window.scrollY));
      if (width !== element.clientWidth) {
        width = element.clientWidth;
        virtual.measure();
      }
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [mode, virtual]);
  const items = virtual.getVirtualItems();
  const first = items[0],
    last = items.at(-1);
  const before = first ? Math.max(0, first.start - margin) : 0;
  const after = last ? Math.max(0, virtual.getTotalSize() - last.end + margin) : virtual.getTotalSize();
  const nearEnd = !!last && last.index >= rows.length - 2;
  useEffect(() => {
    if (nearEnd && hasMore && !appending && !moreError) loadMore();
  }, [nearEnd, hasMore, appending, moreError, loadMore, rows.length]);
  const tail = (
    <div className={s.feedStatus} role="status">
      {moreError ? (
        <>
          {moreError}{' '}
          <button className={s.secondaryButton} onClick={loadMore}>
            Try again
          </button>
        </>
      ) : appending ? (
        'Loading more applications…'
      ) : !hasMore ? (
        'End of results'
      ) : null}
    </div>
  );
  if (mode === 'cards')
    return (
      <div ref={scrollRef} className={s.mobileCards}>
        <div style={{ height: before }} aria-hidden="true" />
        {items.map((item) => {
          const row = rows[item.index];
          return (
            <article
              data-index={item.index}
              ref={virtual.measureElement}
              key={item.key}
              className={s.recordSummary}
              onClick={(event) => {
                if (!(event.target as Element).closest('button,a')) open(row);
              }}
            >
              <header className={s.recordHeader}>
                <button
                  type="button"
                  className={s.recordName}
                  aria-label={'View ' + row.name}
                  aria-haspopup="dialog"
                  onClick={() => open(row)}
                >
                  {row.name}
                </button>
                <ApplicationStatus row={row} />
                <div className={s.recordId}>
                  {row.office && officeCodes[row.office] ? (
                    <OfficeBadge office={row.office} />
                  ) : (
                    <span>{row.office || 'Unassigned'}</span>
                  )}
                  <span>{row.id}</span>
                </div>
                <time dateTime={row.updated_at} title={date(row.updated_at)}>
                  Updated {mobileUpdatedDate(row.updated_at)}
                </time>
              </header>
              <dl className={s.recordDetails}>
                <dt>Service</dt>
                <dd>
                  <DetailTrigger compact row={row} section="service" onOpen={() => open(row, 'service')} />
                </dd>
                <dt>Education</dt>
                <dd>
                  <DetailTrigger compact row={row} section="education" onOpen={() => open(row, 'education')} />
                </dd>
              </dl>
              <footer className={s.recordFooter}>
                <PaymentTrigger compact row={row} liveData={liveData} onOpen={() => open(row, 'payment')} />
                {(!liveData || row.localCurrent) && <small>{hint(row)}</small>}
              </footer>
              <CompletionProgress value={row.completion} />
            </article>
          );
        })}
        <div style={{ height: after }} aria-hidden="true" />
        {tail}
      </div>
    );
  return (
    <div ref={scrollRef} className={s.tableWrap} role="region" aria-label="Application records" tabIndex={0}>
      <table className={`${s.table} ${s.recordsTable}`}>
        <thead>
          <tr>
            <th scope="col">
              <SiteAurora />
              <span aria-hidden="true">#</span>
              <span className={s.srOnly}>Row number</span>
            </th>
            <th scope="col">UPDATED AT</th>
            <th>EVALUEE NAME</th>
            <th>EDUCATION</th>
            <th>SERVICE</th>
            <th>PAYMENT</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {before > 0 && <Spacer height={before} />}
          {items.map((item) => {
            const row = rows[item.index];
            return (
              <tr
                data-index={item.index}
                ref={virtual.measureElement}
                key={item.key}
                className={s.clickableRow}
                tabIndex={0}
                aria-label={'View ' + row.name}
                aria-haspopup="dialog"
                onClick={(e) => {
                  if (!(e.target as Element).closest('button,a,input,select,textarea')) open(row);
                }}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    open(row);
                  }
                }}
              >
                <td className={s.rowNumber}>{item.index + 1}</td>
                <td className={s.updated}>
                  <time dateTime={row.updated_at}>{date(row.updated_at)}</time>
                </td>
                <td>
                  <button className={s.clientCell} onClick={() => open(row)}>
                    <OfficeBadge office={row.office} />
                    <span>
                      <strong>{row.name}</strong>
                      <small title={row.id}>{row.id}</small>
                    </span>
                  </button>
                </td>
                <td>
                  <DetailTrigger row={row} section="education" onOpen={() => open(row, 'education')} />
                </td>
                <td>
                  <DetailTrigger row={row} section="service" onOpen={() => open(row, 'service')} />
                </td>
                <td>
                  <PaymentTrigger row={row} liveData={liveData} onOpen={() => open(row, 'payment')} />
                </td>
                <td>
                  <ApplicationStatus row={row} />
                  <CompletionProgress value={row.completion} />
                  {(!liveData || row.localCurrent) && <small className={s.cellHint}>{hint(row)}</small>}
                </td>
              </tr>
            );
          })}
          {after > 0 && <Spacer height={after} />}
        </tbody>
      </table>
      {tail}
    </div>
  );
}
