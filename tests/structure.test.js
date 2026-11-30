// Guards the seams between files: the markup, the scripts and the stylesheet must agree.
// These are static checks; they do not run a browser.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'styles.css'), 'utf8');

const scripts = [];
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.name.endsWith('.js')) scripts.push({ path, source: readFileSync(path, 'utf8') });
  }
})(join(root, 'js'));

const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);

test('element ids in the markup are unique', () => {
  const repeated = htmlIds.filter((id, i) => htmlIds.indexOf(id) !== i);
  assert.deepEqual(repeated, []);
});

test('every id a script looks up exists in the markup', () => {
  const missing = [];
  for (const { path, source } of scripts) {
    for (const match of source.matchAll(/\$\('([^'`$]+)'\)/g)) {
      if (!htmlIds.includes(match[1])) missing.push(`${match[1]} (${path.slice(root.length)})`);
    }
  }
  assert.deepEqual(missing, []);
  // Ids built from a template: $(`fc-source-${n}`), $(`fc-source-${n}-name`), $(`fc-source-${n}-url`).
  for (const n of [1, 2]) {
    for (const suffix of ['', '-name', '-url']) assert.ok(htmlIds.includes(`fc-source-${n}${suffix}`));
  }
});

test('core modules never touch the page or the network', () => {
  const core = scripts.filter(({ path }) => path.includes(`${join('js', 'core')}`));
  assert.ok(core.length >= 6);
  for (const { path, source } of core) {
    const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    // Match real use (`document.x`, `fetch(`), not the words appearing in display text.
    assert.doesNotMatch(code, /\b(?:document|window|localStorage|navigator|location)\s*[.[]/, path);
    assert.doesNotMatch(code, /\b(?:fetch|alert|confirm|setInterval|setTimeout)\s*\(/, path);
  }
});

test('no script builds HTML from strings', () => {
  for (const { path, source } of scripts) {
    assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, path);
  }
});

test('relative imports resolve to real files', () => {
  const known = new Set(scripts.map(({ path }) => path));
  for (const { path, source } of scripts) {
    for (const match of source.matchAll(/from '(\.[^']+)'/g)) {
      const target = join(path, '..', match[1]);
      assert.ok(known.has(target), `${path.slice(root.length)} imports missing ${match[1]}`);
    }
  }
});

test('the page loads the stylesheet and the entry module, and nothing inline', () => {
  assert.match(html, /<link rel="stylesheet" href="styles\.css">/);
  assert.match(html, /<script type="module" src="js\/main\.js"><\/script>/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/);
  assert.doesNotMatch(html, /<style[\s>]/);
});

test('classes that scripts add exist in the stylesheet', () => {
  const classes = [
    'task', 'done', 'custom', 'tinybtn', 'note', 'complete', 'sleeping', 'current', 'upcoming',
    'forecast-row', 'today', 'missed', 'f-date', 'f-prize', 'tag', 'tarla-active', 'holdings', 'owned',
    'stock-row', 'stock-symbol', 'stock-price', 'stock-alert', 'sell', 'buy', 'owned-label', 'noquote', 'show',
  ];
  const missing = classes.filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(css));
  assert.deepEqual(missing, []);
});
