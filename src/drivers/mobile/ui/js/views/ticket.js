// The ticket: a normal command (B3.2, B3.2a–e), its Face ID step (B3.3), the root
// ticket with its hold (B4.1) and root's Face ID step (B4.1b). Only draws.
//
// tk = { request, machine, duration, phase: 'choose'|'faceid', hold: 0..1, index, total, sheet }
//
// `sheet`: draw the design's Face ID sheet during the step. Only in the browser, where
// the step is faked (faceid.js); inside the app iOS shows its own prompt (rpc.js).

import { html, icon, clock } from '../dom.js';
import { DURATIONS, commandText, duration } from '../backend/contract.js';
import { hhmm, hatch, rootBand } from './parts.js';
import { t, th } from '../i18n.js';

// The allow button's words for the chosen duration: `ticket.allow.<id>`, `ticket.root.<id>`.
function subtitle(r, d, on, now) {
  if (d.id === 'once') return t(r.root ? 'ticket.sub.this_one' : 'ticket.sub.this_command');
  if (d.ms == null) return t('ticket.sub.until_lock');
  if (on) return t('ticket.sub.until', { time: hhmm(now + d.ms) });
  return t(r.root ? 'ticket.sub.root' : 'ticket.sub.any');
}

// The durations the desktop offers now (§4 Request.durations): root's periods only while
// Allow sudo for a while is on there (mobile milestone 17's real check: they showed
// while it was off, and the answer was refused).
function offered(r) {
  const all = DURATIONS[r.root ? 'root' : 'normal'];
  return r.durations ? all.filter((d) => r.durations.includes(d.id)) : all;
}

function options(tk, now) {
  const r = tk.request;
  const list = offered(r);
  const busy = tk.phase !== 'choose';
  return html`<div class="opts ${r.root ? 'four danger' : 'five'}" role="radiogroup" aria-label="${t('ticket.how_long')}">${list.map((d) => {
    const on = d.id === tk.duration;
    return html`<button class="opt${d.ms == null ? ' wide' : ''}" aria-pressed="${on}" data-duration="${d.id}" data-key="opt-${d.id}"${busy ? html` disabled` : ''}><b>${t(d.label)}</b><span>${subtitle(r, d, on, now)}</span></button>`;
  })}</div>`;
}

function laterRow(busy) {
  return html`<div class="row" style="padding: 0 12px; gap: 10px${busy ? '; opacity: .45' : ''}"><button class="rb" data-action="later" data-key="later" style="width: auto; padding: 0 12px 0 8px; display: inline-flex; gap: 4px; font-size: 14px; font-weight: 600; color: var(--text-primary)"${busy ? html` disabled` : ''}>${icon('chev-d', 'i i-s')}${t('ticket.later')}</button>${busy ? '' : html`<span class="grow" style="font-size: 12.5px; color: var(--text-tertiary)">${t('ticket.later_hint')}</span>`}</div>`;
}

const faceid = html`<div class="faceid" style="top: 330px" role="img" aria-label="Face ID">${icon('faceid')}Face ID</div>`;

function normal(tk, now) {
  const r = tk.request;
  const m = tk.machine;
  const left = (r.expiresAt - now) / 1000;
  const pct = Math.max(0, Math.min(100, (left / ((r.expiresAt - r.askedAt) / 1000)) * 100));
  const busy = tk.phase === 'faceid';
  const dim = busy ? html` style="opacity: .5"` : '';
  const args = t('ticket.args', { count: r.argv.length });
  return html`<div class="layer-body ticket" style="gap: 12px">
    <div class="drain"><i style="width: ${pct.toFixed(1)}%"></i></div>
    ${laterRow(busy)}
    <div class="mband ${m.colour}"><span class="mav">${icon(m.kind)}</span><span class="col grow"><span class="nm">${m.name}</span><span class="sm">${t('ticket.position', { index: tk.index, total: tk.total })} · ${t('ticket.denied_at')}</span></span><span class="timer">${clock(left)}</span></div>
    <div style="padding: 4px 16px 0; font-size: 22px; font-weight: 650; letter-spacing: -0.015em${busy ? '; opacity: .5' : ''}">${th('ticket.wants', { caller: html`<span class="info-t">${r.caller}</span>` })}</div>
    <div class="term"${dim}><div class="cmd"><span class="p">$ </span>${commandText(r.argv, r.kind)}</div><div class="meta">${args} · ${t('ticket.exact')}</div></div>
    <div class="tiles"${dim}>
      <div class="tile"><span class="k">${t('ticket.tile.host')}</span><span class="v mono trunc">${r.host}</span></div>
      <div class="tile"><span class="k">${t('ticket.tile.through')}</span><span class="v mono">${r.jump ? html`${icon('jump', 'i i-s faint')}${r.jump}` : t('ticket.tile.direct')}</span></div>
      <div class="tile"><span class="k">${t('ticket.tile.as')}</span><span class="v mono">${r.user} <span class="badge">${t('ticket.tile.not_root')}</span></span></div>
      <div class="tile"><span class="k">${t('ticket.tile.agent')}</span><span class="v info-t">${icon('agent', 'i i-s')}${r.caller}</span></div>
    </div>
    ${options(tk, now)}
    <p class="scope">${th('ticket.scope', { host: html`<span class="mono">${r.host}</span>` })}</p>
    <div style="margin-top: auto; padding-bottom: 30px; display: flex; flex-direction: column; gap: 2px">
      ${busy
        ? html`<button class="btn btn-primary" style="height: 58px; border-radius: 29px; margin: 0 12px; opacity: .6" disabled><span class="spin" style="border-color: rgba(26,15,6,.3); border-top-color: #1A0F06"></span>${t(`ticket.allow.${tk.duration}`)}</button>`
        : html`<button class="btn btn-primary" style="height: 58px; border-radius: 29px; margin: 0 12px" data-action="allow" data-key="allow">${icon('faceid')}${t(`ticket.allow.${tk.duration}`)}</button>`}
      <button class="deny" data-action="deny" data-key="deny"${busy ? html` style="opacity: .4" disabled` : ''}>${t('ticket.deny')}</button>
    </div>
  </div>${busy && tk.sheet ? faceid : ''}`;
}

function root(tk, now) {
  const r = tk.request;
  const m = tk.machine;
  const left = (r.expiresAt - now) / 1000;
  const pct = Math.max(0, Math.min(100, (left / ((r.expiresAt - r.askedAt) / 1000)) * 100));
  const busy = tk.phase === 'faceid';
  const dim = busy ? '; opacity: .5' : '';
  const fill = busy ? 1 : tk.hold;
  // The label turns to the danger's ink once the fill has passed under it.
  const ink = fill > 0.5 ? html` style="color: var(--text-on-danger)"` : '';
  return html`${hatch}<div class="layer-body ticket" style="gap: 12px">
    ${rootBand(t('root.band.sudo'), clock(left), { overlap: true })}
    <div class="drain danger"><i style="width: ${pct.toFixed(1)}%"></i></div>
    ${laterRow(busy)}
    <div class="mband ${m.colour}"><span class="mav">${icon(m.kind)}</span><span class="col grow"><span class="nm">${m.name}</span><span class="sm">${m.os} · ${t('ticket.position', { index: tk.index, total: tk.total })}</span></span></div>
    <div style="padding: 0 16px; font-size: 22px; font-weight: 650; letter-spacing: -0.015em; line-height: 1.2${dim}">${th('ticket.wants_root', { caller: html`<span class="info-t">${r.caller}</span>`, root: html`<span class="danger-t">root</span>` })}</div>
    <div class="term" style="box-shadow: inset 0 0 0 1.5px #5E2A22${dim}"><div class="cmd"><span class="p">$ </span><span class="add">sudo --</span> ${commandText(r.argv, r.kind)}</div><div class="meta">${th('ticket.sudo_added', { sudo: html`<span style="color: #EE7A66">sudo --</span>` })}</div></div>
    <div class="tiles"${busy ? html` style="opacity: .5"` : ''}>
      <div class="tile"><span class="k">${t('ticket.tile.host')}</span><span class="v mono">${r.host}</span></div>
      <div class="tile"><span class="k">${t('ticket.tile.through')}</span><span class="v mono">${r.jump ? html`${icon('jump', 'i i-s faint')}${r.jump}` : t('ticket.tile.direct')}</span></div>
      <div class="tile danger"><span class="k" style="color: var(--danger)">${t('ticket.tile.as')}</span><span class="v mono">${r.user} → <span class="danger-t">root</span></span></div>
      <div class="tile"><span class="k">${t('ticket.tile.password')}</span><span class="v" style="font-size: 12.5px; font-weight: 500; color: var(--text-secondary)">${t('ticket.tile.password_value')}</span></div>
    </div>
    ${options(tk, now)}
    <p class="scope"${busy ? html` style="opacity: .5"` : ''}>${th(offered(r).length > 1 ? 'ticket.scope_root' : 'ticket.scope_root_once', { host: html`<span class="mono">${r.host}</span>` })}</p>
    <div style="margin-top: auto; padding-bottom: 30px; display: flex; flex-direction: column; gap: 2px">
      <button class="hold danger" data-action="hold" data-key="hold" aria-label="${t('ticket.hold_label')}"${busy ? html` disabled` : ''}><span class="fill" style="width: ${(fill * 100).toFixed(1)}%"></span><span class="lbl"${ink}>${icon('faceid')}${busy ? t(`ticket.root.${tk.duration}`) : t('ticket.hold')}</span></button>
      <button class="deny" data-action="deny" data-key="deny"${busy ? html` style="opacity: .4" disabled` : ''}>${t('ticket.deny')}</button>
    </div>
  </div>${busy && tk.sheet ? faceid : ''}`;
}

export function ticketView(tk, now) {
  if (!duration(tk.request.root, tk.duration)) throw new Error(`ticket: ${tk.duration} is not offered`);
  return tk.request.root ? root(tk, now) : normal(tk, now);
}

// B4.3: the request ran out (0:00) while its ticket was open. Flint denied it on the
// computer and told the agent `approval_timeout`; nothing ran (milestone 106).
export function expiredView(ex) {
  const r = ex.request;
  const m = ex.machine ?? { name: '', kind: 'laptop', colour: '' };
  const lede = r.host
    ? th('expired.lede', { caller: r.caller, waited: clock((r.expiresAt - r.askedAt) / 1000), code: html`<span class="mono" style="color: var(--text-primary)">approval_timeout</span>`, host: r.host })
    : th('expired.lede_vault', { caller: r.caller, waited: clock((r.expiresAt - r.askedAt) / 1000), code: html`<span class="mono" style="color: var(--text-primary)">approval_timeout</span>` });
  const meta = [r.host, r.caller, t(r.root ? 'home.root' : 'home.not_root')].filter(Boolean).join(' · ');
  return html`<div class="layer-body ticket ${m.colour}" style="gap: 12px">
    <div class="drain"><i style="width: 0%"></i></div>
    <div class="mband ${m.colour}" style="opacity: .7"><span class="mav">${icon(m.kind)}</span><span class="col grow"><span class="nm">${m.name}</span><span class="sm">${t('expired.band', { asked: hhmm(r.askedAt), expired: hhmm(r.expiresAt) })}</span></span><span class="timer" style="color: var(--text-tertiary)">0:00</span></div>
    <div class="hero" style="padding-top: 26px">
      <span class="bigst warn-t">${t('expired.title')}</span>
      <span class="lede">${lede}</span>
    </div>
    <div class="term" style="opacity: .55; margin-top: 8px"><div class="cmd" style="text-decoration: line-through"><span class="p">$ </span>${r.root ? 'sudo -- ' : ''}${commandText(r.argv, r.kind)}</div><div class="meta">${meta}</div></div>
    <div style="margin: auto 16px 40px"><button class="btn btn-secondary" data-action="expiredOk" data-key="expiredOk" style="width: 100%; height: 58px; border-radius: 29px">${t('expired.ok')}</button></div>
  </div>`;
}
