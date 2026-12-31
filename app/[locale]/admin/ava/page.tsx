import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AvaDashboard from '@/components/admin/ava-dashboard';
import StaffUnavailable from '@/components/staff/unavailable';
import { canAccessCrmTest, isTechStaff } from '@/lib/crm/test-access';
import { emailPreviewEnabled } from '@/lib/email/preview-release';
import { AppError } from '@/lib/preeval/domain';
import { staffSession } from '@/lib/staff/session';

export const metadata: Metadata = {
  title: 'Ava Dashboard | AET Workspace',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};
export const dynamic = 'force-dynamic';

export default async function AvaPage() {
  let staff;
  try { staff = await staffSession(); }
  catch (error) {
    if (error instanceof AppError && error.code === 'service_unavailable') return <StaffUnavailable />;
    throw error;
  }
  if (!staff) redirect('/admin/login?redirect=/admin/ava');
  if (!isTechStaff(staff.email)) redirect('/admin/CRM');
  return <AvaDashboard email={staff.email} canAccessAva canAccessTest={canAccessCrmTest(staff.email)}
    emailPreviewEnabled={emailPreviewEnabled()} />;
}
