// Workspaces in the rail (milestone 74, design 28c1, 28c1b, 28c4): above Keys, each with
// its layout's picture, an ember edge when its tab is open; the first five, then More
// with all of them, a filter and New workspace…. A click opens one (or switches to its
// tab); a right click, or the context-menu key, shows Open, Update from this tab,
// Rename and Delete…, which asks first.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/app';
import { LayoutIcon } from '../sessions/SplitMenu';
import { sessions, useSessions } from '../sessions/store';
import { Icon } from '../ui/Icon';
import { plainText } from '../ui/plainText';
import type { TextAsk } from '../ui/Dialogs';
import type { WorkspaceView } from '../api/types';
import { filterWorkspaces, railSplit, useWorkspaces, workspaceHosts, workspaces } from './store';
import { t } from '../i18n';
import { tr } from '../i18n/react';

type Pop =
  | { kind: 'menu'; id: string; top: number }
  | { kind: 'delete'; id: string; top: number }
  | { kind: 'more'; top: number };

export function WorkspaceRail({ onOpened, onNew, onAsk }: {
  /** A workspace opened: the sessions area comes to the front. */
  onOpened: () => void;
  onNew: () => void;
  onAsk: (a: TextAsk) => void;
}) {
  const { list } = useWorkspaces();
  const { tabs, active } = useSessions();
  const { fail } = useApp();
  const [pop, setPop] = useState<Pop | null>(null);
  const { rail, more } = railSplit(list);
  const openIds = new Set(tabs.map((x) => x.workspace).filter(Boolean));

  const open = (id: string) => {
    setPop(null);
    if (workspaces.open(id)) onOpened();
  };
  // Where a popover sits: beside the rail, level with the button it came from.
  const topOf = (el: HTMLElement) => Math.max(8, el.getBoundingClientRect().top - 8);

  if (list.length === 0) return null;
  return (
    <>
      <span className="rail-sep rail-ws-sep" role="separator" />
      {rail.map((w) => (
        <button key={w.id} className={'rail-btn rail-ws' + (openIds.has(w.id) ? ' is-open' : '') + (pop && pop.kind !== 'more' && pop.id === w.id ? ' is-menu' : '')}
          data-workspace={w.name} title={t('workspaces.rail_title', { name: w.name })}
          onClick={() => open(w.id)}
          onContextMenu={(e) => { e.preventDefault(); setPop({ kind: 'menu', id: w.id, top: topOf(e.currentTarget) }); }}
          onKeyDown={(e) => { if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); setPop({ kind: 'menu', id: w.id, top: topOf(e.currentTarget) }); } }}>
          <LayoutIcon layout={w.layout} className="rail-ws-ic" />
          <span className="rail-ws-name">{w.name}</span>
          {openIds.has(w.id) && <span className="rail-ws-open" aria-label={t('workspaces.open_mark')} />}
        </button>
      ))}
      {more.length > 0 && (
        <button className={'rail-btn rail-ws-more' + (pop?.kind === 'more' ? ' is-menu' : '')} data-workspaces-more title={t('workspaces.all_workspaces')}
          onClick={(e) => setPop(pop?.kind === 'more' ? null : { kind: 'more', top: topOf(e.currentTarget) })}>
          <Icon name="more" />{t('workspaces.more')}<span className="rail-badge rail-ws-count">{more.length}</span>
        </button>
      )}
      {pop?.kind === 'more' && (
        <MorePopover top={pop.top} list={list} railCount={rail.length} openIds={openIds} onOpen={open}
          onNew={() => { setPop(null); onNew(); }} onClose={() => setPop(null)} />
      )}
      {pop?.kind === 'menu' && workspaces.byId(pop.id) && (
        <WorkspaceMenu w={workspaces.byId(pop.id)!} top={pop.top} canUpdate={!!sessions.shapeOf(active)}
          onClose={() => setPop(null)} onOpen={() => open(pop.id)}
          onUpdate={() => { setPop(null); if (active) workspaces.updateFromTab(pop.id, active).catch(fail); }}
          onRename={() => {
            const w = workspaces.byId(pop.id)!;
            setPop(null);
            onAsk({ title: t('workspaces.rename_title', { name: w.name }), label: t('workspaces.name'), value: w.name, action: t('workspaces.rename'),
              run: async (v) => { await workspaces.rename(w.id, v); } });
          }}
          onDelete={() => setPop({ kind: 'delete', id: pop.id, top: pop.top })} />
      )}
      {pop?.kind === 'delete' && workspaces.byId(pop.id) && (
        <DeleteConfirm w={workspaces.byId(pop.id)!} top={pop.top} onClose={() => setPop(null)}
          onDelete={() => { const id = pop.id; setPop(null); workspaces.remove(id).catch(fail); }} />
      )}
    </>
  );
}

// Closes a popover on a click outside it or Esc.
function useOutside(ref: React.RefObject<HTMLElement>, onClose: () => void) {
  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [ref, onClose]);
}

function popStyle(top: number, width: number): React.CSSProperties {
  return { position: 'fixed', left: 'calc(var(--rail-w) + 6px)', top: Math.min(top, window.innerHeight - 320), width, zIndex: 30 };
}

// More's list never runs past the window: it starts where it fits and scrolls inside.
function moreStyle(top: number): React.CSSProperties {
  const base = popStyle(Math.max(8, top - 120), 340);
  return { ...base, maxHeight: `calc(100vh - ${base.top}px - 12px)`, display: 'flex', flexDirection: 'column' };
}

function WorkspaceMenu({ w, top, canUpdate, onClose, onOpen, onUpdate, onRename, onDelete }: {
  w: WorkspaceView; top: number; canUpdate: boolean;
  onClose: () => void; onOpen: () => void; onUpdate: () => void; onRename: () => void; onDelete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, onClose);
  const items = [
    { key: 'open', icon: 'external' as const, label: t('workspaces.open'), run: onOpen, kbd: '↵' },
    { key: 'update', icon: 'reconnect' as const, label: t('workspaces.update_from_this_tab'), run: onUpdate, disabled: canUpdate ? undefined : t('workspaces.update_needs_a_tab') },
    { key: 'rename', icon: 'edit' as const, label: t('workspaces.rename'), run: onRename },
    { key: 'delete', icon: 'trash' as const, label: t('workspaces.delete'), run: onDelete, danger: true, sep: true },
  ];
  const [hot, setHot] = useState(0);
  useEffect(() => { ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[hot]?.focus(); }, [hot]);
  return (
    <div ref={ref} className="menu" role="menu" aria-label={t('workspaces.menu_label', { name: w.name })} data-workspace-menu style={popStyle(top, 250)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
        if (e.key === 'ArrowDown') { e.preventDefault(); setHot((hot + 1) % items.length); }
        if (e.key === 'ArrowUp') { e.preventDefault(); setHot((hot - 1 + items.length) % items.length); }
      }}>
      <div className="menu-label"><span className="label">{w.name}</span><span className="hint mono trunc">{workspaceHosts(w).join(' · ')}</span></div>
      {items.map((it, i) => (
        <div key={it.key} style={{ display: 'contents' }}>
          {it.sep && <div className="menu-sep" />}
          <button className={'mi' + (i === hot ? ' hot' : '') + (it.danger ? ' danger' : '')} role="menuitem" tabIndex={i === hot ? 0 : -1}
            data-workspace-menu-item={it.key} aria-disabled={it.disabled ? true : undefined} title={it.disabled}
            onMouseEnter={() => setHot(i)} onClick={() => { if (!it.disabled) it.run(); }}>
            <Icon name={it.icon} size="sm" /><span className="grow">{it.label}</span>{it.kbd && <span className="kbd">{it.kbd}</span>}
          </button>
        </div>
      ))}
    </div>
  );
}

function DeleteConfirm({ w, top, onClose, onDelete }: { w: WorkspaceView; top: number; onClose: () => void; onDelete: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { vault } = useApp();
  useOutside(ref, onClose);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('[data-workspace-delete]')?.focus(); }, []);
  return (
    <div ref={ref} className="menu" role="alertdialog" aria-labelledby="ws-del-t" data-workspace-delete-confirm
      style={{ ...popStyle(top, 320), padding: 'var(--sp-3)', gap: 'var(--sp-3)' }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } }}>
      <div className="row" style={{ gap: 'var(--sp-2)' }}><Icon name="trash" size="sm" className="danger-t" /><span id="ws-del-t" className="strong">{t('workspaces.delete_title', { name: w.name })}</span></div>
      <span className="hint" style={{ lineHeight: 1.5 }}>{tr('workspaces.delete_body', { vault: vault?.name ?? '' })}</span>
      <div className="row" style={{ gap: 'var(--sp-2)', justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost btn-sm" onClick={onClose}>{t('common.cancel')}</button>
        <button className="btn btn-danger btn-sm" data-workspace-delete onClick={onDelete}>{t('workspaces.delete_action')}</button>
      </div>
    </div>
  );
}

function MorePopover({ top, list, railCount, openIds, onOpen, onNew, onClose }: {
  top: number; list: WorkspaceView[]; railCount: number; openIds: Set<string>;
  onOpen: (id: string) => void; onNew: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { vault } = useApp();
  const [q, setQ] = useState('');
  const [hot, setHot] = useState(0);
  useOutside(ref, onClose);
  const shown = useMemo(() => filterWorkspaces(list, q), [list, q]);
  // The rail's five first, then the others under "Not in the rail" (28c1b).
  const inRail = new Set(list.slice(0, railCount).map((w) => w.id));
  const rows = [...shown.filter((w) => inRail.has(w.id)), ...shown.filter((w) => !inRail.has(w.id))];
  const count = rows.length + 1;
  const cur = Math.min(hot, count - 1);
  const pick = (i: number) => { if (i < rows.length) onOpen(rows[i].id); else onNew(); };
  // The arrow keys keep the row they reach in view.
  const rowsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { rowsRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [cur]);
  let headed = false;
  return (
    <div ref={ref} className="menu" role="dialog" aria-label={t('workspaces.workspaces')} data-workspaces-popover style={moreStyle(top)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); setHot((cur + 1) % count); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setHot((cur - 1 + count) % count); }
        else if (e.key === 'Enter') { e.preventDefault(); pick(cur); }
      }}>
      <label className="row" style={{ height: 36, gap: 'var(--sp-2)', padding: '0 var(--sp-2)', borderBottom: '1px solid var(--border-subtle)', marginBottom: 'var(--sp-1)' }}>
        <Icon name="search" size="sm" className="faint" />
        <input {...plainText} autoFocus aria-label={t('workspaces.filter')} placeholder={t('workspaces.filter')} value={q} data-workspaces-filter
          onChange={(e) => { setQ(e.target.value); setHot(0); }}
          style={{ background: 'none', border: 0, outline: 'none', flex: 1, color: 'var(--text-primary)', fontSize: 'var(--fs-sm)' }} />
      </label>
      <div className="menu-label"><span className="label">{t('workspaces.count', { n: list.length })}</span><span className="hint">{t('workspaces.in_the_vault', { vault: vault?.name ?? '' })}</span></div>
      {rows.length === 0 && <div className="hint" style={{ padding: '4px var(--sp-2)' }}>{t('workspaces.none_match')}</div>}
      {/* Many workspaces scroll here; the filter and New workspace stay in view. */}
      <div ref={rowsRef} className="col" data-workspaces-list style={{ overflowY: 'auto', minHeight: 0, flex: '1 1 auto' }}>
      {rows.map((w, i) => {
        const heading = !inRail.has(w.id) && !headed;
        if (heading) headed = true;
        return (
          <div key={w.id} style={{ display: 'contents' }}>
            {heading && <><div className="menu-sep" /><div className="menu-label"><span className="label">{t('workspaces.not_in_the_rail')}</span></div></>}
            <button className={'mi' + (i === cur ? ' hot' : '')} role="option" aria-selected={i === cur} style={{ minHeight: 40 }} data-workspaces-row={w.name}
              onMouseEnter={() => setHot(i)} onClick={() => onOpen(w.id)}>
              <LayoutIcon layout={w.layout} className="rail-ws-ic" />
              <span className="col grow" style={{ gap: 1, minWidth: 0 }}>
                <span>{w.name} {openIds.has(w.id) && <span className="badge accent" style={{ height: 16 }}>{t('workspaces.open_badge')}</span>}</span>
                <span className="hint mono trunc">{workspaceHosts(w).join(' · ')}</span>
              </span>
            </button>
          </div>
        );
      })}
      </div>
      <div className="menu-sep" />
      <button className={'mi' + (cur === rows.length ? ' hot' : '')} role="menuitem" data-workspaces-new onMouseEnter={() => setHot(rows.length)} onClick={onNew}>
        <Icon name="plus" size="sm" />{t('workspaces.new_workspace')}
      </button>
    </div>
  );
}
