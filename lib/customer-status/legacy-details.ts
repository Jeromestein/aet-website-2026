import { emptyEvaluationRequest } from '@/lib/application/evaluation';
import type { DeliverySummary } from '@/lib/application/delivery';
import type { Quote, QuoteLine } from '@/lib/evaluation-application/domain';
import { additionalDegree, delivery, extras, quoteSchema, rates } from '@/lib/legacy-application/fees';
import { reportCodes, serviceKeys, shippingCodes } from '@/lib/legacy-application/mapping';

const shippingIds: Record<string, string> = { ...shippingCodes, domesticUps: 'ups_express_domestic' };
const findId = (codes: Record<string, string>, code: string) =>
  Object.entries(codes).find(([, value]) => value === code)?.[0];
const text = (value: unknown) => typeof value === 'string' ? value : '';

// Only pre-snapshot applications use the historical tariff. Never use an
// estimate as the balance, or substitute today's pricing for missing data.
function historicalQuote(service: Record<string, any>, shipping: string | undefined, reports: string[], copies: number): Quote | null {
  if (service.websiteQuote != null) {
    const saved = quoteSchema.safeParse(service.websiteQuote);
    return saved.success ? saved.data : null;
  }

  const lines: QuoteLine[] = [];
  let needsQuote = Boolean(service.translation?.required || service.customizedService?.required);
  function add(id: string, dollars: number, quantity = 1, turnaround?: QuoteLine['turnaround']) {
    const amount = dollars * 100 * quantity;
    if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(quantity) || quantity < 1) {
      needsQuote = true;
      return;
    }
    lines.push({ id, quantity, min: amount, max: amount, turnaround });
  }
  for (const [id, key] of Object.entries(serviceKeys)) {
    const selected = service[key];
    const speed = text(selected?.firstDegree?.speed || selected?.speed);
    if (!speed) continue;
    const price = rates[key][speed];
    if (typeof price !== 'number') { needsQuote = true; continue; }
    add(id, price, 1, speed === 'sameday' ? { kind: 'sameDay' } :
      { kind: speed.endsWith('hour') ? 'hours' : 'businessDays', value: parseInt(speed, 10) });
    if (id === 'document' || id === 'course') {
      const count = Number(selected.secondDegrees ?? 0);
      if (count !== 0) add(id + 'Additional', additionalDegree[id], count);
    }
  }
  if (!lines.length) needsQuote = true;
  for (const code of new Set(reports)) {
    const id = findId(reportCodes, code);
    if (!id) { needsQuote = true; continue; }
    add(id, extras[code][1], id === 'extraCopy' ? copies : 1);
  }
  if (shipping === undefined) needsQuote = true;
  else if (shipping) add(shipping, delivery[shippingIds[shipping]][1]);
  const min = lines.reduce((sum, line) => sum + line.min, 0);
  return lines.length ? { currency: 'USD', lines, min, max: min, needsQuote } : null;
}

export function legacyDetails(row: Record<string, any>, educationIds: string[]) {
  const service = row.service_type || {};
  const request = emptyEvaluationRequest();
  request.translation = service.translation?.required === true;
  for (const id of ['document', 'course'] as const) {
    const selected = service[serviceKeys[id]];
    request.services[id].selected = Boolean(selected?.firstDegree?.speed || selected?.speed);
    const linked = service.websiteQuote?.selectedEducationIds?.[id];
    if (Array.isArray(linked)) {
      request.services[id].educationIndexes = educationIds.flatMap((key, i) => key && linked.includes(key) ? [i] : []);
    }
  }
  const reports = Array.isArray(row.additional_services) ? row.additional_services : [];
  const report = reports.includes(reportCodes.paper) ? 'paper' : reports.includes(reportCodes.pdf) ? 'pdf'
    : reports.includes(reportCodes.extraCopy) ? 'extraCopy' : null;
  const copies = reports.includes(reportCodes.extraCopy) ? Number(row.additional_services_quantity?.extra_copy) : 0;
  const shipping = row.delivery_method ? findId(shippingIds, row.delivery_method) : '';
  const address = {
    name: text(row.name), country: text(row.country), street: text(row.street_address), street2: text(row.street_address2),
    city: text(row.city), region: text(row.region), postal: text(row.zip_code),
  };
  const delivery: DeliverySummary | null = report || row.delivery_method ? {
    report, shipping: row.delivery_method === shippingCodes[''] ? 'noDelivery' : shipping || '',
    extraCopies: Number.isSafeInteger(copies) && copies >= 0 ? copies : null, address,
  } : null;
  return { request, delivery, quote: historicalQuote(service, shipping, reports, copies) };
}
