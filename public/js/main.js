// Entry point: wires the cards together and owns the two timers.
//
//   core/   pure logic, no DOM, covered by tests/
//   ui/     one module per card; reads and writes the DOM
//   store   the saved state and localStorage

import { POLL_MS } from './config.js';
import { rollDay } from './core/state.js';
import { nstParts } from './core/time.js';
import { save, state } from './store.js';
import { renderClock } from './ui/clock.js';
import { initDailies, renderDailies } from './ui/dailies.js';
import { initFoodClub, refreshRound, renderFoodClub } from './ui/foodclub.js';
import { initSettings } from './ui/settings.js';
import { initSnowager, renderSnowager } from './ui/snowager.js';
import { initStocks, refreshStocks, renderStocks } from './ui/stocks.js';
import { initTarla, renderTarla } from './ui/tarla.js';

/** Re-render every card from saved state. */
function renderAll() {
  renderDailies();
  renderFoodClub();
  renderStocks();
  tick();
}

/** Once a second: advance the clock and countdowns, and start a new day at NST midnight. */
function tick() {
  const now = nstParts();
  if (rollDay(state, now.key)) {
    save();
    renderDailies();
    renderFoodClub();
    renderStocks();
  }
  renderClock(now);
  renderSnowager(now);
  renderTarla(now);
}

let lastPoll = 0;

/** Fetch live data, at most once per POLL_MS and only while the tab is visible. */
function poll() {
  if (document.visibilityState !== 'visible' || Date.now() - lastPoll < POLL_MS) return;
  lastPoll = Date.now();
  refreshStocks();
  refreshRound();
}

initDailies(renderAll);
initSnowager();
initTarla();
initFoodClub();
initStocks();
initSettings();

renderAll();
setInterval(tick, 1000);

poll();
setInterval(poll, 30 * 1000);
document.addEventListener('visibilitychange', poll);
