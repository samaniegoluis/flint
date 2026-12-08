// Save copied files… (milestone 102, designs 30a1–30a4, 30b, 30e1): the RDP toolbar's
// button, also in full screen's connection bar, offered while the remote computer's
// clipboard holds files ("rdp:remote_files"). It asks the core for a folder here (the
// system's dialog), then the core saves into it; "rdp:save" reports the progress and
// the end, one toast per tab that turns into its end in place (lib/rdpSave). The chip
// beside the desktop's size says the tab shares Settings' folder (30e1).

import { api, errorText, on } from '../api/backend';
import type { RdpSave } from '../api/types';
import { saveToast, showLabel, type SaveRun } from '../lib/rdpSave';
import type { Os } from '../lib/keymap';
import type { ToastOptions } from '../lib/toasts';
import { Icon } from '../ui/Icon';
import { t } from '../i18n';
import type { Pane } from './store';
import { shortPath } from '../state/app';

/** The toast of a tab's save: replaced in place from start to end. */
export const saveKey = (session: string) => `rdp-save:${session}`;

interface Toasts {
  show: (o: ToastOptions) => number;
  hasKey: (key: string) => boolean;
}

/** The saves running, by the session they belong to. */
const runs = new Map<string, SaveRun & { hidden: boolean }>();

/**
 * Turns each "rdp:save" into its tab's toast, for as long as the page runs. A progress
 * toast closed by hand stays closed until the save ends; the end always shows.
 */
export function listenSaves(toasts: Toasts, os: Os, notifyError: (text: string) => void): () => void {
  return on<RdpSave>('rdp:save', (ev) => {
    const run = runs.get(ev.tab);
    if (!run) return;
    const key = saveKey(ev.tab);
    if (ev.status === '' && run.hidden) return;
    if (ev.status === '' && !toasts.hasKey(key)) { run.hidden = true; return; }
    if (ev.status !== '') runs.delete(ev.tab);
    showSave(toasts, os, ev.tab, run, ev, notifyError);
  });
}

function showSave(toasts: Toasts, os: Os, session: string, run: SaveRun, ev: RdpSave, notifyError: (text: string) => void) {
  const s = saveToast(run, ev);
  const actions = s.cancel
    ? [{ label: t('common.cancel'), keepOpen: true, run: () => { api.rdpSaveCancel(session).catch(() => {}); } }]
    : s.show
      ? [{ label: showLabel(os), run: () => { api.rdpShowFolder(run.dest).catch((e) => notifyError(errorText(e))); } }]
      : [];
  toasts.show({
    key: saveKey(session), text: s.text, kind: s.kind, duration: s.sticky ? 'sticky' : undefined,
    bar: s.bar, meta: s.meta, sub: s.sub, names: s.names, wide: true, closable: !s.cancel,
    announce: ev.status !== '', actions,
  });
}

/** Asks for the folder, then starts the save of what the remote copied. */
export async function startSave(toasts: Toasts, os: Os, pane: Pane, notifyError: (text: string) => void) {
  const session = pane.session;
  if (!session) return;
  try {
    const started = await api.rdpSaveFiles(session, t('rdp_save.dialog_title'));
    if (started.cancelled) return;
    const run = { alias: pane.alias, dest: started.dest, started, hidden: false };
    runs.set(session, run);
    showSave(toasts, os, session, run, {
      tab: session, files_done: 0, files_total: started.files, bytes_done: 0, bytes_total: started.bytes,
      failed: 0, status: '', failed_why: '', failed_names: [],
    }, notifyError);
  } catch (e) {
    notifyError(errorText(e));
  }
}

/** The toolbar's button (30a1, 30a2), collapsing to its icon first (30a4); `bar`: full screen's (30a3). */
export function SaveFilesButton({ pane, bar, onSave }: { pane: Pane; bar?: boolean; onSave: () => void }) {
  const has = pane.remoteFiles;
  const title = has ? t('rdp_save.button_title', { alias: pane.alias }) : t('rdp_save.copy_first');
  if (bar) {
    return (
      <button type="button" className={'btn btn-ghost btn-sm' + (has ? '' : ' is-disabled')} aria-disabled={!has} title={title}
        data-rdp-save data-fs-save onClick={() => { if (has) onSave(); }}>
        <Icon name="download" size="sm" />{t('rdp_save.button')}
      </button>
    );
  }
  return (
    <button type="button" className={'tbtn tb-save' + (has ? '' : ' is-disabled')} aria-disabled={!has} title={title}
      aria-label={has ? t('rdp_save.button') : `${t('rdp_save.button')} (${t('rdp_save.copy_first')})`}
      data-rdp-save onClick={() => { if (has) onSave(); }}>
      <Icon name="download" size="sm" /><span className="tb-l">{t('rdp_save.button')}</span>
    </button>
  );
}

/** The chip beside the desktop's size while the tab shares the folder (30e1). */
export function ShareChip({ folder }: { folder: string }) {
  const label = t('rdp_save.sharing', { folder: shortPath(folder), share: '\\\\tsclient\\Flint' });
  return (
    <span className="tb-share" role="img" aria-label={label} title={label} tabIndex={0} data-rdp-sharing>
      <Icon name="folder" size="sm" />
    </span>
  );
}
