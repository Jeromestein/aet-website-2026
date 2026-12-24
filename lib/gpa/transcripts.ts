export const MAX_FILES = 5;
export const MAX_MB = 4;
export const MAX_BYTES = MAX_MB * 1024 * 1024;
export const progressFormat = 'application/x-ndjson';

export const transcriptTypes = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;
export const acceptedFiles = Object.keys(transcriptTypes).map(extension => '.' + extension).join(',');
export type TranscriptType = typeof transcriptTypes[keyof typeof transcriptTypes];

export function selectTranscripts(current: File[], incoming: File[]) {
  const accepted: { file: File; type: TranscriptType }[] = [];
  const errors: { name: string; reason: 'unsupported' | 'empty' | 'large' | 'duplicate' | 'limit' }[] = [];
  const files = [...current];
  for (const file of incoming) {
    const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase();
    const type = extension && Object.hasOwn(transcriptTypes, extension)
      ? transcriptTypes[extension as keyof typeof transcriptTypes] : null;
    const name = file.name;
    if (!type || (file.type && file.type !== 'application/octet-stream' && file.type !== type)) {
      errors.push({ name, reason: 'unsupported' });
    } else if (!file.size) {
      errors.push({ name, reason: 'empty' });
    } else if (file.size > MAX_BYTES) {
      errors.push({ name, reason: 'large' });
    } else if (files.some(item => item.name === name && item.size === file.size && item.lastModified === file.lastModified)) {
      errors.push({ name, reason: 'duplicate' });
    } else if (files.length >= MAX_FILES) {
      errors.push({ name, reason: 'limit' });
      break;
    } else {
      files.push(file);
      accepted.push({ file, type });
    }
  }
  return { accepted, errors };
}
