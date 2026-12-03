// The "No open sessions" start page (design 13b): the palette's search, then the hosts
// last connected on this machine (milestone 93), the newest first, each with where it
// is and when. ↑↓ move between them, ↵ connects, ⌘↵ (Ctrl+↵) opens a new tab; with no
// recent host yet, the first hosts by alias, a click to connect.

import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/app';
import { chordLabel } from '../lib/keymap';
import { colorStyle } from '../lib/colors';
import { agoLabel } from '../lib/sync';
import { HostTypeIcon, Icon, Logo } from '../ui/Icon';
import { Kbd, Key } from '../ui/Kbd';
import { startHosts, useRecentHosts } from './recent';
import { t } from '../i18n';

export function NoSessions({ shown, onPalette, onConnect }: {
  shown: boolean;
  onPalette: (hostsOnly: boolean) => void;
  onConnect: (alias: string, newTab: boolean) => void;
}) {
  const { os, catalog } = useApp();
  const recent = useRecentHosts().hosts;
  const list = startHosts(catalog.hosts, recent);
  const [hot, setHot] = useState(0);
  const rows = useRef<HTMLDivElement>(null);
  const cur = Math.min(hot, Math.max(0, list.rows.length - 1));
  const now = Date.now();
  const mod = os === 'mac' ? '⌘' : 'Ctrl+';

  // The first recent host takes the keys when nothing else holds them, so ↵ connects
  // it as the design draws (13b); a field or a button with the focus keeps it.
  useEffect(() => {
    if (!shown || !list.recent) return;
    const a = document.activeElement;
    if (!a || a === document.body) rows.current?.querySelector<HTMLElement>('[data-start-host]')?.focus({ preventScroll: true });
  }, [shown, list.recent]);

  const onKey = (e: React.KeyboardEvent) => {
    const n = list.rows.length;
    if (n === 0) return;
    const go = (i: number) => {
      e.preventDefault();
      setHot(i);
      rows.current?.querySelectorAll<HTMLElement>('[data-start-host]')[i]?.focus();
    };
    if (e.key === 'ArrowDown') go(Math.min(n - 1, cur + 1));
    else if (e.key === 'ArrowUp') go(Math.max(0, cur - 1));
    else if (e.key === 'Enter' && (os === 'mac' ? e.metaKey : e.ctrlKey)) { e.preventDefault(); onConnect(list.rows[cur].host.alias, true); }
  };

  return (
    <section className="main" aria-label={t('session_area.no_open_sessions')} hidden={!shown} style={{ alignItems: 'center', justifyContent: 'center', background: 'var(--surface-base)' }}>
      <div className="col" style={{ width: 520, gap: 'var(--sp-5)' }}>
        <div className="col" style={{ alignItems: 'center', gap: 'var(--sp-3)', textAlign: 'center' }}>
          <Logo size={64} />
          <h2 style={{ fontSize: 'var(--fs-xl)', fontWeight: 'var(--fw-semibold)' }}>{t('session_area.no_open_sessions')}</h2>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>{t('session_area.pick_a_host_from_the')}</p>
        </div>
        <button className="row" aria-label={t('session_area.open_command_palette_chordlabel', { chordLabel: chordLabel('palette', os) })} onClick={() => onPalette(false)}
          style={{ height: 48, padding: '0 var(--sp-3) 0 var(--sp-4)', gap: 'var(--sp-3)', border: '1px solid var(--accent-border)', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', color: 'var(--text-tertiary)', fontSize: 'var(--fs-lg)' }}>
          <Icon name="search" /><span className="grow">{t('session_area.search_hosts_actions_vaults')}</span><Kbd action="palette" />
        </button>
        {list.rows.length > 0 && (
          <div ref={rows} className="col" style={{ gap: 2 }} onKeyDown={onKey} data-start-hosts={list.recent ? 'recent' : 'hosts'}>
            <div className="menu-label">
              <span className="label">{list.recent ? t('session_area.recent_hosts') : t('session_area.hosts')}</span>
              <span className="hint">{list.recent ? t('session_area.connect_or_new_tab', { mod }) : t('session_area.click_to_connect')}</span>
            </div>
            {list.rows.map(({ host: h, at }, i) => {
              const c = colorStyle(h.color);
              const where = h.group ? h.group.split('/').join(' / ') : h.hostname;
              return (
                <button key={h.alias} className={'mi' + (list.recent && i === cur ? ' hot' : '')} style={{ minHeight: 38 }} data-start-host={h.alias}
                  onMouseMove={() => setHot(i)} onFocus={() => setHot(i)}
                  onClick={(e) => onConnect(h.alias, os === 'mac' ? e.metaKey : e.ctrlKey)}>
                  <span className={'hmark ' + c.className} style={c.style} />
                  <HostTypeIcon type={h.type} size="md" />
                  <span className="mono" style={{ width: 150 }}>{h.alias}</span>
                  <span className="grow faint trunc" style={{ fontSize: 'var(--fs-xs)' }}>{at > 0 ? t('session_area.where_when', { where, when: agoLabel(at, now) }) : where}</span>
                  {list.recent && i === cur && <Key>↵</Key>}
                </button>
              );
            })}
          </div>
        )}
        <div className="row faint" style={{ justifyContent: 'center', gap: 'var(--sp-5)', fontSize: 'var(--fs-xs)' }}>
          <span className="row" style={{ gap: 6 }}><Kbd action="gotoHost" />{t('session_area.go_to_host')}</span>
          <span className="row" style={{ gap: 6 }}><Kbd action="newHost" />{t('session_area.new_host')}</span>
          <span className="row" style={{ gap: 6 }}><Kbd action="switchVault" />{t('session_area.switch_vault')}</span>
        </div>
      </div>
    </section>
  );
}
