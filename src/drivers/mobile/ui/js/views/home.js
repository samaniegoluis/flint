// Home (B2.1, B2.2): one machine per page, the rail shows the rest.
// Markup follows docs/mobile/design/screens/b/2-1-home and 2-2-home; it only draws.

import { html, icon, clock } from '../dom.js';

const HERO = {
  wait: { text: html`Waiting<br>for you`, cls: 'accent-t' },
  work: { text: html`Agent<br>working`, cls: 'ok-t' },
  // Not in the design yet: idle, vault locked and not running have no home screen
  // there. The hero alone, worded after B4.4 and B8.1.
  idle: { text: html`Idle`, cls: '', lede: 'Flint is open. No agent is running anything through it.' },
  lock: { text: html`Vault<br>locked`, cls: 'warn-t', lede: 'Unlock Flint at that computer — this phone never holds the key and can’t unlock it.' },
  off: { text: html`Not<br>running`, cls: 'faint', lede: 'Flint is closed on this computer, so no agent can run anything through it.' },
};

function hhmm(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function ago(ms, now) {
  const m = Math.round((now - ms) / 60_000);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

function hosts(list) {
  return list.map((h, i) => html`${i ? ', ' : ''}<span class="mono">${h}</span>`);
}

function rail(machines, selected) {
  return html`<div class="mrail" role="tablist" aria-label="Machines">${machines.map((m) => html`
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

function pendingPane(p, now) {
  const left = (p.expiresAt - now) / 1000;
  const total = (p.expiresAt - p.askedAt) / 1000;
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  return html`<button class="pane" data-request="${p.id}"
      style="margin-top: 16px; display: block; width: calc(100% - 32px); text-align: left; box-shadow: inset 0 0 0 1.5px var(--accent-border)">
    <div class="pane-h">${icon('agent', 'i i-s info-t')}<span class="grow" style="font-size: 14px; font-weight: 600">${p.caller} asks</span><span class="mono accent-t" style="font-size: 16px; font-weight: 600">${clock(left)}</span></div>
    <div class="tail" style="font-size: 14px; gap: 4px"><span><span class="accent-t">$</span> ${p.command}</span><span class="faint" style="font-size: 12px">${p.host}${p.via ? ` · via ${p.via}` : ''} · ${p.root ? 'root' : 'not root'}</span></div>
    <div class="drain${p.root ? ' danger' : ''}"><i style="width: ${pct.toFixed(1)}%"></i></div>
  </button>`;
}

function grantLine(g, now) {
  const scope = html`any command${g.root ? ' as root' : ''} on ${hosts(g.hosts)}, no more asking`;
  if (g.untilLocked) {
    return html`<div class="gline"><span class="ring" style="box-shadow: inset 0 0 0 2px var(--success); color: var(--success)">${icon('lock', 'i i-s')}</span><span class="col grow"><span><span class="info-t">${g.caller}</span> · until locked</span><span class="faint" style="font-size: 12px">${scope}</span></span><button class="stopb" data-stop="${g.id}">${icon('stop', 'i i-xs')}Stop</button></div>`;
  }
  const left = Math.max(0, (g.endsAt - now) / 1000);
  const pct = Math.round((left / ((g.endsAt - g.startedAt) / 1000)) * 100);
  const tone = g.root ? 'var(--danger)' : 'var(--success)';
  const inner = g.root ? 'var(--danger-subtle)' : 'var(--surface-raised)';
  // Root counts down in m:ss, so its ring shows whole minutes gone (4:10 → 4m);
  // a longer grant reads in minutes left (52 m left → 52m).
  const ringMinutes = g.root ? Math.floor(left / 60) : Math.ceil(left / 60);
  const leftText = g.root ? `${clock(left)} left` : `${Math.ceil(left / 60)} m left`;
  return html`<div class="gline"${g.root ? html` style="background: var(--danger-subtle)"` : ''}><span class="ring" style="background: conic-gradient(${tone} ${pct}%, var(--surface-active) 0)"><span style="width: 28px; height: 28px; border-radius: 50%; background: ${inner}; display: grid; place-items: center${g.root ? '; color: var(--danger)' : ''}">${ringMinutes}m</span></span><span class="col grow"><span><span class="info-t">${g.caller}</span> · ${g.root ? html`<span class="danger-t strong">root</span> · ` : ''}${leftText}</span><span class="faint" style="font-size: 12px">${scope}</span></span><button class="stopb" data-stop="${g.id}">${icon('stop', 'i i-xs')}Stop</button></div>`;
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
    <div class="tail">${recent.map((r) => html`
      <div class="tl${r.fresh ? ' fresh' : ''}"><span class="ts">${hhmm(r.at)}</span><span class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '✗'}</span><span class="trunc">${r.command}</span>${r.ok ? html`<span class="h">${r.host}</span>` : html`<span class="bad">exit ${r.exit}</span>`}</div>`)}
    </div>
  </div>`;
}

function dock(pending, now) {
  const p = pending[0];
  return html`<nav class="dock" aria-label="Main">
    ${p ? html`<a class="dk pend" href="#" data-request="${p.id}">${icon('bell', 'i i-s')}${pending.length} · ${clock((p.expiresAt - now) / 1000)}</a>` : ''}
    <a class="dk on" href="#" aria-label="Machines" aria-current="page">${icon('laptop')}</a>
    <a class="dk" href="#" aria-label="Log" aria-disabled="true">${icon('log')}</a>
    <a class="dk" href="#" aria-label="Settings" aria-disabled="true">${icon('gear')}</a>
  </nav>`;
}

export function homeView(s, now) {
  const m = s.machines.find((x) => x.id === s.selected);
  if (!m || !s.detail) return html``;
  const { pending, grants, recent } = s.detail;
  return html`${rail(s.machines, s.selected)}
    ${hero(m, now)}
    ${pending.map((p) => pendingPane(p, now))}
    ${grantsPane(grants, now, !pending.length)}
    ${activityPane(m, recent, !pending.length && !grants.length)}
    ${dock(pending, now)}`;
}
