import { gpaPilotOrigin } from '@/lib/gpa/access';
import { MAX_BYTES, transcriptTypes, type TranscriptType } from '@/lib/gpa/transcripts';
import { extractTranscript, ExtractionError } from '@/lib/gpa/extract';
import { requestMatchesApplicationOrigin } from '@/lib/preview-environment';
import { json, limitedBody } from '@/lib/dropbox/http';
import { DocumentError } from '@/lib/dropbox/shared';

export const maxDuration = 180;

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

export async function POST(request: Request) {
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
      const result = await extractTranscript(data, format, request.signal);
      return json({ type, size: data.length, ...result });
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
