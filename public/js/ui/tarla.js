// Tarla's Treasures card: countdown, forecast list, forecast import.

import { TARLA_BLOCKS } from '../config.js';
import { forecastView, parseTarlaForecast, tarlaView } from '../core/tarla.js';
import { nstParts } from '../core/time.js';
import { $, el, toast } from '../dom.js';
import { save, state } from '../store.js';

function renderForecast(now) {
  const host = $('tarla-forecast');
  const version = `${now.key}|${state.tarlaForecastImported}|${state.tarlaForecast.length}`;
  if (host.dataset.version === version) return;
  host.dataset.version = version;

  const { rows, note } = forecastView(state.tarlaForecast, now.key);
  $('forecast-updated').textContent = note;
  if (!rows.length) {
    host.replaceChildren(
      el('p', { class: 'note', text: 'No forecast loaded. Use !tarla in r/Neopets, then paste the result here.' }),
    );
    return;
  }
  host.replaceChildren(
    ...rows.map((row) =>
      el(
        'div',
        { class: `forecast-row${row.today ? ' today' : ''}${row.missed ? ' missed' : ''}` },
        el('span', { class: 'f-date', text: row.label }),
        row.url
          ? el(
              'span',
              { class: 'f-prize' },
              el('a', { href: row.url, target: '_blank', rel: 'noopener noreferrer', text: row.prize }),
            )
          : el('span', { class: 'f-prize', text: row.prize || 'No Tarla' }),
      ),
    ),
  );
}

function renderBlocks(now, activeFrom) {
  const host = $('tarla-windows');
  const version = `${now.key}|${activeFrom}`;
  if (host.dataset.version === version) return;
  host.dataset.version = version;
  host.replaceChildren(
    ...TARLA_BLOCKS.map((block) =>
      el('span', { class: `tag${block.from === activeFrom ? ' tarla-active' : ''}`, text: block.label }),
    ),
  );
}

/** Called every second with the current NST reading. */
export function renderTarla(now = nstParts()) {
  const view = tarlaView({ now, status: state.tarlaStatus, forecast: state.tarlaForecast });
  $('tarla-title').textContent = view.title;
  $('tarla-description').textContent = view.description;
  $('tarla-count').textContent = view.count;
  $('tarla-pill').textContent = view.pill;
  $('tarla-box').classList.toggle('sleeping', view.highlight);
  if ($('tarla-status').value !== state.tarlaStatus) $('tarla-status').value = state.tarlaStatus;
  renderBlocks(now, view.activeFrom);
  renderForecast(now);
}

export function initTarla() {
  $('tarla-parse').addEventListener('click', () => {
    const rows = parseTarlaForecast($('tarla-import').value);
    if (!rows.length) {
      $('tarla-import-result').textContent =
        'Could not find dates and prizes. Copy the complete NeoBot message, including the dates.';
      return;
    }
    state.tarlaForecast = rows;
    state.tarlaForecastImported = new Date().toISOString();
    save();
    $('tarla-import-result').textContent = `Imported ${rows.length} dates.`;
    renderTarla();
    toast('Tarla forecast imported');
  });

  $('tarla-clear').addEventListener('click', () => {
    state.tarlaForecast = [];
    state.tarlaForecastImported = new Date().toISOString();
    save();
    renderTarla();
    toast('Forecast cleared');
  });

  $('tarla-status').addEventListener('change', (event) => {
    state.tarlaStatus = event.target.value;
    save();
    renderTarla();
  });
}
