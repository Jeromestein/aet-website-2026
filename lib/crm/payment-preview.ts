import 'server-only';
import { configuration } from '../preeval/config';
import { productionMode } from '../preeval/production';
import { AppError } from '../preeval/domain';

// Deployment opt-in only. Neither a request parameter nor a Live CRM connection
// can select the database that receives a payment edit.
export function paymentPreview() {
  return (
    process.env.CRM_PAYMENT_PREVIEW === 'true' &&
    process.env.VERCEL === '1' &&
    process.env.VERCEL_ENV === 'preview' &&
    process.env.APPLICATION_CORE_MODE === 'six-preview' &&
    configuration().cloudPreview
  );
}

export function paymentSchema() {
  if (productionMode()) return 'aet_payment';
  if (paymentPreview()) return 'aet_preview_payment';
  throw new AppError('legacy_read_only', 403);
}
