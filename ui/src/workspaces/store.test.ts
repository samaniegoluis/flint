import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceSave, WorkspaceView } from '../api/types';

const opened: string[] = [];
const saved: WorkspaceSave[] = [];
let list: WorkspaceView[] = [];
vi.mock('../api/backend', () => ({
  on: () => () => {},
  api: {
    sessionOpen: (session: string) => { opened.push(session); return Promise.resolve(); },
    sessionClose: () => Promise.resolve(),
    sessionInput: () => Promise.resolve(),
    sessionResize: () => Promise.resolve(),
    sessionAnswer: () => Promise.resolve(),
    workspacesList: () => Promise.resolve(list),
    workspaceSave: (w: WorkspaceSave) => {
      saved.push(w);
      const v: WorkspaceView = { id: w.id || 'w-new', name: w.name, layout: w.layout, cols: w.cols, rows: w.rows, places: w.places.map((host) => ({ host, missing: '' })) };
      list = [...list.filter((x) => x.id !== v.id), v];
      return Promise.resolve(v);
    },
    workspaceRm: (id: string) => { list = list.filter((x) => x.id !== id); return Promise.resolve(); },
  },
}));

const { sessions } = await import('../sessions/store');
const { workspaces, railSplit, filterWorkspaces, workspaceHosts, shapeOfWorkspace } = await import('./store');
const { toThousandths, fromThousandths } = await import('../lib/tabShape');

const grid: WorkspaceView = {
  id: 'w1', name: 'Deploy', layout: 'grid', cols: [1400, 600], rows: [1000, 1000],
  places: [{ host: 'web', missing: '' }, { host: 'db', missing: '' }, { host: '', missing: '' }, { host: '', missing: 'web-old' }],
};

describe('the shape of a tab (milestone 74)', () => {
  beforeEach(() => { sessions.closeAll(); opened.length = 0; saved.length = 0; list = []; });

  it('reads layout, tracks and each pane host, an empty pane as an empty place', () => {
    sessions.open('web');
    sessions.split('right', 'db');
    sessions.split('down');
    const tab = sessions.tab(sessions.get().active)!;
    sessions.setTracks(tab.id, 'cols', [1.2, 0.8]);
    expect(sessions.shapeOf(tab.id)).toEqual({ layout: 'large', cols: [1.2, 0.8], rows: [1, 1], places: ['web', 'db', ''] });
  });

  it('has no shape for a remote desktop', () => {
    sessions.open('win', false, 'rdp');
    expect(sessions.shapeOf(sessions.get().active)).toBeNull();
  });

  it('keeps tracks as whole thousandths within the vault bounds', () => {
    expect(toThousandths([1, 1.7, 0.0001, 1e9, NaN])).toEqual([1000, 1700, 1, 100000, 1000]);
    expect(fromThousandths([1700, 1000])).toEqual([1.7, 1]);
  });
});

describe('opening a workspace', () => {
  beforeEach(() => { sessions.closeAll(); opened.length = 0; saved.length = 0; list = [grid]; });

  it('opens a tab in its layout and tracks, each host connecting, empty places empty', async () => {
    await workspaces.refresh();
    const tabId = workspaces.open('w1')!;
    const tab = sessions.tab(tabId)!;
    expect(tab.layout).toBe('grid');
    expect(tab.cols).toEqual([1.4, 0.6]);
    expect(tab.workspace).toBe('w1');
    expect(tab.broadcast).toEqual([]);
    const panes = tab.panes.map((id) => sessions.pane(id)!);
    expect(panes.map((p) => p.alias)).toEqual(['web', 'db', '', '']);
    expect(panes.map((p) => p.status)).toEqual(['connecting', 'connecting', 'empty', 'empty']);
    // A place whose host was removed says which (28c5); the others say nothing.
    expect(panes[3].missing).toBe('web-old');
    expect(panes[2].missing).toBe('');
    expect(opened).toHaveLength(2);
  });

  it('a second open switches to its tab', async () => {
    await workspaces.refresh();
    const first = workspaces.open('w1');
    sessions.open('other');
    expect(workspaces.open('w1')).toBe(first);
    expect(sessions.get().active).toBe(first);
    expect(sessions.get().tabs).toHaveLength(2);
  });

  it('falls back to the layout defaults when the tracks do not fit', () => {
    const id = sessions.openShape({ layout: 'cols', cols: [1], rows: [1], places: ['a', 'b'] })!;
    expect(sessions.tab(id)!.cols).toEqual([1, 1]);
  });

  it('a drag or a split never writes the workspace; Update workspace does', async () => {
    await workspaces.refresh();
    const tabId = workspaces.open('w1')!;
    sessions.setTracks(tabId, 'cols', [1, 1]);
    sessions.close(sessions.tab(tabId)!.panes[3]);
    expect(saved).toHaveLength(0);
    await workspaces.updateFromTab('w1', tabId);
    expect(saved).toEqual([{ id: 'w1', name: 'Deploy', layout: 'grid', cols: [1000, 1000], rows: [1000, 1000], places: ['web', 'db', ''] }]);
  });

  it('Save as workspace makes the tab stand for it; deleting it leaves a plain tab', async () => {
    list = [];
    sessions.open('web');
    const tabId = sessions.get().active!;
    const w = await workspaces.saveTab(tabId, 'Solo');
    expect(saved[0]).toMatchObject({ id: '', name: 'Solo', places: ['web'] });
    expect(sessions.tab(tabId)!.workspace).toBe(w.id);
    await workspaces.remove(w.id);
    expect(sessions.tab(tabId)!.workspace).toBe('');
    expect(sessions.get().tabs).toHaveLength(1);
  });
});

describe('the rail and More', () => {
  const ws = (name: string, hosts: string[]): WorkspaceView => ({ id: name, name, layout: 'cols', cols: [1000, 1000], rows: [1000], places: hosts.map((host) => ({ host, missing: '' })) });
  const seven = ['Billing', 'Clients', 'Deploy', 'Homelab', 'Incident', 'Legacy', 'Migrations'].map((n) => ws(n, [n.toLowerCase() + '-01']));

  it('shows five, then More with the rest', () => {
    const { rail, more } = railSplit(seven);
    expect(rail.map((w) => w.name)).toEqual(['Billing', 'Clients', 'Deploy', 'Homelab', 'Incident']);
    expect(more.map((w) => w.name)).toEqual(['Legacy', 'Migrations']);
  });

  it('filters by name or host, and lists hosts without empty places', () => {
    expect(filterWorkspaces(seven, 'homelab-0').map((w) => w.name)).toEqual(['Homelab']);
    expect(filterWorkspaces(seven, 'MIG').map((w) => w.name)).toEqual(['Migrations']);
    expect(workspaceHosts(grid)).toEqual(['web', 'db', 'web-old']);
    expect(shapeOfWorkspace(grid).places).toEqual(['web', 'db', '', '']);
  });
});
