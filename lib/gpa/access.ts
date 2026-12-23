import 'server-only';
import { applicationPilotOrigin } from '@/lib/preview-environment';

// The upload pilot has no production intake, even when applications are open.
export function gpaPilotOrigin() {
  if (process.env.APPLICATIONS_ENABLED === 'false') return null;
  try { return applicationPilotOrigin(); } catch { return null; }
}
