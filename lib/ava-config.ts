// A hosted preview cannot share the production transcript database.
export function avaEnabled() {
  const enabled = process.env.AVA_ENABLED ?? String(process.env.NODE_ENV === 'development');
  if (enabled !== 'true' || !process.env.OPENAI_API_KEY?.trim() ||
      (process.env.AVA_VISITOR_SECRET?.trim().length ?? 0) < 32) return false;
  if (process.env.VERCEL || process.env.VERCEL_ENV) {
    return process.env.VERCEL_ENV === 'production' && process.env.APP_ENV === 'production'
      && process.env.VERCEL_GIT_COMMIT_REF === 'main' && Boolean(process.env.APPLICATION_DATABASE_URL?.trim());
  }
  return process.env.APP_ENV === 'local' && Boolean(process.env.AVA_DATABASE_URL?.trim());
}
