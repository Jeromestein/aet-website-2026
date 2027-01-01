import { Temporal } from 'temporal-polyfill';
import { localMinute } from './crm/paid-at-time';

export function activityTime(instant: string, timeZone: string) {
  return localMinute(instant, timeZone).slice(5).replace('T', ' ');
}

// Subtract calendar days so a short or long DST day cannot shift a preset.
export function dashboardRange(preset: string, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone, now = Date.now()) {
  const today = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(timeZone).toPlainDate();
  const end = preset === 'yesterday' ? today.subtract({ days: 1 }) : today;
  const start = end.subtract({ days: preset === '7' ? 6 : preset === '30' ? 29 : 0 });
  return { from: start.toString(), to: end.toString(), timeZone };
}
