// What an answer leaves on screen: allowed (B3.4, B3.4b), ran as root (B4.1c) and
// denied (B4.2). The result first, then the first live line when it arrives. Only draws.
//
// res = { allow, request, grant, duration, machine, line, waiting }

import { html, icon, clock } from '../dom.js';
import { commandText } from '../backend/contract.js';
import { grantLine, hatch, hhmm, liveDot, rootBand, tailLine } from './parts.js';

const ALLOWED_TITLE = {
  once: html`Allowed<br>once`,
  '15m': html`Allowed for<br>15 minutes`,
  '1h': html`Allowed for<br>1 hour`,
  '4h': html`Allowed for<br>4 hours`,
  locked: html`Allowed<br>until locked`,
};
const ROOT_TITLE = {
  once: html`Ran as root,<br>once`,
  '2m': html`Root for<br>2 minutes`,
  '5m': html`Root for<br>5 minutes`,
  '15m': html`Root for<br>15 minutes`,
};

const until = (ms) => html`<span class="mono" style="color: var(--text-primary)">${hhmm(ms)}</span>`;

function lede(res) {
  const { request: r, grant: g, machine: m } = res;
  if (r.root) {
    return g
      ? html`${r.caller} can run any command as root on ${r.host}, no more asking, until ${until(g.endsAt)}.`
      : html`Flint added <span class="mono danger-t">sudo --</span> and ran this one command. ${r.caller}'s next root command asks again.`;
  }
  if (!g) return html`Only this command ran. Nothing stays open: ${r.caller}'s next command on ${r.host} asks again.`;
  if (g.untilLocked) return html`${r.caller} can run any command on ${r.host}, no more asking, until the vault on ${m.name} locks. Stop it any time.`;
  return html`${r.caller} can run any command on ${r.host}, no more asking, until ${until(g.endsAt)}. Stop it any time.`;
}

function buttons(res) {
  const back = `Back to ${res.machine.name}`;
  if (!res.waiting) {
    return html`<div style="margin: auto 16px 40px; display: flex; flex-direction: column; gap: 6px"><button class="btn btn-secondary" style="height: 58px; border-radius: 29px" data-action="back" data-key="back">${back}</button></div>`;
  }
  return html`<div style="margin: auto 16px 40px; display: flex; flex-direction: column; gap: 6px">
    <button class="btn btn-primary" style="height: 58px; border-radius: 29px" data-action="next" data-key="next">Next request · ${res.waiting} waiting</button>
    <button class="deny" data-action="back" data-key="back">${back}</button>
  </div>`;
}

function live(res, first) {
  if (!res.line) return '';
  return html`<div class="pane" style="margin-top: ${first ? 26 : 12}px">
    <div class="pane-h">${liveDot}<span class="sect grow" style="padding: 0">Live</span></div>
    <div class="tail">${tailLine(res.line, { host: false })}</div>
  </div>`;
}

function allowed(res, now) {
  const { request: r, grant: g, machine: m } = res;
  const mark = r.root
    ? html`<span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--danger-subtle); color: var(--danger); box-shadow: inset 0 0 0 1.5px var(--danger-border)">${icon('check', 'i i-l', 'stroke-width: 2.6')}</span>`
    : html`<span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--success); color: var(--surface-base)">${icon('check', 'i i-l', 'stroke-width: 2.6')}</span>`;
  const band = r.root
    ? rootBand(g ? `${res.duration.replace('m', '')} MIN` : 'ONCE', g ? clock((g.endsAt - now) / 1000) : 'done')
    : '';
  return html`${r.root ? hatch : ''}<div class="layer-body ${m.colour}">
    ${band}
    <div class="hero" style="padding-top: ${r.root ? 40 : 60}px; gap: 10px">
      ${mark}
      <span class="mlabel" style="margin-top: 10px">${m.name} · ${r.host}</span>
      <span class="bigst">${(r.root ? ROOT_TITLE : ALLOWED_TITLE)[res.duration]}</span>
      <span class="lede">${lede(res)}</span>
    </div>
    ${g ? html`<div class="pane" style="margin-top: 26px">${grantLine(g, now, { countdown: true, first: true })}</div>` : ''}
    ${live(res, !g)}
    ${buttons(res)}
  </div>`;
}

function denied(res) {
  const { request: r, machine: m } = res;
  const line = res.line ?? { at: res.at, denied: true, command: (r.root ? 'sudo -- ' : '') + commandText(r.argv) };
  return html`<div class="layer-body ${m.colour}">
    <div class="hero" style="padding-top: 60px; gap: 10px">
      <span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--surface-active); color: var(--text-primary)">${icon('x', 'i i-l', 'stroke-width: 2.4')}</span>
      <span class="mlabel" style="margin-top: 10px">${m.name} · ${r.host}</span>
      <span class="bigst">Denied.</span>
      <span class="lede">Nothing ran. ${r.caller} was told no and may ask again.</span>
    </div>
    <div class="pane" style="margin-top: 26px"><div class="tail">${tailLine(line)}</div></div>
    ${buttons(res)}
  </div>`;
}

export function resultView(res, now) {
  return res.allow ? allowed(res, now) : denied(res);
}
