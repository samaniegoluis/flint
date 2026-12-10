// A live grant on its own screen (milestone 105): B6.1 (what it allows and who gave it),
// B6.2 (Stop it now?, no Face ID: stopping gives nothing) and B6.3 (stopped). Markup
// follows docs/mobile/design/screens/b/6-*; it only draws.
//
// gs = { grant, machine, phase: 'view'|'confirm'|'stopping'|'stopped', stoppedAt, live }
//
// B6.1's tail is the grant's live view (milestone 107): what ran under it, the
// separator, and each command as it starts and ends (gs.live, contract.js `live`);
// B6.3's tail shows the stop's own line.

import { html, icon, clock } from '../dom.js';
import { grantScope, grantWhere, hhmm, liveTail, longClock } from './parts.js';
import { t, th } from '../i18n.js';

function nav(m) {
  return html`<div class="navb"><button class="rb" data-action="grantBack" data-key="grantBack" aria-label="${t('grantv.back')}">${icon('chev-l', 'i')}</button><span class="mchip"><span class="dot">${icon(m.kind ?? 'laptop', 'i i-s')}</span>${m.name}</span><span style="width: 40px"></span></div>`;
}

/** "1 h 25 m", "25 m", "under a minute": how long a grant was open. */
export function ranFor(ms) {
  const m = Math.floor(Math.max(0, ms) / 60_000);
  // Kept on one line: "1 h 25 m" never breaks between a number and its unit.
  const nb = (text) => text.replace(/ /g, '\u00a0');
  if (m < 1) return t('grantv.ran.under_minute');
  if (m < 60) return nb(t('grantv.ran.minutes', { m }));
  return nb(t('grantv.ran.hours', { h: Math.floor(m / 60), m: m % 60 }));
}

function scopeOf(g) {
  return grantScope(g, { sentence: true });
}

// Who gave it, as B6.1's Approved row says: this iPhone (Face ID), another phone, or
// the computer, and when.
function approvedOf(g, m) {
  const a = g.approved ?? {};
  const at = a.at || g.startedAt;
  const when = at ? ` · ${hhmm(at)}` : '';
  if (a.by === 'phone') return a.device && a.device === m.device ? `${t('grantv.approved.this_phone')}${when}` : `${t('grantv.approved.other_phone')}${when}`;
  return `${t('grantv.approved.desk', { machine: m.name })}${when}`;
}

function big(g, now, faded) {
  const style = 'font-size: 48px; font-weight: 650; letter-spacing: -0.035em; line-height: 1.05';
  if (g.untilLocked) return html`<span class="row" style="gap: 12px; ${style}">${faded ? '' : html`<span style="color: var(--success); display: inline-flex">${icon('lock', 'i i-l')}</span>`}${t('grant.until_locked')}</span>`;
  const left = Math.max(0, (g.endsAt - now) / 1000);
  return html`<span class="mono${g.root ? ' danger-t' : ''}" style="${style}">${g.root ? clock(left) : longClock(left)}</span>`;
}

function since(g) {
  return t('grantv.since', { caller: g.caller, time: hhmm(g.startedAt) });
}

// B6.1.
function viewOf(gs, now) {
  const { grant: g, machine: m } = gs;
  const lede = g.untilLocked ? t('grantv.lede.lock', { machine: m.name }) : t('grantv.lede.until', { time: hhmm(g.endsAt) });
  return html`${nav(m)}
    <div class="hero" style="padding-top: 6px; gap: 4px">
      <span class="mlabel" style="color: var(--info)">${icon('agent', 'i i-s')}${since(g)}</span>
      ${big(g, now, false)}
      <span class="lede">${lede}</span>
    </div>
    <p class="scope">${scopeOf(g)}</p>
    <dl class="kvb" style="margin-top: 4px">
      <dt>${t('grantv.hosts')}</dt><dd>${g.all || (!g.hosts.length && !(g.groups ?? []).length) ? t('grantv.whole_vault') : grantWhere(g)}</dd>
      <dt>${t('grantv.root')}</dt><dd>${g.root ? html`<span class="danger-t strong">${t('grantv.yes')}</span>` : t('grantv.no')}</dd>
      <dt>${t('grantv.approved')}</dt><dd>${approvedOf(g, m)}</dd>
    </dl>
    <div class="pane">
      <div class="pane-h"><span class="sect grow" style="padding: 0" data-key="grantRan">${t('grantv.ran_under', { count: g.ran ?? 0 })}</span><button class="mono accent-t" data-action="grantLog" data-key="grantLog" style="font-size: 11.5px; padding: 0">${t('grantv.log')}</button></div>
      ${gs.live?.loaded ? html`<div class="tail">${liveTail(gs.live, { machine: m })}</div>` : ''}
    </div>
    <div style="margin: auto 16px 40px"><button class="btn btn-danger" data-action="grantStopAsk" data-key="grantStopAsk" style="width: 100%; height: 58px; border-radius: 29px">${icon('stop', 'i i-s')}${t('grantv.stop')}</button></div>`;
}

// B6.2, and its Yes while the machine has not answered yet.
function confirmOf(gs, now) {
  const { grant: g, machine: m } = gs;
  const busy = gs.phase === 'stopping';
  const lost = g.hosts.length
    ? th('grantv.confirm.body', { caller: g.caller, hosts: g.hosts.map((h, i) => html`${i ? (i === g.hosts.length - 1 ? t('grantv.and') : ', ') : ''}<span class="mono" style="color: var(--text-primary)">${h}</span>`), machine: m.name })
    : th('grantv.confirm.body_vault', { caller: g.caller, machine: m.name });
  return html`${nav(m)}
    <div class="hero" style="padding-top: 6px; gap: 4px; opacity: .45">
      <span class="mlabel" style="color: var(--info)">${since(g)}</span>
      ${big(g, now, true)}
      <span class="lede">${scopeOf(g)}</span>
    </div>
    <div style="margin: auto 12px 30px; border-radius: 28px; padding: 18px; background: var(--danger-subtle); box-shadow: inset 0 0 0 1.5px var(--danger-border); display: flex; flex-direction: column; gap: 14px">
      <span style="font-size: 20px; font-weight: 650; letter-spacing: -0.01em">${t('grantv.confirm.title')}</span>
      <span style="font-size: 14.5px; color: var(--text-secondary); line-height: 1.45">${lost}</span>
      <button class="btn btn-danger" data-action="grantStopYes" data-key="grantStopYes" style="height: 58px; border-radius: 29px"${busy ? html` aria-disabled="true" disabled` : ''}>${busy ? html`<span class="spin" style="width: 16px; height: 16px"></span>` : icon('stop', 'i i-s')}${t('grantv.confirm.yes')}</button>
      <button class="deny" data-action="grantStopKeep" data-key="grantStopKeep" style="height: 36px"${busy ? html` aria-disabled="true" disabled` : ''}>${t('grantv.confirm.keep')}</button>
    </div>`;
}

// B6.3.
function stoppedOf(gs) {
  const { grant: g, machine: m } = gs;
  const ran = ranFor(gs.stoppedAt - g.startedAt);
  const lede = g.untilLocked
    ? th('grantv.stopped.lede_lock', { time: html`<span class="mono" style="color: var(--text-primary)">${hhmm(gs.stoppedAt)}</span>`, ran })
    : th('grantv.stopped.lede_time', { time: html`<span class="mono" style="color: var(--text-primary)">${hhmm(gs.stoppedAt)}</span>`, ran });
  return html`${nav(m)}
    <div class="hero" style="padding-top: 6px; gap: 4px">
      <span class="mlabel" style="color: var(--text-tertiary)">${t(g.root ? 'grantv.stopped.label_root' : 'grantv.stopped.label', { caller: g.caller })}</span>
      <span style="font-size: 56px; font-weight: 650; letter-spacing: -0.04em; line-height: 1.05">${t('grantv.stopped.title')}</span>
      <span class="lede">${lede}</span>
    </div>
    <div class="drain" style="margin: 0 16px; height: 8px; border-radius: 4px"><i style="width: 0%"></i></div>
    <div class="pane" style="margin-top: 8px">
      <div class="pane-h"><span class="sect grow" style="padding: 0">${t('grantv.stopped.log', { machine: m.name })}</span></div>
      <div class="tail">
        <div class="tl fresh"><span class="ts">${hhmm(gs.stoppedAt)}</span><span style="color: var(--accent-text)">■</span><span class="trunc">${t('grantv.stopped.line')}</span><span class="h">${g.hosts.join(', ')}</span></div>
      </div>
    </div>
    <p style="padding: 4px 20px 0; font-size: 13.5px; color: var(--text-tertiary); line-height: 1.45">${t('grantv.stopped.note', { caller: g.caller, hosts: g.all || (!g.hosts.length && !(g.groups ?? []).length) ? t('grant.where.vault') : [...g.hosts, ...(g.groups ?? [])].join(', ') })}</p>`;
}

export function grantView(gs, now) {
  const body = gs.phase === 'stopped' ? stoppedOf(gs) : gs.phase === 'view' ? viewOf(gs, now) : confirmOf(gs, now);
  return html`<div class="layer-body scr ${gs.machine.colour}" style="gap: 12px">${body}</div>`;
}
