import { SHORE_TASK_NAME, STANDARD_DAILIES } from '../config.js';

/** Today's checklist: built-in dailies (ids `s0`, `s1`, …) followed by custom ones (`c…`). */
export function taskList(state) {
  const standard = STANDARD_DAILIES
    .map(([name, url], i) => ({ id: `s${i}`, name, url, custom: false }))
    .filter((task) => task.name !== SHORE_TASK_NAME || state.shoreUnlocked);
  const custom = state.custom.map((task) => ({ id: task.id, name: task.name, url: '', custom: true }));
  return [...standard, ...custom];
}

/** Counts for the progress bar. `complete` is false for an empty list. */
export function progress(state) {
  const tasks = taskList(state);
  const done = tasks.filter((task) => state.daily[task.id]).length;
  return {
    tasks,
    done,
    total: tasks.length,
    percent: tasks.length ? (done / tasks.length) * 100 : 0,
    complete: tasks.length > 0 && done === tasks.length,
  };
}
