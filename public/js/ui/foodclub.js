// Food Club card: live round number, source links, betting link, per-round ticks.

import { FC_ROUND_URL } from '../config.js';
import { linkWarning, neofoodUrl, parseRoundBody, roundKey, safeHttps } from '../core/foodclub.js';
import { formatNstTime, nstParts } from '../core/time.js';
import { $, toast } from '../dom.js';
import { save, state } from '../store.js';

/** The live round number, or null until the first successful lookup. Not persisted. */
let currentRound = null;

const checksKey = () => roundKey(currentRound, nstParts().key);

function renderChecks() {
  const checks = state.fcRoundChecks[checksKey()] || {};
  $('fc-done').checked = Boolean(checks.placed);
  $('fc-collected').checked = Boolean(checks.collected);
  $('fc-check-note').textContent = currentRound
    ? `Progress saved for round #${currentRound}.`
    : 'Current round not verified. Progress saved for today until live lookup succeeds.';
}

function renderSources() {
  state.fcSources.forEach((source, i) => {
    const n = i + 1;
    const link = $(`fc-source-${n}`);
    const url = safeHttps(source.url);
    link.textContent = `${source.name || `Source #${n}`} ↗`;
    if (url) {
      link.href = url;
      link.removeAttribute('aria-disabled');
      link.style.pointerEvents = '';
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.style.pointerEvents = 'none';
    }
    $(`fc-source-${n}-name`).value = source.name;
    $(`fc-source-${n}-url`).value = source.url;
  });
}

function renderLinkWarning() {
  const warning = linkWarning($('fc-url').value.trim(), currentRound);
  $('fc-round-warning').textContent = warning ?? '';
  $('fc-round-warning').hidden = !warning;
}

/** Re-render everything that depends on saved state. */
export function renderFoodClub() {
  renderSources();
  renderChecks();
  renderLinkWarning();
}

/** Look up the current round from neofood.club's CDN. Safe to call repeatedly. */
export async function refreshRound() {
  const button = $('fc-refresh-round');
  const status = $('fc-round-status');
  button.disabled = true;
  status.textContent = 'Checking live source…';
  try {
    const response = await fetch(FC_ROUND_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Round source returned ${response.status}`);
    currentRound = parseRoundBody(await response.text());
    $('fc-round-number').textContent = `#${currentRound}`;
    status.textContent = `Live round · checked ${formatNstTime(new Date())}`;
  } catch {
    if (currentRound) {
      status.textContent = 'Last checked round · refresh unavailable';
    } else {
      $('fc-round-number').textContent = '#—';
      status.textContent = 'Round unavailable';
    }
  } finally {
    button.disabled = false;
    renderChecks();
    renderLinkWarning();
  }
}

export function initFoodClub() {
  $('fc-url').value = state.fcUrl;

  $('fc-save-sources').addEventListener('click', () => {
    const sources = [1, 2].map((n) => ({
      name: $(`fc-source-${n}-name`).value.trim() || `Source #${n}`,
      url: $(`fc-source-${n}-url`).value.trim(),
    }));
    if (sources.some((source) => !safeHttps(source.url))) {
      toast('Both source links must be valid HTTPS URLs');
      return;
    }
    state.fcSources = sources;
    save();
    renderSources();
    toast('Betting sources saved');
  });

  $('fc-refresh-round').addEventListener('click', refreshRound);

  $('fc-url').addEventListener('input', () => {
    state.fcUrl = $('fc-url').value.trim();
    save();
    renderLinkWarning();
  });

  $('open-fc').addEventListener('click', () => {
    const url = neofoodUrl($('fc-url').value.trim());
    if (!url) {
      toast('Paste a valid Neofood.club link first');
      return;
    }
    state.fcUrl = url;
    save();
    renderLinkWarning();
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  for (const [id, field] of [['fc-done', 'placed'], ['fc-collected', 'collected']]) {
    $(id).addEventListener('change', (event) => {
      const key = checksKey();
      state.fcRoundChecks[key] = { placed: false, collected: false, ...state.fcRoundChecks[key] };
      state.fcRoundChecks[key][field] = event.target.checked;
      save();
      renderChecks();
    });
  }
}
