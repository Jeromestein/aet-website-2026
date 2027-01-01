'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Calculator, FileCheck2, FlaskConical, Globe, GraduationCap,
  LayoutDashboard, LogOut, Mail, MessagesSquare, RotateCcw, X,
} from 'lucide-react';
import type { WorkspaceView } from '@/lib/crm/contracts';
import { NavigationButton } from '../crm/case-navigation';
import { WorkspaceDialog, errorMessage, request } from '../crm/ui';
import s from '../crm/crm.module.css';

export const viewNames: Record<WorkspaceView, string> = {
  applications: 'All Applications',
  formal: 'Credential Evaluation',
  equivalency: 'Pre-Evaluation',
  payments: 'Payment Links',
  documents: 'Documents',
};

const views = [
  { id: 'applications', icon: LayoutDashboard },
  { id: 'formal', icon: FileCheck2 },
  { id: 'equivalency', icon: GraduationCap },
] as const;

export type AdminAccess = {
  email?: string;
  canAccessTest?: boolean;
  canAccessTechTools?: boolean;
};

type Props = AdminAccess & {
  view: WorkspaceView | 'gpa' | 'ava' | 'email';
  preview?: boolean;
  onViewChange?: (view: WorkspaceView) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  onRefresh: () => void;
};

export function AdminSidebar({
  view, preview, onViewChange, open, onOpenChange, email,
  canAccessTest, canAccessTechTools, loading, onRefresh,
}: Props) {
  const [error, setError] = useState('');
  const close = () => onOpenChange(false);
  async function signOut() {
    try {
      await request('/api/staff-auth/logout', {});
      location.assign('/admin/login');
    } catch (e) {
      close();
      setError(errorMessage(e));
    }
  }
  const brand = <a className={s.brand} href="/" aria-label="AET website">
    <img src="/brand/aet-emblem.png" width="640" height="428" alt="" />
  </a>;
  const items = <>
    <p className={s.navLabel}>WORKSPACE</p>
    <nav aria-label="CRM navigation" className={s.nav}>
      {views.map(({ id, icon: Icon }) => {
        const label = viewNames[id];
        const content = <><Icon size={19} strokeWidth={1.7} /><span>{label}</span></>;
        return preview || !onViewChange ? (
          <Link key={id} href={'/admin/CRM?view=' + id} onClick={close} aria-label={label} title={label}>{content}</Link>
        ) : (
          <button key={id} type="button" onClick={() => onViewChange(id)} className={view === id ? s.navActive : undefined}
            aria-current={view === id ? 'page' : undefined} aria-label={label} title={label}>{content}</button>
        );
      })}
      {canAccessTest && <Link href="/admin/CRM?source=preview" onClick={close}
        className={preview ? s.navActive : undefined} aria-current={preview ? 'page' : undefined}
        aria-label="Test" title="Test">
        <FlaskConical size={19} strokeWidth={1.7} /><span>Test</span>
      </Link>}
    </nav>
    <p className={s.navLabel}>TOOLS</p>
    <nav className={s.nav} aria-label="CRM tools">
      <Link href="/admin/gpa-calculator" onClick={close} aria-label="GPA Calculator" title="GPA Calculator"
        className={view === 'gpa' ? s.navActive : undefined} aria-current={view === 'gpa' ? 'page' : undefined}>
        <Calculator size={18} /><span>GPA Calculator</span>
      </Link>
      {canAccessTechTools && <Link href="/admin/ava" onClick={close} aria-label="Ava Dashboard" title="Ava Dashboard"
        className={view === 'ava' ? s.navActive : undefined} aria-current={view === 'ava' ? 'page' : undefined}>
        <MessagesSquare size={18} /><span>Ava Dashboard</span>
      </Link>}
      {canAccessTechTools && <Link href="/admin/email-preview" onClick={close} aria-label="Email Templates" title="Email Templates"
        className={view === 'email' ? s.navActive : undefined} aria-current={view === 'email' ? 'page' : undefined}>
        <Mail size={18} /><span>Email Templates</span>
      </Link>}
    </nav>
    <div className={s.sidebarBottom}>
      <button type="button" className={s.refreshButton} onClick={onRefresh} disabled={loading} aria-label="Refresh" title="Refresh">
        <RotateCcw size={18} strokeWidth={1.7} aria-hidden="true" /><span>Refresh</span>
      </button>
      <a className={s.websiteLink} href="/" aria-label="Visit AET" title="Visit AET">
        <Globe size={18} strokeWidth={1.7} aria-hidden="true" /><span>Visit AET</span>
      </a>
      <div className={s.profile}>
        <span title={email}>AT</span><div>AET team<small title={email}>{email || 'Loading…'}</small></div>
        <button className={s.iconButton} aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut size={16} /></button>
      </div>
    </div>
  </>;
  return <>
    <aside className={s.sidebar + ' ' + s.workspaceCollapsed} aria-label="Workspace shortcuts">
      <div className={s.sidebarHeader}>
        {brand}
        <NavigationButton inRail open={open} onOpen={() => onOpenChange(true)} />
      </div>
      {items}
    </aside>
    <WorkspaceDialog open={open} onClose={close} id="crm-navigation" title="Workspace navigation" drawer="left">
      {brand}
      {items}
    </WorkspaceDialog>
    {error && <div className={s.toast} role="alert">{error}
      <button className={s.iconButton} aria-label="Dismiss notification" onClick={() => setError('')}><X size={15} /></button>
    </div>}
  </>;
}
