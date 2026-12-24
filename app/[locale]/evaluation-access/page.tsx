import { applicationsEnabled } from '@/lib/application-release';
import { ApplicationUnavailable } from '@/components/application/unavailable';
import ApplicationShell from '@/components/evaluation-application/shell';
import { EvaluationAccess } from '@/components/evaluation-application/access';
export const metadata = { title: 'Application access — AET', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!applicationsEnabled()) return <ApplicationUnavailable locale={locale} />;
  return <ApplicationShell locale={locale} languages={false}><EvaluationAccess locale={locale} /></ApplicationShell>;
}
