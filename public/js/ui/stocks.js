// NeoStocks card: live prices, holdings, watchlist.

import { DEFAULT_BUY_MIN, DEFAULT_SELL_TARGET, STOCKS_ENDPOINT } from '../config.js';
import {
  addPurchase,
  isStale,
  parseQuoteLines,
  portfolioTotals,
  quotesFromFeed,
  validateBuyRange,
  validatePurchase,
  watchlist,
} from '../core/stocks.js';
import { formatDateKey, formatNstDateTime, formatNstTime, nstParts } from '../core/time.js';
import { $, el, toast } from '../dom.js';
import { save, state } from '../store.js';

const np = (value) => `${Number(value).toLocaleString('en-US')} NP`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const SIGNALS = {
  sell: { class: 'sell', text: '🎯 Sell target met' },
  buy: { class: 'buy', text: '🟨 Buy range' },
  owned: { class: 'owned-label', text: '✓ Owned' },
  watching: { class: 'noquote', text: 'Watching' },
  unknown: { class: 'noquote', text: 'Price unknown' },
};

/** Which watchlist filter is selected. Not persisted. */
let filter = 'all';

function renderDailyFlag() {
  $('stock-done').checked = Boolean(state.daily.stock);
  $('stock-day').textContent = state.daily.stock ? '✓ Done' : 'Not yet';
}

function holdingRow(holding) {
  const target = el('input', {
    type: 'number',
    min: '1',
    value: holding.target || DEFAULT_SELL_TARGET,
    name: `target-${holding.ticker}`,
    title: 'Sell alert target',
    ariaLabel: `Sell target for ${holding.ticker}`,
    onchange: () => {
      holding.target = Math.max(1, Number(target.value) || DEFAULT_SELL_TARGET);
      save();
      renderWatchlist();
    },
  });
  const remove = el('button', {
    class: 'tinybtn',
    text: 'Remove',
    title: 'Remove entire holding',
    onclick: () => {
      if (!confirm(`Remove all tracked shares of ${holding.ticker}?`)) return;
      state.holdings = state.holdings.filter((h) => h !== holding);
      save();
      renderHoldings();
    },
  });
  return el(
    'tr',
    { class: 'owned' },
    el('td', { text: holding.ticker }),
    el('td', { text: holding.shares.toLocaleString('en-US') }),
    el('td', { text: `${holding.price} NP` }),
    el('td', {}, target),
    el('td', {}, remove),
  );
}

function renderHoldings() {
  const totals = portfolioTotals(state.holdings);
  $('stock-shares').textContent = totals.shares.toLocaleString('en-US');
  $('stock-cost').textContent = np(Math.round(totals.cost));

  const box = $('holdings-box');
  if (!state.holdings.length) {
    box.replaceChildren(
      el('p', {
        class: 'note',
        text: 'No holdings entered yet. Add a purchase to highlight that ticker in your watchlist.',
      }),
    );
  } else {
    const headings = ['Ticker', 'Shares', 'Avg. cost', 'Target NP', ''];
    box.replaceChildren(
      el(
        'table',
        { class: 'holdings' },
        el('thead', {}, el('tr', {}, ...headings.map((text) => el('th', { text })))),
        el('tbody', {}, ...state.holdings.map(holdingRow)),
      ),
      el('p', {
        class: 'note',
        text: 'Holdings are tracked locally. Edit sell targets above or remove a ticker after selling all its shares.',
      }),
    );
  }
  renderWatchlist();
}

function quoteStatusText() {
  const updated = state.stockQuoteUpdated;
  if (!updated) return 'No prices yet';
  const when =
    state.stockSource === 'live'
      ? `NeoStocks · ${formatNstTime(updated)}`
      : `Manual · ${formatDateKey(nstParts(new Date(updated)).key, { month: 'short', day: 'numeric' })}`;
  return when + (isStale(updated) ? ' · stale' : '');
}

function watchRow({ ticker, quote, holding, signal, profit }) {
  const style = SIGNALS[signal.label];
  const sub = holding
    ? `${holding.shares.toLocaleString('en-US')} owned · avg ${holding.price} NP`
    : 'Not owned';
  const profitNote =
    profit != null &&
    el('small', { text: `${profit >= 0 ? '+' : '−'}${Math.abs(profit).toLocaleString('en-US')} NP vs. cost` });
  return el(
    'div',
    { class: `stock-row${holding ? ' owned' : ''}` },
    el('div', {}, el('div', { class: 'stock-symbol', text: ticker }), el('small', { text: sub })),
    el('div', { class: 'stock-price', text: quote != null ? np(quote) : '—' }),
    el('div', { class: `stock-alert ${style.class}`, text: style.text }, profitNote),
  );
}

function renderWatchlist() {
  $('quote-status').textContent = quoteStatusText();
  const { rows, total } = watchlist({
    quotes: state.stockQuotes,
    holdings: state.holdings,
    buyMin: state.stockBuyMin,
    buyMax: state.stockBuyMax,
    filter,
  });
  const host = $('stock-list');
  if (!rows.length) {
    const text = total
      ? 'No stocks match this filter.'
      : 'Add a purchase above, or paste stock tickers and prices to start your watchlist.';
    host.replaceChildren(el('p', { class: 'note', text }));
    return;
  }
  host.replaceChildren(...rows.map(watchRow));
}

function renderBuyRange() {
  $('stock-buy-min').value = state.stockBuyMin;
  $('stock-buy-max').value = state.stockBuyMax;
  $('stock-buy-note').textContent =
    `Prices from ${state.stockBuyMin} to ${state.stockBuyMax} NP are marked as buy opportunities. ` +
    `Neopets normally sells no stock below ${DEFAULT_BUY_MIN} NP.`;
}

/** Re-render everything that depends on saved state. */
export function renderStocks() {
  renderDailyFlag();
  renderBuyRange();
  renderHoldings();
}

/** Fetch live prices through the site's own stocks function. Safe to call repeatedly. */
export async function refreshStocks({ announce = false } = {}) {
  const button = $('stock-refresh');
  const pill = $('stock-live-pill');
  button.disabled = true;
  pill.textContent = 'Refreshing…';
  try {
    const response = await fetch(STOCKS_ENDPOINT);
    const data = await response.json();
    if (!response.ok || !data.ok || !Array.isArray(data.stocks)) {
      throw new Error(data.error || 'Price feed unavailable');
    }
    const { quotes, sourceTimestamp } = quotesFromFeed(data.stocks);
    const count = Object.keys(quotes).length;
    if (!count) throw new Error('No prices received');

    state.stockQuotes = quotes;
    state.stockQuoteUpdated =
      typeof data.checkedAt === 'string' && !Number.isNaN(Date.parse(data.checkedAt))
        ? data.checkedAt
        : new Date().toISOString();
    state.stockSource = 'live';
    state.stockSourceTimestamp = sourceTimestamp;
    save();
    renderWatchlist();
    pill.textContent = `Live · ${plural(count, 'ticker')}`;
    $('quote-message').textContent =
      `Last data refresh: ${formatNstDateTime(state.stockQuoteUpdated)}` +
      (sourceTimestamp ? ` · NeoStocks source: ${sourceTimestamp} NST` : '');
    if (announce) toast('Live prices refreshed');
  } catch (error) {
    pill.textContent = 'Live feed unavailable';
    $('quote-message').textContent =
      `Could not update live prices: ${error.message}. Saved prices and holdings are unchanged.`;
    if (announce) toast('Live stock update failed');
  } finally {
    button.disabled = false;
  }
}

function setBuyRange(minValue, maxValue) {
  const result = validateBuyRange(minValue, maxValue);
  if (!result.ok) {
    toast(result.reason);
  } else {
    state.stockBuyMin = result.buyMin;
    state.stockBuyMax = result.buyMax;
    save();
    renderWatchlist();
  }
  renderBuyRange();
}

export function initStocks() {
  $('stock-done').addEventListener('change', (event) => {
    state.daily.stock = event.target.checked;
    save();
    renderDailyFlag();
  });

  $('add-holding').addEventListener('click', () => {
    const result = validatePurchase({
      ticker: $('ticker').value,
      shares: $('shares').value,
      price: $('buyprice').value,
    });
    if (!result.ok) {
      toast('Enter a ticker, whole shares and buy price');
      return;
    }
    addPurchase(state.holdings, result.purchase);
    for (const id of ['ticker', 'shares', 'buyprice']) $(id).value = '';
    save();
    renderHoldings();
    toast('Purchase added — manually tracked');
  });

  $('quote-import').addEventListener('click', () => {
    const { quotes, count, invalid } = parseQuoteLines($('quote-input').value);
    if (count) {
      Object.assign(state.stockQuotes, quotes);
      state.stockQuoteUpdated = new Date().toISOString();
      state.stockSource = 'manual';
      state.stockSourceTimestamp = null;
      save();
      renderWatchlist();
      toast(`${plural(count, 'quote')} saved`);
    }
    $('quote-message').textContent =
      `${plural(count, 'price')} saved.` +
      (invalid.length
        ? ` Could not recognize ${plural(invalid.length, 'line')}: ${invalid.slice(0, 2).join(' / ')}`
        : '');
  });

  $('quote-clear').addEventListener('click', () => {
    if (!confirm('Clear saved stock prices? Your owned shares will be preserved.')) return;
    state.stockQuotes = {};
    state.stockQuoteUpdated = null;
    state.stockSource = 'manual';
    state.stockSourceTimestamp = null;
    save();
    renderWatchlist();
    $('quote-message').textContent = 'Prices cleared. Holdings preserved.';
  });

  $('stock-refresh').addEventListener('click', () => refreshStocks({ announce: true }));

  // Raising the minimum past the maximum drags the maximum up with it.
  $('stock-buy-min').addEventListener('change', (event) => {
    const min = event.target.value;
    setBuyRange(min, Math.max(state.stockBuyMax, Math.floor(Number(min)) || 0));
  });
  $('stock-buy-max').addEventListener('change', (event) => {
    setBuyRange(state.stockBuyMin, event.target.value);
  });

  const filterButtons = document.querySelectorAll('[data-stock-filter]');
  filterButtons.forEach((button) =>
    button.addEventListener('click', () => {
      filter = button.dataset.stockFilter;
      filterButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      renderWatchlist();
    }),
  );
}
