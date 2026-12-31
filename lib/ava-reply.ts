import 'server-only';
import { z } from 'zod';
import type { Locale } from '@/i18n/routing';
import { applicationsEnabled } from './application-release';
import { legacyEvaluationLinks, publicApplicationHref } from './public-application';
import { lines, type ApplicationAction } from './ava';

// Only the server resolves links. Neither visitors nor the model can supply a destination.
export function applicationLinks(locale: Locale) {
  if (!legacyEvaluationLinks() && !applicationsEnabled()) return null;
  return {
    evaluation: publicApplicationHref(locale, 'evaluation'),
    'pre-evaluation': publicApplicationHref(locale, 'pre-evaluation'),
  };
}

const reply = z.strictObject({
  answer: z.string(),
  application: z.enum(['none', 'evaluation', 'pre-evaluation']),
});

export const replyFormat = {
  type: 'json_schema', name: 'ava_reply', strict: true, schema: z.toJSONSchema(reply),
};

// The schema puts answer first. Decode only complete JSON string characters as
// deltas arrive, leaving incomplete escapes and surrogate pairs for the next chunk.
function visibleText(json: string) {
  const prefix = /^\s*\{\s*"answer"\s*:\s*"((?:[^"\\]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*)/.exec(json);
  if (!prefix) return '';
  const text: string = JSON.parse('"' + prefix[1] + '"');
  return text.replace(/[\uD800-\uDBFF]$/, '');
}

// Text deltas are followed by one terminal line: a trusted application action
// or null. An interrupted or malformed stream never confirms a turn.
export async function* output(body: ReadableStream<Uint8Array>, links: ReturnType<typeof applicationLinks>) {
  let json = '';
  let sent = '';
  try {
    for await (const line of lines(body)) {
      if (!line.startsWith('data:')) continue;
      const event = JSON.parse(line.slice(5));
      if (event.type === 'response.output_text.delta' && typeof event.delta === 'string') {
        json += event.delta;
        if (json.length > 12000) return;
        const answer = visibleText(json);
        if (answer.length > 1600) return;
        if (answer.length > sent.length) {
          yield JSON.stringify(answer.slice(sent.length)) + '\n';
          sent = answer;
        }
      } else if (event.type === 'response.completed') {
        const { answer, application } = reply.parse(JSON.parse(json));
        if (!answer.trim() || answer.length > 1600 || !answer.startsWith(sent)) return;
        if (answer !== sent) yield JSON.stringify(answer.slice(sent.length)) + '\n';
        const action: ApplicationAction | null = links && application !== 'none'
          ? { application, href: links[application] } : null;
        yield JSON.stringify(action) + '\n';
        return;
      } else if (['response.failed', 'response.incomplete', 'response.refusal.delta', 'error'].includes(event.type)) return;
    }
  } catch { /* The client falls back to office contacts on an interrupted stream. */ }
}
