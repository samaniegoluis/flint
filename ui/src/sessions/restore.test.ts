import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpenTabsView } from '../api/types';

const writes: { vault: string; v: OpenTabsView }[] = [];
let kept: OpenTabsView = { tabs: [], active: -1 };
let gets = 0;
vi.mock('../api/backend', () => ({
  on: () => () => {},
  api: {
    sessionOpen: () => Promise.resolve(),
    sessionClose: () => Promise.resolve(),
    sessionInput: () => Promise.resolve(),
    sessionResize: () => Promise.resolve(),
    rdpOpen: () => Promise.resolve(),
    rdpClose: () => Promise.resolve(),
    openTabsGet: () => { gets++; return Promise.resolve(kept); },
    openTabsSet: (vault: string, v: OpenTabsView) => { writes.push({ vault, v }); return Promise.resolve(v); },
  },
}));

const { sessions } = await import('./store');
const { openTabsOf, restorer, restoreTabs, RESTORE_SAVE_MS } = await import('./restore');

const settle = async () => { await vi.advanceTimersByTimeAsync(RESTORE_SAVE_MS + 50); };
const lastWrite = () => writes[writes.length - 1];

describe('restore open sessions (milestone 75)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessions.closeAll();
    restorer.reset();
    writes.length = 0;
    gets = 0;
    kept = { tabs: [], active: -1 };
  });
  afterEach(() => { vi.useRealTimers(); });

  it('reads a tab as its kind, layout, tracks in thousandths and hosts, an empty place as ""', () => {
    sessions.open('web');
    sessions.split('right');
    sessions.setLayout('grid');
    const v = openTabsOf(sessions.get());
    expect(v.tabs).toHaveLength(1);
    expect(v.tabs[0]).toMatchObject({ kind: 'ssh', layout: 'grid', cols: [1000, 1000], rows: [1000, 1000], places: ['web', '', '', ''] });
    expect(v.active).toBe(0);
  });

  it('never keeps broadcast', () => {
    sessions.open('web');
    sessions.split('right', 'db');
    const tab = sessions.tab(sessions.get().active)!;
    sessions.broadcastAll(tab.id);
    expect(JSON.stringify(openTabsOf(sessions.get()))).not.toContain('broadcast');
  });

  it('keeps a remote desktop as one place of its kind', () => {
    sessions.open('win', false, 'rdp');
    expect(openTabsOf(sessions.get()).tabs[0]).toMatchObject({ kind: 'rdp', places: ['win'] });
  });

  it('writes on an open, a split, a layout change and a close, debounced, once per change', async () => {
    const stop = restorer.enter('/v/a.flint', () => true);
    await settle();
    expect(writes).toHaveLength(0);
    sessions.open('web');
    sessions.open('db');
    await settle();
    expect(writes).toHaveLength(1);
    expect(lastWrite().vault).toBe('/v/a.flint');
    expect(lastWrite().v.tabs.map((t) => t.places)).toEqual([['web'], ['db']]);
    expect(lastWrite().v.active).toBe(1);
    sessions.split('down');
    await settle();
    expect(lastWrite().v.tabs[1]).toMatchObject({ layout: 'rows', places: ['db', ''] });
    sessions.setLayout('cols');
    await settle();
    expect(lastWrite().v.tabs[1].layout).toBe('cols');
    const n = writes.length;
    sessions.activate(sessions.get().tabs[1].id);
    await settle();
    expect(writes).toHaveLength(n);
    sessions.closeTab(sessions.get().tabs[0].id);
    await settle();
    expect(lastWrite().v.tabs.map((t) => t.places)).toEqual([['db', '']]);
    stop();
  });

  it('restores a vault once per run, then keeps writing; a lock and unlock does not restore again', async () => {
    kept = { tabs: [
      { kind: 'ssh', workspace: '', layout: 'grid', cols: [1200, 800], rows: [1000, 1000], places: ['web', 'db', '', 'web'] },
      { kind: 'rdp', workspace: '', layout: 'cols', cols: [1000], rows: [1000], places: ['win'] },
    ], active: 0 };
    let stop = restorer.enter('/v/a.flint', () => true);
    await settle();
    expect(gets).toBe(1);
    const snap = sessions.get();
    expect(snap.tabs).toHaveLength(2);
    expect(snap.active).toBe(snap.tabs[0].id);
    expect(snap.tabs[0]).toMatchObject({ layout: 'grid', cols: [1.2, 0.8], broadcast: [] });
    expect(snap.tabs[0].panes.map((id) => sessions.pane(id)!.status)).toEqual(['connecting', 'connecting', 'empty', 'connecting']);
    expect(sessions.pane(snap.tabs[1].panes[0])!.kind).toBe('rdp');
    // Restoring writes nothing by itself.
    expect(writes).toHaveLength(0);
    stop();
    stop = restorer.enter('/v/a.flint', () => true);
    await settle();
    expect(gets).toBe(1);
    expect(sessions.get().tabs).toHaveLength(2);
    sessions.closeTab(sessions.get().tabs[1].id);
    await settle();
    expect(lastWrite().v.tabs).toHaveLength(1);
    stop();
  });

  it('with Reopen tabs at start off restores nothing and keeps nothing', async () => {
    kept = { tabs: [{ kind: 'ssh', workspace: '', layout: 'cols', cols: [1000], rows: [1000], places: ['web'] }], active: 0 };
    const stop = restorer.enter('/v/a.flint', () => false);
    await settle();
    expect(gets).toBe(0);
    expect(sessions.get().tabs).toHaveLength(0);
    sessions.open('web');
    await settle();
    expect(lastWrite().v.tabs).toHaveLength(0);
    stop();
  });

  it('a tab left by another vault is never kept under the next one', async () => {
    let stop = restorer.enter('/v/a.flint', () => true);
    await settle();
    sessions.open('web');
    await settle();
    stop();
    stop = restorer.enter('/v/b.flint', () => true);
    await settle();
    sessions.open('nas');
    await settle();
    const b = writes.filter((w) => w.vault === '/v/b.flint');
    expect(b[b.length - 1].v.tabs.map((t) => t.places)).toEqual([['nas']]);
    stop();
  });

  it('a pending write goes out when the vault stops being followed', async () => {
    const stop = restorer.enter('/v/a.flint', () => true);
    await settle();
    sessions.open('web');
    stop();
    expect(lastWrite().v.tabs).toHaveLength(1);
  });

  it('a damaged or empty answer opens no tab', () => {
    restoreTabs({ tabs: [{ kind: 'ssh', workspace: '', layout: 'cols', cols: [], rows: [], places: [] }], active: 3 });
    expect(sessions.get().tabs).toHaveLength(0);
    expect(sessions.get().active).toBeNull();
  });
});
