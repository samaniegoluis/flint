// Parts more than one screen draws: times, a grant's line, a tail line, the root band.
// Markup from the design's screens (docs/mobile/design/screens/b); they only draw.

import { html, icon, clock } from '../dom.js';
import { language, t, th } from '../i18n.js';

export function hhmm(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** h:mm:ss from an hour up, m:ss below (B3.4b: "4:00:00 left", "15:00 left"). */
export function longClock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 3600) return clock(s);
  const h = Math.floor(s / 3600);
  return `${h}:${clock(s - h * 3600).padStart(5, '0')}`;
}

export function ago(ms, now) {
  const m = Math.round((now - ms) / 60_000);
  if (m < 60) return t('ago.minutes', { n: m });
  const h = Math.round(m / 60);
  if (h < 24) return t('ago.hours', { n: h });
  const d = Math.round(h / 24);
  return d === 1 ? t('ago.yesterday') : t('ago.days', { n: d });
}

export function hosts(list) {
  return list.map((h, i) => html`${i ? ', ' : ''}<span class="mono">${h}</span>`);
}

/** Where a grant reaches: its hosts and groups, or the whole vault (milestone 106: a
 * grant with neither, as one for `flint vault status`, read "any command on ,"). */
function wholeVault(g) {
  return g.all || (!g.hosts.length && !(g.groups ?? []).length);
}

export function grantWhere(g) {
  const groups = g.groups ?? [];
  if (wholeVault(g)) return t('grant.where.vault');
  return [...g.hosts.map((h) => html`<span class="mono">${h}</span>`), ...groups.map((p) => t('grant.where.group', { path: p }))]
    .map((part, i) => html`${i ? ', ' : ''}${part}`);
}

/** A grant's scope line: "any command on CodeBox, no more asking" for the usual grant;
 * what else it allows (reads, changes) said by name. A grant's reads reach the whole
 * vault whatever its hosts (`grant_covers`), so beside commands on some hosts they
 * are said apart. `sentence`: B6.1's capitalised line with its full stop. A desktop
 * before 106 sends no actions: a command grant. */
export function grantScope(g, { sentence = false } = {}) {
  const where = grantWhere(g);
  const pre = sentence ? 'grantv' : 'grant';
  if (g.root) return th(`${pre}.scope_root`, { hosts: where });
  const acts = g.actions?.length ? g.actions : ['exec'];
  if (acts.length === 1 && acts[0] === 'exec') return th(`${pre}.scope`, { hosts: where });
  const list = (as) => new Intl.ListFormat(language(), { type: 'conjunction' }).format(as.map((a) => t(`grant.act.${a}`)));
  const others = acts.filter((a) => a !== 'read');
  if (others.length < acts.length && !wholeVault(g)) {
    if (!others.length) return th(`${pre}.scope_acts`, { acts: cap(t('grant.act.read'), sentence), where: t('grant.where.vault') });
    return th(`${pre}.scope_split`, { acts: list(others), where });
  }
  return th(`${pre}.scope_acts`, { acts: cap(list(acts), sentence), where });
}

function cap(words, sentence) {
  return sentence ? words.charAt(0).toUpperCase() + words.slice(1) : words;
}

/** A command with Flint's `sudo -- ` marked, as the design's live lines show it. */
export function sudoMarked(command) {
  return command.startsWith('sudo -- ')
    ? html`<span class="bad">sudo --</span> ${command.slice(8)}`
    : command;
}

/**
 * A grant's line. Home (B2.1, B2.2) reads a long grant in minutes ("52 m left"); a
 * result screen (B3.4b, B4.1c) counts down (`countdown`: "15:00 left", "4:00:00 left").
 * Root always counts down in m:ss. Until locked has no clock at all.
 */
export function grantLine(g, now, { countdown = false, first = false } = {}) {
  const scope = grantScope(g);
  const top = first ? 'border-top: 0' : '';
  // Stop opens B6.2; the line itself opens B6.1 (milestone 105).
  const stop = html`<button class="stopb" data-action="grantStop" data-grant="${g.id}" data-key="grantStop-${g.id}">${icon('stop', 'i i-xs')}${t('grant.stop')}</button>`;
  if (g.untilLocked) {
    return html`<div class="gline" role="button" tabindex="0" data-action="grantOpen" data-grant="${g.id}"${top ? html` style="${top}"` : ''}><span class="ring" style="box-shadow: inset 0 0 0 2px var(--success); color: var(--success)">${icon('lock', 'i i-s')}</span><span class="col grow"><span><span class="info-t">${g.caller}</span> · ${t('grant.until_locked')}</span><span class="faint" style="font-size: 12px">${scope}</span></span>${stop}</div>`;
  }
  const left = Math.max(0, (g.endsAt - now) / 1000);
  const pct = Math.round((left / ((g.endsAt - g.startedAt) / 1000)) * 100);
  const tone = g.root ? 'var(--danger)' : 'var(--success)';
  const inner = g.root ? 'var(--danger-subtle)' : 'var(--surface-raised)';
  // The ring: minutes to the nearest for root (4:10 → 4m, 4:58 → 5m), minutes rounded
  // up for a normal grant (52 m left → 52m), hours from an hour up (4:00:00 → 4h).
  const ring = g.root
    ? `${Math.round(left / 60)}m`
    : left >= 3600 ? `${Math.ceil(left / 3600 - 1e-9)}h` : `${Math.ceil(left / 60)}m`;
  let leftText;
  if (g.root) leftText = countdown ? th('grant.left', { clock: html`<span class="mono">${clock(left)}</span>` }) : t('grant.left', { clock: clock(left) });
  else leftText = countdown ? t('grant.left', { clock: longClock(left) }) : t('grant.minutes_left', { n: Math.ceil(left / 60) });
  const style = [top, g.root ? 'background: var(--danger-subtle)' : ''].filter(Boolean).join('; ');
  return html`<div class="gline" role="button" tabindex="0" data-action="grantOpen" data-grant="${g.id}"${style ? html` style="${style}"` : ''}><span class="ring" style="background: conic-gradient(${tone} ${pct}%, var(--surface-active) 0)"><span style="width: 28px; height: 28px; border-radius: 50%; background: ${inner}; display: grid; place-items: center${g.root ? '; color: var(--danger)' : ''}">${ring}</span></span><span class="col grow"><span><span class="info-t">${g.caller}</span> · ${g.root ? html`<span class="danger-t strong">${t('grant.root')}</span> · ` : ''}${leftText}</span><span class="faint" style="font-size: 12px">${scope}</span></span>${stop}</div>`;
}

/** Who stopped a grant, or approved a line: this iPhone, another phone, the computer
 * (milestone 107, B5.1's "from this iPhone", "at forge"). */
export function whoText(r, m) {
  if (!m) return '';
  if (!r.device) return t('log.who.desk', { machine: m.name });
  return r.device === m.device ? t('log.who.this_phone') : t('log.who.other_phone');
}

/** One line of a tail: ran (✓ host or ✗ exit n), or denied (struck through, B4.2).
 * `old`: drawn dimmer, below a live view's separator (B6.1). `machine`: whose tail it
 * is, so a stop line says who stopped it (milestone 107). */
export function tailLine(r, { host = true, old = false, machine = null } = {}) {
  const cls = `tl${r.fresh && !old ? ' fresh' : ''}${old ? ' old' : ''}`;
  if (r.event === 'grant_stopped') {
    // Not a command: the line a Stop leaves (milestone 106), with who stopped it
    // (milestone 107). No hosts: a grant on the whole vault.
    const who = whoText(r, machine);
    return html`<div class="${cls}"><span class="ts">${hhmm(r.at)}</span><span style="color: var(--accent-text)">■</span><span class="trunc" style="color: var(--accent-text)">${t('tail.stopped')}</span><span class="h">${[r.host || t('grant.where.vault'), who].filter(Boolean).join(' · ')}</span></div>`;
  }
  if (r.running) {
    // Still running (milestone 106: home's tail shows it live), as B5.1g's "running".
    return html`<div class="${cls}"><span class="ts">${hhmm(r.at)}</span><span class="run"><span class="spin" style="width: 11px; height: 11px; border-width: 1.5px"></span></span><span class="trunc">${host ? r.command : sudoMarked(r.command)}</span><span class="run">${t('tail.running')}</span></div>`;
  }
  if (r.denied) {
    return html`<div class="tl"><span class="ts">${hhmm(r.at)}</span><span class="no">✗</span><span class="trunc" style="text-decoration: line-through; color: var(--text-tertiary)">${r.command}</span><span class="no">${t('tail.denied')}</span></div>`;
  }
  const end = r.ok
    ? host ? html`<span class="h">${r.host}</span>` : html`<span class="ok">${t('tail.exit', { code: 0 })}</span>`
    : html`<span class="bad">${t('tail.exit', { code: r.exit })}</span>`;
  return html`<div class="${cls}"><span class="ts">${hhmm(r.at)}</span><span class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '✗'}</span><span class="trunc">${host ? r.command : sudoMarked(r.command)}</span>${end}</div>`;
}

/**
 * A live view's lines (milestone 107, DM-014): what arrived since it opened, newest
 * first, the separator, then what had run before (B6.1, B6.1b, B3.4). `lv` =
 * { fresh, earlier, total, more, loaded }; nothing until its first page is in.
 */
export function liveTail(lv, { host = true, machine = null } = {}) {
  if (!lv?.loaded) return '';
  const sep = lv.total > 0 ? t('live.sep.earlier', { count: lv.total }) : t('live.sep.none');
  return html`${lv.fresh.map((r) => tailLine({ ...r, fresh: true }, { host, machine }))}<div class="livesep">${sep}</div>${lv.earlier.map((r) => tailLine(r, { host, old: true, machine }))}${lv.more ? html`<button class="showmore" data-action="liveMore" data-key="liveMore"${lv.loadingMore ? html` aria-disabled="true"` : ''}>${t('log.show_earlier')}</button>` : ''}`;
}

export const liveDot = html`<span class="pip" style="width: 7px; height: 7px; border-radius: 50%; background: var(--success)"></span>`;

/** The root band (B4.1, B4.1c): ROOT · <what> and a clock or "done". */
export function rootBand(what, right, { overlap = false } = {}) {
  return html`<div style="background: var(--danger); color: var(--text-on-danger); padding: 8px 16px 10px; display: flex; align-items: center; gap: 8px; font-family: var(--font-mono); font-weight: 700; font-size: 13px; letter-spacing: .08em${overlap ? '; margin-bottom: -12px' : ''}">${icon('shield', 'i i-s')}<span class="grow">${t('root.band', { what })}</span><span>${right}</span></div>`;
}

/** The hazard hatch over the status bar, for every root screen (B4.1, B4.1b, B4.1c). */
export const hatch = html`<div class="hatch app-hatch" aria-hidden="true"></div>`;

/** A refused answer, in words (milestone 10): the toast B3.6 uses, over whatever is
 * on top, for a few seconds. */
export function noticeView(notice, now) {
  if (!notice || notice.until <= now) return '';
  return html`<div class="toast app-toast" role="alert">${icon('x', 'i i-s')}<span class="grow">${notice.text}</span></div>`;
}
