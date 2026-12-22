import 'server-only';
import { AppError } from '../preeval/domain';
import { productionMode } from '../preeval/production';
import { paymentPreview } from './payment-preview';
import { statusAccess } from './status-server';
import { requireCrmTestAccess } from './test-access';

export async function requirePaymentAccess(capability: 'legacyAmount' | 'legacyPaidAt' | 'legacyPayment', email: string) {
  const production = productionMode();
  if (!production && !paymentPreview()) throw new AppError('legacy_read_only', 403);
  if (!production) requireCrmTestAccess(email);
  const access = await statusAccess(production, false, !production);
  if (access[capability] !== 'enabled') throw new AppError('legacy_read_only', 403);
}
