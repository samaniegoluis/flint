// Recent hosts (milestone 93, design 13b): the hosts last connected in the open vault
// on this machine, the newest first. The core keeps them in ui-state.json as host ids
// and times (Principle 5); the page speaks aliases. A host counts once its session is
// up, not at the attempt, so a host that never answers does not lead the list. *No open
// sessions*, an empty pane's picker and the palette read this one list.

import { useSyncExternalStore } from 'react';
import { api } from '../api/backend';
import type { RecentHostView } from '../api/types';

/** How many *No open sessions* lists (design 13b draws four; six fit its column). */
export const RECENT_SHOWN = 6;

interface Snapshot {
  hosts: RecentHostView[];
}

class RecentHosts {
  private snap: Snapshot = { hosts: [] };
  private vault = '';
  private seq = 0;
  private listeners = new Set<() => void>();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  get = () => this.snap;

  private set(hosts: RecentHostView[]) {
    this.snap = { hosts };
    for (const fn of this.listeners) fn();
  }

  /** The aliases, the newest first. */
  aliases(): string[] {
    return this.snap.hosts.map((h) => h.alias);
  }

  /** The vault at `path` is open and unlocked: read its list (again after a rename). */
  async enter(path: string) {
    this.vault = path;
    const n = ++this.seq;
    try {
      const v = await api.recentHostsGet();
      if (n === this.seq && this.vault === path) this.set(v.hosts);
    } catch { /* a convenience: an empty list */ }
  }

  /** Locked, closed or switched: nothing until the next vault opens. */
  clear() {
    this.vault = '';
    this.seq++;
    this.set([]);
  }

  /** `alias` connected now: at the front at once, then as the core kept it. */
  touch(alias: string, now = Date.now()) {
    if (!alias) return;
    this.set([{ alias, at: now }, ...this.snap.hosts.filter((h) => h.alias !== alias)]);
    const path = this.vault;
    if (!path) return;
    const n = ++this.seq;
    api.recentHostsTouch(path, alias)
      .then((v) => { if (n === this.seq && this.vault === path) this.set(v.hosts); })
      .catch(() => {});
  }
}

export const recentHosts = new RecentHosts();

export function useRecentHosts(): Snapshot {
  return useSyncExternalStore(recentHosts.subscribe, recentHosts.get);
}

/**
 * The hosts a list offers in order with nothing typed: the recent ones still in the
 * vault, the newest first, then the rest by alias.
 */
export function byRecency<T extends { alias: string }>(hosts: T[], recent: string[]): T[] {
  const rank = new Map(recent.map((a, i) => [a, i]));
  return [...hosts].sort((a, b) => {
    const ra = rank.get(a.alias) ?? Infinity;
    const rb = rank.get(b.alias) ?? Infinity;
    return ra !== rb ? ra - rb : a.alias.localeCompare(b.alias);
  });
}

/**
 * What *No open sessions* lists (design 13b): the recent hosts still in the vault, the
 * newest first, at most `max`; with none yet, the first hosts by alias, as before
 * milestone 93, so a new machine still offers some.
 */
export function startHosts<T extends { alias: string }>(hosts: T[], recent: RecentHostView[], max = RECENT_SHOWN): { recent: boolean; rows: { host: T; at: number }[] } {
  const byAlias = new Map(hosts.map((h) => [h.alias, h]));
  const rows: { host: T; at: number }[] = [];
  for (const r of recent) {
    const h = byAlias.get(r.alias);
    if (h && rows.length < max) rows.push({ host: h, at: r.at });
  }
  if (rows.length > 0) return { recent: true, rows };
  return { recent: false, rows: [...hosts].sort((a, b) => a.alias.localeCompare(b.alias)).slice(0, max).map((host) => ({ host, at: 0 })) };
}
