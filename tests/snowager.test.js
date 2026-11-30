import assert from 'node:assert/strict';
import { test } from 'node:test';

import { snowStatus } from '../public/js/core/snowager.js';

const at = (h, m = 0, s = 0, key = '2026-11-29') => ({ key, h, m, s, secs: h * 3600 + m * 60 + s });

test('asleep during each of the three windows', () => {
  for (const hour of [6, 14, 22]) {
    const status = snowStatus(at(hour, 30));
    assert.equal(status.sleeping, true, `hour ${hour}`);
    assert.equal(status.remaining, 1800);
    assert.equal(status.windowId, `2026-11-29-${hour}`);
  }
});

test('awake between windows, counting down to the next one', () => {
  const status = snowStatus(at(5, 0));
  assert.equal(status.sleeping, false);
  assert.equal(status.remaining, 3600);
  assert.equal(status.windowId, null);
});

test('a window ends exactly on the hour', () => {
  assert.equal(snowStatus(at(6, 59, 59)).sleeping, true);
  assert.equal(snowStatus(at(7, 0, 0)).sleeping, false);
  assert.equal(snowStatus(at(7, 0, 0)).remaining, 7 * 3600);
});

test('after the last window the countdown wraps to 6 AM tomorrow', () => {
  assert.equal(snowStatus(at(23, 0, 0)).remaining, 7 * 3600);
  assert.equal(snowStatus(at(23, 59, 59)).remaining, 6 * 3600 + 1);
});

test('windows are marked passed, current and upcoming', () => {
  assert.deepEqual(snowStatus(at(14, 5)).windows.map((w) => w.state), ['passed', 'current', 'upcoming']);
  assert.deepEqual(snowStatus(at(0, 0)).windows.map((w) => w.state), ['upcoming', 'upcoming', 'upcoming']);
  assert.deepEqual(snowStatus(at(23, 30)).windows.map((w) => w.state), ['passed', 'passed', 'passed']);
});
