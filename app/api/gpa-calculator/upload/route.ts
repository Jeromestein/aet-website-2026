import { gpaPilotOrigin } from '@/lib/gpa/access';
import { MAX_BYTES, progressFormat, transcriptTypes, type TranscriptType } from '@/lib/gpa/transcripts';
import { extractTranscript, ExtractionError } from '@/lib/gpa/extract';
import { requestMatchesApplicationOrigin } from '@/lib/preview-environment';
import { json, limitedBody } from '@/lib/dropbox/http';
import { DocumentError } from '@/lib/dropbox/shared';

// Leave headroom after the shared 240s analysis budget to return the last usable result.
export const maxDuration = 300;

// Check the container signature only. Do not decompress or execute uploaded content.
function matchesFormat(data: Buffer, type: TranscriptType) {
  switch (type) {
    case transcriptTypes.pdf:
      return data.subarray(0, 1024).includes('%PDF-') && data.subarray(-1024).includes('%%EOF');
    case transcriptTypes.jpg:
      return data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) && data.includes(Buffer.from('ffd9', 'hex'), 3);
    case transcriptTypes.png:
      return data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
        data.subarray(12, 16).toString() === 'IHDR' && data.includes('IEND', 16);
    case transcriptTypes.xlsx:
      return data.subarray(0, 4).equals(Buffer.from('504b0304', 'hex')) &&
        data.includes('[Content_Types].xml') && data.includes('xl/workbook.xml') && data.includes('PK\x05\x06');
    default:
      return false;
  }
}

// Only the interactive uploader opts in. Never stream partial course data or model output.
function progressResponse(data: Buffer, type: TranscriptType, signal: AbortSignal, started: number) {
  const encoder = new TextEncoder();
  const cancellation = new AbortController();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      function send(event: object) {
        if (!cancellation.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      }
      try {
        const { result, passes } = await extractTranscript(data, type,
          AbortSignal.any([signal, cancellation.signal]), started, (pass, stage) => send({ pass, stage }));
        send({ type, size: data.length, ...result, passes });
      } catch (error) {
        send({ error: error instanceof ExtractionError ? error.code : 'failed' });
      } finally {
        if (!cancellation.signal.aborted) controller.close();
      }
    },
    cancel() { cancellation.abort(); },
  });
  return new Response(stream, { headers: {
    'Content-Type': progressFormat + '; charset=utf-8', 'Cache-Control': 'no-store, no-transform',
    'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  } });
}

export async function POST(request: Request) {
  const started = Date.now();
  const origin = gpaPilotOrigin();
  if (!origin) return json({ error: 'application_unavailable' }, 503);
  if (!requestMatchesApplicationOrigin(request.headers.get('origin'), origin) ||
      request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'access' }, 403);
  const type = request.headers.get('content-type');
  const format = Object.values(transcriptTypes).find(value => value === type);
  if (!format) return json({ error: 'unsupported' }, 415);
  try {
    // Keep filenames in the browser. Older upload-only clients did not authorize AI processing.
    const data = await limitedBody(request, MAX_BYTES);
    if (!data.length) return json({ error: 'empty' }, 400);
    if (!matchesFormat(data, format)) return json({ error: 'invalid' }, 422);
    if (request.headers.get('x-gpa-action') === 'extract') {
      if (request.headers.get('accept') === progressFormat) {
        return progressResponse(data, format, request.signal, started);
      }
      const { result, passes } = await extractTranscript(data, format, request.signal, started);
      return json({ type, size: data.length, ...result }, 200, { 'X-GPA-Passes': String(passes) });
    }
    return json({ type, size: data.length });
  } catch (error) {
    if (error instanceof ExtractionError) {
      const status = { unavailable: 503, busy: 429, unreadable: 422, incomplete: 422, failed: 502 }[error.code];
      return json({ error: error.code }, status);
    }
    if (error instanceof DocumentError && error.code === 'tooLarge') return json({ error: 'large' }, 413);
    return json({ error: 'invalid' }, 400);
  }
}
