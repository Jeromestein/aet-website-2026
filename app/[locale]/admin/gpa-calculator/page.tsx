import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import GPACalculator from '@/components/admin/gpa-calculator';
import { canAccessCrmTest, isTechStaff } from '@/lib/crm/test-access';
import { emailPreviewEnabled } from '@/lib/email/preview-release';
import StaffUnavailable from '@/components/staff/unavailable';
import { AppError } from '@/lib/preeval/domain';
import { staffSession as session } from '@/lib/staff/session';

export const metadata: Metadata = {
  title: 'GPA Calculator | AET Workspace',
  description: 'Calculate transcript GPA using the original AET grading scale.',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

export default async function GPACalculatorPage() {
  let current;
  try { current = await session(); }
  catch (error) {
    if (error instanceof AppError && error.code === 'service_unavailable') return <StaffUnavailable />;
    throw error;
  }
  if (current?.role !== 'admin') redirect('/admin/login?redirect=/admin/gpa-calculator');
  return <GPACalculator email={current.email} canAccessTest={canAccessCrmTest(current.email)}
    canAccessAva={isTechStaff(current.email)} emailPreviewEnabled={emailPreviewEnabled()} />;
}
