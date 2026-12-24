import { audit, type Extraction, type Reading } from './review';

type Kind = NonNullable<Reading['courses'][number]['hours']>[number]['kind'];

// Accept only literal, single-component US semester-credit equalities.
// A range, an unexplained contact hour or a local credit is insufficient.
const unit = String.raw`1\s+U\.?S\.?\s+semester\s+credit(?:\s+hour)?`;
const time = String.raw`(\d+(?:\.\d+)?)\s+(academic|clock|theory|clinical)\s+hours?`;
const forward = new RegExp('^' + unit + '\\s*=\\s*' + time + '\\.?$', 'i');
const reverse = new RegExp('^' + time + '\\s*=\\s*' + unit + '\\.?$', 'i');

export function applyHourKey(reading: Reading): Extraction | null {
  if (reading.context?.unit !== 'hours' || reading.context.level === 'secondary' || reading.context.creditColumn !== 'hours' ||
      !reading.courses.some(row => row.hours?.length) || !reading.hourKey?.length ||
      reading.courses.some(row => row.credits?.trim())) return null;
  const factors = new Map<Kind, number>();
  for (const line of reading.hourKey) {
    const pair = forward.exec(line.trim()) ?? reverse.exec(line.trim());
    if (!pair) return null;
    const kind = pair[2].toLowerCase() as Kind;
    const hours = Number(pair[1]);
    if (hours < 1 || hours > 1000 || factors.has(kind)) return null;
    factors.set(kind, hours);
  }
  const rule = 'printed-hours';
  let used = false;
  const courses = reading.courses.map(row => {
    const parts = row.hours;
    if (!parts?.length) return row;
    const kinds = new Set(parts.map(h => h.kind));
    if (kinds.size !== parts.length || parts.some(h => !factors.has(h.kind)) ||
        (parts.length > 1 && (kinds.has('academic') || kinds.has('clock')))) return row;
    const value = parts.reduce((sum, part) => sum + part.amount / factors.get(part.kind)!, 0);
    const credits = Math.round(value * 1e6) / 1e6;
    if (credits <= 0 || credits > 9999) return row;
    used = true;
    return { ...row, review: true, credits: String(credits), creditBasis: rule, creditSource: 1,
      originalCredits: parts.map(h => h.amount + ' ' + h.kind + ' h').join(' + ') };
  });
  return used ? { complete: audit(reading).complete, courses, sources: [{
    rule, title: reading.hourKey.join(' · '), finding: 'Use the printed rate for each type of instruction.',
  }] } : null;
}

export function reconcileAcademicHours(reading: Reading) {
  if (reading.context?.unit !== 'hours' || reading.context.creditColumn !== 'hours' ||
      !reading.academicHoursTotal || !reading.hourKey?.length ||
      !reading.hourKey.every(label => /академических\s+часов/i.test(label))) return false;
  let sum = 0;
  for (const row of reading.courses) {
    if (row.credits?.trim()) return false;
    if (!row.hours?.length) continue;
    const [part] = row.hours;
    if (row.hours.length !== 1 || part.kind !== 'academic' || !Number.isInteger(part.amount)) return false;
    sum += part.amount;
  }
  return sum === reading.academicHoursTotal;
}

// AET's reviewed civil law comparison uses literal hundredths for thirds.
// Work in integer hundredths of an hour to avoid floating point tie breaks.
export function roundedAcademicCredit(hours: number) {
  const remainder = (hours % 72) * 100;
  const nearest = [0,25,33,50,66,75,100].reduce((a, b) =>
    Math.abs(remainder - 72 * b) <= Math.abs(remainder - 72 * a) ? b : a);
  return Math.floor(hours / 72) + nearest / 100;
}
