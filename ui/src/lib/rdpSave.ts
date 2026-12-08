// Save copied files… (milestone 102, designs 30b1–30b3): what the save's toast says
// while it runs and how it ends. No React here, so every end is tested. The progress
// toast turns, in place, into one end state: a clean save is ok and leaves after 6 s;
// anything short of every file stays until dismissed and keeps Show in Finder, so you
// can see what did arrive. What was saved is never removed.

import type { RdpSave, RdpSaveStarted } from '../api/types';
import { humanSize } from '../files/paths';
import { t } from '../i18n';
import type { Os } from './keymap';
import type { ToastKind } from './toasts';

/** A save as it started: whose files, and where they go. */
export interface SaveRun {
  alias: string;
  dest: string;
  started: RdpSaveStarted;
}

/** The toast for a save's event: its text and extras, and its buttons. */
export interface SaveToast {
  text: string;
  kind: ToastKind;
  sticky: boolean;
  bar?: number;
  meta?: string[];
  sub?: string;
  names?: string[];
  /** Cancel (while it runs) or Show in Finder (once it ended). */
  cancel: boolean;
  show: boolean;
}

/** The folder's own name, as the toast shows it: "Invoices" for /Users/me/Invoices. */
export function folderName(dest: string): string {
  const p = dest.replace(/[\\/]+$/, '');
  const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
  const name = i >= 0 ? p.slice(i + 1) : p;
  return name || dest;
}

/** Show in Finder, Show in Explorer, Show in Files. */
export function showLabel(os: Os): string {
  return t(os === 'mac' ? 'rdp_save.show.mac' : os === 'windows' ? 'rdp_save.show.windows' : 'rdp_save.show.linux');
}

/** Why the first file could not be written, for the toast's second line. */
function whyText(why: string): string {
  if (why === 'space') return t('rdp_save.why.space');
  if (why === 'remote') return t('rdp_save.why.remote');
  if (why === 'write') return t('rdp_save.why.write');
  return '';
}

/** "4 of 12 files saved." */
function savedOf(ev: RdpSave): string {
  return t('rdp_save.saved_of', { count: ev.files_total, d: ev.files_done, n: ev.files_total });
}

/** The toast for `ev`, the save's progress (status '') or its end. */
export function saveToast(run: SaveRun, ev: RdpSave): SaveToast {
  const folder = folderName(run.dest);
  if (ev.status === '') {
    const total = ev.bytes_total > 0 ? ev.bytes_total : 0;
    const bar = total > 0 ? (ev.bytes_done / total) * 100 : ev.files_total > 0 ? (ev.files_done / ev.files_total) * 100 : 0;
    return {
      text: t('rdp_save.saving', { count: ev.files_total, n: ev.files_total, alias: run.alias }),
      kind: 'info', sticky: true, bar,
      meta: [
        total > 0 ? t('rdp_save.bytes_of', { a: humanSize(ev.bytes_done), b: humanSize(total) }) : humanSize(ev.bytes_done),
        t('rdp_save.files_of', { count: ev.files_total, d: ev.files_done, n: ev.files_total }),
      ],
      cancel: true, show: false,
    };
  }
  const leftOut = run.started.left_out;
  const end = { cancel: false, show: true };
  if (ev.status === 'cancelled') {
    return {
      text: ev.files_done > 0 ? t('rdp_save.cancelled', { count: ev.files_done, n: ev.files_done, folder }) : t('rdp_save.cancelled_none'),
      kind: 'info', sticky: true, ...end,
    };
  }
  if (ev.status === 'changed') return { text: `${t('rdp_save.changed')} ${savedOf(ev)}`, kind: 'error', sticky: true, ...end };
  if (ev.status === 'timeout') return { text: `${t('rdp_save.timeout', { alias: run.alias })} ${savedOf(ev)}`, kind: 'error', sticky: true, ...end };
  if (ev.status === 'closed') return { text: `${t('rdp_save.closed', { alias: run.alias })} ${savedOf(ev)}`, kind: 'error', sticky: true, ...end };
  // Done: every file the plan held was asked for.
  const saved = t('rdp_save.saved', { count: ev.files_done, n: ev.files_done, folder });
  if (ev.failed === 0 && leftOut === 0) return { text: saved, kind: 'ok', sticky: false, ...end };
  const parts = [saved];
  if (ev.failed > 0) parts.push(t('rdp_save.not_written', { count: ev.failed, n: ev.failed }));
  if (leftOut > 0) parts.push(t('rdp_save.left_out', { count: leftOut, n: leftOut }));
  // The names of what failed come first; what was left out only when nothing failed.
  const failedFirst = ev.failed > 0;
  return {
    text: parts.join(' · '),
    kind: 'error', sticky: true,
    sub: failedFirst ? whyText(ev.failed_why) : '',
    names: failedFirst ? ev.failed_names : run.started.left_out_names,
    ...end,
  };
}
