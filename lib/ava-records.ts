import 'server-only';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import postgres from 'postgres';
import { configuration, required } from './preeval/config';
import { avaModel, entryPath, promptVersion, transcriptText, type usageOf } from './ava-data';
import { avaDataProtectionEnabled } from './ava-privacy';
import type { Turn } from './ava';
import type { Locale } from '@/i18n/routing';

let pool: { target: string; sql: ReturnType<typeof postgres> } | undefined;

export function avaDatabase() {
  const local = process.env.APP_ENV === 'local' && !process.env.VERCEL && !process.env.VERCEL_ENV;
  let target: string;
  if (local) {
    target = required('AVA_DATABASE_URL');
    if (!target.startsWith('/')) {
      const url = new URL(target);
      if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.search) throw Error('Expected local Ava database');
    }
  } else {
    // Reuse the project's restricted role, origin, project and main-release checks.
    if (process.env.VERCEL_ENV !== 'production' || !configuration().production) throw Error('Ava storage disabled');
    target = required('APPLICATION_DATABASE_URL');
  }
  if (pool?.target !== target) {
    void pool?.sql.end({ timeout: 1 }).catch(() => {});
    const options = { max: 3, prepare: false, idle_timeout: 10, connect_timeout: 3,
      onnotice: () => {}, connection: { statement_timeout: 2500 } };
    const sql = local && target.startsWith('/')
      ? postgres({ ...options, max: 1, host: target, port: 5432, database: 'postgres', username: 'aet_runtime' })
      : postgres(target, options);
    pool = { target, sql };
  }
  return pool.sql;
}

export function visitorIdentity(request: Request) {
  const secret = required('AVA_VISITOR_SECRET');
  if (secret.length < 32) throw Error('Invalid Ava visitor secret');
  const digest = (scope: string, value: string) => createHmac('sha256', secret).update(scope + ':' + value).digest('hex');
  const token = request.headers.get('cookie')?.match(/(?:^|;\s*)ava_visitor=([a-f0-9-]{36})\.([0-9]{10})\.([a-f0-9]{64})(?:;|$)/);
  const now = Math.floor(Date.now() / 1000);
  // A protected session must never load unfiltered history.
  const cookieScope = avaDataProtectionEnabled() ? 'cookie' : 'test-cookie';
  const valid = token && Number(token[2]) > now && timingSafeEqual(Buffer.from(token[3]),
    Buffer.from(digest(cookieScope, token[1] + '.' + token[2])));
  const visitor = valid ? token[1] : randomUUID();
  const expires = valid ? Number(token[2]) : now + 86400;
  const value = visitor + '.' + expires;
  const cookie = 'ava_visitor=' + value + '.' + digest(cookieScope, value) +
    '; Path=/api/ava; HttpOnly; SameSite=Strict; Max-Age=' + (expires - now) +
    (new URL(request.url).protocol === 'https:' ? '; Secure' : '');
  // Only Vercel's trusted address is used on hosted requests. Local callers
  // share one bucket, regardless of any forwarding headers they supply.
  const raw = process.env.VERCEL || process.env.VERCEL_ENV
    ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() : '127.0.0.1';
  if (!raw || !isIP(raw)) throw Error('Missing client address');
  const address = isIP(raw) === 6 ? new URL('http://[' + raw + ']').hostname : raw;
  return { visitor, ipKey: digest('ip', address), visitorKey: digest('visitor', visitor), cookie,
    clientIp: avaDataProtectionEnabled() ? null : raw };
}

export type Inquiry = {
  locale: Locale; question: string; entryPath?: string; conversationId?: string; turn: number;
};
export type Reservation = {
  conversation: string; turn_id: string; history: Turn[]; site_count: number;
};
export async function reserveTurn(identity: ReturnType<typeof visitorIdentity>, data: Inquiry) {
  const sql = avaDatabase();
  const args = sql`${identity.visitor}, ${identity.ipKey}, ${identity.visitorKey},
    ${data.conversationId ?? null}, ${data.turn}, ${data.locale}, ${entryPath(data.entryPath)},
    ${data.question}, ${avaModel}, ${promptVersion}`;
  const reservation = identity.clientIp === null
    ? sql`aet_ava.reserve(${args})`
    : sql`aet_ava.reserve_unmasked(${args}, ${identity.clientIp}::inet)`;
  const [row] = await sql<Reservation[]>`select * from ${reservation}`;
  if (!row) throw Error('Missing Ava reservation');
  if ([140, 180, 200].includes(row.site_count)) {
    console.warn('Ava daily quota', { percent: row.site_count / 2 });
  }
  return row;
}

export type Outcome = {
  status: 'completed' | 'failed' | 'interrupted';
  answer: string; application: string | null; widget: object | null;
  firstMs: number | null; durationMs: number; usage: ReturnType<typeof usageOf>;
};
export async function finishTurn(id: string, result: Outcome) {
  const sql = avaDatabase();
  const { usage } = result;
  const answer = transcriptText(result.answer, 1600);
  const rows = await sql`update aet_ava.turns set status = ${result.status},
    answer = ${answer || null}, application = ${result.application},
    widget = ${result.widget ? sql.json(result.widget as postgres.JSONValue) : null},
    first_token_ms = ${result.firstMs}, duration_ms = ${result.durationMs},
    input_tokens = ${usage.input}, output_tokens = ${usage.output}, cached_tokens = ${usage.read},
    cache_write_tokens = ${usage.write}, cache_write_12h_tokens = ${usage.long}, estimated_usd = ${usage.usd}
    where id = ${id} and status = 'pending'`;
  if (rows.count !== 1) throw Error('Missing pending turn');
}

export async function cleanAva() {
  await avaDatabase()`select aet_ava.cleanup()`;
}
