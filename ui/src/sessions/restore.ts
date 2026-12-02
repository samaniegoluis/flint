// Restore open sessions (milestone 75, D-178): the open vault's tabs are kept on this
// machine (ui-state.json, through the core, which stores host ids only) whenever a tab
// opens, closes, splits, changes layout or moves a divider, debounced; at a vault's
// first unlock after a start they come back, each place connecting as a workspace's
// does. A tab belongs to the vault that was open when it appeared, so the tabs a
// vault switch leaves behind are never kept under the next vault. Broadcast is not
// part of what is kept, and a restored tab starts with it off (Principle 22).

import { api } from '../api/backend';
import type { OpenTabsView, OpenTabView } from '../api/types';
import { fromThousandths, toThousandths } from '../lib/tabShape';
import { sessions, type Pane, type Tab } from './store';

/** How long the tabs must hold before they are written. */
export const RESTORE_SAVE_MS = 400;

interface Snap {
  tabs: Tab[];
  panes: Pane[];
  active: string | null;
}

/** The tabs `owned` keeps, as the core stores them: kind, layout, tracks and hosts. */
export function openTabsOf(snap: Snap, owned: (tabId: string) => boolean = () => true): OpenTabsView {
  const tabs: OpenTabView[] = [];
  let active = -1;
  for (const tab of snap.tabs) {
    if (!owned(tab.id)) continue;
    const panes = tab.panes.map((id) => snap.panes.find((p) => p.id === id)).filter((p): p is Pane => !!p);
    if (panes.length === 0) continue;
    if (tab.id === snap.active) active = tabs.length;
    const rdp = panes.find((p) => p.kind === 'rdp');
    if (rdp) {
      tabs.push({ kind: 'rdp', workspace: '', layout: 'cols', cols: [1000], rows: [1000], places: [rdp.alias] });
      continue;
    }
    tabs.push({
      kind: 'ssh', workspace: tab.workspace, layout: tab.layout, cols: toThousandths(tab.cols), rows: toThousandths(tab.rows),
      places: panes.map((p) => (p.status === 'empty' ? '' : p.alias)),
    });
  }
  return { tabs, active };
}

/** Opens the kept tabs after the ones already open, then the one that was active. */
export function restoreTabs(v: OpenTabsView): string[] {
  const ids: string[] = [];
  for (const t of v.tabs) {
    if (t.places.length === 0) continue;
    if (t.kind === 'rdp' && t.places[0]) {
      const pane = sessions.open(t.places[0], false, 'rdp');
      ids.push(sessions.pane(pane)?.tab ?? '');
      continue;
    }
    ids.push(sessions.openShape({ layout: t.layout, cols: fromThousandths(t.cols), rows: fromThousandths(t.rows), places: t.places }, t.workspace) ?? '');
  }
  const active = v.active >= 0 ? ids[v.active] : '';
  if (active) sessions.activate(active);
  return ids;
}

/**
 * Follows the session store for the vault that is open: restores its tabs once per
 * run, then keeps them. `enter` while a vault is open and unlocked; its return value
 * stops following (a lock, a close), writing what was pending.
 */
class Restorer {
  private restored = new Set<string>();
  private owner = new Map<string, string>();

  enter(path: string, reopen: () => boolean): () => void {
    let ready = false;
    let last = '';
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const own = () => {
      for (const t of sessions.get().tabs) if (!this.owner.has(t.id)) this.owner.set(t.id, path);
      const live = new Set(sessions.get().tabs.map((t) => t.id));
      for (const id of this.owner.keys()) if (!live.has(id)) this.owner.delete(id);
    };
    const view = () => openTabsOf(sessions.get(), (id) => this.owner.get(id) === path);
    const write = () => {
      clearTimeout(timer);
      timer = undefined;
      const v = view();
      const sig = JSON.stringify(v);
      if (sig === last) return;
      last = sig;
      // Restore is a convenience: a failed write is not worth an error toast.
      api.openTabsSet(path, reopen() ? v : { tabs: [], active: -1 }).catch(() => {});
    };
    const changed = () => {
      own();
      if (!ready || stopped) return;
      clearTimeout(timer);
      timer = setTimeout(write, RESTORE_SAVE_MS);
    };
    const off = sessions.subscribe(changed);
    own();
    const begin = () => { if (!stopped) { last = JSON.stringify(view()); ready = true; } };
    if (this.restored.has(path)) begin();
    else {
      this.restored.add(path);
      if (!reopen()) begin();
      else {
        api.openTabsGet()
          .then((v) => { if (!stopped) { restoreTabs(v); own(); } })
          .catch(() => {})
          .finally(begin);
      }
    }
    return () => {
      if (timer !== undefined && ready) write();
      stopped = true;
      off();
    };
  }

  /** For the tests: a fresh run. */
  reset() {
    this.restored.clear();
    this.owner.clear();
  }
}

export const restorer = new Restorer();
