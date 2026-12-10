// What an answer leaves on screen: allowed (B3.4, B3.4b), ran as root (B4.1c) and
// denied (B4.2). The result first, then the first live line when it arrives. Only draws.
//
// res = { allow, request, grant, duration, machine, line, waiting }

import { html, icon, clock } from '../dom.js';
import { commandText } from '../backend/contract.js';
import { grantLine, hatch, hhmm, liveDot, liveTail, rootBand, tailLine } from './parts.js';
import { t, th } from '../i18n.js';

// The title for the duration: `result.allowed.<id>`, `result.root.<id>`.

const until = (ms) => html`<span class="mono" style="color: var(--text-primary)">${hhmm(ms)}</span>`;

function lede(res) {
  const { request: r, grant: g, machine: m } = res;
  const p = { caller: r.caller, host: r.host, machine: m.name };
  if (r.root) {
    return g
      ? th('result.lede.root_grant', { ...p, until: until(g.endsAt) })
      : th('result.lede.root_once', { ...p, sudo: html`<span class="mono danger-t">sudo --</span>` });
  }
  if (!g) return th('result.lede.once', p);
  if (g.untilLocked) return th('result.lede.lock', p);
  return th('result.lede.grant', { ...p, until: until(g.endsAt) });
}

function buttons(res) {
  const back = t('result.back', { machine: res.machine.name });
  if (!res.waiting) {
    return html`<div style="margin: auto 16px 40px; display: flex; flex-direction: column; gap: 6px"><button class="btn btn-secondary" style="height: 58px; border-radius: 29px" data-action="back" data-key="back">${back}</button></div>`;
  }
  return html`<div style="margin: auto 16px 40px; display: flex; flex-direction: column; gap: 6px">
    <button class="btn btn-primary" style="height: 58px; border-radius: 29px" data-action="next" data-key="next">${t('result.next', { count: res.waiting })}</button>
    <button class="deny" data-action="back" data-key="back">${back}</button>
  </div>`;
}

// The live view the result opens (milestone 107, DM-014): what ran under the grant or
// the request, as it starts and ends, over the separator. Before its first page (or
// without one), the first line the machine's state brought (`ran`).
function live(res, first) {
  const lv = res.live;
  if (!lv?.loaded && !res.line) return '';
  const body = lv?.loaded
    ? liveTail(lv.fresh.length || !res.line ? lv : { ...lv, fresh: [res.line] }, { host: false })
    : tailLine(res.line, { host: false });
  return html`<div class="pane" style="margin-top: ${first ? 26 : 12}px">
    <div class="pane-h">${liveDot}<span class="sect grow" style="padding: 0">${t('home.live')}</span></div>
    <div class="tail">${body}</div>
  </div>`;
}

function allowed(res, now) {
  const { request: r, grant: g, machine: m } = res;
  const mark = r.root
    ? html`<span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--danger-subtle); color: var(--danger); box-shadow: inset 0 0 0 1.5px var(--danger-border)">${icon('check', 'i i-l', 'stroke-width: 2.6')}</span>`
    : html`<span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--success); color: var(--surface-base)">${icon('check', 'i i-l', 'stroke-width: 2.6')}</span>`;
  const band = r.root
    ? rootBand(g ? t('root.band.minutes', { n: res.duration.replace('m', '') }) : t('root.band.once'), g ? clock((g.endsAt - now) / 1000) : t('root.band.done'))
    : '';
  return html`${r.root ? hatch : ''}<div class="layer-body ${m.colour}">
    ${band}
    <div class="hero" style="padding-top: ${r.root ? 40 : 60}px; gap: 10px">
      ${mark}
      <span class="mlabel" style="margin-top: 10px">${m.name} · ${r.host}</span>
      <span class="bigst">${th(`result.${r.root ? 'root' : 'allowed'}.${res.duration}`)}</span>
      <span class="lede">${lede(res)}</span>
    </div>
    ${g ? html`<div class="pane" style="margin-top: 26px">${grantLine(g, now, { countdown: true, first: true })}</div>` : ''}
    ${live(res, !g)}
    ${buttons(res)}
  </div>`;
}

function denied(res) {
  const { request: r, machine: m } = res;
  const line = res.line ?? { at: res.at, denied: true, command: (r.root ? 'sudo -- ' : '') + commandText(r.argv, r.kind) };
  return html`<div class="layer-body ${m.colour}">
    <div class="hero" style="padding-top: 60px; gap: 10px">
      <span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--surface-active); color: var(--text-primary)">${icon('x', 'i i-l', 'stroke-width: 2.4')}</span>
      <span class="mlabel" style="margin-top: 10px">${m.name} · ${r.host}</span>
      <span class="bigst">${t('result.denied')}</span>
      <span class="lede">${t('result.denied_lede', { caller: r.caller })}</span>
    </div>
    <div class="pane" style="margin-top: 26px"><div class="tail">${tailLine(line)}</div></div>
    ${buttons(res)}
  </div>`;
}

export function resultView(res, now) {
  return res.allow ? allowed(res, now) : denied(res);
}
