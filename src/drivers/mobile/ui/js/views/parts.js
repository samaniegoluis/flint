// Parts more than one screen draws: times, a grant's line, a tail line, the root band.
// Markup from the design's screens (docs/mobile/design/screens/b); they only draw.

import { html, icon, clock } from '../dom.js';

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
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function hosts(list) {
  return list.map((h, i) => html`${i ? ', ' : ''}<span class="mono">${h}</span>`);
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
  const scope = html`any command${g.root ? ' as root' : ''} on ${hosts(g.hosts)}, no more asking`;
  const top = first ? 'border-top: 0' : '';
  const stop = html`<button class="stopb" data-stop="${g.id}">${icon('stop', 'i i-xs')}Stop</button>`;
  if (g.untilLocked) {
    return html`<div class="gline"${top ? html` style="${top}"` : ''}><span class="ring" style="box-shadow: inset 0 0 0 2px var(--success); color: var(--success)">${icon('lock', 'i i-s')}</span><span class="col grow"><span><span class="info-t">${g.caller}</span> · until locked</span><span class="faint" style="font-size: 12px">${scope}</span></span>${stop}</div>`;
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
  if (g.root) leftText = countdown ? html`<span class="mono">${clock(left)}</span> left` : `${clock(left)} left`;
  else leftText = countdown ? `${longClock(left)} left` : `${Math.ceil(left / 60)} m left`;
  const style = [top, g.root ? 'background: var(--danger-subtle)' : ''].filter(Boolean).join('; ');
  return html`<div class="gline"${style ? html` style="${style}"` : ''}><span class="ring" style="background: conic-gradient(${tone} ${pct}%, var(--surface-active) 0)"><span style="width: 28px; height: 28px; border-radius: 50%; background: ${inner}; display: grid; place-items: center${g.root ? '; color: var(--danger)' : ''}">${ring}</span></span><span class="col grow"><span><span class="info-t">${g.caller}</span> · ${g.root ? html`<span class="danger-t strong">root</span> · ` : ''}${leftText}</span><span class="faint" style="font-size: 12px">${scope}</span></span>${stop}</div>`;
}

/** One line of a tail: ran (✓ host or ✗ exit n), or denied (struck through, B4.2). */
export function tailLine(r, { host = true } = {}) {
  if (r.denied) {
    return html`<div class="tl"><span class="ts">${hhmm(r.at)}</span><span class="no">✗</span><span class="trunc" style="text-decoration: line-through; color: var(--text-tertiary)">${r.command}</span><span class="no">denied</span></div>`;
  }
  const end = r.ok
    ? host ? html`<span class="h">${r.host}</span>` : html`<span class="ok">exit 0</span>`
    : html`<span class="bad">exit ${r.exit}</span>`;
  return html`<div class="tl${r.fresh ? ' fresh' : ''}"><span class="ts">${hhmm(r.at)}</span><span class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '✗'}</span><span class="trunc">${host ? r.command : sudoMarked(r.command)}</span>${end}</div>`;
}

export const liveDot = html`<span class="pip" style="width: 7px; height: 7px; border-radius: 50%; background: var(--success)"></span>`;

/** The root band (B4.1, B4.1c): ROOT · <what> and a clock or "done". */
export function rootBand(what, right, { overlap = false } = {}) {
  return html`<div style="background: var(--danger); color: var(--text-on-danger); padding: 8px 16px 10px; display: flex; align-items: center; gap: 8px; font-family: var(--font-mono); font-weight: 700; font-size: 13px; letter-spacing: .08em${overlap ? '; margin-bottom: -12px' : ''}">${icon('shield', 'i i-s')}<span class="grow">ROOT · ${what}</span><span>${right}</span></div>`;
}

/** The hazard hatch over the status bar, for every root screen (B4.1, B4.1b, B4.1c). */
export const hatch = html`<div class="hatch app-hatch" aria-hidden="true"></div>`;
