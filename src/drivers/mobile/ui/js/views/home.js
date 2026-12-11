// Home (B2.1, B2.2): one machine per page, the rail shows the rest, and a "+" at its
// end that pairs another computer (B1.3).
// Markup follows docs/mobile/design/screens/b/2-1-home and 2-2-home, 3-6-after-later
// for a request left with Later (the toast and the note under it), 4-4-vault-locked
// for a locked machine and 8-1-nothing-to-show when every Flint is closed (milestone
// 106); it only draws.

import { html, icon, clock } from '../dom.js';
import { commandText } from '../backend/contract.js';
import { ago, grantLine, hhmm, noticeView, tailLine } from './parts.js';
import { t, th } from '../i18n.js';

// Idle and not running for one machine have no screen of their own in the design: the
// hero alone, worded after B4.4 and B8.1 (`home.hero.<state>_lede`).
const HERO = {
  wait: { cls: 'accent-t' },
  work: { cls: 'ok-t' },
  idle: { cls: '', lede: true },
  lock: { cls: 'warn-t', lede: true },
  off: { cls: 'faint', lede: true },
};

export function rail(machines, selected, toast) {
  return html`<div class="mrail" role="tablist" aria-label="${t('home.rail')}"${toast ? html` style="margin-top: 72px"` : ''}>${machines.map((m) => html`
    <button class="mt ${m.colour}${m.id === selected ? ' on' : ''}" role="tab"
      aria-selected="${m.id === selected}" data-machine="${m.id}">
      <span class="pip ${m.state === 'off' ? '' : m.state}"></span>${m.name}</button>`)}<button class="mt add" data-action="pairOpen" data-key="rail-add" aria-label="${t('pair.home.add')}" style="box-shadow: inset 0 0 0 1.5px var(--accent); background: var(--accent-subtle)">${icon('plus', 'i i-s')}</button></div>`;
}

function hero(m, now) {
  const h = HERO[m.state];
  const base = h.lede ? t(`home.hero.${m.state}_lede`) : '';
  // Requests only the computer can answer (`deskWaits`): with Approve from this phone
  // off there, say where to turn it on; on, that this kind is answered there.
  const desk = m.state === 'wait' && m.deskWaits > 0
    ? t(m.approve === false ? 'home.desk_waits_off' : 'home.desk_waits', { count: m.deskWaits, machine: m.name })
    : '';
  const waits = m.state === 'lock' && m.lockWaitSince > 0;
  const lede = m.state === 'off' && m.lastSeen
    ? `${base} ${t('home.last_seen', { ago: ago(m.lastSeen, now) })}`
    : waits ? t('home.hero.lock_wait_lede') : desk || base;
  // B4.4: the lock in its tile above the machine's name.
  const tile = m.state === 'lock'
    ? html`<span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--warning-subtle); color: var(--warning); box-shadow: inset 0 0 0 1.5px var(--warning-border)">${icon('lock', 'i i-l')}</span>`
    : '';
  return html`<div class="hero hero-swipe ${m.colour}"${tile ? html` style="padding-top: 30px; gap: 10px"` : ''}>
    ${tile}<span class="mlabel"${tile ? html` style="margin-top: 10px"` : ''}>${icon(m.kind, 'i i-s')}${m.name} · ${m.os}</span>
    <span class="bigst ${h.cls}">${th(`home.hero.${m.state}`)}</span>
    ${lede ? html`<span class="lede">${lede}</span>` : ''}
  </div>`;
}

// B4.4: how long the oldest agent has waited for the vault to open, counting up.
function lockWaitPane(m, now) {
  if (m.state !== 'lock' || !(m.lockWaitSince > 0)) return '';
  return html`<div class="pane" style="margin-top: 22px">
    <div class="pane-h"><span class="sect grow" style="padding: 0">${t('home.agent_waits')}</span><span class="mono accent-t" style="font-size: 16px; font-weight: 600">${clock(Math.max(0, (now - m.lockWaitSince) / 1000))}</span></div>
  </div>
  <p style="padding: 12px 20px 0; font-size: 13px; color: var(--text-tertiary)">${t('home.lock_wait_note')}</p>`;
}

// B8.1's times: "12 min ago", "2 h ago", "yesterday 18:20", "3 days ago".
function seenAgo(ms, now) {
  const text = ago(ms, now);
  return text === t('ago.yesterday') ? `${text} ${hhmm(ms)}` : text;
}

// B8.1: every Flint closed. Calm, not an error: when each was last seen.
function quietView(s, now) {
  const seen = [...s.machines].sort((a, b) => (b.lastSeen ?? 0) - (a.lastSeen ?? 0));
  return html`<div class="mrail" role="tablist" aria-label="${t('home.rail')}">${s.machines.map((m) => html`<button class="mt" role="tab" aria-selected="false" data-machine="${m.id}"><span class="pip"></span>${m.name}</button>`)}<button class="mt add" data-action="pairOpen" data-key="rail-add" aria-label="${t('pair.home.add')}" style="box-shadow: inset 0 0 0 1.5px var(--accent); background: var(--accent-subtle)">${icon('plus', 'i i-s')}</button></div>
    <div class="hero" style="padding-top: 70px; gap: 10px">
      ${icon('logo', 'i', 'width: 52px; height: 52px')}
      <span class="bigst" style="margin-top: 8px">${t('home.quiet')}</span>
      <span class="lede">${t('home.quiet_lede')}</span>
    </div>
    <span class="sect" style="padding-top: 28px; padding-bottom: 8px">${t('home.last_seen_title')}</span>
    <div class="pane">${seen.map((m) => html`<div class="rowb ${m.colour}"><i style="width: 10px; height: 10px; border-radius: 50%; background: var(--m)"></i><span class="grow">${m.name}</span><span class="mono faint" style="font-size: 13px">${m.lastSeen ? seenAgo(m.lastSeen, now) : ''}</span></div>`)}</div>
    ${versionLine(s.version)}
    ${dock([], now)}`;
}

function pendingPane(p, now, later) {
  const left = (p.expiresAt - now) / 1000;
  const total = (p.expiresAt - p.askedAt) / 1000;
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  return html`<button class="pane" data-request="${p.id}" data-key="pane-${p.id}"
      style="margin-top: 16px; display: block; width: calc(100% - 32px); text-align: left; box-shadow: inset 0 0 0 1.5px var(--accent-border)">
    <div class="pane-h">${icon('agent', 'i i-s info-t')}<span class="grow" style="font-size: 14px; font-weight: 600">${t('home.asks', { caller: p.caller })}</span><span class="mono accent-t" style="font-size: 16px; font-weight: 600">${clock(left)}</span></div>
    <div class="tail" style="font-size: 14px; gap: 4px"><span><span class="accent-t">$</span> ${p.root ? 'sudo -- ' : ''}${commandText(p.argv, p.kind)}</span><span class="faint" style="font-size: 12px">${p.host}${p.jump ? ` · ${t('home.via', { jump: p.jump })}` : ''} · ${t(p.root ? 'home.root' : 'home.not_root')}</span></div>
    <div class="drain${p.root ? ' danger' : ''}"><i style="width: ${pct.toFixed(1)}%"></i></div>
  </button>${later ? html`<p style="padding: 14px 20px 0; font-size: 13.5px; color: var(--text-tertiary); line-height: 1.45">${t('home.later_note', { machine: later })}</p>` : ''}`;
}

function grantsPane(grants, now, first) {
  if (!grants.length) return '';
  return html`<div class="pane" style="margin-top: ${first ? 16 : 12}px">
    <div class="pane-h"><span class="sect" style="padding: 0">${t('home.grants', { count: grants.length })}</span></div>
    ${grants.map((g) => grantLine(g, now))}
  </div>`;
}

function activityPane(m, recent, first) {
  if (!recent.length) return '';
  const live = m.state === 'work';
  const title = live ? t('home.live') : t('home.last_on', { machine: m.os === 'macOS' ? t('home.this_mac') : m.name });
  return html`<div class="pane" style="margin-top: ${first ? 16 : 12}px">
    <div class="pane-h">${live ? html`<span class="pip" style="width: 7px; height: 7px; border-radius: 50%; background: var(--success); box-shadow: 0 0 0 3px color-mix(in srgb, var(--success) 25%, transparent)"></span>` : ''}<span class="sect grow" style="padding: 0">${title}</span><button class="mono faint" data-action="tab" data-tab="log" data-key="seeLog" style="font-size: 11px; padding: 0">${t('home.see_log')}</button></div>
    <div class="tail">${recent.map((r) => tailLine(r, { machine: m }))}</div>
  </div>`;
}

/** The dock: Machines, Log (milestone 107) and Settings (milestone 108). */
export function dock(pending, now, tab = 'home') {
  const p = pending[0];
  const on = (id) => (tab === id ? html` on" aria-current="page` : '');
  return html`<nav class="dock" aria-label="${t('dock.label')}">
    ${p ? html`<a class="dk pend" href="#" data-request="${p.id}" data-key="dock-pend">${icon('bell', 'i i-s')}${pending.length} · ${clock((p.expiresAt - now) / 1000)}</a>` : ''}
    <a class="dk${on('home')}" href="#" data-action="tab" data-tab="home" data-key="dock-home" aria-label="${t('dock.machines')}">${icon('laptop')}</a>
    <a class="dk${on('log')}" href="#" data-action="tab" data-tab="log" data-key="dock-log" aria-label="${t('dock.log')}">${icon('log')}</a>
    <a class="dk${on('settings')}" href="#" data-action="tab" data-tab="settings" data-key="dock-settings" aria-label="${t('dock.settings')}">${icon('gear')}</a>
  </nav>`;
}

// B3.6: after Later, the request is still waiting, and one tap answers it.
function toastView(toast, now) {
  return html`<div class="toast app-toast" role="status">${icon('clock', 'i i-s accent-t')}<span class="grow">${th('home.toast', { machine: html`<b>${toast.machine}</b>`, clock: clock((toast.expiresAt - now) / 1000) })}</span><button class="btn btn-ghost sm" data-request="${toast.requestId}" data-key="toast-answer" style="padding: 0 4px; height: 28px">${t('home.toast_answer')}</button></div>`;
}

// The app's version, from the core: one quiet line at the end of home (milestone 5).
// The browser has none, so spec 1's screens are unchanged there.
function versionLine(v) {
  return v ? html`<p class="mono faint app-version">Flint ${v}</p>` : '';
}

const where = (m) => (m.os === 'macOS' ? t('home.the_mac') : m.name);

export function homeView(s, now) {
  const notice0 = s.screen ? '' : noticeView(s.notice, now);
  if (s.machines.length && s.machines.every((x) => x.state === 'off')) return html`${notice0}${quietView(s, now)}`;
  const m = s.machines.find((x) => x.id === s.selected);
  if (!m || !s.detail) return html``;
  const { pending, grants, recent } = s.detail;
  const toast = s.toast && s.toast.until > now ? s.toast : null;
  const notice = s.screen ? '' : noticeView(s.notice, now);
  return html`${notice || (toast ? toastView(toast, now) : '')}${rail(s.machines, s.selected, toast && !notice)}
    ${hero(m, now)}
    ${lockWaitPane(m, now)}
    ${pending.map((p) => pendingPane(p, now, s.later.has(p.id) && where(m)))}
    ${grantsPane(grants, now, !pending.length)}
    ${activityPane(m, recent, !pending.length && !grants.length)}
    ${versionLine(s.version)}
    ${dock(pending, now)}`;
}
