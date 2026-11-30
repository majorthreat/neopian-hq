// The one place that reads and writes localStorage.

import { STORAGE_KEY } from './config.js';
import { normalizeState, stateFromBackup } from './core/state.js';
import { toast } from './dom.js';

function read() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

/**
 * The live application state. Modules mutate it directly and then call save().
 * Its shape is defined by normalizeState() in core/state.js.
 */
export const state = normalizeState(read());

/** Persist the state. Returns false (and tells the visitor) if the browser refuses. */
export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    toast('Could not save to browser storage');
    return false;
  }
}

/** The state as a pretty-printed JSON backup. */
export function exportJson() {
  return JSON.stringify(state, null, 2);
}

/** Validate backup text. Returns the cleaned state, or throws if it is not a backup. */
export function parseBackup(jsonText) {
  return stateFromBackup(JSON.parse(jsonText));
}

/** Replace all saved data. The caller reloads the page afterwards. */
export function replaceSaved(cleanState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanState));
}

/** Erase all saved data. The caller reloads the page afterwards. */
export function eraseSaved() {
  localStorage.removeItem(STORAGE_KEY);
}
