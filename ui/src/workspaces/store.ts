// Workspaces in the page (milestone 74, design 28c): the vault's list, read again
// whenever the catalog is (a host renamed or removed changes what a place opens),
// and opening one: its tab when one is open, else a new tab in its layout with each
// place connecting. Saving reads the tab's shape; nothing here writes the vault on a
// drag or a split.

import { useSyncExternalStore } from 'react';
import { api } from '../api/backend';
import type { WorkspaceSave, WorkspaceView } from '../api/types';
import { fromThousandths, toThousandths, type TabShape } from '../lib/tabShape';
import { sessions } from '../sessions/store';

/** How many workspaces the rail shows before More (28c1b). */
export const RAIL_WORKSPACES = 5;

interface Snapshot {
  list: WorkspaceView[];
}

/** The shape a workspace opens in: fractions, and its places' hosts. */
export function shapeOfWorkspace(w: WorkspaceView): TabShape {
  return { layout: w.layout, cols: fromThousandths(w.cols), rows: fromThousandths(w.rows), places: w.places.map((p) => p.host) };
}

/** What Save as workspace or Update workspace sends for a tab's shape. */
export function saveRequest(id: string, name: string, shape: TabShape): WorkspaceSave {
  return { id, name, layout: shape.layout, cols: toThousandths(shape.cols), rows: toThousandths(shape.rows), places: [...shape.places] };
}

/** The hosts of a workspace for a line of text ("nas · pve-01"), empty places left out. */
export function workspaceHosts(w: WorkspaceView): string[] {
  return w.places.map((p) => p.host || p.missing).filter(Boolean);
}

/** The rail's first five, and the rest for More. */
export function railSplit(list: WorkspaceView[]): { rail: WorkspaceView[]; more: WorkspaceView[] } {
  return { rail: list.slice(0, RAIL_WORKSPACES), more: list.slice(RAIL_WORKSPACES) };
}

/** A filter of More's list: by name or by a host it holds. */
export function filterWorkspaces(list: WorkspaceView[], q: string): WorkspaceView[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return list;
  return list.filter((w) => w.name.toLowerCase().includes(needle) || workspaceHosts(w).some((h) => h.toLowerCase().includes(needle)));
}

class WorkspaceStore {
  private snap: Snapshot = { list: [] };
  private listeners = new Set<() => void>();
  private seq = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  get = () => this.snap;

  private set(list: WorkspaceView[]) {
    this.snap = { list };
    // A workspace gone from the vault (deleted here or on another machine) leaves its
    // tabs as plain tabs.
    sessions.forgetWorkspaces(new Set(list.map((w) => w.id)));
    for (const fn of this.listeners) fn();
  }

  byId(id: string): WorkspaceView | undefined {
    return this.snap.list.find((w) => w.id === id);
  }

  async refresh() {
    const n = ++this.seq;
    const list = await api.workspacesList();
    if (n === this.seq) this.set(list);
  }

  /** The vault locked or closed: nothing to show until it opens again. */
  clear() {
    this.seq++;
    this.snap = { list: [] };
    for (const fn of this.listeners) fn();
  }

  /** Switches to the workspace's tab, or opens one; returns the tab's id. */
  open(id: string): string | null {
    const w = this.byId(id);
    if (!w) return null;
    const open = sessions.tabOfWorkspace(id);
    if (open) { sessions.activate(open.id); return open.id; }
    return sessions.openShape(shapeOfWorkspace(w), id, w.places.map((p) => p.missing));
  }

  /** Save as workspace: the tab then stands for it. */
  async saveTab(tabId: string, name: string): Promise<WorkspaceView> {
    const shape = sessions.shapeOf(tabId);
    if (!shape) throw new Error('this tab cannot be saved as a workspace');
    const w = await api.workspaceSave(saveRequest('', name, shape));
    sessions.setTabWorkspace(tabId, w.id);
    await this.refresh();
    return w;
  }

  /** Update workspace: its shape becomes the tab's, its name stays. */
  async updateFromTab(id: string, tabId: string): Promise<WorkspaceView> {
    const w = this.byId(id);
    const shape = sessions.shapeOf(tabId);
    if (!w || !shape) throw new Error('nothing to update');
    const saved = await api.workspaceSave(saveRequest(id, w.name, shape));
    sessions.setTabWorkspace(tabId, id);
    await this.refresh();
    return saved;
  }

  /** New workspace, made from scratch (28c3). */
  async create(name: string, shape: TabShape): Promise<WorkspaceView> {
    const w = await api.workspaceSave(saveRequest('', name, shape));
    await this.refresh();
    return w;
  }

  async rename(id: string, name: string): Promise<WorkspaceView> {
    const w = await api.workspaceRename(id, name);
    await this.refresh();
    return w;
  }

  async remove(id: string) {
    await api.workspaceRm(id);
    await this.refresh();
  }
}

export const workspaces = new WorkspaceStore();

export function useWorkspaces(): Snapshot {
  return useSyncExternalStore(workspaces.subscribe, workspaces.get);
}
