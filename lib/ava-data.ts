import 'server-only';
import { avaDataProtectionEnabled } from './ava-privacy';

export const avaModel = 'gpt-6.2-sol';
export const promptVersion = 'customer-service-2026-12-31.1';

// This is best-effort pattern masking, not a guarantee of anonymity.
// Normalize full-width digits and invisible separators before matching.
function redact(text: string) {
  return text.normalize('NFKC')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/(?:https?:\/\/|www\.)[^\s<>"，。]+/gi, '[link]')
    .replace(/[\p{L}\d.!#$%&'*+/=?^_{}|~-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/giu, '[email]')
    .replace(/(?:\b[A-Za-z]{3}\d{10}\b|\b[Aa][ -]?\d{7,9}\b|\b[A-Za-z]{1,2}\d{7,9}\b|\d{17}[\dxX])/g, '[id]')
    .replace(/((?:passport|ssn|social security|receipt|case|student id|order|pasaporte|expediente|pedido|护照|身份证|证件|案件|订单|收据)(?:\s*(?:number|no\.?|号码?|编号))?\s*[:=#]?\s*)(?=[\w-]*\d)[\w-]{5,}/gi, '$1[id]')
    .replace(/(?:\+\s*)?(?:\(\d{1,4}\)[ \t.-]*)?\d(?:[ \t().-]*\d){6,}/g, '[number]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]');
}

export function transcriptText(text: string, limit: number) {
  // Postgres text cannot contain NUL, and both modes share the same bounds.
  const value = avaDataProtectionEnabled() ? redact(text) : text.replaceAll('\0', '');
  return value.trim().slice(0, limit).replace(/[\ud800-\udbff]$/, '');
}

export function entryPath(raw?: string) {
  const path = raw?.split(/[?#]/, 1)[0];
  if (!path || path.length > 128) return null;
  // Never persist a caller-supplied dynamic slug, query, fragment or referrer.
  const section = path.replace(/\/(blog|offices)\/.*$/, '/$1');
  const key = section.replace(/^\/(en|zh|es)(?=\/|$)/, '').replace(/\/$/, '');
  return ['', '/about', '/contact', '/pricing', '/evaluation', '/certified-translation',
    '/technical-translation', '/interpretation', '/expert-opinion-letters', '/general-translation',
    '/notarization', '/visa-service', '/institutions', '/career', '/blog', '/offices',
    '/application', '/payment', '/status'].includes(key) ? section : null;
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value < 2147483648 ? value : null;
}

// Standard short-context text rates, USD per million tokens.
// https://developers.openai.com/api/docs/models/gpt-6.2-sol
export function usageOf(response: unknown) {
  const data = response as { service_tier?: string; usage?: {
    input_tokens?: number; output_tokens?: number;
    input_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number;
      cache_write_tokens_details?: { ttl_12h_tokens?: number } };
  } } | undefined;
  const usage = data?.usage;
  const input = count(usage?.input_tokens);
  const output = count(usage?.output_tokens);
  const details = usage?.input_tokens_details;
  const read = count(details?.cached_tokens);
  const write = details ? count(details.cache_write_tokens ?? 0) : null;
  const long = details ? count(details.cache_write_tokens_details?.ttl_12h_tokens ?? 0) : null;
  if (input === null || read === null || write === null || long === null || long > write || read + write > input) {
    return { input, output, read: null, write: null, long: null, usd: null };
  }
  const standard = !data?.service_tier || data.service_tier === 'default';
  const usd = standard && input <= 272000 && output !== null
    ? ((input - read - write) * 2 + read * .1 + (write - long) * 2.5 + long * 5 + output * 10) / 1e6
    : null;
  return { input, output, read, write, long, usd };
}
