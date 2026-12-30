import 'server-only';
import { environmentValue } from '../application-environment.mjs';
import { AppError } from '../preeval/domain';

// Only use the active staff membership returned by the server.
export function isTechStaff(email: unknown) {
  return typeof email === 'string' && email.trim().toLowerCase() === 'tech@meiyugroup.org';
}

export const canAccessCrmTest = isTechStaff;

export function requireTechStaff(email: unknown) {
  if (!isTechStaff(email)) throw new AppError('access_denied', 403);
}

export const requireCrmTestAccess = requireTechStaff;

// Staff detail routes use the configured application store, without a source parameter.
export function checkStaffApplicationStore(email: unknown) {
  if (environmentValue('APPLICATION_DATABASE_MODE') === 'cloud-preview') requireCrmTestAccess(email);
}
