// "Your dashboard" card: export, import and reset of saved data.

import { $, toast } from '../dom.js';
import { eraseSaved, exportJson, parseBackup, replaceSaved } from '../store.js';

export function initSettings() {
  $('export-data').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'neopian-hq-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  $('import-data').addEventListener('click', () => $('backupfile').click());

  $('backupfile').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    let backup;
    try {
      backup = parseBackup(await file.text());
    } catch {
      toast('Invalid backup file');
      return;
    }
    if (!confirm('Replace current dashboard data with this backup?')) return;
    try {
      replaceSaved(backup);
    } catch {
      toast('Could not save to browser storage');
      return;
    }
    location.reload();
  });

  $('reset-data').addEventListener('click', () => {
    if (!confirm('Erase all saved dashboard data in this browser?')) return;
    eraseSaved();
    location.reload();
  });
}
