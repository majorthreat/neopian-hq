import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  linkRound,
  linkWarning,
  neofoodUrl,
  parseRoundBody,
  roundKey,
  safeHttps,
} from '../public/js/core/foodclub.js';

test('safeHttps allows https only', () => {
  assert.equal(safeHttps('https://www.neopets.com/~Shrmsh#standard'), 'https://www.neopets.com/~Shrmsh#standard');
  assert.equal(safeHttps('http://www.neopets.com/'), null);
  assert.equal(safeHttps('javascript:alert(1)'), null);
  assert.equal(safeHttps('data:text/html,hi'), null);
  assert.equal(safeHttps('not a url'), null);
  assert.equal(safeHttps(''), null);
  assert.equal(safeHttps(undefined), null);
});

test('neofoodUrl allows only the real neofood.club hosts', () => {
  assert.ok(neofoodUrl('https://neofood.club/#round=10070&b=abc'));
  assert.ok(neofoodUrl('https://www.neofood.club/#round=10070'));
  assert.equal(neofoodUrl('http://neofood.club/#round=10070'), null);
  assert.equal(neofoodUrl('https://neofood.club.evil.example/#round=10070'), null);
  assert.equal(neofoodUrl('https://evil.example/?u=neofood.club'), null);
  assert.equal(neofoodUrl('https://cdn.neofood.club/x'), null);
});

test('linkRound reads the round from the hash or the query', () => {
  assert.equal(linkRound('https://neofood.club/#round=10070&b=abc'), 10070);
  assert.equal(linkRound('https://neofood.club/#b=abc&round=10071'), 10071);
  assert.equal(linkRound('https://neofood.club/?round=10072'), 10072);
  assert.equal(linkRound('https://neofood.club/#b=abc'), null);
  assert.equal(linkRound('https://neofood.club/#around=5'), null);
  assert.equal(linkRound('nope'), null);
});

test('parseRoundBody accepts a bare 4-8 digit number only', () => {
  assert.equal(parseRoundBody('10070\n'), 10070);
  assert.throws(() => parseRoundBody('<html>error</html>'));
  assert.throws(() => parseRoundBody('123'));
  assert.throws(() => parseRoundBody('123456789'));
  assert.throws(() => parseRoundBody(''));
});

test('roundKey falls back to the date while the round is unknown', () => {
  assert.equal(roundKey(10070, '2026-11-29'), 'round-10070');
  assert.equal(roundKey(null, '2026-11-29'), 'date-2026-11-29');
});

test('linkWarning covers each case', () => {
  assert.equal(linkWarning('', 10070), null);
  assert.match(linkWarning('https://example.com/#round=10070', 10070), /valid https:\/\/neofood\.club/);
  assert.match(linkWarning('https://neofood.club/#b=abc', 10070), /does not include a round number/);
  assert.match(linkWarning('https://neofood.club/#round=10069&b=abc', 10070), /round #10069.*#10070/);
  assert.equal(linkWarning('https://neofood.club/#round=10070&b=abc', 10070), null);
  assert.equal(linkWarning('https://neofood.club/#round=10069&b=abc', null), null);
});
