import 'server-only';
import { randomUUID } from 'node:crypto';
import { compact } from '@/lib/application-core/compact-files';
import { environmentValue } from '@/lib/application-environment.mjs';
import { checkoutTotal } from '@/lib/application/checkout-pricing';
import { liveEnabled } from '@/lib/crm/live-db';
import { validateFile } from '@/lib/dropbox/shared';
import { AppError, validFile } from '@/lib/preeval/domain';
import { documentLimit, validateDocuments } from '@/lib/preeval/upload-limits';
import { applicationPilotOrigin } from '@/lib/preview-environment';
import { stripeAvailable, stripePaymentMode } from '@/lib/stripe';
import type { CustomerStatus, LocalPreEvaluationStatus } from './model';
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
type TestRecord = CustomerStatus | LocalPreEvaluationStatus;
const scope = (record: TestRecord) => [
  'kind' in record ? record.kind : 'evaluation', record.source, record.id, record.office,
].join('/');
const maxBytes = 200 * 1024 * 1024;
const openStatuses = ['submitted', 'processing', 'reviewing', 'needs_information'];

function testFiles(record: TestRecord) {
  const key = scope(record);
  return Array.from(uploads())
    .filter(([, entry]) => entry.scope === key)
    .map(([id, { file, uploadedAt }]) => ({ id, name: file.name, size: file.size, uploadedAt }));
}

export async function updateTestFiles(record: TestRecord, file: File | null) {
  if (!localTestingEnabled() || !record.localTest) throw new AppError('not_found', 404);
  const store = uploads();
  const key = scope(record);
  if (!file) {
    for (const [id, entry] of store) if (entry.scope === key) store.delete(id);
    return;
  }
  if ('kind' in record) {
    try { validateDocuments([file]); } catch { throw new AppError('invalid_file', 415); }
    if (!validFile(new Uint8Array(await file.slice(0, 8).arrayBuffer()), file.type))
      throw new AppError('invalid_file', 415);
    // Re-read after the async check so concurrent uploads cannot exceed the local limits.
    const limit = documentLimit([...(record.readOnlyApplication.files ?? []), ...testFiles(record), file]);
    if (limit) throw new AppError(limit, limit === 'file_limit' ? 409 : 413);
  } else validateFile(file.name, file.size, file.type);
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
    !openStatuses.includes(record.status)
  )
    return record;
  const files = testFiles(record);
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
  if (live.kind !== 'pre-evaluation') return withLocalTests(live);
  const app = live.readOnlyApplication;
  if (
    !localTestingEnabled() ||
    !openStatuses.includes(app.status) ||
    ['refunded', 'partially_refunded'].includes(app.payment_status)
  ) return { ...live, localTest: undefined };

  const office = 'office' in app ? app.office : null;
  const amount = app.base_cents;
  const localTest: LocalPreEvaluationStatus['localTest'] = { files: [] };
  const record = { ...live, source: 'live' as const, office, amount, localTest };
  localTest.files = testFiles(record);
  // A staff projection excludes the unpaid assessment. Only simulate checkout
  // for a current, completed run, without requesting or releasing that result.
  if (
    'checkout_cents' in app && app.status === 'processing' && app.ai_status === 'completed' &&
    !app.uploads_pending && !app.requires_review && ['unpaid', 'pending', 'expired', 'failed'].includes(app.payment_status)
  ) {
    const key = paymentOffice(office)?.payment;
    const total = app.checkout_cents ?? checkoutTotal(amount);
    if (office && key && !app.zelle && Number.isSafeInteger(amount) && amount > 0 && Number.isSafeInteger(total) &&
        total >= amount && total >= 50 && total <= 99_999_999) {
      const recipient = instructions('local-pre-evaluation-' + id, office, amount, false);
      if (recipient.test) localTest.payment = { recipient, total, stripe: stripePaymentMode() === 'test' && stripeAvailable(key) };
    }
  }
  return record;
}
