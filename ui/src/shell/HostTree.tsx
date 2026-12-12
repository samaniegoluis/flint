// The Hosts sidebar: the vault button, a filter and the host tree. The tree uses a
// roving tabindex (one Tab stop, arrow keys inside): ↑↓ move, ←→ collapse or expand,
// ↵ connects (or switches to the host's open tab), ⌘↵ opens a new tab, ⌘I edits and
// ⌫ deletes after a confirmation.

import { useEffect, useMemo, useRef, useState } from 'react';
import { shortPath, useApp, vaultInitial, vaultMarkClass } from '../state/app';
import { buildTree, type TreeRow } from '../lib/tree';
import { colorStyle } from '../lib/colors';
import { HostTypeIcon, Icon } from '../ui/Icon';
import { Kbd } from '../ui/Kbd';
import { ContextMenu, type MenuItem } from '../ui/ContextMenu';
import { useSessions } from '../sessions/store';
import { chordLabel } from '../lib/keymap';
import { TunnelMark } from '../tunnels/TunnelsMenu';
import { plainText } from '../ui/plainText';
import { t } from '../i18n';
import { tr } from '../i18n/react';
import { rowTip } from '../ui/rowTip';

export interface TreeHandlers {
  connect: (alias: string, newTab: boolean) => void;
  editHost: (alias: string) => void;
  newHost: (group: string) => void;
  deleteHost: (alias: string) => void;
  newGroup: (parent: string) => void;
  renameGroup: (path: string) => void;
  deleteGroup: (path: string) => void;
  openSwitcher: () => void;
  select: (alias: string | null) => void;
}

// `collapsed` holds group paths and is owned by the shell, which remembers it per
// vault on this machine (D-030).
export function HostTree({ selected, filterRef, collapsed, setCollapsed, resizer, h }: {
  selected: string | null; filterRef: React.RefObject<HTMLInputElement>;
  collapsed: Set<string>; setCollapsed: (next: Set<string>) => void; resizer: React.ReactNode; h: TreeHandlers;
}) {
  const { vault, catalog, os } = useApp();
  const { panes: tabs } = useSessions();
  const [filter, setFilter] = useState('');
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const treeRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => buildTree(catalog.groups, catalog.hosts, collapsed, filter), [catalog, collapsed, filter]);
  const openCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tabs) if (t.status !== 'ended') m.set(t.alias, (m.get(t.alias) ?? 0) + 1);
    return m;
  }, [tabs]);

  const current = rows.find((r) => r.key === focusKey) ?? rows.find((r) => r.kind === 'host' && r.alias === selected) ?? rows[0];
  const idx = current ? rows.indexOf(current) : -1;

  useEffect(() => {
    if (focusKey && treeRef.current?.contains(document.activeElement)) {
      treeRef.current.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
    }
  }, [focusKey, rows]);

  const toggle = (path: string, open?: boolean) => {
    const next = new Set(collapsed);
    const isOpen = !next.has(path);
    if (open === undefined ? isOpen : !open) next.add(path);
    else next.delete(path);
    setCollapsed(next);
  };

  const move = (to: number) => {
    const r = rows[Math.max(0, Math.min(rows.length - 1, to))];
    if (!r) return;
    setFocusKey(r.key);
    if (r.kind === 'host') h.select(r.alias);
  };

  const parentGroup = (r: TreeRow) => (r.kind === 'group' ? r.path.split('/').slice(0, -1).join('/') : r.host.group);

  const onKey = (e: React.KeyboardEvent) => {
    if (!current) return;
    const mod = os === 'mac' ? e.metaKey : e.ctrlKey && e.shiftKey;
    if (e.key === 'ArrowDown') { e.preventDefault(); move(idx + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(idx - 1); }
    else if (e.key === 'Home') { e.preventDefault(); move(0); }
    else if (e.key === 'End') { e.preventDefault(); move(rows.length - 1); }
    else if (e.key === 'ArrowRight' && current.kind === 'group') {
      e.preventDefault();
      if (!current.expanded) toggle(current.path, true); else move(idx + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (current.kind === 'group' && current.expanded) toggle(current.path, false);
      else {
        const parent = parentGroup(current);
        const pr = rows.find((r) => r.kind === 'group' && r.path === parent);
        if (pr) move(rows.indexOf(pr));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (current.kind === 'host') h.connect(current.alias, mod);
      else toggle(current.path);
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && !filter) {
      e.preventDefault();
      if (current.kind === 'host') h.deleteHost(current.alias); else h.deleteGroup(current.path);
    }
  };

  const hostMenu = (alias: string, e: React.MouseEvent) => {
    e.preventDefault();
    h.select(alias);
    const host = catalog.hosts.find((x) => x.alias === alias);
    // An RDP host has one session per tab, and no files, tunnels or panes (design 21d1).
    if (host?.type === 'rdp') {
      const addr = host.port === 3389 ? host.hostname : `${host.hostname}:${host.port}`;
      setMenu({ x: e.clientX, y: e.clientY, items: [
        { label: t('common.connect'), icon: 'rdp', run: () => h.connect(alias, false) },
        { label: t('host_tree.edit_host'), icon: 'edit', hint: chordLabel('editHost', os), run: () => h.editHost(alias) },
        { label: t('host_tree.copy_address'), icon: 'clip', run: () => { navigator.clipboard?.writeText(addr).catch(() => {}); } },
        { label: t('host_tree.delete_host'), icon: 'trash', danger: true, sep: true, run: () => h.deleteHost(alias) },
      ] });
      return;
    }
    setMenu({ x: e.clientX, y: e.clientY, items: [
      { label: t('common.connect'), icon: 'term', run: () => h.connect(alias, false) },
      { label: t('host_tree.connect_in_new_tab'), icon: 'plus', run: () => h.connect(alias, true) },
      { label: t('host_tree.edit_host_2'), icon: 'edit', hint: chordLabel('editHost', os), run: () => h.editHost(alias) },
      { label: t('host_tree.delete_host'), icon: 'trash', danger: true, run: () => h.deleteHost(alias) },
    ] });
  };

  const groupMenu = (path: string, e: React.MouseEvent) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, items: [
      { label: t('host_tree.new_host_here'), icon: 'plus', run: () => h.newHost(path) },
      { label: t('host_tree.new_subgroup'), icon: 'folder', run: () => h.newGroup(path) },
      { label: t('host_tree.rename_group'), icon: 'edit', run: () => h.renameGroup(path) },
      { label: t('host_tree.delete_group'), icon: 'trash', danger: true, run: () => h.deleteGroup(path) },
    ] });
  };

  const pad = (depth: number) => ({ paddingLeft: 8 + depth * 20 });
  const allCollapsed = catalog.groups.length > 0 && catalog.groups.every((g) => collapsed.has(g.path));

  return (
    <aside className="sidebar" data-for="hosts" aria-label={t('host_tree.hosts')} style={{ display: 'flex' }}>
      <button className="vault-btn" aria-label={t('host_tree.switch_vault_name_chordlabel', { name: vault?.name, chordLabel: chordLabel('switchVault', os) })} onClick={h.openSwitcher}>
        <span className={'vault-mark ' + vaultMarkClass(vault?.path ?? '')}>{vaultInitial(vault?.name ?? '')}</span>
        <span className="col grow" style={{ gap: 1, minWidth: 0 }}>
          <span className="vault-name trunc">{vault?.name}</span>
          <span className="vault-path trunc">{shortPath(vault?.path ?? '')}</span>
        </span>
        <Icon name="updown" size="sm" className="faint" />
      </button>
      <label className="search side-search">
        <Icon name="search" size="sm" />
        <input {...plainText} ref={filterRef} aria-label={t('host_tree.filter_hosts')} placeholder={t('host_tree.filter_hosts')} value={filter} onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { setFilter(''); (e.target as HTMLInputElement).blur(); }
            if (e.key === 'ArrowDown') { e.preventDefault(); move(0); treeRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(); }
            if (e.key === 'Enter') {
              const first = rows.find((r) => r.kind === 'host');
              if (first && first.kind === 'host') h.connect(first.alias, false);
            }
          }} />
        <Kbd action="gotoHost" />
      </label>
      <div className="side-head">
        <span className="label">{t('host_tree.hosts')}{' '}<span className="count-all">· {catalog.hosts.length}</span></span>
        {catalog.groups.length > 0 && (allCollapsed
          ? <button className="icon-btn" aria-label={t('host_tree.expand_all_groups')} title={t('host_tree.expand_all')} onClick={() => setCollapsed(new Set())}><Icon name="chev" size="sm" /></button>
          : <button className="icon-btn" aria-label={t('host_tree.collapse_all_groups')} title={t('host_tree.collapse_all')} onClick={() => setCollapsed(new Set(catalog.groups.map((g) => g.path)))}><Icon name="chev-r" size="sm" /></button>)}
        <button className="icon-btn" aria-label={t('host_tree.new_group')} title={t('host_tree.new_group')} onClick={() => h.newGroup('')}><Icon name="folder" size="sm" /></button>
        <button className="icon-btn" aria-label={t('host_tree.new_host_chordlabel', { chordLabel: chordLabel('newHost', os) })} title={t('host_tree.new_host')} onClick={() => h.newHost('')}><Icon name="plus" size="sm" /></button>
      </div>
      {catalog.hosts.length === 0 && catalog.groups.length === 0 ? (
        <div className="tree-empty" style={{ display: 'flex' }}>
          <span>{t('host_tree.this_vault_has_no_hosts')}</span>
          <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => h.newHost('')}>{tr('host_tree.iconnew_hostkbd', { icon: <Icon name="plus" size="sm" />, kbd: <Kbd action="newHost" inline /> })}</button>
        </div>
      ) : (
        <div ref={treeRef} className="tree scroll" role="tree" aria-label={t('host_tree.hosts_in_name', { name: vault?.name })} onKeyDown={onKey}>
          {rows.length === 0 && <span className="faint" style={{ padding: 'var(--sp-3)', fontSize: 'var(--fs-sm)' }}>{tr('host_tree.no_host_matches_filter', { filter })}</span>}
          {rows.map((r) => {
            const tab = r === current ? 0 : -1;
            if (r.kind === 'group') {
              return (
                <button key={r.key} data-key={r.key} className="ti" role="treeitem" aria-expanded={r.expanded} aria-level={r.depth + 1} tabIndex={tab} style={pad(r.depth)}
                  onClick={() => { setFocusKey(r.key); toggle(r.path); }} onContextMenu={(e) => groupMenu(r.path, e)}>
                  <Icon name="chev" className="chev" />
                  <span className="grow trunc">{r.name}</span><span className="count">{r.count}</span>
                </button>
              );
            }
            const c = colorStyle(r.host.color);
            const n = openCount.get(r.alias) ?? 0;
            return (
              <button key={r.key} data-key={r.key} className={'ti' + (r.alias === selected ? ' sel' : '')} role="treeitem" aria-selected={r.alias === selected}
                aria-level={r.depth + 1} tabIndex={tab} style={pad(r.depth)}
                {...rowTip([r.host.label, r.host.hostname].filter(Boolean).join(' · '))} aria-description={[r.host.label, r.host.hostname].filter(Boolean).join(' · ') || undefined}
                onClick={() => { setFocusKey(r.key); h.select(r.alias); }}
                onDoubleClick={() => h.connect(r.alias, false)}
                onContextMenu={(e) => hostMenu(r.alias, e)}>
                <span className={'hmark ' + c.className} style={c.style} />
                <HostTypeIcon type={r.host.type} />
                <span className="host-name grow trunc">{r.alias}</span>
                <TunnelMark host={r.alias} />
                {n > 0 && <span className="sess" aria-label={t('host_tree.n_open_sessions', { count: n })}><Icon name="term" />{n}</span>}
              </button>
            );
          })}
        </div>
      )}
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {resizer}
    </aside>
  );
}
