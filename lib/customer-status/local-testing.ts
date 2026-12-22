import 'server-only';
import { randomUUID } from 'node:crypto';
import { compact } from '@/lib/application-core/compact-files';
import { environmentValue } from '@/lib/application-environment.mjs';
import { checkoutTotal } from '@/lib/application/checkout-pricing';
import { liveEnabled } from '@/lib/crm/live-db';
import { validateFile } from '@/lib/dropbox/shared';
import { AppError } from '@/lib/preeval/domain';
import { applicationPilotOrigin } from '@/lib/preview-environment';
import { stripeAvailable, stripePaymentMode } from '@/lib/stripe';
import type { CustomerStatus } from './model';
import { readLocalPreviewStatus } from './local-preview';
import { paymentOffice } from './payment';
import { instructions } from './zelle';

export function localCloudReader() {
  return (
    environmentValue('APP_ENV') === 'local' &&
    environmentValue('APPLICATION_DATABASE_MODE') === 'cloud-preview' &&
    !compact()
  );
}

export function localTestingEnabled() {
  return (
    process.env.NODE_ENV === 'development' &&
    !process.env.VERCEL &&
    !process.env.VERCEL_ENV &&
    localCloudReader() &&
    new URL(applicationPilotOrigin()).hostname === 'localhost'
  );
}

// Keep actual test uploads in the dev process. The Status and upload routes can
// be bundled independently. Never use a Dropbox token or a shared storage path.
type Upload = { scope: string; file: File; uploadedAt: string };
const dev = globalThis as typeof globalThis & { aetStatusUploads?: Map<string, Upload> };
const uploads = () => (dev.aetStatusUploads ??= new Map<string, Upload>());
const scope = (record: CustomerStatus) => [record.source, record.id, record.office].join('/');
const maxBytes = 200 * 1024 * 1024;

export function updateTestFiles(record: CustomerStatus, file: File | null) {
  if (!localTestingEnabled() || !record.localTest) throw new AppError('not_found', 404);
  const store = uploads();
  const key = scope(record);
  if (!file) {
    for (const [id, entry] of store) if (entry.scope === key) store.delete(id);
    return;
  }
  validateFile(file.name, file.size, file.type);
  let bytes = file.size;
  for (const entry of store.values()) bytes += entry.file.size;
  if (bytes > maxBytes || store.size >= 200) throw new AppError('localFull', 413);
  const id = randomUUID();
  store.set(id, { scope: key, file, uploadedAt: new Date().toISOString() });
  setTimeout(() => store.delete(id), 60 * 60 * 1000).unref();
}

function withLocalTests(record: CustomerStatus): CustomerStatus {
  if (
    !localTestingEnabled() ||
    !record.workflow?.readOnly ||
    !['submitted', 'processing', 'reviewing', 'needs_information'].includes(record.status)
  )
    return record;
  const files = Array.from(uploads())
    .filter(([, entry]) => entry.scope === scope(record))
    .map(([id, { file, uploadedAt }]) => ({ id, name: file.name, size: file.size, uploadedAt }));
  const { amount, office } = record;
  const key = paymentOffice(office)?.payment;
  const localTest: NonNullable<CustomerStatus['localTest']> = { files };
  if (
    office &&
    key &&
    amount &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    ['unpaid', 'pending', 'failed'].includes(record.payment) &&
    !record.zelle
  ) {
    const recipient = instructions('local-' + record.source + '-' + record.id, office, amount, false);
    const total = checkoutTotal(amount);
    if (recipient.test)
      localTest.payment = {
        recipient,
        stripe: total >= 50 && total <= 99_999_999 && stripePaymentMode() === 'test' && stripeAvailable(key),
      };
  }
  return { ...record, localTest };
}

export async function readLocalStatus(id: string, preview: boolean) {
  const current = await readLocalPreviewStatus(id);
  if (current) return withLocalTests(current);
  if (preview || !liveEnabled()) throw new AppError('not_found', 404);
  const { readLocalLiveStatus } = await import('./local-live');
  const live = await readLocalLiveStatus(id);
  if ('kind' in live) return live;
  return withLocalTests(live);
}
