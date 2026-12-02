// Save as workspace (design 28c2) and New workspace (28c3), milestone 74. Saving reads
// the tab's layout, divider positions and each pane's host; New workspace picks a
// name, one of the four layouts and a host per place, a place may stay empty. Both
// write the vault, so the workspace follows it to every machine.

import { useMemo, useState } from 'react';
import { useApp } from '../state/app';
import { toFlintError } from '../api/backend';
import { colorStyle } from '../lib/colors';
import { defaultTracks, layoutPlaces, LAYOUTS, LAYOUT_TITLES, placement, type Layout } from '../lib/layout';
import type { TabShape } from '../lib/tabShape';
import { LayoutIcon } from '../sessions/SplitMenu';
import { pickerRows } from '../sessions/picker';
import { sessions } from '../sessions/store';
import { Modal } from '../ui/Modal';
import { Icon } from '../ui/Icon';
import { plainText } from '../ui/plainText';
import { workspaces } from './store';
import { t } from '../i18n';
import { tr } from '../i18n/react';

const fr = (tracks: number[]) => tracks.map((x) => `${x}fr`).join(' ');

/** A small drawing of a shape, each place labelled with its host (28c2). */
function Thumb({ shape, height, selected }: { shape: TabShape; height: number; selected?: number }) {
  const { catalog } = useApp();
  const n = shape.places.length;
  return (
    <div className="ws-thumb" aria-label={t('workspaces.layout_preview')} data-ws-thumb
      style={{ gridTemplateColumns: fr(shape.cols), gridTemplateRows: fr(shape.rows), height }}>
      {shape.places.map((alias, i) => {
        const host = catalog.hosts.find((h) => h.alias === alias);
        const c = colorStyle(host?.color ?? '');
        return (
          <div key={i} className={(alias ? '' : 'is-empty') + (selected === i ? ' is-sel' : '')} style={placement(shape.layout, n, i)} data-ws-place={alias}>
            <span className="faint">{t('workspaces.place_n', { n: i + 1 })}</span>
            {alias
              ? <span className="row" style={{ gap: 6 }}><span className={'sp-dot ' + c.className} style={c.style} /><span className="mono">{alias}</span></span>
              : <span className="mono">{t('workspaces.empty')}</span>}
          </div>
        );
      })}
    </div>
  );
}

function VaultNote() {
  const { vault } = useApp();
  return (
    <div className="callout info" style={{ fontSize: 'var(--fs-xs)', alignItems: 'center' }}>
      <Icon name="cloud" size="sm" className="info-t" />
      <span>{tr('workspaces.saved_in_vault', { vault: <strong>{vault?.name ?? ''}</strong> })}</span>
    </div>
  );
}

export function SaveWorkspaceDialog({ tabId, onClose }: { tabId: string; onClose: () => void }) {
  const shape = sessions.shapeOf(tabId);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!shape) return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await workspaces.saveTab(tabId, name.trim());
      onClose();
    } catch (err) {
      setError(toFlintError(err).message);
      setBusy(false);
    }
  };
  return (
    <Modal label={t('workspaces.save_as_workspace')} onClose={onClose} width={520} top={110}>
      <form onSubmit={submit} data-save-workspace>
        <div className="modal-h"><Icon name="workspace" className="faint" /><h2 className="grow">{t('workspaces.save_as_workspace')}</h2>
          <button type="button" className="icon-btn" aria-label={t('workspaces.close')} onClick={onClose}><Icon name="x" size="sm" /></button></div>
        <div className="modal-b" style={{ gap: 'var(--sp-4)' }}>
          <label className="col" style={{ gap: 6 }}>
            <span className="strong" style={{ fontSize: 'var(--fs-sm)' }}>{t('workspaces.name')}</span>
            <div className={'input' + (error ? ' err' : '')} style={{ height: 32 }}>
              <input {...plainText} aria-label={t('workspaces.name')} value={name} data-autofocus autoFocus data-workspace-name onChange={(e) => { setName(e.target.value); setError(''); }} />
            </div>
            {error && <span className="hint err" role="alert">{error}</span>}
          </label>
          <div className="col" style={{ gap: 6 }}>
            <span className="strong" style={{ fontSize: 'var(--fs-sm)' }}>{t('workspaces.this_tab')}</span>
            <Thumb shape={shape} height={150} />
            <span className="hint">{t('workspaces.what_is_saved')}</span>
          </div>
          <VaultNote />
        </div>
        <div className="modal-f"><span className="grow" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim() || busy} data-workspace-save>{t('workspaces.save_workspace')}<span className="kbd-in">↵</span></button>
        </div>
      </form>
    </Modal>
  );
}

/** One place's host, chosen from the SSH hosts or left empty (28c3). */
function PlacePicker({ value, onPick, onClose }: { value: string; onPick: (alias: string) => void; onClose: () => void }) {
  const { catalog } = useApp();
  const [q, setQ] = useState('');
  const [hot, setHot] = useState(0);
  const list = useMemo(() => pickerRows(catalog.hosts, value, [], q, 6), [catalog.hosts, value, q]);
  // The last row leaves the place empty.
  const count = list.rows.length + 1;
  const cur = Math.min(hot, count - 1);
  const pick = (i: number) => onPick(i < list.rows.length ? list.rows[i].host.alias : '');
  return (
    <div className="ws-pick" onKeyDown={(e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setHot((cur + 1) % count); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setHot((cur - 1 + count) % count); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(cur); }
    }}>
      <div className="hp sm" role="dialog" aria-label={t('workspaces.choose_a_host')} data-ws-picker>
        <label className="hp-search">
          <Icon name="search" size="sm" className="faint" />
          <input {...plainText} autoFocus aria-label={t('empty_pane.search_hosts')} placeholder={t('empty_pane.search_hosts')} value={q}
            onChange={(e) => { setQ(e.target.value); setHot(0); }} />
        </label>
        <div className="hp-list" role="listbox" aria-label={t('empty_pane.hosts')}>
          {list.rows.map((r, i) => {
            const c = colorStyle(r.host.color);
            return (
              <button type="button" key={r.host.alias} className={'hp-row' + (i === cur ? ' hot' : '')} role="option" aria-selected={i === cur} tabIndex={-1}
                data-ws-pick-host={r.host.alias} onMouseEnter={() => setHot(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)}>
                <span className={'hmark ' + c.className} style={c.style} />
                <span className="hp-a"><span className="hp-alias">{r.host.alias}</span><span className="hp-addr">{r.host.user ? `${r.host.user}@` : ''}{r.host.hostname}</span></span>
              </button>
            );
          })}
          <button type="button" className={'hp-row' + (cur === list.rows.length ? ' hot' : '')} role="option" aria-selected={cur === list.rows.length} tabIndex={-1}
            data-ws-pick-empty onMouseEnter={() => setHot(list.rows.length)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(list.rows.length)}>
            <span />
            <span className="hp-a"><span className="hp-alias" style={{ fontFamily: 'var(--font-ui)' }}><span className="kbd">⌫</span> {t('workspaces.leave_empty')}</span></span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function NewWorkspaceDialog({ onClose }: { onClose: () => void }) {
  const { catalog } = useApp();
  const [name, setName] = useState('');
  const [layout, setLayout] = useState<Layout>('cols');
  const [hosts, setHosts] = useState<string[]>(['', '', '', '']);
  const [open, setOpen] = useState(-1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const n = layoutPlaces(layout);
  const shape: TabShape = { layout, ...defaultTracks(layout, n), places: hosts.slice(0, n) };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy || open >= 0) return;
    setBusy(true);
    try {
      await workspaces.create(name.trim(), shape);
      onClose();
    } catch (err) {
      setError(toFlintError(err).message);
      setBusy(false);
    }
  };
  return (
    <Modal label={t('workspaces.new_workspace_title')} onClose={() => (open >= 0 ? setOpen(-1) : onClose())} width={600} top={70}>
      <form onSubmit={submit} data-new-workspace>
        <div className="modal-h"><Icon name="workspace" className="faint" /><h2 className="grow">{t('workspaces.new_workspace_title')}</h2>
          <button type="button" className="icon-btn" aria-label={t('workspaces.close')} onClick={onClose}><Icon name="x" size="sm" /></button></div>
        <div className="modal-b" style={{ gap: 'var(--sp-4)' }}>
          <label className="col" style={{ gap: 6 }}>
            <span className="strong" style={{ fontSize: 'var(--fs-sm)' }}>{t('workspaces.name')}</span>
            <div className={'input' + (error ? ' err' : '')} style={{ height: 32 }}>
              <input {...plainText} aria-label={t('workspaces.name')} value={name} data-autofocus autoFocus data-workspace-name onChange={(e) => { setName(e.target.value); setError(''); }} />
            </div>
            {error && <span className="hint err" role="alert">{error}</span>}
          </label>
          <div className="col" style={{ gap: 6 }}>
            <span className="strong" style={{ fontSize: 'var(--fs-sm)' }}>{t('workspaces.layout')}</span>
            <div className="ws-lay" role="radiogroup" aria-label={t('workspaces.layout')}>
              {LAYOUTS.map((l) => (
                <button type="button" key={l} role="radio" aria-checked={layout === l} aria-pressed={layout === l} data-ws-layout={l} onClick={() => { setLayout(l); setOpen(-1); }}>
                  <LayoutIcon layout={l} />{t(LAYOUT_TITLES[l])}
                </button>
              ))}
            </div>
          </div>
          <div className="row" style={{ gap: 'var(--sp-4)', alignItems: 'flex-start' }}>
            <div style={{ width: 190, flex: 'none' }}><Thumb shape={shape} height={128} selected={open >= 0 ? open : undefined} /></div>
            <div className="col grow" style={{ gap: 'var(--sp-2)', position: 'relative', minWidth: 0 }}>
              <span className="strong" style={{ fontSize: 'var(--fs-sm)' }}>{t('workspaces.hosts')}</span>
              {catalog.hosts.length === 0 && <span className="hint">{t('workspaces.no_hosts_yet')}</span>}
              {shape.places.map((alias, i) => {
                const host = catalog.hosts.find((h) => h.alias === alias);
                const c = colorStyle(host?.color ?? '');
                return (
                  <div key={i} style={{ position: 'relative' }}>
                    <div className="ws-place">
                      <span className="sp-num">{i + 1}</span>
                      <button type="button" className={'ws-sel' + (open === i ? ' is-open' : '')} aria-haspopup="listbox" aria-expanded={open === i} data-ws-place-button={i}
                        onClick={() => setOpen(open === i ? -1 : i)}>
                        {alias ? <><span className={'sp-dot ' + c.className} style={c.style} /><span className="mono grow">{alias}</span></>
                          : <span className="faint grow">{t('workspaces.empty_choose_later')}</span>}
                        <Icon name="updown" size="sm" className="faint" />
                      </button>
                    </div>
                    {open === i && <PlacePicker value={alias} onClose={() => setOpen(-1)}
                      onPick={(a) => { setHosts(hosts.map((h, j) => (j === i ? a : h))); setOpen(-1); }} />}
                  </div>
                );
              })}
              <span className="hint">{t('workspaces.a_place_may_stay_empty')}</span>
            </div>
          </div>
          <VaultNote />
        </div>
        <div className="modal-f"><span className="grow" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim() || busy} data-workspace-create>{t('workspaces.create_workspace')}<span className="kbd-in">↵</span></button>
        </div>
      </form>
    </Modal>
  );
}
