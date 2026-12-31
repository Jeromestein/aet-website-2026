// Enable only configured local development by default. Hosted builds opt in.
export function avaEnabled() {
  const enabled = process.env.AVA_ENABLED ?? String(process.env.NODE_ENV === 'development');
  return enabled === 'true' && Boolean(process.env.OPENAI_API_KEY?.trim());
}
