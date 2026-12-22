import { validateFile } from '../dropbox/shared';
import { MAX_FILE_BYTES } from './domain';

export const MAX_DOCUMENTS = 5;
export const MAX_TOTAL_BYTES = 30 * 1024 * 1024;

export function documentLimit(files: { size: number }[]) {
  if (files.length > MAX_DOCUMENTS) return 'file_limit';
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) return 'document_total_size_limit';
}

export function validateDocuments(files: File[]) {
  if (!files.length || files.length > MAX_DOCUMENTS) throw new Error('file_limit');
  for (const file of files) {
    if (!file.size || file.size > MAX_FILE_BYTES || !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) throw new Error('invalid_file');
    try { validateFile(file.name, file.size, file.type); }
    catch { throw new Error('invalid_file'); }
  }
}
