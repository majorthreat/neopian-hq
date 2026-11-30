import { JELLYNEO_ITEM_URL, TARLA_BLOCKS, TARLA_VISIT_SECONDS } from '../config.js';
import { duration, formatDateKey, isDateKey, nstMidnightMs, pad } from './time.js';

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const DATE_HEADING = new RegExp(`(${MONTHS.join('|')})\\s+(\\d{1,2}),?\\s+(20\\d{2})\\s*:`, 'gi');
const MAX_PRIZE_LENGTH = 100;

/**
 * Parse NeoBot's "!tarla" forecast as pasted from Discord.
 * Each entry starts with a heading such as "November 8, 2026:" and is followed by a
 * prize (plain text, optionally with a Markdown link to the Jellyneo item database)
 * or "No Tarla".
 * Entries may be on separate lines or run together on one line.
 * Returns [{ date, prize, url? }] sorted by date, one entry per date (the last wins).
 */
export function parseTarlaForecast(raw) {
  const source = String(raw ?? '').replace(/\r/g, '').replace(/​/g, '');
  const hits = [...source.matchAll(DATE_HEADING)];
  const byDate = new Map();
  hits.forEach((hit, i) => {
    const date = `${hit[3]}-${pad(MONTHS.indexOf(hit[1].toLowerCase()) + 1)}-${pad(hit[2])}`;
    if (!isDateKey(date)) return;
    const end = i + 1 < hits.length ? hits[i + 1].index : undefined;
    const chunk = source.slice(hit.index + hit[0].length, end);
    if (/no\s+tarla/i.test(chunk)) {
      byDate.set(date, { date, prize: null });
      return;
    }
    // The prize is the text before any Markdown link on the entry's first line
    // ("Name [icon](url)"), or failing that the link's own text ("[Name](url)").
    const plain = (s) => s.replace(/[*_~`]/g, '').trim();
    const link = chunk.match(/\[([^\]]+)\]\(\s*([^)\s]+)/);
    const prize = plain(chunk.trim().split('\n')[0].replace(/\[.*$/, '')) || plain(link?.[1] ?? '');
    if (!prize || prize.length >= MAX_PRIZE_LENGTH) return;
    const url = link?.[2]?.replace(/^http:/i, 'https:');
    byDate.set(date, { date, prize, ...(url && JELLYNEO_ITEM_URL.test(url) ? { url } : {}) });
  });
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** The block Tarla could be visiting in right now, or undefined. */
export function activeTarlaBlock(secs) {
  return TARLA_BLOCKS.find((b) => secs >= b.from && secs < b.to + TARLA_VISIT_SECONDS);
}

/**
 * Everything the Tarla card shows for one moment.
 * `status` is what the visitor reports seeing on Tarla's page today. It outranks the
 * forecast, because a direct observation beats a prediction.
 */
export function tarlaView({ now, nowMs = Date.now(), status, forecast }) {
  const active = activeTarlaBlock(now.secs);
  const next = TARLA_BLOCKS.find((b) => b.from > now.secs);
  const today = forecast.find((f) => f.date === now.key);
  const future = forecast.find((f) => f.date > now.key && f.prize);
  const forecastSaysNoVisit = Boolean(today) && !today.prize;
  const prizeNote = today?.prize ? `Forecast prize: ${today.prize}. ` : '';
  const activeFrom = active ? active.from : null;

  if (status === 'won') {
    return {
      title: 'Prize collected today!',
      description: 'Marked as collected. Tarla gives only one prize per day.',
      count: '✓',
      pill: 'Collected',
      highlight: false,
      activeFrom,
    };
  }
  if (status === 'chores') {
    return {
      title: 'Tarla is off today',
      description: 'Her chores message means no prizes today.',
      count: '—',
      pill: 'Not today',
      highlight: false,
      activeFrom,
    };
  }
  if (forecastSaysNoVisit && status !== 'warehouse') {
    if (future) {
      const when = formatDateKey(future.date, { weekday: 'long', month: 'short', day: 'numeric' });
      return {
        title: 'No Tarla today',
        description: `Next forecast visit: ${when} — ${future.prize}.`,
        count: duration((nstMidnightMs(future.date) - nowMs) / 1000),
        pill: 'Not visiting',
        highlight: false,
        activeFrom,
      };
    }
    return {
      title: 'No Tarla today',
      description: 'NeoBot predicts no visit today. Check Discord for the next forecast.',
      count: '—',
      pill: 'Not visiting',
      highlight: false,
      activeFrom,
    };
  }
  if (active) {
    return {
      title: today?.prize ? 'Possible Tarla window today' : 'Possible Tarla window',
      description: `${prizeNote}This is a possible period, not a confirmed appearance. Check her page.`,
      count: duration(active.to + TARLA_VISIT_SECONDS - now.secs),
      pill: 'Possible window',
      highlight: true,
      activeFrom,
    };
  }
  return {
    title: today?.prize ? 'Tarla scheduled today' : 'Outside possible windows',
    description: `${prizeNote}Countdown to the next possible window, not a confirmed arrival.`,
    count: duration((next ? next.from : TARLA_BLOCKS[0].from + 86400) - now.secs),
    pill: today?.prize ? 'Scheduled today' : status === 'warehouse' ? 'Eligible today' : 'Not verified',
    highlight: false,
    activeFrom,
  };
}

/** Rows and the "through …" note for the seven-day forecast list. */
export function forecastView(forecast, todayKey) {
  const rows = forecast.map((f) => ({
    date: f.date,
    label: formatDateKey(f.date, { weekday: 'short', month: 'short', day: 'numeric' }),
    prize: f.prize,
    url: f.prize && JELLYNEO_ITEM_URL.test(f.url || '') ? f.url : null,
    today: f.date === todayKey,
    missed: f.date < todayKey,
  }));
  const newest = forecast.at(-1)?.date;
  const expired = newest && newest < todayKey;
  const note = newest ? `· through ${newest}${expired ? ' · expired — refresh from Discord' : ''}` : '';
  return { rows, note };
}
