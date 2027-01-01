'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { Activity, Filters, Message, Summary } from '@/lib/ava-dashboard';
import { activityTime, dashboardRange } from '@/lib/ava-dashboard-time';
import { formatPaymentTime as formatCrmTime } from '@/lib/crm/paid-at';
import { localMinute } from '@/lib/crm/paid-at-time';
import { NavigationButton } from '../crm/case-navigation';
import { request, WorkspaceDialog, WorkspaceError } from '../crm/ui';
import { AdminSidebar, type AdminAccess } from './sidebar';
import crm from '../crm/crm.module.css';
import s from './ava-dashboard.module.css';

const day = 86400000;
const date = (time: number) => new Date(time).toISOString().slice(0, 10);
const money = (value: number | null) => value === null ? '—' : '$' + value.toFixed(5);
const seconds = (ms: number | null) => ms === null ? '—' : (ms / 1000).toFixed(2) + 's';
const count = (n: number | null) => n === null ? '—' : n.toLocaleString('en-US');
const languages = { en: 'English', zh: 'Chinese', es: 'Spanish' };
const statuses = ['completed', 'pending', 'interrupted', 'failed'];
const tools = { compare: 'Report comparison', documents: 'Document checklist', fees: 'Fee estimate', offices: 'US offices' };

// Requests carry filters or a conversation ID, never staff credentials or scope.
function useReport<T>(params: Filters | string): { data?: T; error?: string } {
  const [result, setResult] = useState<{ key: typeof params; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    request<T>('/api/staff-ava', typeof params === 'string' ? { id: params } : params, signal)
      .then(data => { if (!signal.aborted) setResult({ key: params, data }); })
      .catch(error => {
        if (signal.aborted) return;
        if (error instanceof WorkspaceError && [401, 403].includes(error.status)) {
          location.replace(error.status === 401 ? '/admin/login?redirect=/admin/ava' : '/admin/CRM');
          return;
        }
        setResult({ key: params, error: error instanceof WorkspaceError && error.status === 404
          ? 'This conversation is no longer available.' : 'Unable to load Ava data. Refresh to try again.' });
      });
    return () => controller.abort();
  }, [params]);
  return result?.key === params ? result : {};
}

function Trend({ values, metric }: { values: Activity[]; metric: 'conversations' | 'cost' }) {
  const peak = Math.max(...values.map(row => row[metric] ?? 0)) || 1;
  return <figure className={s.trend}>
    <figcaption>{metric === 'cost' ? 'Estimated cost' : 'Conversations'} by day</figcaption>
    <div className={s.bars} data-metric={metric}>
      {values.map(row => {
        const label = row.day + ' · ' + (metric === 'cost' ? money(row.cost) : count(row.conversations));
        return <span key={row.day} title={label} role="img" aria-label={label}>
          <i style={{ height: ((row[metric] ?? 0) / peak * 100) + '%' }} />
        </span>;
      })}
    </div>
    <div className={s.axis}><span>{values[0].day}</span><span>{values[values.length - 1].day}</span></div>
  </figure>;
}

function Metrics({ data, filters }: { data: Summary; filters: Filters }) {
  const lookup = new Map(data.daily.map(row => [row.day, row]));
  const start = Date.parse(filters.from);
  const values = Array.from({ length: 1 + (Date.parse(filters.to) - start) / day }, (_, i) => {
    const key = date(start + i * day);
    return lookup.get(key) ?? { day: key, conversations: 0, cost: 0 };
  });
  return <>
    <dl className={s.metrics}>
      <div><dt>Conversations</dt><dd>{count(data.conversations)}</dd></div>
      <div><dt>Messages</dt><dd>{count(data.messages)}</dd></div>
      <div><dt>Tokens</dt><dd>{count(data.tokens)}</dd></div>
      <div><dt>Est. API cost</dt><dd>{money(data.cost ?? (data.messages ? null : 0))}</dd></div>
      <div><dt>Avg. first reply</dt><dd>{seconds(data.latency)}</dd></div>
      <div><dt title="Resets at 00:00 UTC">Daily quota (UTC)</dt><dd>{data.today} / {data.limit}</dd></div>
    </dl>
    {data.unpriced > 0 && <p className={s.note}>Cost excludes {data.unpriced} unpriced request(s). Token totals use reported usage only.</p>}
    {values.length > 1 && data.messages > 0 && <div className={s.charts}>
      <Trend values={values} metric="conversations" /><Trend values={values} metric="cost" />
    </div>}
  </>;
}

function Conversation({ id, timeZone, close }: { id: string; timeZone: string; close: () => void }) {
  const { data, error } = useReport<Message[]>(id);
  return <WorkspaceDialog open drawer title="Conversation details" drawerLabel="Conversation details" onClose={close}>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading conversation…</p> :
      <div className={s.detail}>
        <h2>{localMinute(data[0].time, timeZone).slice(0, 10)} · {languages[data[0].locale as keyof typeof languages]}</h2>
        <p className={s.note}>{data[0].path || 'Unknown page'} · {data[0].model}</p>
        {data.map((turn, i) => <section key={i}>
          <div className={s.meta}>
            <time dateTime={turn.time}>{formatCrmTime(turn.time, timeZone)}</time> · {turn.ip || 'No IP recorded'} · {turn.status}
          </div>
          <h3>Customer</h3><p dir="auto">{turn.question}</p>
          <h3>Ava</h3><p dir="auto">{turn.answer || 'No reply recorded.'}</p>
          {turn.application && <p className={s.action}>Recommended · {turn.application === 'evaluation' ? 'Credential evaluation' : 'Pre-evaluation'}</p>}
          {turn.widget && <p className={s.action}>Tool · {tools[turn.widget.tool]}
            {turn.widget.tool === 'offices' && turn.widget.office ? ' · ' + turn.widget.office : ''}</p>}
          <div className={s.meta}>
            {count(turn.input)} input · {count(turn.cached)} cached · {count(turn.output)} output<br />
            {seconds(turn.first)} first reply · {seconds(turn.duration)} total · {money(turn.cost)} estimated
          </div>
        </section>)}
        <strong>Conversation cost · {data.some(t => t.cost === null) ? 'Incomplete' : money(data.reduce((sum, t) => sum + (t.cost ?? 0), 0))}</strong>
      </div>}
  </WorkspaceDialog>;
}

export default function AvaDashboard(access: AdminAccess) {
  const [menu, setMenu] = useState(false);
  const [selected, setSelected] = useState('');
  const [preset, setPreset] = useState('7');
  const [filters, setFilters] = useState<Filters>(() => ({ ...dashboardRange('7'), locale: '', status: '', query: '', page: 1 }));
  const [search, setSearch] = useState('');
  const { data, error } = useReport<Summary>(filters);
  const update = (change: Partial<Filters>) => setFilters(old => ({ ...old, page: 1, ...change }));
  const refresh = () => update({ ...(preset === 'custom' ? {} : dashboardRange(preset)), page: filters.page });
  return <div className={crm.workspace} lang="en" data-clarity-mask="true">
    <a className={crm.skipLink} href="#ava-main">Skip to dashboard</a>
    <AdminSidebar {...access} view="ava" open={menu} onOpenChange={setMenu} onRefresh={refresh} loading={!data && !error} />
    <div className={crm.mainShell}>
      <main id="ava-main" className={crm.main + ' ' + s.main}>
        <header className={s.heading}>
          <div><NavigationButton open={menu} onOpen={() => setMenu(true)} /><h1>Ava Dashboard</h1></div>
          <div className={s.range}>
            <span>Local time</span>
            <select aria-label="Date range" value={preset} onChange={e => {
              setPreset(e.target.value);
              if (e.target.value !== 'custom') update(dashboardRange(e.target.value));
            }}>
              <option value="today">Today</option><option value="yesterday">Yesterday</option>
              <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="custom">Custom</option>
            </select>
            {preset === 'custom' && <form onSubmit={e => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              update({ from: String(form.get('from')), to: String(form.get('to')) });
            }} onChange={e => {
              const form = e.currentTarget;
              const from = form.elements.namedItem('from') as HTMLInputElement;
              const to = form.elements.namedItem('to') as HTMLInputElement;
              to.setCustomValidity(to.value < from.value || to.valueAsNumber - from.valueAsNumber > 365 * day
                ? 'Choose a range of 1 to 366 days.' : '');
            }}>
              <input type="date" name="from" aria-label="From" required defaultValue={filters.from} />
              <input type="date" name="to" aria-label="To" required defaultValue={filters.to} />
              <button className={crm.secondaryButton}>Apply</button>
            </form>}
          </div>
        </header>
        {data && <Metrics data={data} filters={filters} />}
        <section aria-label="Conversations" aria-busy={!data && !error}>
          <div className={s.toolbar}>
            <h2>Conversations</h2>
            <form className={s.search} onSubmit={e => { e.preventDefault(); update({ query: search.trim() }); }}>
              <input type="search" aria-label="Search conversations or IP" placeholder="Search messages or IP" maxLength={120}
                value={search} onChange={e => { setSearch(e.target.value); if (!e.target.value && filters.query) update({ query: '' }); }} />
              <button aria-label="Search"><Search size={17} /></button>
            </form>
            <select aria-label="Language" value={filters.locale} onChange={e => update({ locale: e.target.value as Filters['locale'] })}>
              <option value="">All languages</option>
              {Object.entries(languages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <select aria-label="Status" value={filters.status} onChange={e => update({ status: e.target.value as Filters['status'] })}>
              <option value="">All statuses</option>
              {statuses.map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
            </select>
          </div>
          {error ? <p role="alert" className={crm.formError}>{error} <button onClick={refresh}>Retry</button></p>
            : !data ? <p className={s.empty} role="status">Loading conversations…</p>
            : !data.rows.length ? <p className={s.empty}>No conversations match these filters.</p>
            : <>
              <div className={s.columns}><span>Last activity</span><span>IP address</span><span>First question</span>
                <span>Language</span><span>Turns</span><span>Status</span><span>Est. cost</span></div>
              {data.rows.map(row => <button key={row.id} className={s.row} onClick={() => setSelected(row.id)}>
                <span><time dateTime={row.time} title={formatCrmTime(row.time, filters.timeZone)}>
                  {activityTime(row.time, filters.timeZone)}
                </time></span><span title={row.ip ?? undefined}>{row.ip || '—'}</span>
                <span dir="auto">{row.question}</span><span>{row.locale.toUpperCase()}</span>
                <span>{row.turns}<span className={s.mobile}> {row.turns === 1 ? 'turn' : 'turns'}</span></span>
                <span data-status={row.status}>{row.status}</span><span>{money(row.cost)}</span>
              </button>)}
            </>}
          {data && data.pages > 1 && <div className={s.pages}>
            <button aria-label="Previous page" disabled={filters.page === 1} onClick={() => update({ page: filters.page - 1 })}><ChevronLeft size={18} /></button>
            {filters.page} / {data.pages}
            <button aria-label="Next page" disabled={filters.page >= data.pages} onClick={() => update({ page: filters.page + 1 })}><ChevronRight size={18} /></button>
          </div>}
        </section>
      </main>
    </div>
    {selected && <Conversation id={selected} timeZone={filters.timeZone} close={() => setSelected('')} />}
  </div>;
}
