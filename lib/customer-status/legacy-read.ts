import 'server-only';
import { CLOUD_PROJECT } from '@/lib/preeval/config';
import { AppError } from '@/lib/preeval/domain';

type Source = 'fce_applications' | 'aet_core_applications';

// Both legacy lookups use the same project and public API key as the old portal.
export async function readLegacyRows(source: Source, params: Record<string, string>) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  const origin = `https://${CLOUD_PROJECT}.supabase.co`;
  if (!key || !base || new URL(base).origin !== origin) throw new AppError('service_unavailable', 503);
  const url = new URL('/rest/v1/' + source, origin);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, {
    headers: { apikey: key },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new AppError('service_unavailable', 503);
  return response.json() as Promise<unknown>;
}
