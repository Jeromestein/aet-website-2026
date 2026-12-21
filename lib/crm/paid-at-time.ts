import { Temporal } from 'temporal-polyfill';

export function localMinute(instant: string, zone: string) {
  return Temporal.Instant.from(instant)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString({ smallestUnit: 'minute' });
}

// A spring gap has no matching instant. During a fall fold let the operator
// choose the offset explicitly, including when the stored time is the later one.
export function paymentInstants(minute: string, zone: string) {
  const local = Temporal.PlainDateTime.from(minute);
  const earlier = local.toZonedDateTime(zone, { disambiguation: 'earlier' });
  if (!earlier.toPlainDateTime().equals(local)) return [];
  const later = local.toZonedDateTime(zone, { disambiguation: 'later' });
  return (earlier.equals(later) ? [earlier] : [earlier, later]).map((zoned) => ({
    instant: zoned.toInstant().toString({ smallestUnit: 'millisecond' }),
    offset: zoned.offset,
  }));
}
