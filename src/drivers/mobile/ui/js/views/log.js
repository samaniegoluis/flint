// The log, read from the machine when asked (milestone 107): B5.1 (the log, `● live`
// while today shows), B5.1g (one grant's log), B5.2 (the query), B5.3, B5.3b and B5.3s
// (one event, an ended grant's, a stopped grant), B5.4 (loading), B5.5 (empty), B5.6
// (the machine is off) and B5.6b (it did not answer). Markup follows
// docs/mobile/design/screens/b/5-*; it only draws.
//
// lg = { machine, period, from, to, hosts, callers, outcomes, grant, phase, page, more }
//   phase: 'loading' | 'ready' | 'off' | 'locked' | 'noanswer'
//   grant: null, or { id, caller, label } for B5.1g

import { html, icon } from '../dom.js';
import { ago, hhmm, sudoMarked } from './parts.js';
import { dock, rail } from './home.js';
import { ranFor } from './grant.js';
import { language, t, th } from '../i18n.js';

const DAY = 24 * 60 * 60_000;

/** Local midnight of the day `ms` falls in. */
export function dayStart(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** The window a period reads, on the phone's clock: [from, to), `to` 0 up to now. */
export function periodWindow(lg, now) {
  const today = dayStart(now);
  if (lg.period === 'yesterday') return { from: today - DAY, to: today };
  if (lg.period === '7d') return { from: today - 6 * DAY, to: 0 };
  if (lg.period === 'range') return { from: dayStart(lg.from), to: dayStart(lg.to) + DAY };
  return { from: today, to: 0 };
}

const dateFmt = () => new Intl.DateTimeFormat(language(), { weekday: 'short', day: 'numeric', month: 'short' });

function periodLabel(lg) {
  if (lg.period === 'range') {
    const f = new Intl.DateTimeFormat(language(), { day: 'numeric', month: 'short' });
    return f.formatRange ? f.formatRange(new Date(lg.from), new Date(lg.to)) : `${f.format(new Date(lg.from))}–${f.format(new Date(lg.to))}`;
  }
  return t(`log.period.${lg.period}`);
}

function dayLabel(ms, now) {
  const d = dayStart(ms);
  const today = dayStart(now);
  if (d === today) return t('log.period.today');
  if (d === today - DAY) return t('log.period.yesterday');
  return dateFmt().format(new Date(ms));
}

const any = () => t('log.q.any');
const list = (xs) => (xs.length ? xs.join(',') : any());

/** The query line (B5.1, B5.2's top): a tap opens B5.2; a grant's log has its chip. */
function qbar(lg, { editing = false } = {}) {
  if (lg.grant) {
    return html`<div class="qbar"><span class="q acc"><span class="k">${t('log.q.grant')}</span>${lg.grant.label}<button data-action="logClearGrant" data-key="logClearGrant" aria-label="${t('log.q.clear_grant')}" style="display: inline-grid; place-items: center; width: 20px; height: 20px; margin-left: 2px; margin-right: -4px; border-radius: 5px; color: inherit">${icon('x', 'i i-xs', 'stroke-width: 2.4')}</button></span></div>`;
  }
  const acc = (on) => (on || editing ? ' acc' : '');
  const outcomes = lg.outcomes.map((o) => t(`log.outcome.${o}`));
  return html`<div class="qbar"${editing ? html` style="box-shadow: inset 0 0 0 1.5px var(--accent)"` : html` role="button" tabindex="0" data-action="logQueryOpen" data-key="logQueryOpen"`}>
    <span class="q acc">${periodLabel(lg)}</span>
    <span class="q${acc(lg.hosts.length)}"><span class="k">${t('log.q.host')}</span>${list(lg.hosts)}</span>
    <span class="q${acc(lg.callers.length)}"><span class="k">${t('log.q.caller')}</span>${list(lg.callers)}</span>
    <span class="q${acc(lg.outcomes.length)}"><span class="k">${t('log.q.outcome')}</span>${list(outcomes)}</span>
  </div>`;
}

/** Who approved a line, or who stopped a grant: this iPhone, another phone, the computer. */
export function whoOf(l, m) {
  if (!l.device) return t('log.who.desk', { machine: m.name });
  return l.device === m.device ? t('log.who.this_phone') : t('log.who.other_phone');
}

function badge(l) {
  if (l.running) return html`<span class="badge accent">${t('log.badge.running')}</span>`;
  if (l.outcome === 'expired') return html`<span class="badge warn">${t('log.badge.expired')}</span>`;
  if (l.denied) return html`<span class="badge">${t('log.badge.denied')}</span>`;
  if (l.ok) return html`<span class="badge ok">0</span>`;
  return html`<span class="badge danger">${t('log.badge.exit', { code: l.exit })}</span>`;
}

const mmss = (ms) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// The line's second row: agent, host, then what is worth saying (B5.1).
function meta(l, { grantLog }) {
  const parts = [];
  if (!grantLog) parts.push(l.caller);
  if (l.host) parts.push(l.host);
  if (l.jump) parts.push(t('log.meta.via', { jump: l.jump }));
  if (l.waited > 0 && l.outcome === 'expired') parts.push(t('log.meta.waited', { clock: mmss(l.waited) }));
  if (l.root) parts.push(t('log.meta.root'));
  else if (!grantLog && l.grant && l.grantDuration) parts.push(t('log.meta.grant', { duration: t(`log.dur.${l.grantDuration}`) }));
  return parts.filter(Boolean).join(' · ');
}

/** One line of the log (B5.1, B5.1g): a command, or the line a Stop left. */
export function logLine(l, m, { grantLog = false, fresh = false } = {}) {
  if (l.event === 'grant_stopped') {
    const where = l.host || t('grant.where.vault');
    return html`<button class="lg" data-action="logEvent" data-line="${l.id}" data-key="logLine-${l.id}"><span class="ts">${hhmm(l.at)}</span><span class="col" style="min-width: 0"><span class="c trunc accent-t">■ ${t('tail.stopped')}</span><span class="m trunc">${[grantLog ? '' : l.caller, where, whoOf(l, m)].filter(Boolean).join(' · ')}</span></span><span></span></button>`;
  }
  // The phone glyph marks what this iPhone approved (B5.1); a grant's log is one approval.
  const mine = !grantLog && l.device && l.device === m.device;
  return html`<button class="lg${fresh ? ' fresh' : ''}" data-action="logEvent" data-line="${l.id}" data-key="logLine-${l.id}"><span class="ts">${hhmm(l.at)}</span><span class="col" style="min-width: 0"><span class="c trunc">${l.command}</span><span class="m trunc">${meta(l, { grantLog })}</span></span><span class="row" style="gap: 5px">${badge(l)}${mine ? html`<svg class="i i-s faint" role="img" aria-label="${t('log.approved_here')}"><use href="#iphone"></use></svg>` : ''}</span></button>`;
}

function liveRule(lg, now, label) {
  const live = !lg.grant ? lg.period === 'today' : true;
  return html`<div class="dayrule">${live && lg.liveOk ? html`<span style="color: var(--success)">● ${t('log.live')}</span>` : ''}<span>${label}</span></div>`;
}

// The lines, a rule for each day (B5.1); the first says the count.
function lines(lg, m, now) {
  const page = lg.page;
  const out = [];
  let day = null;
  const freshFrom = now - 5 * 60_000;
  for (const [i, l] of page.lines.entries()) {
    const d = dayStart(l.at);
    if (d !== day) {
      day = d;
      const label = lg.grant ? t('log.this_grant', { count: page.total }) : `${dayLabel(l.at, now)}${out.length ? '' : ` · ${page.total}`}`;
      out.push(out.length ? html`<div class="dayrule"><span>${label}</span></div>` : liveRule(lg, now, label));
    }
    // The newest lines of today stay marked a few minutes; in a grant's log, what runs.
    const fresh = lg.grant ? !!l.running : i < 2 && lg.period === 'today' && l.at >= freshFrom;
    out.push(logLine(l, m, { grantLog: !!lg.grant, fresh }));
  }
  if (lg.more) out.push(html`<button class="showmore" data-action="logMore" data-key="logMore" style="display: block; margin: 8px auto 0"${lg.loadingMore ? html` aria-disabled="true"` : ''}>${t('log.show_earlier')}</button>`);
  return out;
}

const machineIcon = (m) => icon(m.kind === 'window' ? 'window' : m.kind === 'server' ? 'server' : 'laptop', 'i i-s');

// B5.4: what the phone is doing while the machine reads its log.
function loading(lg, m) {
  const sk = html`<div class="lg"><span class="sk" style="width: 34px; height: 10px; margin-top: 3px"></span><span class="col" style="gap: 7px"><span class="sk" style="width: 70%"></span><span class="sk" style="width: 45%; height: 9px; opacity: .6"></span></span><span class="sk" style="width: 40px; height: 18px"></span></div>`;
  return html`<div class="pane" style="margin-top: 14px"><div class="tail" style="box-shadow: none; gap: 8px">
      <span><span class="accent-t">›</span> ${lg.server ? t('log.loading.reach', { machine: m.name, server: lg.server }) : t('log.loading.reach_plain', { machine: m.name })} <span class="ok-t">${t('log.loading.ok')}</span></span>
      ${m.keyId ? html`<span><span class="accent-t">›</span> ${t('log.loading.key', { key: m.keyId.toUpperCase().match(/.{1,4}/g).join(' ') })} <span class="ok-t">${t('log.loading.verified')}</span></span>` : ''}
      <span class="row" style="gap: 8px"><span class="accent-t">›</span> ${t('log.loading.reading', { period: lg.grant ? t('log.this_grant_plain') : periodLabel(lg) })}<span class="spin" style="width: 12px; height: 12px; border-width: 1.5px"></span></span>
      <span class="faint" style="font-family: var(--font-ui); font-size: 12px; margin-top: 2px">${t('log.loading.note')}</span>
    </div></div>
    <div class="dayrule"><span>${lg.grant ? t('log.this_grant_plain') : periodLabel(lg)}</span></div>
    ${[sk, sk, sk, sk, sk, sk]}`;
}

// B5.5: nothing in the window.
function empty(lg, m) {
  const p = lg.grant ? 'grant' : lg.period;
  return html`<div class="hero ${m.colour}" style="padding-top: 90px; align-items: flex-start">
    <span class="mono" style="font-size: 72px; font-weight: 600; letter-spacing: -0.04em; line-height: 1; color: var(--text-tertiary)">0</span>
    <span class="bigst" style="font-size: 28px">${t(`log.empty.title.${p}`)}</span>
    <span class="lede">${t(lg.period === 'today' && !lg.grant ? 'log.empty.lede_today' : 'log.empty.lede', { machine: m.name })}</span>
    ${lg.period === 'today' && !lg.grant && !lg.hosts.length && !lg.callers.length && !lg.outcomes.length ? html`<button class="btn btn-secondary sm" data-action="logWiden" data-key="logWiden" style="margin-top: 10px; align-self: flex-start">${t('log.empty.widen')}</button>` : ''}
  </div>`;
}

// B5.6 (off), B5.6b (no answer), and a locked vault, which reads nothing either.
function away(lg, m, now) {
  const tile = (tone, id) => html`<span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--${tone}-subtle); color: var(--${tone}); box-shadow: inset 0 0 0 1.5px var(--${tone}-border)">${icon(id, 'i i-l')}</span>`;
  if (lg.phase === 'noanswer') {
    return html`<div class="hero ${m.colour}" style="padding-top: 90px; gap: 10px">
      ${tile('warning', 'clock')}
      <span class="mlabel" style="margin-top: 10px">${machineIcon(m)}${t('log.noanswer.label', { machine: m.name })}</span>
      <span class="bigst" style="font-size: 30px">${t('log.noanswer.title', { machine: m.name })}</span>
      <span class="lede">${t('log.noanswer.lede')}</span>
      <button class="btn btn-secondary" data-action="logRetry" data-key="logRetry" style="margin-top: 12px; align-self: flex-start; height: 48px; border-radius: 24px; padding: 0 22px">${t('log.noanswer.retry')}</button>
    </div>`;
  }
  if (lg.phase === 'locked') {
    return html`<div class="hero ${m.colour}" style="padding-top: 90px; gap: 10px">
      ${tile('warning', 'lock')}
      <span class="mlabel" style="margin-top: 10px">${machineIcon(m)}${t('log.locked.label', { machine: m.name })}</span>
      <span class="bigst" style="font-size: 30px">${t('log.locked.title', { machine: m.name })}</span>
      <span class="lede">${t('log.locked.lede')}</span>
    </div>`;
  }
  const seen = m.lastSeen ? t('log.off.label', { machine: m.name, ago: ago(m.lastSeen, now) }) : m.name;
  return html`<div class="hero ${m.colour}" style="padding-top: 90px; gap: 10px">
      <span style="width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; background: var(--surface-raised); color: var(--text-tertiary); box-shadow: inset 0 0 0 1.5px var(--border-default)">${icon('power', 'i i-l')}</span>
      <span class="mlabel" style="margin-top: 10px">${machineIcon(m)}${seen}</span>
      <span class="bigst" style="font-size: 30px">${t('log.off.title', { machine: m.name })}</span>
      <span class="lede">${t('log.off.lede')}</span>
    </div>
    <p style="padding: 18px 20px 0; font-size: 13px; color: var(--text-tertiary); line-height: 1.45">${t('log.off.note')}</p>`;
}

/** The log tab's body for machine `m`, under the rail. */
export function logBody(lg, m, now) {
  if (lg.phase === 'off' || lg.phase === 'noanswer' || lg.phase === 'locked') return html`${qbar(lg)}${away(lg, m, now)}`;
  if (lg.phase === 'loading' || !lg.page) return html`${qbar(lg)}${loading(lg, m)}`;
  if (!lg.page.lines.length) return html`${qbar(lg)}${empty(lg, m)}`;
  return html`${qbar(lg)}${lines(lg, m, now)}`;
}

// ---- B5.2: the query ----

const OUTCOMES = [
  { id: 'allowed', mark: html`<span class="ok-t">✓</span>` },
  { id: 'denied', mark: html`<span class="faint">✗</span>` },
  { id: 'expired', mark: html`<span class="warn-t">◷</span>` },
  { id: 'failed', mark: html`<span class="danger-t">✗</span>` },
];

const iso = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** B5.2. q = the draft: { period, from, to, hosts, callers, outcomes, choices: {hosts, callers}, total } */
export function queryView(q, m) {
  const chip = (kind, value, on, label = value) => html`<button class="q${on ? ' acc' : ''}" data-action="logQueryToggle" data-kind="${kind}" data-value="${value}" data-key="q-${kind}-${value}" aria-pressed="${on}">${label}</button>`;
  const seg = (id) => html`<button aria-pressed="${q.period === id}" data-action="logQueryPeriod" data-value="${id}" data-key="q-period-${id}">${t(`log.period.${id}`)}</button>`;
  const hosts = [...new Set([...q.choices.hosts, ...q.hosts])];
  const callers = [...new Set([...q.choices.callers, ...q.callers])];
  const count = q.total == null ? html`<span class="spin" style="width: 16px; height: 16px"></span>` : t('log.q.show', { count: q.total });
  return html`<div class="layer-body scr ${m.colour}" style="gap: 14px">
    <div class="navb"><button class="rb" data-action="logQueryClose" data-key="logQueryClose" aria-label="${t('log.q.close')}">${icon('x', 'i i-s')}</button><span style="font-size: 17px; font-weight: 650">${t('log.q.title', { machine: m.name })}</span><button class="btn btn-ghost sm" data-action="logQueryClear" data-key="logQueryClear" style="padding: 0 4px">${t('log.q.clear')}</button></div>
    ${qbar(q, { editing: true })}
    <span class="sect">${t('log.q.when')}</span>
    <div class="seghd">${seg('today')}${seg('yesterday')}${seg('7d')}${seg('range')}</div>
    ${q.period === 'range' ? html`<div class="row" style="margin: 0 16px; gap: 8px">
      <label class="tile grow" style="flex-direction: row; align-items: center">${icon('calendar', 'i i-s faint')}<input type="date" class="mono" data-action="logQueryDate" data-kind="from" data-key="q-from" value="${iso(q.from)}" style="font-size: 15px; font-weight: 600; background: none; border: 0; color: inherit; width: 100%"></label>
      <span class="faint">→</span>
      <label class="tile grow" style="flex-direction: row; align-items: center">${icon('calendar', 'i i-s faint')}<input type="date" class="mono" data-action="logQueryDate" data-kind="to" data-key="q-to" value="${iso(q.to)}" style="font-size: 15px; font-weight: 600; background: none; border: 0; color: inherit; width: 100%"></label>
    </div>` : ''}
    <span class="sect">${t('log.q.host')}</span>
    <div class="row" style="margin: 0 16px; gap: 6px; flex-wrap: wrap">${hosts.length ? hosts.map((h) => chip('hosts', h, q.hosts.includes(h))) : html`<span class="faint" style="font-size: 13px">${t('log.q.none_found')}</span>`}</div>
    <span class="sect">${t('log.q.caller')}</span>
    <div class="row" style="margin: 0 16px; gap: 6px; flex-wrap: wrap">${callers.length ? callers.map((c) => chip('callers', c, q.callers.includes(c))) : html`<span class="faint" style="font-size: 13px">${t('log.q.none_found')}</span>`}</div>
    <span class="sect">${t('log.q.outcome')}</span>
    <div class="row" style="margin: 0 16px; gap: 6px; flex-wrap: wrap">${OUTCOMES.map((o) => chip('outcomes', o.id, q.outcomes.includes(o.id), html`${o.mark} ${t(`log.outcome_long.${o.id}`)}`))}</div>
    <div style="margin: auto 16px 40px"><button class="btn btn-primary" data-action="logQueryApply" data-key="logQueryApply" style="width: 100%; height: 58px; border-radius: 29px">${count}</button></div>
  </div>`;
}

// ---- B5.3, B5.3b, B5.3s: one event ----

const stamp = (ms) => {
  const d = new Date(ms);
  const time = `${hhmm(ms)}:${String(d.getSeconds()).padStart(2, '0')}`;
  return `${dateFmt().format(d)} · ${time}`;
};

const secs = (ms) => new Intl.NumberFormat(language(), { maximumFractionDigits: 1 }).format(ms / 1000);

// The Grant row (B5.3): the duration, root's band, and who approved it while it lives;
// an ended grant shows its duration alone (B5.3b).
function grantRow(l, m, live) {
  const dur = l.grantDuration ? t(`log.dur.${l.grantDuration}`) : l.requestId ? t('log.dur.once') : '';
  if (!dur) return '';
  const parts = [l.root ? t('log.event.root_word') : '', dur];
  if (!l.grant || live) parts.push(!l.device ? t('log.who.desk', { machine: m.name }) : l.device === m.device ? t('log.grantby.this_phone') : t('log.grantby.other_phone'));
  const text = parts.filter(Boolean).join(' · ');
  return live
    ? html`<dt>${t('log.event.grant')}</dt><dd><button class="accent-t" data-action="logGrantOpen" data-grant="${l.grant}" data-key="logGrantOpen" style="padding: 0">${text} ›</button></dd>`
    : html`<dt>${t('log.event.grant')}</dt><dd>${text}</dd>`;
}

function outcomeTitle(l) {
  if (l.running) return html`<span class="bigst accent-t">${t('log.event.running')}</span>`;
  if (l.outcome === 'expired') return html`<span class="bigst warn-t">${t('log.event.expired')}</span>`;
  if (l.denied) return html`<span class="bigst">${t('log.event.denied')}</span>`;
  if (l.ok) return html`<span class="bigst">${t('log.event.exit0')}</span>`;
  return html`<span class="bigst danger-t">${t('log.event.failed', { code: l.exit })}</span>`;
}

/** B5.3 / B5.3b; B5.3s for a stopped grant's line. `live`: its grant still lives. */
export function eventView(l, m, live) {
  const nav = html`<div class="navb"><button class="rb" data-action="logEventBack" data-key="logEventBack" aria-label="${t('grantv.back')}">${icon('chev-l', 'i i-s')}</button><span class="mono faint" style="font-size: 12px">${stamp(l.at)}</span><span style="width: 40px"></span></div>`;
  const where = l.host || t('grant.where.vault');
  if (l.event === 'grant_stopped') {
    const d = new Date(l.at);
    return html`<div class="layer-body scr ${m.colour}" style="gap: 12px">${nav}
      <div class="hero" style="padding-top: 0; gap: 10px">
        <span style="width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; background: var(--accent-subtle); color: var(--accent-text); box-shadow: inset 0 0 0 1.5px var(--accent-border)">${icon('stop', 'i i-m')}</span>
        <span class="mlabel" style="margin-top: 6px">${machineIcon(m)}${m.name} · ${where}</span>
        <span class="bigst">${t('log.stopped.title')}</span>
      </div>
      <dl class="kvb">
        <dt>${t('log.stopped.when')}</dt><dd><span class="mono">${hhmm(l.at)}</span> <span class="faint">${dateFmt().format(d)}</span></dd>
        <dt>${t('log.event.agent')}</dt><dd><span class="info-t strong">${l.caller}</span></dd>
        <dt>${t('log.stopped.hosts')}</dt><dd>${l.host ? html`<span class="mono">${l.host}</span>` : t('grant.where.vault')}</dd>
        ${l.took > 0 ? html`<dt>${t('log.stopped.ran')}</dt><dd>${ranFor(l.took)}</dd>` : ''}
        <dt>${t('log.stopped.by')}</dt><dd>${l.device ? (l.device === m.device ? t('log.stopped.this_phone') : t('log.stopped.other_phone')) : t('log.stopped.desk', { machine: m.name })}</dd>
      </dl>
      <p style="margin: 0 16px; padding-top: 10px; border-top: 1px solid var(--border-subtle); font-size: 12.5px; color: var(--text-tertiary); line-height: 1.45">${t('log.stopped.note', { caller: l.caller, hosts: where })}</p>
    </div>`;
  }
  const ran = !l.denied && l.outcome !== 'expired';
  return html`<div class="layer-body scr ${m.colour}" style="gap: 12px">${nav}
    <div class="hero" style="padding-top: 0">
      <span class="mlabel">${machineIcon(m)}${m.name}${l.host ? ` · ${l.host}` : ''}</span>
      ${outcomeTitle(l)}
    </div>
    <div class="term"><div class="cmd" style="font-size: 17px"><span class="p">$ </span>${l.command.startsWith('sudo -- ') ? html`<span class="add">sudo --</span> ${l.command.slice(8)}` : sudoMarked(l.command)}</div></div>
    <dl class="kvb">
      ${l.host ? html`<dt>${t('log.event.host')}</dt><dd><span class="mono">${l.host}</span></dd>` : ''}
      ${l.jump ? html`<dt>${t('log.event.via')}</dt><dd><span class="mono">${l.jump}</span></dd>` : ''}
      <dt>${t('log.event.agent')}</dt><dd><span class="info-t strong">${l.caller}</span></dd>
      <dt>${t('log.event.root')}</dt><dd>${l.root ? html`<span class="badge root">${t('log.event.root_yes')}</span>` : t('grantv.no')}</dd>
      ${l.waited > 0 ? html`<dt>${t('log.event.waited')}</dt><dd><span class="mono">${mmss(l.waited)}</span></dd>` : ''}
      ${grantRow(l, m, live)}
      ${ran && !l.running && l.took > 0 ? html`<dt>${t('log.event.took')}</dt><dd><span class="mono">${t('log.event.secs', { n: secs(l.took) })}</span></dd>` : ''}
    </dl>
    <p style="margin: 0 16px; padding-top: 10px; border-top: 1px solid var(--border-subtle); font-size: 12.5px; color: var(--text-tertiary); display: flex; gap: 8px">${icon('eye-off', 'i i-s', 'flex: none')}${th('log.event.note', { machine: m.name })}</p>
  </div>`;
}

/** The log tab (#app): the rail, the log of the machine selected, the dock. */
export function logTabView(s, now) {
  const m = s.machines.find((x) => x.id === s.selected);
  if (!m || !s.log) return html`${rail(s.machines, s.selected, false)}${dock(s.queue ?? [], now, 'log')}`;
  return html`${rail(s.machines, s.selected, false)}${logBody(s.log, m, now)}${dock(s.queue ?? [], now, 'log')}`;
}
