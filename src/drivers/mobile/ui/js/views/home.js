// Home (B2.1, B2.2): one machine per page, the rail shows the rest.
// Markup follows docs/mobile/design/screens/b/2-1-home and 2-2-home, and 3-6-after-later
// for a request left with Later (the toast and the note under it); it only draws.

import { html, icon, clock } from '../dom.js';
import { commandText } from '../backend/contract.js';
import { ago, grantLine, tailLine } from './parts.js';

const HERO = {
  wait: { text: html`Waiting<br>for you`, cls: 'accent-t' },
  work: { text: html`Agent<br>working`, cls: 'ok-t' },
  // Not in the design yet: idle, vault locked and not running have no home screen
  // there. The hero alone, worded after B4.4 and B8.1.
  idle: { text: html`Idle`, cls: '', lede: 'Flint is open. No agent is running anything through it.' },
  lock: { text: html`Vault<br>locked`, cls: 'warn-t', lede: 'Unlock Flint at that computer — this phone never holds the key and can’t unlock it.' },
  off: { text: html`Not<br>running`, cls: 'faint', lede: 'Flint is closed on this computer, so no agent can run anything through it.' },
};

function rail(machines, selected, toast) {
  return html`<div class="mrail" role="tablist" aria-label="Machines"${toast ? html` style="margin-top: 72px"` : ''}>${machines.map((m) => html`
    <button class="mt ${m.colour}${m.id === selected ? ' on' : ''}" role="tab"
      aria-selected="${m.id === selected}" data-machine="${m.id}">
      <span class="pip ${m.state === 'off' ? '' : m.state}"></span>${m.name}</button>`)}</div>`;
}

function hero(m, now) {
  const h = HERO[m.state];
  const lede = m.state === 'off' && m.lastSeen
    ? `${h.lede} Last seen ${ago(m.lastSeen, now)}.`
    : h.lede;
  return html`<div class="hero hero-swipe ${m.colour}">
    <span class="mlabel">${icon(m.kind, 'i i-s')}${m.name} · ${m.os}</span>
    <span class="bigst ${h.cls}">${h.text}</span>
    ${lede ? html`<span class="lede">${lede}</span>` : ''}
  </div>`;
}

function pendingPane(p, now, later) {
  const left = (p.expiresAt - now) / 1000;
  const total = (p.expiresAt - p.askedAt) / 1000;
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  return html`<button class="pane" data-request="${p.id}" data-key="pane-${p.id}"
      style="margin-top: 16px; display: block; width: calc(100% - 32px); text-align: left; box-shadow: inset 0 0 0 1.5px var(--accent-border)">
    <div class="pane-h">${icon('agent', 'i i-s info-t')}<span class="grow" style="font-size: 14px; font-weight: 600">${p.caller} asks</span><span class="mono accent-t" style="font-size: 16px; font-weight: 600">${clock(left)}</span></div>
    <div class="tail" style="font-size: 14px; gap: 4px"><span><span class="accent-t">$</span> ${p.root ? 'sudo -- ' : ''}${commandText(p.argv)}</span><span class="faint" style="font-size: 12px">${p.host}${p.jump ? ` · via ${p.jump}` : ''} · ${p.root ? 'root' : 'not root'}</span></div>
    <div class="drain${p.root ? ' danger' : ''}"><i style="width: ${pct.toFixed(1)}%"></i></div>
  </button>${later ? html`<p style="padding: 14px 20px 0; font-size: 13.5px; color: var(--text-tertiary); line-height: 1.45">Leaving never answers. The agent keeps waiting; the Live Activity keeps counting. At 0:00 Flint denies it on ${later} and tells the agent.</p>` : ''}`;
}

function grantsPane(grants, now, first) {
  if (!grants.length) return '';
  return html`<div class="pane" style="margin-top: ${first ? 16 : 12}px">
    <div class="pane-h"><span class="sect" style="padding: 0">${grants.length === 1 ? 'Grant' : 'Grants'} · ${grants.length}</span></div>
    ${grants.map((g) => grantLine(g, now))}
  </div>`;
}

function activityPane(m, recent, first) {
  if (!recent.length) return '';
  const live = m.state === 'work';
  const title = live ? 'Live' : `Last on ${m.os === 'macOS' ? 'this Mac' : m.name}`;
  return html`<div class="pane" style="margin-top: ${first ? 16 : 12}px">
    <div class="pane-h">${live ? html`<span class="pip" style="width: 7px; height: 7px; border-radius: 50%; background: var(--success); box-shadow: 0 0 0 3px color-mix(in srgb, var(--success) 25%, transparent)"></span>` : ''}<span class="sect grow" style="padding: 0">${title}</span><span class="mono faint" style="font-size: 11px">see log ›</span></div>
    <div class="tail">${recent.map((r) => tailLine(r))}</div>
  </div>`;
}

function dock(pending, now) {
  const p = pending[0];
  return html`<nav class="dock" aria-label="Main">
    ${p ? html`<a class="dk pend" href="#" data-request="${p.id}" data-key="dock-pend">${icon('bell', 'i i-s')}${pending.length} · ${clock((p.expiresAt - now) / 1000)}</a>` : ''}
    <a class="dk on" href="#" aria-label="Machines" aria-current="page">${icon('laptop')}</a>
    <a class="dk" href="#" aria-label="Log" aria-disabled="true">${icon('log')}</a>
    <a class="dk" href="#" aria-label="Settings" aria-disabled="true">${icon('gear')}</a>
  </nav>`;
}

// B3.6: after Later, the request is still waiting, and one tap answers it.
function toastView(t, now) {
  return html`<div class="toast app-toast" role="status">${icon('clock', 'i i-s accent-t')}<span class="grow">Still waiting on <b>${t.machine}</b> · ${clock((t.expiresAt - now) / 1000)} left</span><button class="btn btn-ghost sm" data-request="${t.requestId}" data-key="toast-answer" style="padding: 0 4px; height: 28px">Answer</button></div>`;
}

// The app's version, from the core: one quiet line at the end of home (milestone 5).
// The browser has none, so spec 1's screens are unchanged there.
function versionLine(v) {
  return v ? html`<p class="mono faint app-version">Flint ${v}</p>` : '';
}

const where = (m) => (m.os === 'macOS' ? 'the Mac' : m.name);

export function homeView(s, now) {
  const m = s.machines.find((x) => x.id === s.selected);
  if (!m || !s.detail) return html``;
  const { pending, grants, recent } = s.detail;
  const toast = s.toast && s.toast.until > now ? s.toast : null;
  return html`${toast ? toastView(toast, now) : ''}${rail(s.machines, s.selected, toast)}
    ${hero(m, now)}
    ${pending.map((p) => pendingPane(p, now, s.later.has(p.id) && where(m)))}
    ${grantsPane(grants, now, !pending.length)}
    ${activityPane(m, recent, !pending.length && !grants.length)}
    ${versionLine(s.version)}
    ${dock(pending, now)}`;
}
