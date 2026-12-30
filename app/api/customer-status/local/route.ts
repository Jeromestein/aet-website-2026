import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { applicationUnavailableResponse } from '@/lib/application-release';
import { checkoutTotal } from '@/lib/application/checkout-pricing';
import { localTestingEnabled, readLocalStatus, updateTestFiles } from '@/lib/customer-status/local-testing';
import { paymentOffice } from '@/lib/customer-status/payment';
import { json, limitedBody } from '@/lib/dropbox/http';
import { DocumentError, MAX_FILE_SIZE } from '@/lib/dropbox/shared';
import { sameOrigin } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { applicationPilotOrigin } from '@/lib/preview-environment';
import { createStripeCheckout, stripePaymentMode } from '@/lib/stripe';

export const runtime = 'nodejs';
const input = z.object({
  applicationId: z.uuid(),
  source: z.enum(['live', 'preview']),
  service: z.enum(['evaluation', 'pre-evaluation']).default('evaluation'),
  action: z.enum(['upload', 'clear', 'stripe']),
});
let windowEnd = 0,
  attempts = 0,
  checkouts = 0;

export async function POST(request: Request) {
  if (!localTestingEnabled()) return json({ error: 'unavailable' }, 404);
  const unavailable = applicationUnavailableResponse();
  if (unavailable) return unavailable;
  try {
    sameOrigin(request);
    if (Date.now() >= windowEnd) {
      windowEnd = Date.now() + 600_000;
      attempts = checkouts = 0;
    }
    if (++attempts > 120) throw new AppError('upstream', 429);
    const type = request.headers.get('content-type') || '';
    if (!type.startsWith('multipart/form-data;')) throw new AppError('invalid', 415);
    const bytes = await limitedBody(request, MAX_FILE_SIZE + 64 * 1024);
    const form = await new Response(new Uint8Array(bytes), { headers: { 'Content-Type': type } }).formData();
    const parsed = input.safeParse(Object.fromEntries(form));
    if (!parsed.success) throw new AppError('invalid');
    const { applicationId, source, action } = parsed.data;
    // Recheck staff and office access on each operation. Never accept a file path,
    // price, account or destination selected by the client.
    const record = await readLocalStatus(applicationId, source === 'preview');
    if (
      !record.localTest || record.source !== source ||
      parsed.data.service !== ('kind' in record ? record.kind : 'evaluation')
    ) throw new AppError('access', 403);
    if (action !== 'stripe') {
      const file = form.get('file');
      if (action === 'clear') await updateTestFiles(record, null);
      else if (file instanceof File) await updateTestFiles(record, file);
      else throw new AppError('invalid');
      return json({ success: true });
    }
    if (++checkouts > 20) throw new AppError('upstream', 429);
    const language = z.enum(['en', 'es', 'zh']).safeParse(form.get('locale'));
    if (!language.success) throw new AppError('invalid');
    const origin = applicationPilotOrigin();
    const office = paymentOffice(record.office)?.payment;
    const payment = record.localTest.payment;
    if (
      !office ||
      !payment?.stripe ||
      !record.amount ||
      stripePaymentMode() !== 'test' ||
      record.office !== form.get('office') ||
      String(record.amount) !== form.get('amount') ||
      (process.env.STRIPE_TEST_SITE_URL && new URL(process.env.STRIPE_TEST_SITE_URL).origin !== origin)
    )
      throw new AppError('unavailable', 409);
    const total = 'total' in payment ? payment.total : checkoutTotal(record.amount);
    if (parsed.data.service === 'pre-evaluation' && String(total) !== form.get('total'))
      throw new AppError('unavailable', 409);
    const url = await createStripeCheckout({
      baseCents: record.amount,
      totalCents: total,
      office,
      locale: language.data,
      name: 'AET Test',
      email: 'test@example.invalid',
      service: parsed.data.service,
      serviceDetails: 'Local Status test ' + (parsed.data.service === 'evaluation' ? payment.recipient.memo : 'Pre-Evaluation'),
      requestUrl: origin,
      token: randomUUID(),
    });
    return json({ url });
  } catch (error) {
    return error instanceof AppError || error instanceof DocumentError
      ? json({ error: error.code }, error.status)
      : json({ error: 'upstream' }, 503);
  }
}
