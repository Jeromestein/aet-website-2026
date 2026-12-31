import { z } from 'zod';
import { maxQuestion, maxTurns } from '@/lib/ava';
import { avaEnabled } from '@/lib/ava-config';
import { transcriptText } from '@/lib/ava-data';
import { finishTurn, reserveTurn, visitorIdentity } from '@/lib/ava-records';
import { answerAva } from '@/lib/ava-service';
import { readRequestBody } from '@/lib/application-core/request-body';

export const runtime = 'nodejs';
export const maxDuration = 25;
const inquiry = z.strictObject({
  locale: z.enum(['en', 'zh', 'es']),
  question: z.string().trim().min(1).max(maxQuestion),
  entryPath: z.string().max(512).optional(),
  conversationId: z.uuid().optional(),
  turn: z.number().int().min(1).max(maxTurns).default(1),
}).refine(data => (data.turn === 1) === !data.conversationId);

const failure = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: Request) {
  const started = performance.now();
  if (!avaEnabled()) return failure(503);
  if (request.headers.get('origin') !== new URL(request.url).origin ||
      request.headers.get('sec-fetch-site') === 'cross-site') return failure(403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return failure(415);
  let data: z.infer<typeof inquiry>;
  try {
    data = inquiry.parse(JSON.parse((await readRequestBody(request, 20_000)).toString()));
    data.question = transcriptText(data.question, maxQuestion);
    if (!data.question) return failure(400);
  } catch { return failure(400); }

  try {
    const identity = visitorIdentity(request);
    const row = await reserveTurn(identity, data);
    return await answerAva(request, { question: data.question, locale: data.locale, history: row.history },
      started, outcome => finishTurn(row.turn_id, outcome),
      { 'Set-Cookie': identity.cookie, 'X-Ava-Conversation': row.conversation });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'AV429') return failure(429);
    if (code === 'AV409') return failure(409);
    console.error('Ava admission unavailable');
    return failure(503);
  }
}
