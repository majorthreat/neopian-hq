import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addPurchase,
  classify,
  isStale,
  parseQuoteLines,
  portfolioTotals,
  quotesFromFeed,
  validateBuyRange,
  validatePurchase,
  watchlist,
} from '../public/js/core/stocks.js';

const range = { buyMin: 15, buyMax: 17 };

test('parseQuoteLines accepts the documented separators and reports bad lines', () => {
  const result = parseQuoteLines('AAVL 15\nbott,32\nCHIA: 60 NP\n\nTNPT\t9\nnot a quote\nA 5\nBB 0');
  assert.deepEqual(result.quotes, { AAVL: 15, BOTT: 32, CHIA: 60, TNPT: 9 });
  assert.equal(result.count, 4);
  assert.deepEqual(result.invalid, ['not a quote', 'A 5', 'BB 0']);
});

test('the six-letter ticker NEODAQ is accepted everywhere', () => {
  assert.deepEqual(parseQuoteLines('NEODAQ 4549').quotes, { NEODAQ: 4549 });
  assert.deepEqual(validatePurchase({ ticker: 'neodaq', shares: '10', price: '4549' }), {
    ok: true,
    purchase: { ticker: 'NEODAQ', shares: 10, price: 4549 },
  });
  assert.deepEqual(quotesFromFeed([{ ticker: 'NEODAQ', curr: 4549 }]).quotes, { NEODAQ: 4549 });
  assert.equal(parseQuoteLines('TOOLONG 5').count, 0);
});

test('validatePurchase rejects incomplete or fractional input', () => {
  assert.equal(validatePurchase({ ticker: 'AAVL', shares: '', price: '15' }).ok, false);
  assert.equal(validatePurchase({ ticker: 'AAVL', shares: '1.5', price: '15' }).ok, false);
  assert.equal(validatePurchase({ ticker: 'AAVL', shares: '10', price: '0' }).ok, false);
  assert.equal(validatePurchase({ ticker: 'A1', shares: '10', price: '15' }).ok, false);
  assert.equal(validatePurchase({ ticker: '', shares: '10', price: '15' }).ok, false);
});

test('quotesFromFeed keeps valid rows and the newest source timestamp', () => {
  const feed = [
    { ticker: 'AAVL', curr: 8, update_time_nst: '2026-11-29 21:21:00' },
    { ticker: 'BB', curr: '11', update_time_nst: '2026-11-29 21:51:00' },
    { ticker: 'bad', curr: 5 },
    { ticker: 'CHIA', curr: 'n/a' },
    null,
  ];
  assert.deepEqual(quotesFromFeed(feed), {
    quotes: { AAVL: 8, BB: 11 },
    sourceTimestamp: '2026-11-29 21:51:00',
  });
  assert.deepEqual(quotesFromFeed(undefined), { quotes: {}, sourceTimestamp: null });
});

test('addPurchase adds a new holding with the default sell target', () => {
  assert.deepEqual(addPurchase([], { ticker: 'AAVL', shares: 1000, price: 15 }), [
    { ticker: 'AAVL', shares: 1000, price: 15, target: 60 },
  ]);
});

test('addPurchase averages the cost of repeat buys and keeps the target', () => {
  const holdings = [{ ticker: 'AAVL', shares: 1000, price: 15, target: 80 }];
  addPurchase(holdings, { ticker: 'AAVL', shares: 500, price: 18 });
  assert.deepEqual(holdings, [{ ticker: 'AAVL', shares: 1500, price: 16, target: 80 }]);
  addPurchase(holdings, { ticker: 'AAVL', shares: 1, price: 17 });
  assert.equal(holdings[0].price, 16);
  assert.equal(holdings[0].shares, 1501);
});

test('portfolioTotals sums shares and cost', () => {
  assert.deepEqual(
    portfolioTotals([
      { ticker: 'AAVL', shares: 1000, price: 15 },
      { ticker: 'BB', shares: 10, price: 16.5 },
    ]),
    { shares: 1010, cost: 15165 },
  );
  assert.deepEqual(portfolioTotals([]), { shares: 0, cost: 0 });
});

test('classify: buy range is inclusive at both ends', () => {
  assert.equal(classify(14, undefined, range).buy, false);
  assert.equal(classify(15, undefined, range).buy, true);
  assert.equal(classify(17, undefined, range).buy, true);
  assert.equal(classify(18, undefined, range).buy, false);
});

test('classify: a lowered minimum (the 10 NP boon) widens the buy range', () => {
  assert.equal(classify(12, undefined, { buyMin: 15, buyMax: 15 }).buy, false);
  assert.equal(classify(12, undefined, { buyMin: 10, buyMax: 15 }).buy, true);
});

test('classify: sell needs a holding at or above its target', () => {
  const holding = { ticker: 'AAVL', shares: 10, price: 15, target: 60 };
  assert.equal(classify(59, holding, range).sell, false);
  assert.equal(classify(60, holding, range).sell, true);
  assert.equal(classify(60, undefined, range).sell, false);
  assert.equal(classify(60, { ...holding, target: undefined }, range).sell, true);
});

test('classify: label priority is sell, buy, owned, then watching or unknown', () => {
  const holding = { ticker: 'AAVL', shares: 10, price: 15, target: 16 };
  assert.equal(classify(16, holding, range).label, 'sell');
  assert.equal(classify(15, holding, range).label, 'buy');
  assert.equal(classify(9, holding, range).label, 'owned');
  assert.equal(classify(undefined, holding, range).label, 'owned');
  assert.equal(classify(9, undefined, range).label, 'watching');
  assert.equal(classify(undefined, undefined, range).label, 'unknown');
  assert.equal(classify(null, undefined, range).label, 'unknown');
});

test('watchlist merges quotes and holdings, sorted, with profit', () => {
  const { rows, total } = watchlist({
    quotes: { CHIA: 6, AAVL: 70 },
    holdings: [
      { ticker: 'AAVL', shares: 100, price: 15, target: 60 },
      { ticker: 'ZZZ', shares: 5, price: 20, target: 60 },
    ],
    ...range,
  });
  assert.equal(total, 3);
  assert.deepEqual(rows.map((r) => [r.ticker, r.quote, r.signal.label, r.profit]), [
    ['AAVL', 70, 'sell', 5500],
    ['CHIA', 6, 'watching', null],
    ['ZZZ', null, 'owned', null],
  ]);
});

test('watchlist filters agree with the row labels', () => {
  const input = {
    quotes: { AAVL: 70, BB: 15, CHIA: 6 },
    holdings: [{ ticker: 'AAVL', shares: 100, price: 15, target: 60 }],
    ...range,
  };
  const tickers = (filter) => watchlist({ ...input, filter }).rows.map((r) => r.ticker);
  assert.deepEqual(tickers('all'), ['AAVL', 'BB', 'CHIA']);
  assert.deepEqual(tickers('owned'), ['AAVL']);
  assert.deepEqual(tickers('buy'), ['BB']);
  assert.deepEqual(tickers('sell'), ['AAVL']);
});

test('validateBuyRange floors values and rejects an inverted or empty range', () => {
  assert.deepEqual(validateBuyRange('10', '15.9'), { ok: true, buyMin: 10, buyMax: 15 });
  assert.equal(validateBuyRange('0', '15').ok, false);
  assert.equal(validateBuyRange('', '15').ok, false);
  assert.equal(validateBuyRange('15', '14').ok, false);
  assert.equal(validateBuyRange('15', 'abc').ok, false);
});

test('isStale flags prices 24 hours old or more', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  assert.equal(isStale('2026-11-30T11:00:00Z', now), false);
  assert.equal(isStale('2026-11-29T12:00:00Z', now), true);
  assert.equal(isStale(null, now), false);
});
