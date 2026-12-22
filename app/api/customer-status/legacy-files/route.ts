import { z } from 'zod';
import { applicationUnavailableResponse } from '@/lib/application-release';
import { legacyFileContext } from '@/lib/customer-status/legacy-pre-files';
import { handle, json, jsonBody, requireSameOrigin } from '@/lib/dropbox/http';
import { listFiles, readDocument } from '@/lib/dropbox/server';
import { productionMode } from '@/lib/preeval/production';

const input = z
  .object({
    applicationId: z.uuid(),
    token: z.string().min(1).max(16000),
    cursor: z.string().max(16000).nullish(),
    fileId: z.string().min(1).max(512).optional(),
  })
  .strict();

export async function POST(request: Request) {
  const unavailable = applicationUnavailableResponse();
  if (unavailable) return unavailable;
  return handle(async () => {
    if (!productionMode()) return json({ error: 'not_found' }, 404);
    requireSameOrigin(request);
    const parsed = input.safeParse(await jsonBody(request, 34000));
    if (!parsed.success) return json({ error: 'invalid' }, 400);
    const { applicationId, token, fileId, cursor } = parsed.data;
    const context = await legacyFileContext(token, applicationId);
    if (fileId) {
      // readDocument checks the file against the bound folders on every request.
      const bytes = await readDocument(context, fileId);
      return new Response(new Uint8Array(bytes), {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment',
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    const page = await listFiles(context, cursor);
    return json({
      files: page.files.map(({ id, name, size, uploadedAt }) => ({ id, name, size, uploadedAt })),
      nextCursor: page.nextCursor,
      idOnly: !context.legacyFolderKey,
    });
  });
}
