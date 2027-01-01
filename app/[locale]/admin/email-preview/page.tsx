import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Monitor, Smartphone } from 'lucide-react';
import { staffSession } from '@/lib/staff/session';
import { AppError } from '@/lib/preeval/domain';
import StaffUnavailable from '@/components/staff/unavailable';
import EmailFrame from '@/components/email-preview/email-frame';
import { emailPreviewTemplates, sampleEmail } from '@/lib/email/preview';
import { emailAssetOrigin } from '@/lib/email/assets';
import { canAccessCrmTest, isTechStaff } from '@/lib/crm/test-access';
import EmailWorkspace from './workspace';
import s from './preview.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Email Templates | AET Workspace', robots: { index: false, follow: false } };

export default async function EmailPreviewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  let current;
  try { current = await staffSession(); }
  catch (error) {
    if (error instanceof AppError && error.code === 'service_unavailable') return <StaffUnavailable />;
    throw error;
  }
  if (current?.role !== 'admin') redirect('/admin/login?redirect=/admin/email-preview');
  if (!isTechStaff(current.email)) redirect('/admin/CRM');
  const query = await searchParams;
  const selected = emailPreviewTemplates.find(item => item.id === query.kind) ?? emailPreviewTemplates[0];
  const mobile = query.view === 'mobile';
  const pending = query.scenario === 'pending';
  const formal = query.service === 'evaluation';
  const mail = await sampleEmail(selected.id, emailAssetOrigin(), pending, formal);
  function href(values: Record<string, string>) {
    return '/admin/email-preview?' + new URLSearchParams({ kind: selected.id, view: mobile ? 'mobile' : 'desktop', scenario: pending ? 'pending' : 'confirmed', service: formal ? 'evaluation' : 'pre-evaluation', ...values });
  }
  return <EmailWorkspace email={current.email} canAccessTest={canAccessCrmTest(current.email)}
    canAccessTechTools selectedId={selected.id}
    templates={emailPreviewTemplates.map(({ id, title, category }) => ({ id, title, category, href: href({ kind: id }) }))}>
    <div className={s.toolbar}>
      <div>
        <h2>{selected.title}</h2>
        <p className={s.description}>{selected.description}</p>
      </div>
      <nav className={s.segment} aria-label="Preview width">
        <Link href={href({ view: 'desktop' })} scroll={false} aria-current={!mobile ? 'page' : undefined}><Monitor size={16} />Desktop</Link>
        <Link href={href({ view: 'mobile' })} scroll={false} aria-current={mobile ? 'page' : undefined}><Smartphone size={16} />Mobile</Link>
      </nav>
    </div>
    {selected.id === 'fee_update' && <nav className={s.variants} aria-label="Quote status">
      <span>Quote status</span>
      <Link href={href({ scenario: 'confirmed' })} scroll={false} aria-current={!pending ? 'page' : undefined}>Confirmed</Link>
      <Link href={href({ scenario: 'pending' })} scroll={false} aria-current={pending ? 'page' : undefined}>Under review</Link>
    </nav>}
    {selected.id === 'information' && <nav className={s.variants} aria-label="Service version">
      <span>Service version</span>
      <Link href={href({ service: 'pre-evaluation' })} scroll={false} aria-current={!formal ? 'page' : undefined}>Pre-evaluation</Link>
      <Link href={href({ service: 'evaluation' })} scroll={false} aria-current={formal ? 'page' : undefined}>Credential evaluation</Link>
    </nav>}
    <div className={s.subject}><span>Subject</span><strong>{mail.subject}</strong></div>
    <div className={s.stage}>
      <EmailFrame key={selected.id + String(pending) + String(formal)} html={mail.html} title={selected.title} mobile={mobile} />
    </div>
    <p className={s.footnote}>Rendered from the same React Email templates used by the application. Appearance may vary between email clients.</p>
  </EmailWorkspace>;
}
