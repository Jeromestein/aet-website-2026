import 'server-only';
import { AppError } from '../preeval/domain';
import { productionMode } from '../preeval/production';
import { paymentPreview } from './payment-preview';
import { statusAccess } from './status-server';

export async function requirePaymentAccess(capability: 'legacyAmount' | 'legacyPaidAt' | 'legacyPayment') {
  const production = productionMode();
  if (!production && !paymentPreview()) throw new AppError('legacy_read_only', 403);
  const access = await statusAccess(production, false, !production);
  if (access[capability] !== 'enabled') throw new AppError('legacy_read_only', 403);
}
