// Daily checklist card.

import { progress } from '../core/dailies.js';
import { $, el, toast } from '../dom.js';
import { save, state } from '../store.js';

function taskRow(task) {
  const checked = Boolean(state.daily[task.id]);
  const box = el('input', {
    type: 'checkbox',
    id: `task-${task.id}`,
    checked,
    onchange: () => {
      state.daily[task.id] = box.checked;
      // Finishing the last task folds the card away; the toggle button reopens it.
      state.dailyCollapsed = progress(state).complete;
      save();
      renderDailies();
    },
  });
  return el(
    'div',
    { class: `task${checked ? ' done' : ''}${task.custom ? ' custom' : ''}` },
    box,
    el('label', { htmlFor: box.id, text: task.name }),
    task.url &&
      el('a', { href: task.url, text: '↗', title: `Open ${task.name}`, target: '_blank', rel: 'noopener noreferrer' }),
    task.custom &&
      el('button', {
        class: 'tinybtn',
        title: 'Remove custom daily',
        text: '×',
        onclick: () => {
          state.custom = state.custom.filter((c) => c.id !== task.id);
          delete state.daily[task.id];
          save();
          renderDailies();
        },
      }),
  );
}

export function renderDailies() {
  const { tasks, done, total, percent, complete } = progress(state);
  $('tasks').replaceChildren(...tasks.map(taskRow));
  $('progress-text').textContent = `${done} of ${total} done`;
  $('progressbar').style.width = `${percent}%`;

  const symbol = $('daily-check-symbol');
  symbol.textContent = complete ? '✓' : '○';
  symbol.classList.toggle('complete', complete);

  if (!complete) state.dailyCollapsed = false;
  const collapsed = complete && state.dailyCollapsed;
  $('daily-body').hidden = collapsed;
  $('daily-toggle').textContent = collapsed ? 'Expand ▾' : 'Collapse ▴';
  $('daily-toggle').setAttribute('aria-expanded', String(!collapsed));
  $('shore-unlocked').checked = state.shoreUnlocked;
}

/** `refreshAll` re-renders every card; clearing the day's ticks affects more than this one. */
export function initDailies(refreshAll) {
  $('daily-toggle').addEventListener('click', () => {
    state.dailyCollapsed = !state.dailyCollapsed;
    save();
    renderDailies();
  });

  const input = $('custom-task');
  const addTask = () => {
    const name = input.value.trim();
    if (!name) return;
    state.custom.push({ id: `c${Date.now()}`, name });
    input.value = '';
    save();
    renderDailies();
  };
  $('add-task').addEventListener('click', addTask);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') addTask();
  });

  $('shore-unlocked').addEventListener('change', (event) => {
    state.shoreUnlocked = event.target.checked;
    save();
    renderDailies();
    toast(state.shoreUnlocked ? 'Forgotten Shore added' : 'Forgotten Shore hidden until unlocked');
  });

  $('clear-tasks').addEventListener('click', () => {
    if (!confirm('Clear all checkmarks for today?')) return;
    state.daily = {};
    save();
    refreshAll();
    toast('Today’s checkmarks cleared');
  });
}
