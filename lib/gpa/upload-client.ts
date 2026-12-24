import type { Extraction } from './extract';
import { progressFormat, type TranscriptType } from './transcripts';

export type Transfer = { phase: 'sending'; percent?: number } | { phase: 'reading' } |
  { phase: 'checking'; round?: number; stage?: 'research' | 'adjudication' };
export type Progress = { index: number; count: number } & Transfer;

// Each file gets an equal share of the batch. Leave room for optional reviews
// even on long reads, and reserve 100% for the final course list.
export function estimateProgress(progress: Progress, elapsedMs: number) {
  const approach = (start: number, limit: number, duration: number) =>
    start + (limit - start) * (1 - Math.exp(-elapsedMs / duration));
  let percent: number;
  if (progress.phase === 'sending') {
    percent = progress.percent === undefined ? approach(2, 10, 3000) : 2 + progress.percent / 10;
  } else if (progress.phase === 'reading') {
    percent = approach(12, 78, 9000);
  } else if (progress.round) {
    percent = progress.round === 1 ? approach(78, 89, 8000) : approach(89, 96, 8000);
  } else {
    percent = approach(96, 99, 1000);
  }
  return Math.max(1, (100 * (progress.index - 1) + percent) / progress.count);
}

type Analysis = { status: 'uploaded'; result: Extraction } |
  { status: 'invalid' | 'failed' | 'busy' | 'unavailable' | 'unreadable' | 'incomplete' };

// Upload events separate bytes sent from the wait for recognition, even on a slow connection.
export function analyzeTranscript(
  file: File, type: TranscriptType, signal: AbortSignal, onProgress: (transfer: Transfer) => void,
) {
  return new Promise<Analysis>((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/gpa-calculator/upload');
    xhr.setRequestHeader('Content-Type', type);
    xhr.setRequestHeader('X-GPA-Action', 'extract');
    xhr.setRequestHeader('Accept', progressFormat);
    xhr.timeout = 270_000;
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total > 0) {
        onProgress({ phase: 'sending', percent: Math.floor(100 * event.loaded / event.total) });
      }
    };
    // Upload completion and the first streamed pass can arrive seconds apart.
    // Start the recognition estimate only once.
    let reading = false;
    const startReading = () => {
      if (reading) return;
      reading = true;
      onProgress({ phase: 'reading' });
    };
    xhr.upload.onload = startReading;
    // A progress event can contain several lines, or just part of one.
    let offset = 0;
    const streaming = () => xhr.getResponseHeader('Content-Type')?.startsWith(progressFormat);
    xhr.onprogress = () => {
      if (!streaming()) return;
      const text = xhr.responseText;
      let end;
      while ((end = text.indexOf('\n', offset)) >= 0) {
        const line = text.slice(offset, end);
        offset = end + 1;
        try {
          const { pass, stage } = JSON.parse(line);
          if (pass === 1) startReading();
          else if (Number.isInteger(pass) && pass > 1) onProgress({ phase: 'checking', round: pass - 1,
            ...(stage === 'research' || stage === 'adjudication' ? { stage } : {}) });
        } catch { /* Only the final record determines success. */ }
      }
    };
    xhr.onload = () => {
      const text = xhr.responseText.trimEnd();
      let data;
      try {
        data = JSON.parse(streaming() ? text.slice(text.lastIndexOf('\n') + 1) : text);
      } catch {
        resolve({ status: 'failed' });
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300 || data?.error) {
        const error = data?.error;
        if (error === 'busy' || error === 'unavailable' || error === 'unreadable' || error === 'incomplete') {
          resolve({ status: error });
        } else {
          resolve({ status: [400, 413, 415, 422].includes(xhr.status) ? 'invalid' : 'failed' });
        }
      } else if (data?.size === file.size && data.type === type && typeof data.complete === 'boolean' &&
        Array.isArray(data.courses) && data.courses.length) {
        resolve({ status: 'uploaded', result: data });
      } else {
        resolve({ status: 'failed' });
      }
    };
    xhr.onerror = xhr.ontimeout = () => resolve({ status: 'failed' });
    const abort = () => xhr.abort();
    xhr.onabort = () => reject(signal.reason);
    xhr.onloadend = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, { once: true });
    xhr.send(file);
  });
}
