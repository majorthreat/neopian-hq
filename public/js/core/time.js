// Neopian Standard Time (NST) is the wall clock in California, daylight saving included.

const NST_ZONE = 'America/Los_Angeles';

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: NST_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: NST_ZONE,
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * The NST wall-clock reading for an instant.
 * `key` is the NST calendar date (YYYY-MM-DD) and `secs` is seconds since NST midnight.
 */
export function nstParts(date = new Date()) {
  const p = {};
  for (const part of partsFormat.formatToParts(date)) {
    if (part.type !== 'literal') p[part.type] = part.value;
  }
  const h = Number(p.hour);
  const m = Number(p.minute);
  const s = Number(p.second);
  return { key: `${p.year}-${p.month}-${p.day}`, h, m, s, secs: h * 3600 + m * 60 + s };
}

export const pad = (n) => String(n).padStart(2, '0');

/** Whole seconds as HH:MM:SS. Negative and fractional input is clamped and floored. */
export function duration(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

export function isDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * The instant (ms since epoch) at which the NST calendar day `key` begins.
 * The UTC offset is read from the zone rather than assumed, so it is right in both
 * standard time (UTC-8) and daylight time (UTC-7).
 */
export function nstMidnightMs(key) {
  const [y, mo, d] = key.split('-').map(Number);
  const wallAsUtc = Date.UTC(y, mo - 1, d);
  // 08:00 UTC is 00:00 or 01:00 NST on that same day, i.e. before any 2 AM clock change.
  const probe = new Date(Date.UTC(y, mo - 1, d, 8));
  const p = nstParts(probe);
  const [py, pmo, pd] = p.key.split('-').map(Number);
  const offsetMs = Date.UTC(py, pmo - 1, pd, p.h, p.m, p.s) - probe.getTime();
  return wallAsUtc - offsetMs;
}

/** Format an NST date key, e.g. formatDateKey('2026-11-08', { weekday: 'short' }). */
export function formatDateKey(key, options) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
}

/** A valid Date for a Date, ISO string or epoch milliseconds; null for anything else. */
function toDate(value) {
  if (value == null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** A clock time in NST for any instant, e.g. "9:51 PM NST". Returns '' for bad input. */
export function formatNstTime(value) {
  const date = toDate(value);
  return date ? `${timeFormat.format(date)} NST` : '';
}

/** Date and time in NST, e.g. "Nov 29, 9:51 PM NST". Returns '' for bad input. */
export function formatNstDateTime(value) {
  const date = toDate(value);
  if (!date) return '';
  return `${formatDateKey(nstParts(date).key, { month: 'short', day: 'numeric' })}, ${formatNstTime(date)}`;
}

/** Add whole days to an NST date key. */
export function addDays(key, days) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
