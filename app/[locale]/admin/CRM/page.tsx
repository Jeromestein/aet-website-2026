import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import StaffUnavailable from '@/components/staff/unavailable';
import { AppError } from '@/lib/preeval/domain';
import { emailPreviewEnabled } from '@/lib/email/preview-release';
import { legacyEvaluationLinks } from '@/lib/public-application';
import CRMWorkspace from '@/components/crm/workspace';
import { canAccessCrmTest, isTechStaff } from '@/lib/crm/test-access';
import { staffSession as session } from '@/lib/staff/session';
import type { WorkspaceView, CaseReference } from '@/lib/crm/contracts';
import { z } from 'zod';

export const metadata: Metadata = { title: 'AET Workspace', description: 'Manage applications and client services.', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function CRMPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  let current;
  try { current = await session(); }
  catch (error) {
    if (error instanceof AppError && error.code === 'service_unavailable') return <StaffUnavailable/>;
    throw error;
  }
  const query = await searchParams;
  const preview = query.source === 'preview';
  const loginPath = preview ? '/admin/login?' + new URLSearchParams({ redirect: '/admin/CRM?source=preview' }) : '/admin/login';
  if (current?.role !== 'admin') redirect(loginPath);
  const canAccessTest = canAccessCrmTest(current.email);
  if (preview && !canAccessTest) redirect('/admin/CRM');
  if (preview && process.env.VERCEL_ENV === 'production') {
    redirect(new URL(loginPath, 'https://aet-main-preview-meiyutechs-projects.vercel.app').href);
  }
  const view = z.enum(['applications','formal','equivalency','payments','documents']).catch('applications').parse(query.view) as WorkspaceView;
  const target = z.object({ id: z.uuid(), kind: z.enum(['formal','preeval']) }).safeParse({ id: query.application, kind: query.kind });
  return <CRMWorkspace legacyStatusLinks={legacyEvaluationLinks()} emailPreviewEnabled={emailPreviewEnabled()}
    canAccessAva={isTechStaff(current.email)} canAccessTest={canAccessTest} preview={preview}
    initialView={view} initialCase={target.success ? target.data as CaseReference : null} />;
}
