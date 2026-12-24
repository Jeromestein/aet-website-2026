import { applicationsEnabled } from '@/lib/application-release';
import { ApplicationUnavailable } from '@/components/application/unavailable';
import ApplicationShell from '@/components/evaluation-application/shell';
import { ApplicationReceipt } from '@/components/evaluation-application/receipt';
export { generateMetadata } from '../page';
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ id?: string }> }) {
  const { locale } = await params;
  if (!applicationsEnabled()) return <ApplicationUnavailable locale={locale} />;
  const { id } = await searchParams;
  return <ApplicationShell locale={locale}><ApplicationReceipt locale={locale} id={id ?? ''} /></ApplicationShell>;
}
