import { SNOW_WINDOWS } from '../config.js';

/**
 * Where the Snowager is in his schedule for an NST reading from `nstParts()`.
 * `windowId` identifies the current sleeping window and is null while he is awake,
 * so a visit can only ever be recorded against a real window.
 */
export function snowStatus(now) {
  const current = SNOW_WINDOWS.find((w) => w.hour === now.h);
  const sleeping = Boolean(current);
  let remaining;
  if (sleeping) {
    remaining = (now.h + 1) * 3600 - now.secs;
  } else {
    const next = SNOW_WINDOWS.find((w) => w.hour * 3600 > now.secs);
    const nextStart = next ? next.hour * 3600 : SNOW_WINDOWS[0].hour * 3600 + 86400;
    remaining = nextStart - now.secs;
  }
  return {
    sleeping,
    remaining,
    windowId: sleeping ? `${now.key}-${now.h}` : null,
    windows: SNOW_WINDOWS.map((w) => ({
      label: w.label,
      state: w.hour === now.h ? 'current' : now.h < w.hour ? 'upcoming' : 'passed',
    })),
  };
}
