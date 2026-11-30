// Snowager card.

import { SNOW_WINDOWS } from '../config.js';
import { snowStatus } from '../core/snowager.js';
import { duration } from '../core/time.js';
import { $, el } from '../dom.js';
import { save, state } from '../store.js';

const HOURS_NOTE = `Sleeps ${SNOW_WINDOWS.map((w) => `${w.hour}–${w.hour + 1}`).join(', ')} NST`;
const WINDOW_SUFFIX = { current: ' · NOW', upcoming: ' · Later', passed: ' · Passed' };

/** Called every second with the current NST reading. */
export function renderSnowager(now) {
  const status = snowStatus(now);
  $('snow-title').textContent = status.sleeping ? 'Shhh… he’s asleep!' : 'He’s awake';
  $('snow-pill').textContent = status.sleeping ? 'Sleeping' : 'Awake';
  $('snow-count').textContent = duration(status.remaining);
  $('snow-description').textContent =
    `${status.sleeping ? 'Time until he wakes up' : 'Until the next sleeping window'} · ${HOURS_NOTE}`;
  $('snow-box').classList.toggle('sleeping', status.sleeping);

  const host = $('snow-windows');
  const signature = status.windows.map((w) => w.state).join();
  if (host.dataset.signature !== signature) {
    host.dataset.signature = signature;
    host.replaceChildren(
      ...status.windows.map((w) =>
        el('div', { class: w.state === 'passed' ? '' : w.state, text: w.label + WINDOW_SUFFIX[w.state] }),
      ),
    );
  }

  // The tick belongs to one sleeping window, so it is only usable while he sleeps.
  const box = $('snow-done');
  const windowId = status.windowId ?? '';
  if (box.dataset.window !== windowId) {
    box.dataset.window = windowId;
    box.disabled = !status.sleeping;
    box.checked = status.sleeping && Boolean(state.snowVisits[windowId]);
  }
}

export function initSnowager() {
  $('snow-done').addEventListener('change', (event) => {
    const windowId = event.target.dataset.window;
    if (!windowId) return;
    if (event.target.checked) state.snowVisits[windowId] = true;
    else delete state.snowVisits[windowId];
    save();
  });
}
