// Pairing (B1.0–B1.3b, mobile milestone 16): the first run, the pasted link and its
// errors, the code while the computer has not confirmed, paired, and ended. Markup
// follows docs/mobile/design/screens/b/1-*; it only draws. The link the person pasted
// is drawn back into its field and nowhere else.

import { html, icon } from '../dom.js';
import { t, th } from '../i18n.js';

// The design's four; Flint's accent stays the app's own (DM-052).
const COLOURS = ['mac', 'forge', 'win', 'tp'];

// Errors after which Continue becomes Try again (B1.1e: unreachable); the others keep
// Continue disabled until the link changes.
const RETRY = new Set(['unreachable', 'busy', 'failed']);

const bottom = (inner, gap = 6) => html`<div style="margin: auto 16px 40px; display: flex; flex-direction: column; gap: ${gap}px">${inner}</div>`;
const primary = (action, label, disabled = false, lead = '') => html`<button class="btn btn-primary" data-action="${action}" data-key="${action}"${disabled ? html` aria-disabled="true"` : ''} style="height: 58px; border-radius: 29px${disabled ? '; opacity: .45' : ''}">${lead}${label}</button>`;
const closeBar = () => html`<div class="navb"><button class="rb" data-action="pairClose" data-key="pairClose" aria-label="${t('pair.paste.close')}">${icon('x', 'i i-s')}</button><span></span></div>`;

// B1.0: home with nothing paired. Drawn in #app.
export function firstRunView(version) {
  const fact = (id, key) => html`<div class="rowb" style="font-size: 14px; color: var(--text-secondary); align-items: flex-start"><span class="accent-t" style="margin-top: 1px">${icon(id, 'i i-s')}</span><span class="grow" style="line-height: 1.4">${t(key)}</span></div>`;
  return html`<div class="mrail"><span class="mt" style="background: transparent; box-shadow: none; outline: 1.5px dashed var(--border-strong); outline-offset: -1.5px; color: var(--text-tertiary)"><span class="pip idle"></span>${t('pair.first.rail')}</span></div>
    <div class="hero" style="padding-top: 26px"><span class="mlabel" style="color: var(--accent-text)">${icon('faceid', 'i i-s')}${t('pair.first.label')}</span><span class="bigst">${th('pair.first.title')}</span><span class="lede">${t('pair.first.lede')}</span></div>
    <div class="pane" style="margin-top: 26px">${fact('shield-ok', 'pair.first.p1')}${fact('relay', 'pair.first.p2')}${fact('lock', 'pair.first.p3')}</div>
    ${version ? html`<p class="mono faint app-version">Flint ${version}</p>` : ''}
    ${bottom(primary('pairOpen', t('pair.first.cta'), false, icon('plus')))}`;
}

// The Flint › Settings › … path, its separators faint and its last step in the accent.
function path() {
  const steps = t('pair.paste.path').split(' › ');
  return steps.map((s, i) => (i === steps.length - 1
    ? html`<span class="accent-t">${s}</span>`
    : html`${s} <span class="faint">›</span> `));
}

// B1.1p, B1.1e, B1.3b.
function pasteView(p) {
  const err = p.error;
  const ring = err ? 'inset 0 0 0 2px var(--danger)' : 'inset 0 0 0 1px var(--border-default)';
  const empty = !p.link.trim();
  const retry = err && RETRY.has(err.code);
  const action = retry
    ? primary('pairContinue', t('pair.err.retry'), p.busy)
    : primary('pairContinue', t('pair.paste.continue'), p.busy || empty || !!err);
  return html`${closeBar()}
    <div class="hero" style="padding-top: 18px"><span class="mlabel" style="color: var(--accent-text)">${t(p.index > 1 ? 'pair.paste.step2' : 'pair.paste.step1')}</span><span class="bigst" style="font-size: 34px">${th('pair.paste.title')}</span></div>
    <div style="margin: 22px 16px 20px; font-family: var(--font-mono); font-size: 12.5px; line-height: 1.6; padding: 12px 14px; border-radius: 14px; background: var(--surface-raised); box-shadow: inset 0 0 0 1px var(--border-default)">${path()}</div>
    <label class="col" style="gap: 8px; margin: 0 16px"><span class="sect" style="padding: 0 4px">${t('pair.paste.field')}</span><span class="row pair-field${err ? ' bad' : ''}" style="gap: 10px; height: 56px; padding: 0 8px 0 16px; border-radius: 16px; background: var(--surface-raised); box-shadow: ${ring}"><input class="mono grow pair-input" data-key="pairLink" type="text" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="${t('pair.paste.placeholder')}" value="${p.link}" aria-invalid="${!!err}"><button class="btn btn-secondary sm" type="button" data-action="pairPaste" data-key="pairPaste" style="height: 40px">${icon('copy', 'i i-s')}${t('pair.paste.paste')}</button></span></label>
    ${err
      ? html`<span class="row danger-t" role="alert" style="gap: 8px; margin: 10px 20px 0; font-size: 14px; line-height: 1.4; align-items: flex-start"><span style="margin-top: 1px">${icon('alert', 'i i-s')}</span><span>${t(`pair.err.${err.code}`, { host: err.host || '—' })}</span></span>`
      : p.replaces
        // B1.1r (milestone 105): a computer already paired; not an error, Continue stays on.
        ? html`<span class="row ${p.replaces.colour}" role="status" data-key="pairReplaces" style="gap: 8px; margin: 10px 20px 0; font-size: 14px; line-height: 1.4; align-items: flex-start; color: var(--text-secondary)"><span style="margin-top: 1px; color: var(--m)">${icon('laptop', 'i i-s')}</span><span>${t('pair.paste.replaces', { name: p.replaces.name })}</span></span>`
        : html`<span class="faint" style="margin: 10px 20px 0; font-size: 13px">${t('pair.paste.hint')}</span>`}
    ${bottom(html`<span class="faint" style="font-size: 13px; line-height: 1.45; padding: 0 4px">${t('pair.paste.sealed')}</span>${action}`, 14)}`;
}

// The core sends the code in three groups of four (`4821 7730 9152`, domain.pair_code_from_digest).
function groupsOf(code) {
  const d = String(code ?? '').replace(/\D/g, '');
  return [d.slice(0, 4), d.slice(4, 8), d.slice(8, 12)];
}

function codeGrid(code, colour) {
  const groups = groupsOf(code);
  return html`<div class="${colour}" style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 26px 16px 0" role="img" aria-label="${t('pair.code.label', { code: groups.join(' ') })}">${groups.map((g) => html`<span class="mono" style="height: 76px; border-radius: 16px; display: grid; place-items: center; font-size: 28px; font-weight: 600; background: var(--surface-raised); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--m) 45%, transparent)">${g}</span>`)}</div>`;
}

function colourPane(p, kind) {
  return html`<div class="pane ${p.colour}" style="margin-top: 22px"><div class="rowb"><span class="mav sm">${icon(kind, 'i')}</span><span class="grow">${t('pair.code.colour')}</span><span class="row" role="radiogroup" aria-label="${t('pair.code.colours')}" style="gap: 8px">${COLOURS.map((c) => html`<button role="radio" data-colour="${c}" data-key="colour-${c}" aria-checked="${c === p.colour}" aria-label="${c}" style="width: 22px; height: 22px; border-radius: 50%; background: var(--m-${c});${c === p.colour ? html` box-shadow: 0 0 0 2px var(--surface-raised), 0 0 0 4px var(--m-${c})` : ''}"></button>`)}</span></div></div>`;
}

// B1.2a: the code, before the computer confirms.
function codeView(p) {
  return html`<div class="hero ${p.colour}" style="padding-top: 40px"><span class="mlabel">${icon('relay', 'i i-s')}${t('pair.code.via', { host: p.host })}</span><span class="bigst">${th('pair.code.title')}</span><span class="lede">${t('pair.code.lede')}</span></div>
    ${codeGrid(p.code, p.colour)}
    ${colourPane(p, 'laptop')}
    <span class="row faint" role="status" style="gap: 10px; justify-content: center; font-size: 14px; margin-top: 18px"><span class="pair-spin" style="width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--border-strong); border-top-color: var(--accent)"></span>${t('pair.code.wait')}</span>
    ${bottom(html`<button class="deny" data-action="pairNoMatch" data-key="pairNoMatch">${t('pair.code.nomatch')}</button>`)}`;
}

// B1.2: the computer confirmed; its name comes with its first hello. B1.2r (milestone
// 105): it replaced an older pairing of the same computer, which keeps its place in
// the rail.
function pairedView(p, machine, machines) {
  const kind = machine?.kind ?? 'laptop';
  const label = p.name
    ? html`${icon(kind, 'i i-s')}${p.name}${p.os ? ` · ${p.os}` : ''}`
    : html`${icon('relay', 'i i-s')}${t('pair.code.via', { host: p.host })}`;
  const again = !!p.replaces;
  const name = p.name || t('pair.paired.computer');
  const top = again && machines.length
    ? html`<div class="mrail" aria-hidden="true">${machines.map((m) => html`<span class="mt ${m.colour}${m.id === p.machine ? ' on' : ''}"><span class="pip ${m.state === 'off' ? '' : m.state}"></span>${m.name}</span>`)}</div>`
    : '';
  return html`${top}<div class="hero ${p.colour}" style="padding-top: ${top ? 18 : 40}px"><span class="mlabel">${label}</span><span class="bigst">${th(again ? 'pair.again.title' : 'pair.paired.title')}</span><span class="lede">${t(again ? 'pair.again.lede' : 'pair.paired.lede', { name })}</span></div>
    ${codeGrid(p.code, p.colour)}
    ${colourPane(p, kind)}
    ${bottom(primary('pairDone', t('pair.paired.done')))}`;
}

// B1.2x: nothing was paired.
function endedView(p) {
  const groups = groupsOf(p.code);
  return html`${closeBar()}
    <div class="hero" style="padding-top: 22px"><span class="mlabel" style="color: var(--text-tertiary)">${icon('relay', 'i i-s')}${t('pair.code.via', { host: p.host })}</span><span class="bigst">${th('pair.ended.title')}</span><span class="lede">${t(`pair.ended.${p.reason}`)}</span></div>
    <div class="pane" style="margin-top: 26px; opacity: .55" aria-hidden="true"><div class="rowb" style="justify-content: center; gap: 14px">${groups.map((g) => html`<span class="mono faint" style="font-size: 22px; font-weight: 600; text-decoration: line-through; text-decoration-color: var(--border-strong)">${g}</span>`)}</div></div>
    ${bottom(html`${primary('pairAgain', t('pair.ended.again'))}<button class="deny" data-action="pairClose" data-key="pairCloseEnded">${t('pair.paste.close')}</button>`)}`;
}

/** The pairing screen on top of home (#layer). `p` is state.pair. */
export function pairView(p, machine, machines = []) {
  const body = { paste: pasteView, code: codeView, paired: pairedView, ended: endedView }[p.step](p, machine, machines);
  return html`<div class="layer-body">${body}</div>`;
}
