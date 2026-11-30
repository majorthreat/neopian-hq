import assert from 'node:assert/strict';
import { test } from 'node:test';

import { progress, taskList } from '../public/js/core/dailies.js';
import { normalizeState, pruneState, rollDay, stateFromBackup } from '../public/js/core/state.js';

/** A realistic save from version 1.1, including the forecast it seeded into every browser. */
const legacySave = () => ({
  daily: { s0: true, s3: true, c1762300000000: true, stock: true, s5: false },
  custom: [{ id: 'c1762300000000', name: 'Wheel of Excitement' }],
  holdings: [{ ticker: 'AAVL', shares: 1000, price: 15, target: 60 }],
  fcUrl: 'https://neofood.club/#round=10070&b=abc',
  fcNotes: '',
  tarlaStatus: 'warehouse',
  shoreUnlocked: true,
  tarlaForecast: [
    { date: '2026-11-05', prize: null },
    { date: '2026-11-08', prize: 'Secret Laboratory Map 3', url: 'https://items.jellyneo.net/item/465/' },
  ],
  tarlaForecastImported: '2026-11-05 (provided by NeoBot via Discord)',
  stockQuotes: { AAVL: 8, NEODAQ: 4549 },
  stockQuoteUpdated: '2026-11-30T05:49:21.639Z',
  stockSource: 'live',
  stockSourceTimestamp: '2026-11-29 21:21:00',
  stockBuyMax: 17,
  fcSources: [
    { name: 'nsheng', url: 'https://www.neopets.com/~Shrmsh#standard' },
    { name: 'My Reddit', url: 'https://www.reddit.com/r/neopets/' },
  ],
  fcRoundChecks: { 'round-10070': { placed: true }, 'date-2026-11-28': { placed: true, collected: true } },
  day: '2026-11-29',
  dailyCollapsed: false,
  snowVisits: { '2026-11-29-14': true, '2026-11-29-off': true },
});

test('an empty browser gets complete defaults and no seeded forecast', () => {
  for (const raw of [undefined, null, {}, [], 'junk', 42]) {
    const state = normalizeState(raw);
    assert.deepEqual(state.daily, {});
    assert.deepEqual(state.custom, []);
    assert.deepEqual(state.holdings, []);
    assert.deepEqual(state.tarlaForecast, []);
    assert.equal(state.tarlaForecastImported, null);
    assert.equal(state.tarlaStatus, 'unknown');
    assert.equal(state.stockBuyMin, 15);
    assert.equal(state.stockBuyMax, 15);
    assert.equal(state.fcSources.length, 2);
    assert.equal(state.fcSources[0].name, 'nsheng');
    assert.equal(state.day, null);
  }
});

test('a version 1.1 save keeps everything the visitor entered', () => {
  const state = normalizeState(legacySave());
  assert.deepEqual(state.daily, { s0: true, s3: true, c1762300000000: true, stock: true });
  assert.deepEqual(state.custom, [{ id: 'c1762300000000', name: 'Wheel of Excitement' }]);
  assert.deepEqual(state.holdings, [{ ticker: 'AAVL', shares: 1000, price: 15, target: 60 }]);
  assert.equal(state.fcUrl, 'https://neofood.club/#round=10070&b=abc');
  assert.equal(state.tarlaStatus, 'warehouse');
  assert.equal(state.shoreUnlocked, true);
  assert.deepEqual(state.stockQuotes, { AAVL: 8, NEODAQ: 4549 });
  assert.equal(state.stockSource, 'live');
  assert.equal(state.stockBuyMax, 17);
  assert.equal(state.stockBuyMin, 15);
  assert.equal(state.fcSources[1].name, 'My Reddit');
  assert.deepEqual(state.fcRoundChecks['round-10070'], { placed: true, collected: false });
  assert.equal(state.day, '2026-11-29');
});

test('a version 1.1 save loses only the seeded forecast, the stray "-off" tick and unused fields', () => {
  const state = normalizeState(legacySave());
  assert.deepEqual(state.tarlaForecast, []);
  assert.equal(state.tarlaForecastImported, null);
  assert.deepEqual(state.snowVisits, { '2026-11-29-14': true });
  assert.equal('fcNotes' in state, false);
});

test('a forecast the visitor imported themselves is kept', () => {
  const raw = { ...legacySave(), tarlaForecastImported: '2026-11-28T10:00:00.000Z' };
  const state = normalizeState(raw);
  assert.equal(state.tarlaForecast.length, 2);
  assert.equal(state.tarlaForecast[1].url, 'https://items.jellyneo.net/item/465/');
});

test('normalizing is stable: doing it twice changes nothing', () => {
  const once = normalizeState(legacySave());
  assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(once))), once);
});

test('hostile or broken values are dropped, not trusted', () => {
  const state = normalizeState({
    custom: [
      { id: 'c1', name: 'Good', url: 'javascript:alert(1)' },
      { id: { evil: true }, name: 'Bad id' },
      { id: 'c1', name: 'Duplicate id' },
      { id: 'c9', name: '   ' },
      { id: 'c10', name: 'x'.repeat(200) },
      'nonsense',
      null,
    ],
    holdings: [
      { ticker: 'aavl', shares: 10, price: 15 },
      { ticker: 'AAVL', shares: 5, price: 20 },
      { ticker: '<script>', shares: 10, price: 15 },
      { ticker: 'BB', shares: -1, price: 15 },
      { ticker: 'CHIA', shares: 10, price: 'free' },
      { ticker: 'TNPT', shares: 1.5, price: 15 },
    ],
    tarlaForecast: [
      { date: '2026-11-30', prize: 'Clock', url: 'javascript:alert(1)' },
      { date: 'tomorrow', prize: 'Nope' },
      { date: '2026-11-29', prize: 42 },
    ],
    tarlaStatus: 'hacked',
    stockQuotes: { AAVL: '9', 'not-a-ticker': 5, BB: null, CHIA: 'x', __proto__: 1 },
    stockBuyMin: -3,
    stockBuyMax: 'lots',
    fcSources: [{ name: 7, url: 5 }],
    fcRoundChecks: { 'round-1': 'yes', evil: { placed: true }, 'date-2026-13-01': { placed: true } },
    snowVisits: { '2026-11-29-7': true, '2026-11-29-6': false, junk: true },
    daily: 'all of them',
    day: 'today',
  });
  assert.deepEqual(state.custom.map((c) => Object.keys(c).sort()), [
    ['id', 'name'], ['id', 'name'], ['id', 'name'], ['id', 'name'],
  ]);
  assert.equal(new Set(state.custom.map((c) => c.id)).size, 4);
  assert.ok(state.custom.every((c) => /^c\d+$/.test(c.id)));
  assert.equal(state.custom[3].name.length, 55);
  assert.deepEqual(state.holdings, [{ ticker: 'AAVL', shares: 10, price: 15, target: 60 }]);
  assert.deepEqual(state.tarlaForecast, [
    { date: '2026-11-29', prize: null },
    { date: '2026-11-30', prize: 'Clock' },
  ]);
  assert.equal(state.tarlaStatus, 'unknown');
  assert.deepEqual(state.stockQuotes, { AAVL: 9 });
  assert.equal(state.stockBuyMin, 15);
  assert.equal(state.stockBuyMax, 15);
  assert.deepEqual(state.fcSources[0], { name: 'Source #1', url: '' });
  assert.equal(state.fcSources[1].name, 'Reddit Food Club');
  assert.deepEqual(state.fcRoundChecks, {});
  assert.deepEqual(state.snowVisits, {});
  assert.deepEqual(state.daily, {});
  assert.equal(state.day, null);
});

test('the buy range is kept consistent', () => {
  assert.deepEqual(
    (({ stockBuyMin, stockBuyMax }) => [stockBuyMin, stockBuyMax])(normalizeState({ stockBuyMin: 10, stockBuyMax: 12 })),
    [10, 12],
  );
  assert.deepEqual(
    (({ stockBuyMin, stockBuyMax }) => [stockBuyMin, stockBuyMax])(normalizeState({ stockBuyMin: 20, stockBuyMax: 12 })),
    [20, 20],
  );
});

test('stateFromBackup rejects files that are not backups and cleans those that are', () => {
  assert.throws(() => stateFromBackup(null));
  assert.throws(() => stateFromBackup([]));
  assert.throws(() => stateFromBackup({ custom: [] }));
  assert.throws(() => stateFromBackup({ custom: 'x', holdings: [] }));
  const state = stateFromBackup({
    custom: [{ id: 'c1', name: 'Mine', url: 'javascript:alert(1)' }],
    holdings: [],
    fcSources: [{ name: 'evil', url: 'javascript:alert(1)' }, { name: 'ok', url: 'https://example.com/' }],
  });
  assert.deepEqual(state.custom, [{ id: 'c1', name: 'Mine' }]);
  assert.deepEqual(state.fcSources, [{ name: 'evil', url: '' }, { name: 'ok', url: 'https://example.com/' }]);
});

test('pruneState keeps today\'s Snowager ticks and the newest 14 rounds', () => {
  const state = normalizeState({});
  state.snowVisits = { '2026-11-28-22': true, '2026-11-29-6': true };
  for (let round = 10050; round <= 10070; round++) state.fcRoundChecks[`round-${round}`] = { placed: true, collected: false };
  state.fcRoundChecks['date-2026-11-28'] = { placed: true, collected: false };
  state.fcRoundChecks['date-2026-11-29'] = { placed: true, collected: false };
  pruneState(state, '2026-11-29');
  assert.deepEqual(state.snowVisits, { '2026-11-29-6': true });
  const rounds = Object.keys(state.fcRoundChecks).filter((k) => k.startsWith('round-')).sort();
  assert.equal(rounds.length, 14);
  assert.equal(rounds[0], 'round-10057');
  assert.equal(rounds.at(-1), 'round-10070');
  assert.equal('date-2026-11-28' in state.fcRoundChecks, false);
  assert.equal('date-2026-11-29' in state.fcRoundChecks, true);
});

test('rollDay clears the day once and leaves long-lived data alone', () => {
  const state = normalizeState(legacySave());
  assert.equal(rollDay(state, '2026-11-29'), false);
  assert.equal(state.daily.s0, true);

  assert.equal(rollDay(state, '2026-11-30'), true);
  assert.equal(state.day, '2026-11-30');
  assert.deepEqual(state.daily, {});
  assert.equal(state.tarlaStatus, 'unknown');
  assert.deepEqual(state.snowVisits, {});
  assert.equal(state.holdings.length, 1);
  assert.equal(state.custom.length, 1);
  assert.equal(state.shoreUnlocked, true);
  assert.equal('round-10070' in state.fcRoundChecks, true);
  assert.equal(rollDay(state, '2026-11-30'), false);
});

test('taskList hides the Forgotten Shore until it is unlocked and appends custom tasks', () => {
  const locked = normalizeState({ custom: [{ id: 'c5', name: 'Mine' }] });
  assert.equal(taskList(locked).length, 12);
  assert.equal(taskList(locked).some((t) => t.name === 'Forgotten Shore'), false);
  assert.deepEqual(taskList(locked).at(-1), { id: 'c5', name: 'Mine', url: '', custom: true });

  const unlocked = normalizeState({ shoreUnlocked: true });
  assert.equal(taskList(unlocked).length, 12);
  // Ids are positions in the built-in list, so unlocking must not renumber the others.
  assert.equal(taskList(unlocked).find((t) => t.name === 'Forgotten Shore').id, 's9');
  assert.equal(taskList(locked).find((t) => t.name === 'Daily Puzzle').id, 's10');
});

test('progress counts only tasks on today\'s list', () => {
  const state = normalizeState({ daily: { s0: true, s1: true, s9: true, stock: true } });
  const result = progress(state);
  assert.equal(result.total, 11);
  assert.equal(result.done, 2);
  assert.equal(result.complete, false);
  for (const task of result.tasks) state.daily[task.id] = true;
  assert.equal(progress(state).complete, true);
  assert.equal(progress(state).percent, 100);
});
