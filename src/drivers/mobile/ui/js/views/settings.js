// The phone's own settings (milestone 108): B8.2 (the machines and their state, each
// machine's alerts read-only, the language, the app's version), B8.4 (one machine, and
// unpairing it from the phone) and B8.5 (the language). Markup follows
// docs/mobile/design/screens/b/8-2-settings, 8-4-unpair and 8-5-language; it only draws.
// Alerts are set in Flint on each computer (D-204 (3)): nothing here changes them.

import { html, icon } from '../dom.js';
import { language, t } from '../i18n.js';
import { ago } from './parts.js';
import { dock } from './home.js';

/** A machine's state as B8.2's row says it: its word, or when it was last seen. */
function stateWord(m, now) {
  if (m.state === 'off') return m.lastSeen ? ago(m.lastSeen, now) : t('settings.state.off');
  return t(`settings.state.${m.state}`);
}

/** `state.alerts`: "ntfy · on", "off", or nothing from a Flint before 108. */
function alertsWord(m) {
  if (m.alerts === 'ntfy') return t('settings.alerts.ntfy');
  if (m.alerts === '') return t('settings.alerts.off');
  return t('settings.alerts.unknown');
}

const LANG_NAMES = { en: 'English', es: 'Español' };

/** "System (English)", "English", "Español": each language in its own name. */
export function languageLabel(l) {
  if (!l) return '';
  return l.setting === 'system' ? `${t('settings.lang.system')} (${LANG_NAMES[l.system] ?? l.system})` : LANG_NAMES[l.setting] ?? l.setting;
}

// B8.2.
export function settingsView(s, now) {
  const ms = s.machines;
  return html`<div style="display: flex; flex-direction: column; gap: 10px"><div class="hero" style="padding-top: 14px"><span class="bigst" style="font-size: 32px">${t('settings.title')}</span></div>
    <span class="sect" style="padding-top: 4px">${t('settings.machines', { count: ms.length })}</span>
    <div class="pane">
      ${ms.map((m) => html`<button class="rowb ${m.colour}" data-action="machinePageOpen" data-id="${m.id}" data-key="set-m-${m.id}" style="padding: 10px 14px">
        <span class="mav sm${m.state === 'off' ? ' off' : ''}">${icon(m.kind, 'i')}</span><span class="grow">${m.name}</span>
        <span class="st ${m.state}" style="font-size: 12.5px">${stateWord(m, now)}</span>${icon('chev-r', 'i i-s faint')}</button>`)}
      <button class="rowb accent-t" data-action="pairOpen" data-key="set-pair" style="padding: 10px 14px">${icon('scan', 'i')}<span class="grow">${t('settings.pair')}</span></button>
    </div>
    <span class="sect" style="padding-top: 4px">${t('settings.alerts')}</span>
    <div class="pane">
      ${ms.map((m) => html`<div class="rowb ${m.colour}" style="padding: 10px 14px; font-size: 14.5px"><i style="width: 9px; height: 9px; border-radius: 50%; background: var(--m)"></i><span class="grow">${m.name}</span><span class="mono${m.alerts === 'ntfy' ? '' : ' faint'}" style="font-size: 13px">${alertsWord(m)}</span></div>`)}
    </div>
    <p style="padding: 0 20px; font-size: 12.5px; line-height: 1.45; color: var(--text-tertiary)">${t('settings.alerts_note')}</p>
    <div class="pane"><button class="rowb" data-action="languageOpen" data-key="set-lang" style="padding: 12px 14px"><span class="grow">${t('settings.language')}</span><span class="faint" style="font-size: 14px">${languageLabel(s.language)}</span>${icon('chev-r', 'i i-s faint')}</button></div>
    ${s.version ? html`<span class="mono faint" style="padding: 0 20px; font-size: 12px">Flint ${s.version}</span>` : ''}</div>
    ${dock(s.queue ?? [], now, 'settings')}`;
}

const paired = (ms) => new Intl.DateTimeFormat(language(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms));

// B8.4: one machine, then its unpair asked and confirmed.
export function machinePageView(sc, m) {
  const key = m.keyId ? m.keyId.toUpperCase().match(/.{1,4}/g).join(' ') : '';
  const label = [m.os, m.flint ? `Flint ${m.flint}` : ''].filter(Boolean).join(' · ');
  const busy = sc.phase === 'unpairing';
  const ask = sc.phase === 'confirm' || busy
    ? html`<div style="margin: auto 12px 30px; border-radius: 28px; padding: 18px; background: var(--danger-subtle); box-shadow: inset 0 0 0 1.5px var(--danger-border); display: flex; flex-direction: column; gap: 12px">
        <span style="font-size: 20px; font-weight: 650">${t('settings.unpair_q', { machine: m.name })}</span>
        <span style="font-size: 14px; color: var(--text-secondary); line-height: 1.45">${t('settings.unpair_body', { machine: m.name })}</span>
        <button class="btn btn-danger" data-action="unpairYes" data-key="unpairYes" style="height: 56px; border-radius: 28px"${busy ? html` aria-disabled="true"` : ''}>${t('settings.unpair_yes', { machine: m.name })}</button>
        <button class="deny" data-action="unpairKeep" data-key="unpairKeep" style="height: 36px">${t('settings.cancel')}</button>
      </div>`
    : html`<div class="pane" style="margin-top: 18px"><button class="rowb danger-t" data-action="unpairAsk" data-key="unpairAsk" style="padding: 12px 14px"><span class="grow">${t('settings.unpair_yes', { machine: m.name })}</span></button></div>`;
  return html`<div class="layer-body scr ${m.colour}" style="gap: 10px">
    <div class="navb"><button class="rb" data-action="settingsBack" data-key="settingsBack" aria-label="${t('settings.back')}">${icon('chev-l', 'i i-s')}</button><span></span><span style="width: 40px"></span></div>
    <div class="hero" style="padding-top: 0"><span class="mlabel">${icon(m.kind, 'i i-s')}${label}</span><span class="bigst">${m.name}</span></div>
    <dl class="kvb" style="margin-top: 8px">
      ${m.pairedAt ? html`<dt>${t('settings.paired')}</dt><dd>${paired(m.pairedAt)}</dd>` : ''}
      ${key ? html`<dt>${t('settings.key')}</dt><dd class="mono">${key}</dd>` : ''}
      <dt>${t('settings.alerts')}</dt><dd><span class="mono">${alertsWord(m)}</span><span class="faint" style="font-size: 12.5px">${t('settings.alerts_where', { machine: m.name })}</span></dd>
    </dl>
    ${ask}
  </div>`;
}

// B8.5.
export function languageView(l) {
  const row = (id, label, lang) => html`<button class="rowb" role="radio" aria-checked="${l.setting === id}" data-action="languagePick" data-value="${id}" data-key="lang-${id}"${lang ? html` lang="${lang}"` : ''}><span class="grow">${label}</span>${l.setting === id ? icon('check', 'i accent-t') : ''}</button>`;
  return html`<div class="layer-body scr" style="gap: 10px">
    <div class="navb"><button class="rb" data-action="settingsBack" data-key="settingsBack" aria-label="${t('settings.back')}">${icon('chev-l', 'i i-s')}</button><span style="font-size: 17px; font-weight: 650">${t('settings.language')}</span><span style="width: 40px"></span></div>
    <div class="pane" style="margin-top: 8px" role="radiogroup" aria-label="${t('settings.language')}">
      ${row('system', html`${t('settings.lang.system')} <span class="faint">(${LANG_NAMES[l.system] ?? l.system})</span>`, '')}
      ${row('en', 'English', 'en')}
      ${row('es', 'Español', 'es')}
    </div>
    <p style="padding: 4px 20px 0; font-size: 13px; line-height: 1.45; color: var(--text-tertiary)">${t('settings.lang_note')}</p>
  </div>`;
}
