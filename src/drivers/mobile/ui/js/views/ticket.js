// The ticket: a normal command (B3.2, B3.2a–e), its Face ID step (B3.3), the root
// ticket with its hold (B4.1) and root's Face ID step (B4.1b). Only draws.
//
// t = { request, machine, duration, phase: 'choose'|'faceid', hold: 0..1, index, total, sheet }
//
// `sheet`: draw the design's Face ID sheet during the step. Only in the browser, where
// the step is faked (faceid.js); inside the app iOS shows its own prompt (rpc.js).

import { html, icon, clock } from '../dom.js';
import { DURATIONS, commandText, duration } from '../backend/contract.js';
import { hhmm, hatch, rootBand } from './parts.js';

const ALLOW_LABEL = {
  once: 'Allow once',
  '15m': 'Allow for 15 min',
  '1h': 'Allow for 1 hour',
  '4h': 'Allow for 4 hours',
  lock: 'Allow until locked',
};
const ROOT_LABEL = { once: 'Root, once', '2m': 'Root for 2 minutes', '5m': 'Root for 5 minutes', '15m': 'Root for 15 minutes' };

function subtitle(r, d, on, now) {
  if (d.id === 'once') return r.root ? 'this one' : 'this command';
  if (d.ms == null) return 'until the vault on this machine locks';
  if (on) return `until ${hhmm(now + d.ms)}`;
  return r.root ? 'root' : 'any command';
}

function options(t, now) {
  const r = t.request;
  const list = DURATIONS[r.root ? 'root' : 'normal'];
  const busy = t.phase !== 'choose';
  return html`<div class="opts ${r.root ? 'four danger' : 'five'}" role="radiogroup" aria-label="How long">${list.map((d) => {
    const on = d.id === t.duration;
    return html`<button class="opt${d.ms == null ? ' wide' : ''}" aria-pressed="${on}" data-duration="${d.id}" data-key="opt-${d.id}"${busy ? html` disabled` : ''}><b>${d.label}</b><span>${subtitle(r, d, on, now)}</span></button>`;
  })}</div>`;
}

function laterRow(busy) {
  return html`<div class="row" style="padding: 0 12px; gap: 10px${busy ? '; opacity: .45' : ''}"><button class="rb" data-action="later" data-key="later" style="width: auto; padding: 0 12px 0 8px; display: inline-flex; gap: 4px; font-size: 14px; font-weight: 600; color: var(--text-primary)"${busy ? html` disabled` : ''}>${icon('chev-d', 'i i-s')}Later</button>${busy ? '' : html`<span class="grow" style="font-size: 12.5px; color: var(--text-tertiary)">keeps waiting · or swipe down</span>`}</div>`;
}

const faceid = html`<div class="faceid" style="top: 330px" role="img" aria-label="Face ID">${icon('faceid')}Face ID</div>`;

function normal(t, now) {
  const r = t.request;
  const m = t.machine;
  const left = (r.expiresAt - now) / 1000;
  const pct = Math.max(0, Math.min(100, (left / ((r.expiresAt - r.askedAt) / 1000)) * 100));
  const busy = t.phase === 'faceid';
  const dim = busy ? html` style="opacity: .5"` : '';
  const args = r.argv.length === 1 ? '1 argument' : `${r.argv.length} arguments`;
  return html`<div class="layer-body ticket" style="gap: 12px">
    <div class="drain"><i style="width: ${pct.toFixed(1)}%"></i></div>
    ${laterRow(busy)}
    <div class="mband ${m.colour}"><span class="mav">${icon(m.kind)}</span><span class="col grow"><span class="nm">${m.name}</span><span class="sm">request ${t.index} of ${t.total} · denied at 0:00</span></span><span class="timer">${clock(left)}</span></div>
    <div style="padding: 4px 16px 0; font-size: 22px; font-weight: 650; letter-spacing: -0.015em${busy ? '; opacity: .5' : ''}"><span class="info-t">${r.caller}</span> wants to run</div>
    <div class="term"${dim}><div class="cmd"><span class="p">$ </span>${commandText(r.argv)}</div><div class="meta">${args} · runs exactly as shown</div></div>
    <div class="tiles"${dim}>
      <div class="tile"><span class="k">Host</span><span class="v mono trunc">${r.host}</span></div>
      <div class="tile"><span class="k">Through</span><span class="v mono">${r.jump ? html`${icon('jump', 'i i-s faint')}${r.jump}` : 'direct'}</span></div>
      <div class="tile"><span class="k">As</span><span class="v mono">${r.user} <span class="badge">not root</span></span></div>
      <div class="tile"><span class="k">Agent</span><span class="v info-t">${icon('agent', 'i i-s')}${r.caller}</span></div>
    </div>
    ${options(t, now)}
    <p class="scope">Once: only this command. 15 min, 1 h, 4 h or until locked: any command on <span class="mono">${r.host}</span>, no more asking.</p>
    <div style="margin-top: auto; padding-bottom: 30px; display: flex; flex-direction: column; gap: 2px">
      ${busy
        ? html`<button class="btn btn-primary" style="height: 58px; border-radius: 29px; margin: 0 12px; opacity: .6" disabled><span class="spin" style="border-color: rgba(26,15,6,.3); border-top-color: #1A0F06"></span>${ALLOW_LABEL[t.duration]}</button>`
        : html`<button class="btn btn-primary" style="height: 58px; border-radius: 29px; margin: 0 12px" data-action="allow" data-key="allow">${icon('faceid')}${ALLOW_LABEL[t.duration]}</button>`}
      <button class="deny" data-action="deny" data-key="deny"${busy ? html` style="opacity: .4" disabled` : ''}>Deny</button>
    </div>
  </div>${busy && t.sheet ? faceid : ''}`;
}

function root(t, now) {
  const r = t.request;
  const m = t.machine;
  const left = (r.expiresAt - now) / 1000;
  const pct = Math.max(0, Math.min(100, (left / ((r.expiresAt - r.askedAt) / 1000)) * 100));
  const busy = t.phase === 'faceid';
  const dim = busy ? '; opacity: .5' : '';
  const fill = busy ? 1 : t.hold;
  // The label turns to the danger's ink once the fill has passed under it.
  const ink = fill > 0.5 ? html` style="color: var(--text-on-danger)"` : '';
  return html`${hatch}<div class="layer-body ticket" style="gap: 12px">
    ${rootBand('SUDO', clock(left), { overlap: true })}
    <div class="drain danger"><i style="width: ${pct.toFixed(1)}%"></i></div>
    ${laterRow(busy)}
    <div class="mband ${m.colour}"><span class="mav">${icon(m.kind)}</span><span class="col grow"><span class="nm">${m.name}</span><span class="sm">${m.os} · request ${t.index} of ${t.total}</span></span></div>
    <div style="padding: 0 16px; font-size: 22px; font-weight: 650; letter-spacing: -0.015em; line-height: 1.2${dim}"><span class="info-t">${r.caller}</span> wants to run as <span class="danger-t">root</span></div>
    <div class="term" style="box-shadow: inset 0 0 0 1.5px #5E2A22${dim}"><div class="cmd"><span class="p">$ </span><span class="add">sudo --</span> ${commandText(r.argv)}</div><div class="meta"><span style="color: #EE7A66">sudo --</span> added by Flint · runs exactly as shown</div></div>
    <div class="tiles"${busy ? html` style="opacity: .5"` : ''}>
      <div class="tile"><span class="k">Host</span><span class="v mono">${r.host}</span></div>
      <div class="tile"><span class="k">Through</span><span class="v mono">${r.jump ?? 'direct'}</span></div>
      <div class="tile danger"><span class="k" style="color: var(--danger)">As</span><span class="v mono">${r.user} → <span class="danger-t">root</span></span></div>
      <div class="tile"><span class="k">Password</span><span class="v" style="font-size: 12.5px; font-weight: 500; color: var(--text-secondary)">typed by Flint, only if asked</span></div>
    </div>
    ${options(t, now)}
    <p class="scope"${busy ? html` style="opacity: .5"` : ''}>Once: only this command, as root. 2, 5 or 15 min: any command as root on <span class="mono">${r.host}</span>, no more asking. Root never runs until locked.</p>
    <div style="margin-top: auto; padding-bottom: 30px; display: flex; flex-direction: column; gap: 2px">
      <button class="hold danger" data-action="hold" data-key="hold" aria-label="Hold 2 seconds to run as root"${busy ? html` disabled` : ''}><span class="fill" style="width: ${(fill * 100).toFixed(1)}%"></span><span class="lbl"${ink}>${icon('faceid')}${busy ? ROOT_LABEL[t.duration] : 'Hold 2 s to run as root'}</span></button>
      <button class="deny" data-action="deny" data-key="deny"${busy ? html` style="opacity: .4" disabled` : ''}>Deny</button>
    </div>
  </div>${busy && t.sheet ? faceid : ''}`;
}

export function ticketView(t, now) {
  if (!duration(t.request.root, t.duration)) throw new Error(`ticket: ${t.duration} is not offered`);
  return t.request.root ? root(t, now) : normal(t, now);
}
