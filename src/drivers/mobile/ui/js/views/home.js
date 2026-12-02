// Home (B2.1, B2.2): one machine per page, the rail shows the rest, and a "+" at its
// end that pairs another computer (B1.3).
// Markup follows docs/mobile/design/screens/b/2-1-home and 2-2-home, and 3-6-after-later
// for a request left with Later (the toast and the note under it); it only draws.

import { html, icon, clock } from '../dom.js';
import { commandText } from '../backend/contract.js';
import { ago, grantLine, noticeView, tailLine } from './parts.js';
import { t, th } from '../i18n.js';

// Not in the design yet: idle, vault locked and not running have no home screen there.
// The hero alone, worded after B4.4 and B8.1 (`home.hero.<state>_lede`).
const HERO = {
  wait: { cls: 'accent-t' },
  work: { cls: 'ok-t' },
  idle: { cls: '', lede: true },
  lock: { cls: 'warn-t', lede: true },
  off: { cls: 'faint', lede: true },
};

function rail(machines, selected, toast) {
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
  const lede = m.state === 'off' && m.lastSeen
    ? `${base} ${t('home.last_seen', { ago: ago(m.lastSeen, now) })}`
    : desk || base;
  return html`<div class="hero hero-swipe ${m.colour}">
    <span class="mlabel">${icon(m.kind, 'i i-s')}${m.name} · ${m.os}</span>
    <span class="bigst ${h.cls}">${th(`home.hero.${m.state}`)}</span>
    ${lede ? html`<span class="lede">${lede}</span>` : ''}
  </div>`;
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
    <div class="pane-h">${live ? html`<span class="pip" style="width: 7px; height: 7px; border-radius: 50%; background: var(--success); box-shadow: 0 0 0 3px color-mix(in srgb, var(--success) 25%, transparent)"></span>` : ''}<span class="sect grow" style="padding: 0">${title}</span><span class="mono faint" style="font-size: 11px">${t('home.see_log')}</span></div>
    <div class="tail">${recent.map((r) => tailLine(r))}</div>
  </div>`;
}

function dock(pending, now) {
  const p = pending[0];
  return html`<nav class="dock" aria-label="${t('dock.label')}">
    ${p ? html`<a class="dk pend" href="#" data-request="${p.id}" data-key="dock-pend">${icon('bell', 'i i-s')}${pending.length} · ${clock((p.expiresAt - now) / 1000)}</a>` : ''}
    <a class="dk on" href="#" aria-label="${t('dock.machines')}" aria-current="page">${icon('laptop')}</a>
    <a class="dk" href="#" aria-label="${t('dock.log')}" aria-disabled="true">${icon('log')}</a>
    <a class="dk" href="#" aria-label="${t('dock.settings')}" aria-disabled="true">${icon('gear')}</a>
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
  const m = s.machines.find((x) => x.id === s.selected);
  if (!m || !s.detail) return html``;
  const { pending, grants, recent } = s.detail;
  const toast = s.toast && s.toast.until > now ? s.toast : null;
  const notice = s.screen ? '' : noticeView(s.notice, now);
  return html`${notice || (toast ? toastView(toast, now) : '')}${rail(s.machines, s.selected, toast && !notice)}
    ${hero(m, now)}
    ${pending.map((p) => pendingPane(p, now, s.later.has(p.id) && where(m)))}
    ${grantsPane(grants, now, !pending.length)}
    ${activityPane(m, recent, !pending.length && !grants.length)}
    ${versionLine(s.version)}
    ${dock(pending, now)}`;
}
