// The shape of saved data, and the only code allowed to decide what is valid in it.
// Everything read from localStorage or from an imported backup passes through
// normalizeState(), so the rest of the app can trust the state object completely.

import {
  CUSTOM_TASK_MAX_LENGTH,
  DEFAULT_BUY_MAX,
  DEFAULT_BUY_MIN,
  DEFAULT_FC_SOURCES,
  DEFAULT_SELL_TARGET,
  FC_ROUNDS_KEPT,
  FC_SOURCE_NAME_MAX_LENGTH,
  JELLYNEO_ITEM_URL,
  SNOW_WINDOWS,
  TARLA_STATUSES,
  TICKER_PATTERN,
} from '../config.js';
import { safeHttps } from './foodclub.js';
import { isDateKey } from './time.js';

/** Marker left by the forecast that versions before 2.0 seeded into every browser. */
const LEGACY_SEED_MARKER = '2026-11-05 (provided by NeoBot via Discord)';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const dateString = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);

function cleanCustom(list) {
  const seen = new Set();
  const out = [];
  for (const item of Array.isArray(list) ? list : []) {
    const name = text(item?.name, CUSTOM_TASK_MAX_LENGTH);
    if (!name) continue;
    let id = typeof item.id === 'string' && /^c\d+$/.test(item.id) ? item.id : null;
    for (let n = out.length; !id || seen.has(id); n++) id = `c${n}`;
    seen.add(id);
    out.push({ id, name });
  }
  return out;
}

function cleanHoldings(list) {
  const seen = new Set();
  const out = [];
  for (const item of Array.isArray(list) ? list : []) {
    const ticker = text(item?.ticker, 6).toUpperCase();
    const shares = Number(item?.shares);
    const price = Number(item?.price);
    const target = Number(item?.target);
    if (!TICKER_PATTERN.test(ticker) || seen.has(ticker)) continue;
    if (!Number.isInteger(shares) || shares < 1 || !Number.isFinite(price) || price <= 0) continue;
    seen.add(ticker);
    out.push({ ticker, shares, price, target: Number.isFinite(target) && target >= 1 ? target : DEFAULT_SELL_TARGET });
  }
  return out;
}

function cleanForecast(list) {
  const byDate = new Map();
  for (const item of Array.isArray(list) ? list : []) {
    if (!isDateKey(item?.date)) continue;
    const prize = text(item.prize, 100) || null;
    const url = prize && typeof item.url === 'string' && JELLYNEO_ITEM_URL.test(item.url) ? item.url : null;
    byDate.set(item.date, { date: item.date, prize, ...(url ? { url } : {}) });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function cleanQuotes(map) {
  const out = {};
  for (const [ticker, value] of Object.entries(isObject(map) ? map : {})) {
    const price = Number(value);
    if (TICKER_PATTERN.test(ticker) && value != null && Number.isFinite(price) && price >= 0) out[ticker] = price;
  }
  return out;
}

function cleanSources(list) {
  return DEFAULT_FC_SOURCES.map((fallback, i) => {
    const item = Array.isArray(list) ? list[i] : null;
    if (!isObject(item)) return { ...fallback };
    const url = text(item.url, 2000);
    return { name: text(item.name, FC_SOURCE_NAME_MAX_LENGTH) || `Source #${i + 1}`, url: safeHttps(url) ? url : '' };
  });
}

function cleanRoundChecks(map) {
  const out = {};
  for (const [key, value] of Object.entries(isObject(map) ? map : {})) {
    const valid = /^round-\d+$/.test(key) || (key.startsWith('date-') && isDateKey(key.slice(5)));
    if (valid && isObject(value)) out[key] = { placed: Boolean(value.placed), collected: Boolean(value.collected) };
  }
  return out;
}

function cleanSnowVisits(map) {
  const hours = SNOW_WINDOWS.map((w) => String(w.hour));
  const out = {};
  for (const [key, value] of Object.entries(isObject(map) ? map : {})) {
    const cut = key.lastIndexOf('-');
    if (value && isDateKey(key.slice(0, cut)) && hours.includes(key.slice(cut + 1))) out[key] = true;
  }
  return out;
}

function cleanDaily(map) {
  const out = {};
  for (const [key, value] of Object.entries(isObject(map) ? map : {})) {
    if (value) out[key] = true;
  }
  return out;
}

/**
 * Build a complete, valid state from anything: nothing, an older version's data, or a
 * hand-edited backup. Unknown fields are dropped and bad values fall back to defaults.
 */
export function normalizeState(raw) {
  const src = isObject(raw) ? raw : {};
  const seeded = src.tarlaForecastImported === LEGACY_SEED_MARKER;
  const buyMin = Math.floor(Number(src.stockBuyMin));
  const buyMax = Math.floor(Number(src.stockBuyMax));
  const stockBuyMin = Number.isFinite(buyMin) && buyMin >= 1 ? buyMin : DEFAULT_BUY_MIN;
  return {
    day: isDateKey(src.day) ? src.day : null,
    daily: cleanDaily(src.daily),
    dailyCollapsed: Boolean(src.dailyCollapsed),
    custom: cleanCustom(src.custom),
    shoreUnlocked: Boolean(src.shoreUnlocked),
    snowVisits: cleanSnowVisits(src.snowVisits),
    tarlaStatus: TARLA_STATUSES.includes(src.tarlaStatus) ? src.tarlaStatus : 'unknown',
    tarlaForecast: seeded ? [] : cleanForecast(src.tarlaForecast),
    tarlaForecastImported: seeded ? null : dateString(src.tarlaForecastImported),
    fcUrl: text(src.fcUrl, 2000),
    fcSources: cleanSources(src.fcSources),
    fcRoundChecks: cleanRoundChecks(src.fcRoundChecks),
    holdings: cleanHoldings(src.holdings),
    stockQuotes: cleanQuotes(src.stockQuotes),
    stockQuoteUpdated: dateString(src.stockQuoteUpdated),
    stockSource: src.stockSource === 'live' ? 'live' : 'manual',
    stockSourceTimestamp: text(src.stockSourceTimestamp, 40) || null,
    stockBuyMin,
    stockBuyMax: Number.isFinite(buyMax) && buyMax >= stockBuyMin ? buyMax : Math.max(DEFAULT_BUY_MAX, stockBuyMin),
  };
}

/**
 * Accept or reject a backup file's parsed JSON. A backup must at least look like one
 * (an object holding the `custom` and `holdings` lists); its contents are then cleaned.
 */
export function stateFromBackup(parsed) {
  if (!isObject(parsed) || !Array.isArray(parsed.custom) || !Array.isArray(parsed.holdings)) {
    throw new Error('Invalid backup');
  }
  return normalizeState(parsed);
}

/** Drop per-window and per-round ticks that can no longer matter. Mutates `state`. */
export function pruneState(state, todayKey) {
  for (const key of Object.keys(state.snowVisits)) {
    if (!key.startsWith(`${todayKey}-`)) delete state.snowVisits[key];
  }
  const rounds = Object.keys(state.fcRoundChecks)
    .filter((key) => key.startsWith('round-'))
    .sort((a, b) => Number(b.slice(6)) - Number(a.slice(6)));
  for (const key of rounds.slice(FC_ROUNDS_KEPT)) delete state.fcRoundChecks[key];
  for (const key of Object.keys(state.fcRoundChecks)) {
    if (key.startsWith('date-') && key !== `date-${todayKey}`) delete state.fcRoundChecks[key];
  }
  return state;
}

/**
 * Start a new NST day if the date has changed: clear the day's ticks and Tarla status
 * and prune old data. Returns true when a new day was started. Mutates `state`.
 */
export function rollDay(state, todayKey) {
  if (state.day === todayKey) return false;
  state.day = todayKey;
  state.daily = {};
  state.tarlaStatus = 'unknown';
  pruneState(state, todayKey);
  return true;
}
