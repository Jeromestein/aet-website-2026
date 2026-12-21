'use client';

import { useWorkspaceResults } from './use-workspace-results';
import { PaymentContext } from './formal-payment-summary';
import { ApplicationStatusProvider } from './application-status';
import { ApplicationRecords } from './application-records';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowRight, Calculator, CircleCheck, ChevronDown, ChevronLeft, ChevronRight, Clock3, CreditCard, Ellipsis, FileCheck2, FileText, FlaskConical, FolderOpen, Globe, GraduationCap, LayoutDashboard, LayoutGrid, LogOut, Mail, Plus, RotateCcw, Search, SlidersHorizontal, Upload, X } from 'lucide-react';
import { WORKSPACE_PAGE_SIZE, label, money, type CaseReference, type WorkspaceFilter, type WorkspaceRow, type WorkspaceView } from '@/lib/crm/contracts';
import { Badge, WorkspaceDialog, WorkspaceError, errorMessage, request } from './ui';
import IntakeDrawer from './intake-drawer';
import CaseDrawer from './case-drawer';
import RecordsSkeleton from './records-skeleton';
import LiveCaseDrawer from './live-case-drawer';
import HistoryDrawer from './history-drawer';
import { usePreviewDocumentCounts } from './document-counts';
import { documentCountLabel } from '@/lib/crm/document-counts';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import {
  GlassMenu, GlassMenuContent, GlassMenuGroup, GlassMenuItem, GlassMenuLabel,
  GlassMenuRadioGroup, GlassMenuRadioItem, GlassMenuSeparator, GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { NavigationButton } from './case-navigation';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import '@/components/ui/glass-utilities.css';
import s from './crm.module.css';

const statusFilters = [
  { value: 'all', label: 'All', icon: LayoutGrid },
  { value: 'paid', label: 'Paid', icon: CreditCard },
  { value: 'completed', label: 'Completed', icon: CircleCheck },
] as const;
const sortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
];

const names: Record<WorkspaceView, string> = { applications: 'Applications', formal: 'FCE', equivalency: 'Pre-Evaluation', payments: 'Payment Links', documents: 'Documents' };
const descriptions: Partial<Record<WorkspaceView, string>> = { formal: 'Review applications, confirm quotes and release completed reports.', equivalency: 'Review preliminary assessments before the next step in a client’s journey.', payments: 'Keep payments and their linked applications in one place.', documents: 'Find supporting documents and completed reports.' };
// Temporarily simplify the workspace while keeping these views available by URL.
const hiddenNavigationViews: WorkspaceView[] = ['formal', 'payments'];
const showOverviewCards = false;
type Modal = 'payment' | 'import' | null;

export default function CRMWorkspace({ emailPreviewEnabled=false, preview=false, initialView = 'applications', initialCase = null }: { emailPreviewEnabled?:boolean; preview?:boolean; initialView?: WorkspaceView; initialCase?: CaseReference | null }) {
  const [view, setView] = useState(initialView), [filter, setFilter] = useState<WorkspaceFilter>('all');
  const isList = view === 'applications' || view === 'formal' || view === 'equivalency';
  const [search, setSearch] = useState(''), [office, setOffice] = useState('all'), [sort, setSort] = useState('newest'), [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<CaseReference | null>(initialCase), [detailTab, setDetailTab] = useState('overview');
  const [modal, setModal] = useState<Modal>(null), [menuOpen, setMenuOpen] = useState(false), [toast, setToast] = useState(''), [exporting, setExporting] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (searchOpen) searchInput.current?.focus({ preventScroll: true });
  }, [searchOpen]);
  const menuRef = useRef<HTMLButtonElement>(null);
  const query = new URLSearchParams({
    ...(preview ? {source:'preview'} : {}), view, filter, office, q:search, sort,
    ...(!isList ? {page:String(page)} : {}),
  }).toString();
  const { snapshot, patchPayment, patchStatus, loading, error, loadMore, appending, moreError } = useWorkspaceResults(query,revision,isList);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 5000); return () => clearTimeout(timer); }, [toast]);
  const refresh = () => setRevision(value => value + 1);
  const changeView = (value: WorkspaceView) => { setView(value); setSearchOpen(false); setFilter('all'); setSearch(''); setPage(1); setMenuOpen(false); };
  const open = (row: CaseReference, tab = 'overview') => { setSelected({ id: row.id, kind: row.kind, historical: row.historical }); setDetailTab(tab); };
  const openModal = (value: Modal) => { setMenuOpen(false); setModal(value); };
  // Keep the open drawer bound to the full snapshot when a change removes its row from the filter.
  const visibleRows = filter === 'all' ? snapshot?.rows : snapshot?.rows.filter(row => {
    if (!row.historical) return true;
    if (filter === 'paid') return row.payment_status === 'paid';
    if (filter === 'attention') return row.attention;
    if (filter === 'processing') return ['processing', 'reviewing'].includes(row.status);
    if (filter === 'completed') return row.status === 'completed';
    return true;
  });
  const rows = loading ? [] : visibleRows || [], stats = snapshot && 'stats' in snapshot ? snapshot.stats : null;
  const paged = snapshot && 'page' in snapshot ? snapshot : null;
  const total = paged?.total ?? rows.length, visiblePage = paged?.page || 1, pageSize = paged?.pageSize || WORKSPACE_PAGE_SIZE, pages = Math.max(1, Math.ceil(total / pageSize));
  const pageNumbers = Array.from({ length: Math.min(5, pages) }, (_, i) => Math.max(1, Math.min(visiblePage - 2, pages - 4)) + i);
  const documentCounts = usePreviewDocumentCounts(loading ? null : snapshot, preview && isList, query + ':' + revision);
  const historicalSelection = selected?.historical ? snapshot?.rows.find(row => row.historical && row.kind === selected.kind && row.id === selected.id) : undefined;
  const documentHint = (row: WorkspaceRow) => documentCountLabel(preview && row.intakeVersion === 2 ? documentCounts[row.id] : row.files.filter(file => file.kind === 'document').length);
  function closeSearch() {
    setSearchOpen(false);
    setSearch('');
    setPage(1);
    searchButton.current?.focus();
  }
  async function exportRows() {
    setExporting(true);
    try { const response = await fetch('/api/staff-workspace?' + query + '&export=csv', { cache: 'no-store' }); if (!response.ok) throw new WorkspaceError((await response.json()).error, response.status); const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = url; link.download = 'aet-applications.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setToast('Exported applications matching your filters.'); } catch (e) { setToast(errorMessage(e)); } finally { setExporting(false); }
  }
  async function signOut() {
    try { await request('/api/staff-auth/logout', {}); location.assign('/admin/login'); } catch (e) { setToast(errorMessage(e)); }
  }
  const officeOptions = [
    { value: 'all', label: 'All' },
    ...(snapshot?.staff.offices ?? []).map(name => ({ value: name, label: name })),
    ...(snapshot?.staff.includeUnassigned ? [{ value: 'unassigned', label: 'Unassigned' }] : []),
  ];
  const officeLabel = officeOptions.find(option => option.value === office)?.label ?? office;
  const sortLabel = sortOptions.find(option => option.value === sort)?.label;
  const changeOffice = (value: string | null) => { setOffice(value ?? 'all'); setPage(1); };
  const changeSort = (value: string | null) => { setSort(value ?? 'newest'); setPage(1); };
  const headingActions = (
    <div className={s.headingActions} data-crm-glass-ui="">
      <GlassButton size="lg" className={s.glassAction} icon={<Upload />} iconPosition="start"
        aria-label="Import orders" title="Import orders" onClick={() => openModal('import')}>
        <span className={s.actionLabel}>Import orders</span>
      </GlassButton>
      {view === 'payments' ? (
        <GlassButton material="tinted" size="lg" className={s.glassPrimary} icon={<Plus />}
          iconPosition="start" onClick={() => openModal('payment')}>New payment request</GlassButton>
      ) : (
        <GlassButton asChild material="tinted" size="lg" className={s.glassPrimary} icon={<Plus />} iconPosition="start">
          <a href="/application" aria-label="New application" title="New application"><span className={s.actionLabel}>New application</span></a>
        </GlassButton>
      )}
    </div>
  );
  const navigation = [{ id: 'applications', icon: LayoutDashboard }, { id: 'formal', icon: FileCheck2 }, { id: 'equivalency', icon: GraduationCap }, { id: 'payments', icon: CreditCard }] as const;
  const brand = <a className={s.brand} href="/" aria-label="AET website"><img src="/brand/aet-emblem.png" width="640" height="428" alt="" /></a>;
  const navigationItems = <>
      <p className={s.navLabel}>WORKSPACE</p><nav aria-label="CRM navigation" className={s.nav}>{navigation.filter(item => !hiddenNavigationViews.includes(item.id)).map(item => preview ? <a key={item.id} href={'/admin/CRM?view='+item.id} aria-label={names[item.id]} title={names[item.id]}><item.icon size={19} strokeWidth={1.7}/><span>{names[item.id]}</span></a> : <button key={item.id} onClick={() => changeView(item.id)} className={view === item.id ? s.navActive : ''} aria-current={view === item.id ? 'page' : undefined} aria-label={names[item.id]} title={names[item.id]}><item.icon size={19} strokeWidth={1.7} /><span>{names[item.id]}</span></button>)}
        <a href="/admin/CRM?source=preview" className={preview ? s.navActive : undefined}
          aria-current={preview ? 'page' : undefined} aria-label="Test" title="Test">
          <FlaskConical size={19} strokeWidth={1.7} /><span>Test</span>
        </a>
      </nav>
      <p className={s.navLabel}>TOOLS</p><nav className={s.nav} aria-label="CRM tools"><a href="/admin/CRM/gpa-calculator" target="_blank" rel="noopener noreferrer" aria-label="GPA calculator (opens in a new tab)" title="GPA calculator (opens in a new tab)"><Calculator size={18} /><span>GPA calculator</span></a>{emailPreviewEnabled && <a href="/admin/email-preview" aria-label="Email Templates" title="Email Templates"><Mail size={18} /><span>Email Templates</span></a>}</nav>
      <div className={s.sidebarBottom}>
        <button type="button" className={s.refreshButton} onClick={refresh} disabled={loading} aria-label="Refresh" title="Refresh">
          <RotateCcw size={18} strokeWidth={1.7} aria-hidden="true" /><span>Refresh</span>
        </button>
        <a className={s.websiteLink} href="/" aria-label="Visit AET" title="Visit AET"><Globe size={18} strokeWidth={1.7} aria-hidden="true" /><span>Visit AET</span></a>
        <div className={s.profile}><span title={snapshot?.staff.email}>AT</span><div>AET team<small title={snapshot?.staff.email}>{snapshot?.staff.email || 'Loading…'}</small></div><button className={s.iconButton} aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut size={16} /></button></div>
      </div>
  </>;
  const access = snapshot && 'nextCursor' in snapshot ? snapshot.statusAccess : undefined;
  return <PaymentContext.Provider value={{access,patch:patchPayment}}>
    <ApplicationStatusProvider live={!!snapshot?.liveData} preview={preview}
    access={access}
    documents={row => open(row, 'documents')}
    saved={(row, result) => {
      patchStatus(row, result);
      setToast(row.name + ' · ' + label(result.status));
    }}>
    <div className={s.workspace} lang="en">
    <a className={s.skipLink} href="#crm-main">Skip to workspace</a>
    <aside className={`${s.sidebar} ${s.workspaceCollapsed}`} aria-label="Workspace shortcuts">
      <div className={s.sidebarHeader}>
        {brand}
        <NavigationButton inRail open={menuOpen} onOpen={() => setMenuOpen(true)} />
      </div>
      {navigationItems}
    </aside>
    <WorkspaceDialog open={menuOpen} onClose={() => setMenuOpen(false)} id="crm-navigation" title="Workspace navigation" drawer="left">
      {brand}
      {navigationItems}
    </WorkspaceDialog>
    <div className={s.mainShell}>
      <main id="crm-main" className={isList ? `${s.main} ${s.listMain}` : s.main}>
        <div className={s.pageHeading}><div><div className={s.headingIntro} data-crm-glass-ui=""><NavigationButton buttonRef={menuRef} open={menuOpen} onOpen={() => setMenuOpen(true)} /><div className={s.eyebrow}>AET CLIENT SERVICES</div></div>
          <h1>
            {preview ? 'Test Applications' : names[view]}
            {!preview && view !== 'applications' && <span className={s.headingDot}>.</span>}
          </h1>
          {descriptions[view] && <p>{descriptions[view]}</p>}</div>{isList ? (
            <div className={s.headerMenus} data-crm-glass-ui="">
              <GlassMenu>
                <GlassMenuTrigger className={s.optionsTrigger} aria-label={`List options, office: ${officeLabel}, sort: ${sortLabel}`} title="List options">
                  <SlidersHorizontal aria-hidden="true" />
                  <span className={s.officeSummary}>{officeLabel}</span>
                  <span className={s.sortSummary}>{sortLabel}</span>
                  <ChevronDown aria-hidden="true" />
                </GlassMenuTrigger>
                <GlassMenuContent align="end" className={s.optionsMenu} aria-label="List options">
                  <GlassMenuGroup>
                    <GlassMenuLabel>Office</GlassMenuLabel>
                    <GlassMenuRadioGroup value={office} onValueChange={changeOffice} aria-label="Office">
                      {officeOptions.map(option => <GlassMenuRadioItem key={option.value} value={option.value}>{option.label}</GlassMenuRadioItem>)}
                    </GlassMenuRadioGroup>
                  </GlassMenuGroup>
                  <GlassMenuSeparator />
                  <GlassMenuGroup>
                    <GlassMenuLabel>Sort applications</GlassMenuLabel>
                    <GlassMenuRadioGroup value={sort} onValueChange={changeSort} aria-label="Sort applications">
                      {sortOptions.map(option => <GlassMenuRadioItem key={option.value} value={option.value}>{option.label}</GlassMenuRadioItem>)}
                    </GlassMenuRadioGroup>
                  </GlassMenuGroup>
                </GlassMenuContent>
              </GlassMenu>
              <GlassMenu>
                <GlassMenuTrigger className={s.toolsTrigger} aria-label="More" title="More">
                  <Ellipsis aria-hidden="true" />
                </GlassMenuTrigger>
                <GlassMenuContent align="end" className={s.toolsMenu}>
                  <GlassMenuItem onSelect={() => openModal('import')}><Upload aria-hidden="true" />Import orders</GlassMenuItem>
                  <GlassMenuItem onSelect={() => location.assign('/application')}><Plus aria-hidden="true" />New application</GlassMenuItem>
                  <GlassMenuItem disabled={loading || exporting || !total} onSelect={exportRows}><ArrowDownToLine aria-hidden="true" />Export</GlassMenuItem>
                </GlassMenuContent>
              </GlassMenu>
            </div>
          ) : headingActions}
        </div>
        {showOverviewCards && <section className={s.stats} aria-label="Application overview">
          <button className={s.stat} onClick={() => changeView('applications')}><div className={s.statTop}>Total applications<LayoutDashboard size={17} /></div><div className={s.statValue}>{stats?.total ?? '—'}<span>{office === 'all' ? 'Across your permitted offices' : office === 'unassigned' ? 'Unassigned applications' : office}</span></div><div className={s.statBottom}><span className={s.tinyDot} />Workspace overview</div></button>
          <button className={s.stat + ' ' + s.attentionStat} onClick={() => { changeView('applications'); setFilter('attention'); }}><div className={s.statTop}>Needs attention<Clock3 size={17} /></div><div className={s.statValue}>{stats?.attention ?? '—'}<span>Ready for your next step</span></div><div className={s.statBottom}>View applications<ArrowRight size={14} /></div></button>
          <button className={s.stat} onClick={() => { changeView('applications'); setFilter('processing'); }}><div className={s.statTop}>In progress<FileCheck2 size={17} /></div><div className={s.statValue}>{stats?.processing ?? '—'}<span>Moving toward completion</span></div><div className={s.statBottom}><span className={s.tinyDot + ' ' + s.greenDot} />{stats?.completed ?? '—'} completed applications</div></button>
          <button className={s.stat} onClick={() => changeView('payments')}><div className={s.statTop}>Awaiting payment<CreditCard size={17} /></div><div className={s.statValue}>{stats ? money(stats.outstanding) : '—'}<span>{stats?.unpaid ?? '—'} unpaid applications{stats?.unquoted ? ` · ${stats.unquoted} without a recorded amount` : ''}</span></div><div className={s.statBottom}>View payments<ArrowRight size={14} /></div></button>
        </section>}
        <section className={s.tablePanel} aria-label={names[view] + ' list'} aria-busy={loading}>
          {!isList && <div className={s.listToolbar} data-crm-glass-ui="">
            <h2 className={s.toolbarTitle}>{view === 'payments' ? 'Application Payments' : 'Client Documents'} <span>{loading ? '—' : total}{view === 'documents' ? ' applications' : ''}</span></h2>
            <GlassButton
              size="lg" material="tinted" className={s.toolbarExport}
              aria-label={exporting ? 'Exporting…' : 'Export'} title="Export"
              icon={<ArrowDownToLine aria-hidden="true" />} iconPosition="start"
              disabled={loading || exporting || !total} onClick={exportRows}
            >
              <span className={s.exportLabel}>{exporting ? 'Exporting…' : 'Export'}</span>
            </GlassButton>
            <div className={s.queryField}>
              <label htmlFor="crm-list-search">Search applications</label>
              <GlassInput size="lg" start={<Search aria-hidden="true" />}
                id="crm-list-search" clearLabel="Clear search"
                value={search} maxLength={100} placeholder="Search name, ID, or service…"
                onValueChange={value => { setSearch(value); setPage(1); }} />
            </div>
            <GlassSelect label="Office" value={office} className={s.officeField}
                options={officeOptions} onValueChange={changeOffice} />
            <GlassSelect label="Sort applications" value={sort} className={s.sortField}
                options={sortOptions} onValueChange={changeSort} />
          </div>}
          {loading ? <RecordsSkeleton label={'Loading ' + names[view].toLowerCase()} /> : error ? <div className={s.empty} role="alert"><p>{error}</p><button className={s.secondaryButton} onClick={refresh}>Try again</button></div> : <>
            {isList && rows.length > 0 && <ApplicationRecords rows={rows} liveData={snapshot?.liveData}
              documentHint={documentHint} open={open} hasMore={!!(snapshot && 'nextCursor' in snapshot && snapshot.nextCursor)}
              loadMore={loadMore} appending={appending} moreError={moreError} />}
            {view === 'payments' && <div className={s.alternateList}>{rows.map(row => <button key={row.kind + row.id} className={s.paymentRow} onClick={() => open(row, 'payment')}><span className={s.fileIcon}><CreditCard size={20} /></span><span className={s.paymentClient}><strong>{row.name}</strong><small>{row.service} · {row.office || 'Unassigned'}</small></span><Badge tone={row.payment_status === 'paid' ? 'green' : 'amber'}>{label(row.payment_status)}</Badge><strong className={s.paymentAmount}>{(snapshot?.liveData || row.historical) && row.amount === null ? 'Not recorded' : money(row.amount)}</strong></button>)}</div>}
            {view === 'documents' && <div className={s.alternateList}>{rows.map(row => <div className={s.documentGroup} key={row.kind + row.id}><div className={s.documentHeading}><button onClick={() => open(row, 'documents')}>{row.name}</button><span>{row.service} · {row.office || 'Unassigned'}</span></div><div className={s.documentItems}>{row.files.map(file => <button className={s.documentItem} key={file.id} onClick={() => open(row, 'documents')}><FileText size={20} /><span>{file.name}</span><Badge tone="blue">{file.kind === 'report' ? 'Report' : 'Document'}</Badge></button>)}</div></div>)}</div>}
            {!rows.length && snapshot?.liveData && view==='documents' ? <div className={s.empty}><FolderOpen size={30}/><h3>Documents remain in the previous workspace</h3><p>Existing files have not been indexed here. No files were moved or deleted.</p></div> : !rows.length && <div className={s.empty}><Search size={30} /><h3>No {view === 'documents' ? 'documents' : 'applications'} found</h3><p>Try a different name, office, or status.</p><button className={s.secondaryButton} onClick={() => { setSearch(''); setOffice('all'); setFilter('all'); setPage(1); }}>Clear filters</button></div>}
            {!isList && <div className={s.pagination}><span>Showing <strong>{total ? (visiblePage - 1) * pageSize + 1 : 0}–{Math.min(visiblePage * pageSize, total)}</strong> of <strong>{total}</strong> applications</span><div><button aria-label="Previous page" disabled={visiblePage === 1} onClick={() => setPage(visiblePage - 1)}><ChevronLeft size={16} /></button>{pageNumbers.map(n => <button key={n} className={visiblePage === n ? s.pageActive : ''} aria-label={'Page ' + n} aria-current={visiblePage === n ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>)}<button aria-label="Next page" disabled={visiblePage === pages} onClick={() => setPage(visiblePage + 1)}><ChevronRight size={16} /></button></div></div>}
          </>}
        </section><footer className={s.pageFooter}><span>AET Workspace <span> / </span> Client services</span><span>{snapshot?.liveData ? 'Read-only historical records' : snapshot?.cloudPreview ? 'Isolated test applications' : 'Assigned offices only'}</span></footer>
      </main>
      {isList && (
        <div className={s.dockViewport}>
          <div className={s.dock} data-crm-glass-ui="" data-search-open={searchOpen} role="group" aria-label="Application list tools"
            onKeyDown={event => {
              if (searchOpen && event.key === 'Escape' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                closeSearch();
              }
            }}>
            <GlassTabs<WorkspaceFilter>
              aria-label="Application filter" size="md" className={s.dockTabs + ' ' + s.crmTabTrack}
              highlightClassName={s.crmTabLens}
              value={filter} onValueChange={value => { setFilter(value); setPage(1); }}
              options={statusFilters.map(({ value, label, icon: Icon }) => ({
                value, label, icon: <Icon className={s.dockTabIcon} aria-hidden="true" />,
              }))}
            />
            <div className={s.dockField} id="crm-dock-search" inert={!searchOpen}>
              <GlassInput ref={searchInput} size="lg" embedded aria-label="Search applications" clearLabel="Clear search"
                maxLength={100} placeholder="Search name, ID, or service…" value={search}
                onValueChange={value => { setSearch(value); setPage(1); }} />
            </div>
            <GlassButton ref={searchButton} size="lg" className={s.dockSearchButton}
              aria-label={searchOpen ? 'Close search' : 'Search applications'} aria-expanded={searchOpen}
              aria-controls="crm-dock-search"
              title={searchOpen ? 'Close search' : 'Search applications'}
              icon={searchOpen ? <ChevronDown aria-hidden="true" /> : <Search aria-hidden="true" />}
              onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)} />
          </div>
        </div>
      )}
    </div>
    {selected?.historical ? (historicalSelection &&
      <HistoryDrawer key={selected.kind+selected.id} row={historicalSelection} initialTab={detailTab} onClose={()=>setSelected(null)} onRefresh={()=>{setSelected(null);refresh();}}/>) : selected && preview && snapshot && selected.kind==='formal' && (snapshot.rows.find(row=>row.id===selected.id)?.intakeVersion===2 || !snapshot.rows.some(row=>row.id===selected.id)) ? <IntakeDrawer key={selected.id} id={selected.id} initial={snapshot.rows.find(row=>row.id===selected.id)} initialTab={detailTab} onClose={()=>setSelected(null)} onSaved={refresh}/> : selected && snapshot?.liveData ? <LiveCaseDrawer key={selected.kind+selected.id} target={selected} initialTab={detailTab} onClose={()=>setSelected(null)}/> : selected && snapshot && <CaseDrawer key={selected.kind + selected.id} target={selected} initial={snapshot?.rows.find(row => row.kind === selected.kind && row.id === selected.id)} initialTab={detailTab} cloudPreview={snapshot?.cloudPreview ?? true} onClose={() => setSelected(null)} onSaved={refresh} />}
    <WorkspaceDialog open={!!modal} onClose={() => setModal(null)} title={modal === 'payment' ? 'Payment request' : 'Import orders'}>
      {modal === 'import' && <><h2>Import Orders</h2><p className={s.modalIntro}>Bulk import is not connected here. Continue importing orders in the previous workspace.</p><a className={s.primaryButton} href="/application">New application<ArrowRight size={16} /></a></>}
      {modal === 'payment' && <><h2>Payment Request</h2><p className={s.modalIntro}>Open an application’s Payment section to review its recorded amount and payment history. Create new payment links in the previous workspace.</p><button className={s.primaryButton} onClick={() => { setModal(null); changeView('payments'); }}>Choose an application<ArrowRight size={16} /></button></>}
    </WorkspaceDialog>
    {toast && <div className={s.toast} role="status">{toast}<button className={s.iconButton} aria-label="Dismiss notification" onClick={() => setToast('')}><X size={15} /></button></div>}
  </div></ApplicationStatusProvider></PaymentContext.Provider>;
}
