import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  duration,
  formatDateKey,
  formatNstDateTime,
  formatNstTime,
  isDateKey,
  nstMidnightMs,
  nstParts,
} from '../public/js/core/time.js';

test('nstParts reads the California clock in standard time (UTC-8)', () => {
  const now = nstParts(new Date('2026-11-30T05:51:44Z'));
  assert.deepEqual(now, { key: '2026-11-29', h: 21, m: 51, s: 44, secs: 21 * 3600 + 51 * 60 + 44 });
});

test('nstParts reads the California clock in daylight time (UTC-7)', () => {
  const now = nstParts(new Date('2026-07-10T07:00:00Z'));
  assert.equal(now.key, '2026-07-10');
  assert.equal(now.h, 0);
});

test('nstParts reports midnight as hour 0, not 24', () => {
  assert.equal(nstParts(new Date('2026-12-01T08:00:00Z')).h, 0);
});

test('duration formats, floors and clamps', () => {
  assert.equal(duration(0), '00:00:00');
  assert.equal(duration(3661), '01:01:01');
  assert.equal(duration(59.9), '00:00:59');
  assert.equal(duration(-5), '00:00:00');
  assert.equal(duration(100 * 3600), '100:00:00');
});

test('nstMidnightMs uses UTC-8 in winter and UTC-7 in summer', () => {
  assert.equal(new Date(nstMidnightMs('2026-12-01')).toISOString(), '2026-12-01T08:00:00.000Z');
  assert.equal(new Date(nstMidnightMs('2026-07-10')).toISOString(), '2026-07-10T07:00:00.000Z');
});

test('nstMidnightMs is right on the days the clocks change', () => {
  // Spring forward, 8 March 2026: midnight is still standard time.
  assert.equal(new Date(nstMidnightMs('2026-03-08')).toISOString(), '2026-03-08T08:00:00.000Z');
  assert.equal(new Date(nstMidnightMs('2026-03-09')).toISOString(), '2026-03-09T07:00:00.000Z');
  // Fall back, 1 November 2026: midnight is still daylight time.
  assert.equal(new Date(nstMidnightMs('2026-11-01')).toISOString(), '2026-11-01T07:00:00.000Z');
  assert.equal(new Date(nstMidnightMs('2026-11-02')).toISOString(), '2026-11-02T08:00:00.000Z');
});

test('nstMidnightMs round-trips through nstParts for every day of a year', () => {
  for (let key = '2026-01-01'; key <= '2026-12-31'; key = addDays(key, 1)) {
    const parts = nstParts(new Date(nstMidnightMs(key)));
    assert.deepEqual([parts.key, parts.secs], [key, 0], key);
  }
});

test('isDateKey accepts real dates only', () => {
  assert.equal(isDateKey('2026-11-30'), true);
  assert.equal(isDateKey('2026-02-30'), false);
  assert.equal(isDateKey('2026-1-5'), false);
  assert.equal(isDateKey('2026-11-30-off'), false);
  assert.equal(isDateKey(20261130), false);
  assert.equal(isDateKey(null), false);
});

test('date and time formatting is in NST and labelled', () => {
  assert.equal(formatDateKey('2026-11-08', { weekday: 'short', month: 'short', day: 'numeric' }), 'Sun, Nov 8');
  assert.equal(formatNstTime('2026-11-30T05:51:44Z'), '9:51 PM NST');
  assert.equal(formatNstDateTime('2026-11-30T05:51:44Z'), 'Nov 29, 9:51 PM NST');
  assert.equal(formatNstTime('not a date'), '');
  assert.equal(formatNstDateTime(null), '');
  assert.equal(formatNstTime(''), '');
});

test('addDays crosses month and year ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});
