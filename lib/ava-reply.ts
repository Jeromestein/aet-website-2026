import 'server-only';
import { z } from 'zod';
import type { Locale } from '@/i18n/routing';
import { applicationsEnabled } from './application-release';
import { isCountryCode } from './legacy-application/countries';
import { legacyEvaluationLinks, publicApplicationHref } from './public-application';
import { avaOffices, avaTools, lines, type ApplicationAction } from './ava';

// Only the server resolves links. Neither visitors nor the model can supply a destination.
export function applicationLinks(locale: Locale) {
  if (!legacyEvaluationLinks() && !applicationsEnabled()) return null;
  return {
    evaluation: publicApplicationHref(locale, 'evaluation'),
    'pre-evaluation': publicApplicationHref(locale, 'pre-evaluation'),
  };
}

// The model can select a local tool and suggest inputs, never supply UI code or prices.
const widget = z.strictObject({
  tool: z.enum(avaTools),
  report: z.enum(['document', 'course']).nullable(),
  qualifications: z.number().int().min(1).max(10).nullable(),
  speed: z.enum(['standard', '5d', '3d', '24h', 'sameDay']).nullable(),
  country: z.string().nullable(),
});
export type AvaWidget = z.infer<typeof widget>;

// Addresses and contact actions come exclusively from the public directory.
const directory = z.strictObject({ tool: z.literal('offices'), office: z.enum(avaOffices).nullable() });

const reply = z.strictObject({
  answer: z.string(),
  application: z.enum(['none', 'evaluation', 'pre-evaluation']),
  widget: z.union([widget, directory]).nullable(),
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

// Only the terminal frame can activate a tool or a server-resolved application link.
export async function* output(body: ReadableStream<Uint8Array>, links: ReturnType<typeof applicationLinks>,
  onUsage?: (response: unknown) => void) {
  let json = '';
  let sent = '';
  try {
    for await (const line of lines(body)) {
      if (!line.startsWith('data:')) continue;
      const event = JSON.parse(line.slice(5));
      if (['response.completed', 'response.failed', 'response.incomplete'].includes(event.type)) onUsage?.(event.response);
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
        const { answer, application, widget } = reply.parse(JSON.parse(json));
        if (!answer.trim() || answer.length > 1600 || !answer.startsWith(sent)) return;
        if (answer !== sent) yield JSON.stringify(answer.slice(sent.length)) + '\n';
        const action: ApplicationAction | null = links && application !== 'none'
          ? { application, href: links[application] } : null;
        if (widget?.tool === 'offices') {
          yield JSON.stringify({ widget }) + '\n';
        } else if (widget && application !== 'pre-evaluation') {
          if (widget.tool !== 'documents' || !isCountryCode(widget.country ?? '')) widget.country = null;
          yield JSON.stringify({ ...action, widget }) + '\n';
        } else yield JSON.stringify(action) + '\n';
        return;
      } else if (['response.failed', 'response.incomplete', 'response.refusal.delta', 'error'].includes(event.type)) return;
    }
  } catch { /* The client falls back to office contacts on an interrupted stream. */ }
}
