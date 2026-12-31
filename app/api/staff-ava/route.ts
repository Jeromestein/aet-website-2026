import { readRequestBody } from '@/lib/application-core/request-body';
import { conversation, dashboardRequest, overview } from '@/lib/ava-dashboard';
import { requireTechStaff } from '@/lib/crm/test-access';
import { AppError } from '@/lib/preeval/domain';
import { requireStaff } from '@/lib/staff/session';

export const runtime = 'nodejs';
const json = (body: unknown, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' },
});

// POST keeps search text and IP addresses out of access-log URLs.
export async function POST(request: Request) {
  try {
    requireTechStaff((await requireStaff()).email);
    if (request.headers.get('origin') !== new URL(request.url).origin ||
        request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'access_denied' }, 403);
    let input;
    try { input = dashboardRequest.parse(JSON.parse((await readRequestBody(request, 2048)).toString())); }
    catch { return json({ error: 'invalid_request' }, 400); }
    if ('id' in input) {
      const messages = await conversation(input.id);
      return messages.length ? json(messages) : json({ error: 'not_found' }, 404);
    }
    return json(await overview(input));
  } catch (error) {
    if (error instanceof AppError && [401, 403].includes(error.status)) return json({ error: 'access_denied' }, error.status);
    return json({ error: 'service_unavailable' }, 503);
  }
}
