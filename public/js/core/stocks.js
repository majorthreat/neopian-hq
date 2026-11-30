import { DEFAULT_SELL_TARGET, QUOTE_STALE_HOURS, TICKER_PATTERN } from '../config.js';

const QUOTE_LINE = /^([A-Za-z]+)\s*[,;:\t ]+\s*(\d+(?:\.\d+)?)\s*(?:NP)?$/i;

/** Parse "TICKER price" lines. Returns the recognised quotes and the lines that were not. */
export function parseQuoteLines(raw) {
  const quotes = {};
  const invalid = [];
  const lines = String(raw ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const match = line.match(QUOTE_LINE);
    const ticker = match?.[1].toUpperCase();
    const price = Number(match?.[2]);
    if (!match || !TICKER_PATTERN.test(ticker) || !Number.isFinite(price) || price < 1) {
      invalid.push(line);
    } else {
      quotes[ticker] = price;
    }
  }
  return { quotes, count: Object.keys(quotes).length, invalid };
}

/** Turn the stocks function's payload into { quotes, sourceTimestamp }. */
export function quotesFromFeed(stocks) {
  const quotes = {};
  for (const stock of Array.isArray(stocks) ? stocks : []) {
    const price = Number(stock?.curr);
    if (TICKER_PATTERN.test(String(stock?.ticker ?? '')) && Number.isFinite(price) && price >= 0) {
      quotes[stock.ticker] = price;
    }
  }
  const stamps = (Array.isArray(stocks) ? stocks : [])
    .map((s) => s?.update_time_nst)
    .filter((s) => typeof s === 'string' && s)
    .sort();
  return { quotes, sourceTimestamp: stamps.at(-1) ?? null };
}

/** Check a purchase from the form. Returns { ok, purchase } or { ok: false }. */
export function validatePurchase({ ticker, shares, price }) {
  const symbol = String(ticker ?? '').trim().toUpperCase();
  const count = Number(shares);
  const cost = Number(price);
  const ok =
    TICKER_PATTERN.test(symbol) &&
    Number.isInteger(count) && count >= 1 &&
    Number.isInteger(cost) && cost >= 1;
  return ok ? { ok, purchase: { ticker: symbol, shares: count, price: cost } } : { ok: false };
}

/**
 * Add a purchase to the holdings list (mutates and returns it).
 * Buying more of a ticker already held averages the cost to two decimal places.
 */
export function addPurchase(holdings, { ticker, shares, price }) {
  const existing = holdings.find((h) => h.ticker === ticker);
  if (existing) {
    const totalCost = existing.price * existing.shares + price * shares;
    existing.shares += shares;
    existing.price = Math.round((totalCost / existing.shares) * 100) / 100;
  } else {
    holdings.push({ ticker, shares, price, target: DEFAULT_SELL_TARGET });
  }
  return holdings;
}

export function portfolioTotals(holdings) {
  return holdings.reduce(
    (sum, h) => ({ shares: sum.shares + h.shares, cost: sum.cost + h.shares * h.price }),
    { shares: 0, cost: 0 },
  );
}

/**
 * The single source of truth for buy and sell signals.
 * `quote` is the current price or undefined; `holding` is the visitor's position or undefined.
 */
export function classify(quote, holding, { buyMin, buyMax }) {
  const known = quote != null && Number.isFinite(Number(quote));
  const price = Number(quote);
  const sell = Boolean(holding) && known && price >= (holding.target || DEFAULT_SELL_TARGET);
  const buy = known && price >= buyMin && price <= buyMax;
  let label;
  if (sell) label = 'sell';
  else if (buy) label = 'buy';
  else if (holding) label = 'owned';
  else label = known ? 'watching' : 'unknown';
  return { owned: Boolean(holding), buy, sell, label };
}

/** Rows for the watchlist under a filter: 'all' | 'owned' | 'buy' | 'sell'. */
export function watchlist({ quotes, holdings, buyMin, buyMax, filter = 'all' }) {
  const held = new Map(holdings.map((h) => [h.ticker, h]));
  const tickers = [...new Set([...Object.keys(quotes), ...held.keys()])].sort();
  const rows = tickers
    .map((ticker) => {
      const quote = quotes[ticker];
      const holding = held.get(ticker);
      const signal = classify(quote, holding, { buyMin, buyMax });
      const profit = holding && quote != null ? Math.round((quote - holding.price) * holding.shares) : null;
      return { ticker, quote: quote ?? null, holding: holding ?? null, signal, profit };
    })
    .filter((row) => filter === 'all' || row.signal[filter]);
  return { rows, total: tickers.length };
}

/**
 * Validate the buy range typed into the settings.
 * Returns { ok, buyMin, buyMax } with whole numbers, or { ok: false, reason }.
 */
export function validateBuyRange(minValue, maxValue) {
  const buyMin = Math.floor(Number(minValue));
  const buyMax = Math.floor(Number(maxValue));
  if (!Number.isFinite(buyMin) || buyMin < 1) return { ok: false, reason: 'Minimum buy price must be at least 1 NP' };
  if (!Number.isFinite(buyMax) || buyMax < buyMin) {
    return { ok: false, reason: 'Maximum buy price cannot be below the minimum' };
  }
  return { ok: true, buyMin, buyMax };
}

export function isStale(updatedIso, nowMs = Date.now()) {
  const updated = Date.parse(updatedIso);
  return Number.isFinite(updated) && nowMs - updated >= QUOTE_STALE_HOURS * 3600 * 1000;
}
