import { z } from 'zod';
import { liveDb } from '@/lib/crm/live-db';
import { localCurrent, localLive } from '@/lib/crm/local-current';
import { staffDocumentPreview } from '@/lib/crm/document-preview';
import { requireStaff } from '@/lib/staff/session';
import { historicalDocumentPreview, staffDocuments } from '@/lib/crm/documents-server';
import { AppError } from '@/lib/preeval/domain';
import { DocumentError } from '@/lib/dropbox/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const reference = z.object({ kind: z.enum(['formal', 'preeval']), id: z.uuid() });
const options = {
  cursor: z.string().min(1).max(16000).optional(),
  preview: z.string().min(1).max(16000).optional(),
};
const query = z.union([
  z.object({ source: z.literal('current'), file: z.uuid() }).strict(),
  z.object({ source: z.enum(['live', 'preview']).default('live'), ...options }).strict(),
  z
    .object({
      source: z.literal('history'),
      office: z.string().max(100),
      updated_at: z.union([z.literal(''), z.iso.datetime({ offset: true })]),
      ...options,
    })
    .strict(),
]);
const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

function failure(error: unknown) {
  if (error instanceof AppError) return { status: error.status, code: error.code };
  if (error instanceof z.ZodError) return { status: 400, code: 'invalid_request' };
  if (error instanceof DocumentError && ['expired', 'access'].includes(error.code)) {
    return { status: 400, code: 'refresh_documents' };
  }
  const pg = (error as { code?: string })?.code;
  if (pg === '42501') return { status: 403, code: 'access_denied' };
  if (pg === '40001') return { status: 409, code: 'stale_version' };
  if (pg === '42883' || pg === '22023') return { status: 503, code: 'history_unavailable' };
  return { status: 503, code: 'documents_unavailable' };
}

export async function GET(request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const search = new URL(request.url).searchParams;
  try {
    const { kind, id } = reference.parse(await params);
    const parsed = query.parse(Object.fromEntries(search));
    if (parsed.source === 'current') {
      if (kind !== 'preeval' || !localLive()) throw new AppError('not_found', 404);
      const staff = await requireStaff();
      const current = await liveDb().begin('isolation level repeatable read read only', tx => localCurrent(tx, staff, id, kind));
      const file = current?.detail.preview_files?.[parsed.file];
      if (!file?.storage_file_id || !current?.summary.files.some(item => item.id === parsed.file))
        throw new AppError('not_found', 404);
      const { previewUrl } = await staffDocumentPreview(file, true);
      return new Response(null, { status: 302, headers: { ...headers, Location: previewUrl } });
    }
    const { cursor, preview } = parsed;
    const source =
      parsed.source === 'history' ? { office: parsed.office, updated_at: parsed.updated_at } : parsed.source;
    if (preview) {
      if (cursor || source === 'preview') throw new AppError('invalid_request');
      const location = await historicalDocumentPreview(kind, id, source, preview);
      return new Response(null, { status: 302, headers: { ...headers, Location: location } });
    }
    return Response.json(await staffDocuments(kind, id, source, cursor), { headers });
  } catch (error) {
    const { status, code } = failure(error);
    if (search.has('preview') || search.has('file')) {
      const message =
        status === 401 || status === 403
          ? 'Sign in with an authorized staff account to view this file.'
          : 'This preview is unavailable. Return to the application and refresh Documents.';
      return new Response(message, {
        status,
        headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    return Response.json({ error: code }, { status, headers });
  }
}
