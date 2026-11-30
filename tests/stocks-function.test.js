// The Netlify function, run directly with the network stubbed out.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import handler from '../netlify/functions/stocks.mjs';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const upstream = (body, init) => {
  globalThis.fetch = async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), init);
};
const call = (method = 'GET') => handler(new Request('https://example.test/.netlify/functions/stocks', { method }));

test('returns cleaned quotes with a five-minute CDN cache', async () => {
  upstream([
    { ticker: 'AAVL', company: 'Alien Aisha Vending Ltd.', curr: 8, change: 2, update_time_nst: '2026-11-29 21:21:00', volume: 0 },
    { ticker: 'NEODAQ', company: 'Neodaq Index', curr: '4549', change: 'n/a' },
    { ticker: 'bad ticker', curr: 5 },
    { ticker: 'BB', curr: -1 },
    null,
  ]);
  const response = await call();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Netlify-CDN-Cache-Control'), /max-age=300/);
  const data = await response.json();
  assert.equal(data.ok, true);
  assert.ok(!Number.isNaN(Date.parse(data.checkedAt)));
  assert.deepEqual(data.stocks, [
    { ticker: 'AAVL', company: 'Alien Aisha Vending Ltd.', curr: 8, change: 2, update_time_nst: '2026-11-29 21:21:00' },
    { ticker: 'NEODAQ', company: 'Neodaq Index', curr: 4549, change: null, update_time_nst: null },
  ]);
});

test('reports upstream failures as 502 without caching them', async () => {
  const cases = [
    () => upstream('down', { status: 503 }),
    () => upstream({ not: 'a list' }),
    () => upstream([]),
    () => upstream('<html>not json</html>'),
    () => { globalThis.fetch = async () => { throw new Error('network down'); }; },
  ];
  for (const arrange of cases) {
    arrange();
    const response = await call();
    assert.equal(response.status, 502);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const data = await response.json();
    assert.equal(data.ok, false);
    assert.equal(typeof data.error, 'string');
  }
});

test('rejects methods other than GET without calling upstream', async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response('[]'); };
  const response = await call('POST');
  assert.equal(response.status, 405);
  assert.equal(called, false);
});
