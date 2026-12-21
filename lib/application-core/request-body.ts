import { AppError } from '../preeval/domain';

// Signatures must be verified against the original bytes, before parsing JSON.
export async function readRequestBody(request: Request, max = 24000) {
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("invalid_request");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      throw new AppError("request_too_large", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
