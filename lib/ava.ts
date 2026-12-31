import { regions } from '../components/offices/office-map-data';

export const maxTurns = 3;
export const avaOffices = regions.map(region => region.id);
export const maxQuestion = 500;
export const avaTools = ['fees', 'compare', 'documents'] as const;
export type AvaView = 'chat' | typeof avaTools[number];
export type ApplicationAction = { application: 'evaluation' | 'pre-evaluation'; href: string };
export type Turn = { question: string; answer: string };

// Both server-sent events and our JSON stream can split a line
// anywhere, including inside a multibyte character.
export async function* lines(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const parts = (rest + decoder.decode(value, { stream: true })).split('\n');
      rest = parts.pop()!;
      for (const part of parts) yield part.trimEnd();
    }
    rest += decoder.decode();
    if (rest) yield rest.trimEnd();
  } finally {
    await reader.cancel().catch(() => {});
  }
}
