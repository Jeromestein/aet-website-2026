import { redirect } from 'next/navigation';
import { pathFor } from '@/lib/preeval/domain';
export const dynamic = 'force-dynamic';
export default async function Apply({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(pathFor(locale, '/application') + '?service=evaluation');
}
