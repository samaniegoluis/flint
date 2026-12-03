import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecentHostsView } from '../api/types';

const handlers = new Map<string, (ev: unknown) => void>();
const touched: { vault: string; alias: string }[] = [];
let kept: RecentHostsView = { hosts: [] };
vi.mock('../api/backend', () => ({
  on: (name: string, fn: (ev: unknown) => void) => { handlers.set(name, fn); return () => {}; },
  api: {
    sessionOpen: () => Promise.resolve(),
    sessionClose: () => Promise.resolve(),
    sessionResize: () => Promise.resolve(),
    rdpOpen: () => Promise.resolve(),
    rdpClose: () => Promise.resolve(),
    recentHostsGet: () => Promise.resolve(kept),
    recentHostsTouch: (vault: string, alias: string) => {
      touched.push({ vault, alias });
      kept = { hosts: [{ alias, at: 5 }, ...kept.hosts.filter((h) => h.alias !== alias)] };
      return Promise.resolve(kept);
    },
  },
}));

const { sessions } = await import('./store');
const { byRecency, recentHosts, startHosts, RECENT_SHOWN } = await import('./recent');
sessions.start();

const host = (alias: string) => ({ alias });

describe('recent hosts (milestone 93)', () => {
  beforeEach(() => {
    sessions.closeAll();
    recentHosts.clear();
    touched.length = 0;
    kept = { hosts: [] };
  });

  it('reads the vault\'s list, and a host goes to the front once its session is up', async () => {
    kept = { hosts: [{ alias: 'db', at: 2 }, { alias: 'web', at: 1 }] };
    await recentHosts.enter('/v/work.flint');
    expect(recentHosts.aliases()).toEqual(['db', 'web']);
    const pane = sessions.open('web');
    // Not at the attempt: a host that never answers does not lead the list.
    expect(recentHosts.aliases()).toEqual(['db', 'web']);
    handlers.get('session:state')!({ session: sessions.pane(pane)!.session, state: 'ready' });
    expect(recentHosts.aliases()).toEqual(['web', 'db']);
    await Promise.resolve();
    expect(touched).toEqual([{ vault: '/v/work.flint', alias: 'web' }]);
  });

  it('a remote desktop counts once it is up', async () => {
    await recentHosts.enter('/v/work.flint');
    const pane = sessions.open('win', false, 'rdp');
    sessions.desktopArea(pane, 800, 600);
    handlers.get('rdp:ready')!({ tab: sessions.pane(pane)!.session, width: 800, height: 600, frame_port: 1, frame_token: 't', graphics: 'gfx', rtt_ms: 1 });
    expect(recentHosts.aliases()).toEqual(['win']);
  });

  it('a closed vault has none, and a late answer for it is dropped', async () => {
    await recentHosts.enter('/v/work.flint');
    recentHosts.touch('web');
    recentHosts.clear();
    await Promise.resolve();
    await Promise.resolve();
    expect(recentHosts.aliases()).toEqual([]);
    // With no vault the page keeps it for itself and tells the core nothing.
    touched.length = 0;
    recentHosts.touch('db');
    expect(touched).toEqual([]);
  });

  it('No open sessions lists the recent hosts still in the vault, newest first, capped', () => {
    const hosts = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(host);
    const recent = ['g', 'gone', 'b', 'a', 'c', 'd', 'e', 'f', 'h'].map((alias, i) => ({ alias, at: 100 - i }));
    const s = startHosts(hosts, recent);
    expect(s.recent).toBe(true);
    expect(s.rows.map((r) => r.host.alias)).toEqual(['g', 'b', 'a', 'c', 'd', 'e']);
    expect(s.rows).toHaveLength(RECENT_SHOWN);
    expect(s.rows[0].at).toBe(100);
  });

  it('with no recent host yet, the first hosts by alias', () => {
    const s = startHosts(['web', 'api', 'db'].map(host), [{ alias: 'gone', at: 1 }]);
    expect(s.recent).toBe(false);
    expect(s.rows.map((r) => r.host.alias)).toEqual(['api', 'db', 'web']);
  });

  it('orders a list recent first, then by alias', () => {
    expect(byRecency(['web', 'api', 'db', 'nas'].map(host), ['nas', 'web']).map((h) => h.alias)).toEqual(['nas', 'web', 'api', 'db']);
  });
});
