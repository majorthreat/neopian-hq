// Header clock and the "daily reset in …" pill.

import { duration, formatDateKey, pad } from '../core/time.js';
import { $ } from '../dom.js';

export function renderClock(now) {
  $('nstclock').textContent = `${pad(now.h)}:${pad(now.m)}:${pad(now.s)} NST`;
  $('nstdate').textContent = formatDateKey(now.key, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  $('reset-pill').textContent = `Daily reset in ${duration(86400 - now.secs)}`;
}
