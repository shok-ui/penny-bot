/**
 * Amount parsing utilities.
 *
 * All monetary values are stored as integer minor units (1 minor unit =
 * 1/100 of the main unit, e.g. cents) so that no floating point value ever
 * represents money inside the system.
 */

const MAX_MINOR = 1_000_000_000; // 10,000,000.00 in minor units
const CURRENCY_SYMBOLS = /[$\u20AC\u00A3\u00A5\u20B9\u20BA\u20BD\uFDFC]/g;

/** Convert Persian/Arabic digits and separators to their ASCII equivalents. */
export function normalizeDigits(input) {
  return input
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06F0))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/\u066B/g, '.') // Arabic decimal separator
    .replace(/\u066C/g, ','); // Arabic thousands separator
}

/**
 * Parse a single amount token into minor units.
 * Accepted shapes: "12", "12.5", "12,50", "1,234.56", "$12", "12k", "1.5K".
 * Returns { ok: true, minor } on success or { ok: false, reason } on failure.
 */
export function parseAmount(input) {
  if (typeof input !== 'string') return { ok: false, reason: 'invalid' };
  let s = normalizeDigits(input).trim().replace(/\s+/g, '');
  if (!s) return { ok: false, reason: 'empty' };
  s = s.replace(CURRENCY_SYMBOLS, '');

  // Quantity suffixes: k = thousand, m = million.
  let multiplier = 1;
  const suffix = s.slice(-1).toLowerCase();
  if (suffix === 'k' || suffix === 'm') {
    const factor = suffix === 'k' ? 1000 : 1_000_000;
    const rest = s.slice(0, -1);
    // Only treat the letter as a suffix when the remainder is numeric.
    if (/^\d+(\.\d+)?$/.test(rest)) {
      multiplier = factor;
      s = rest;
    }
  }

  // Comma handling: decide between a decimal comma and thousands separators.
  const hasDot = s.includes('.');
  const commas = (s.match(/,/g) || []).length;
  if (commas > 0) {
    if (hasDot) {
      s = s.replace(/,/g, ''); // 1,234.56
    } else if (commas === 1 && /^\d{1,3},\d{1,2}$/.test(s)) {
      s = s.replace(',', '.'); // 12,50 -> 12.50
    } else {
      s = s.replace(/,/g, ''); // 1,234 or 1,234,567
    }
  }

  if (!/^\d+(\.\d*)?$/.test(s)) return { ok: false, reason: 'invalid' };
  const decimals = (s.split('.')[1] || '').length;
  if (decimals > 2) return { ok: false, reason: 'too_many_decimals' };

  const value = Number(s) * multiplier;
  if (!Number.isFinite(value)) return { ok: false, reason: 'invalid' };
  if (value <= 0) return { ok: false, reason: 'not_positive' };

  const minor = Math.round(value * 100);
  if (minor > MAX_MINOR) return { ok: false, reason: 'too_large' };
  return { ok: true, minor };
}

/**
 * Parse a quick-add string such as "12.50 lunch with the team".
 * The first token that looks like an amount is used; every other token
 * becomes the note. Returns { ok, minor, note } or { ok: false, reason }.
 */
export function parseQuickAdd(text) {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  if (!trimmed) return { ok: false, reason: 'empty' };
  const tokens = trimmed.split(/\s+/);

  for (let i = 0; i < tokens.length; i += 1) {
    const parsed = parseAmount(tokens[i]);
    if (parsed.ok) {
      const note = tokens.filter((_, index) => index !== i).join(' ').trim();
      return { ok: true, minor: parsed.minor, note };
    }
  }
  return { ok: false, reason: 'invalid' };
}
