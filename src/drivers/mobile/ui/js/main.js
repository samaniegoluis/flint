// Start-up, navigation and input. Home is always drawn in #app; a ticket or a result
// is drawn over it in #layer. Views only draw; everything they show comes from state,
// and state only from the backend.

import { backend, checkMode, note as appNote } from './backend/index.js';
import { state, set, subscribe } from './state.js';
import { html, loadSprite, mount } from './dom.js';
import { verify } from './faceid.js';
import { has, languageOf, t, useLanguage } from './i18n.js';
import { homeView } from './views/home.js';
import { noticeView } from './views/parts.js';
import { expiredView, ticketView } from './views/ticket.js';
import { resultView } from './views/result.js';
import { firstRunView, pairView } from './views/pair.js';
import { grantView } from './views/grant.js';
import { dayStart as dayStartOf, eventView, logTabView, periodWindow, queryView } from './views/log.js';
import { languageView, machinePageView, settingsView } from './views/settings.js';

const HOLD_MS = 2000;   // root's hold (B4.1)
const TOAST_MS = 6000;  // B3.6's "Still waiting on…", and a refused answer's words
const SWIPE_PX = 140;   // how far a ticket is pulled down before it counts as Later
const POLL_MS = 2500;   // B1.2a: how often the phone asks whether the computer confirmed
// A request that left the queue this close to its end ran out (B4.3): the state that
// says so takes a moment to arrive, and the clocks of the two ends differ a little.
const EXPIRY_SLACK_MS = 3000;

const params = new URLSearchParams(location.search);
const framed = params.has('frame');
const app = document.getElementById('app');
const layer = document.getElementById('layer');
const dim = document.getElementById('dim');

// Theme: the system's, unless dev.html forces one (?theme=dark|light).
function applyTheme() {
  const forced = params.get('theme');
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.body.dataset.theme = forced === 'dark' || forced === 'light' ? forced : dark ? 'dark' : 'light';
}
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

// dev.html's frame: a desktop browser reports no safe area, so the frame says how
// much the status bar and the home indicator take (app.css).
if (framed) {
  document.documentElement.style.setProperty('--sim-safe-top', '54px');
  document.documentElement.style.setProperty('--sim-safe-bottom', '34px');
}

// ---------- The touch and flow checks (milestones 8 and 9) ----------

// In the app's touch and flow checks, the page notes each screen it shows, with the rectangles
// of what can be tapped (CSS px = points), and what the gestures did, so
// scripts/mobile/touch.py can touch them and check the outcome. Off everywhere else.
let touchNotes = false;
const note = (text) => { if (touchNotes) appNote(text); };
let notedScreen = '';
let noting = false;
function screenKey() {
  const pr = state.pair;
  if (pr) return `pair ${pr.step}${pr.error ? ` error ${pr.error.code}` : ''}${pr.name ? ' named' : ''}`;
  if (!state.machines.length) return 'first-run';
  const sc = state.screen;
  // touch.py reads `grant <phase> <id> {…}`: the live view's lines go in their own notes.
  if (sc?.name === 'grant') return `grant ${sc.phase} ${sc.grant.id}`;
  if (sc?.name === 'query') return `query ${sc.draft.period} ${sc.draft.total ?? '-'}`;
  if (sc?.name === 'event') return `event ${sc.line.id}${sc.line.event ? ` ${sc.line.event}` : ''}`;
  if (!sc && state.tab === 'log' && state.log) return `log ${state.selected} ${state.log.phase}${state.log.page ? ` ${state.log.page.lines.length}/${state.log.page.total}` : ''}${state.log.grant ? ' grant' : ''}`;
  if (sc?.name === 'expired') return `expired ${sc.request.id}`;
  if (sc?.name === 'machinePage') return `machine-page ${sc.phase} ${sc.machine}`;
  if (sc?.name === 'language') return `language ${state.language?.setting ?? '-'}`;
  if (!sc && state.tab === 'settings') return `settings ${state.machines.length} ${state.language?.setting ?? '-'}`;
  if (sc) return `${sc.name} ${sc.name === 'ticket' ? sc.phase : sc.allow ? 'allowed' : 'denied'} ${sc.request.id}${sc.request.root ? ' root' : ''}`;
  return state.selected ? `home ${state.selected}${state.toast ? ' toast' : ''}` : '';
}
// WebKit gives the page the safe area's top inset a moment after the first layout: on a
// warm launch the first screen was measured without it and everything then moved 62 pt
// down, under the finger. Every iPhone the app runs on has a top inset, so the notes wait
// for it, at most 2 s (they are taken only in the app's check modes).
let insetsReady = null;
function safeInsets() {
  insetsReady ??= new Promise((resolve) => {
    const until = performance.now() + 2000;
    const poll = () => {
      if (parseFloat(getComputedStyle(app).paddingTop) > 0 || performance.now() > until) resolve();
      else requestAnimationFrame(poll);
    };
    poll();
  });
  return insetsReady;
}

// Measured once the fonts are in, the safe area is known and the frame is laid out: a
// rectangle taken before is somewhere else by the time the finger comes.
function noteScreen() {
  if (!touchNotes || noting || screenKey() === notedScreen) return;
  noting = true;
  Promise.all([document.fonts.ready, safeInsets()]).then(() => requestAnimationFrame(() => {
    noting = false;
    const key = screenKey();
    if (!key || key === notedScreen) return;
    notedScreen = key;
    const sc = state.screen;
    const rect = (el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); };
    const over = sc || state.pair;
    const targets = { view: rect(over ? layer : app) };
    const sheet = sc && layer.querySelector('.faceid');
    if (sheet) targets.sheet = rect(sheet);  // the page's own Face ID sheet (browser only)
    const pick = over ? '#layer [data-action], #layer [data-duration], #layer [data-colour], #layer input'
      : '#app [data-machine], #app [data-request], #app [data-action], #app [data-line]';
    for (const el of document.querySelectorAll(pick)) {
      const d = el.dataset;
      // The link's field by its key, never its value (it holds the pairing's secret).
      const name = d.key === 'pairLink' ? 'field:link' : d.line ? `line:${d.line}` : d.action === 'tab' ? `tab:${d.tab}` : d.action ? `action:${d.action}` : d.duration ? `duration:${d.duration}`
        : d.colour ? `colour:${d.colour}` : d.machine ? `machine:${d.machine}`
        : `${el.closest('.app-toast') ? 'toast' : 'request'}:${d.request}`;
      targets[name] ??= rect(el);
    }
    note(`screen ${key} ${JSON.stringify(targets)}`);
    noteScreen();  // the screen may have moved on while this one was measured
  }));
}

// ---------- Drawing ----------

const machineOf = (id) => state.machines.find((m) => m.id === id);

function layerView(now) {
  if (state.pair) return pairView(state.pair, machineOf(state.pair.machine), state.machines);
  const sc = state.screen;
  if (sc.name === 'machinePage') {
    const m = machineOf(sc.machine) ?? sc.last;
    return html`${noticeView(state.notice, now)}${machinePageView(sc, m)}`;
  }
  if (sc.name === 'language') return html`${noticeView(state.notice, now)}${languageView(state.language ?? { setting: 'system', language: 'en', system: 'en' })}`;
  if (sc.name === 'query') return html`${noticeView(state.notice, now)}${queryView(sc.draft, machineOf(sc.machine))}`;
  if (sc.name === 'event') return html`${noticeView(state.notice, now)}${eventView(sc.line, machineOf(sc.machine), sc.live)}`;
  if (sc.name === 'grant') {
    const machine = machineOf(sc.machine) ?? { id: sc.machine, name: '', colour: '', kind: 'laptop' };
    return html`${noticeView(state.notice, now)}${grantView({ ...sc, machine }, now)}`;
  }
  const machine = machineOf(sc.request.machine);
  if (sc.name === 'expired') return html`${noticeView(state.notice, now)}${expiredView({ ...sc, machine })}`;
  if (sc.name === 'ticket') {
    const i = state.queue.findIndex((r) => r.id === sc.request.id);
    return html`${noticeView(state.notice, now)}${ticketView({ ...sc, machine, index: i < 0 ? 1 : i + 1, total: Math.max(state.queue.length, 1), sheet: !backend.signsWithFaceId }, now)}`;
  }
  return html`${noticeView(state.notice, now)}${resultView({ ...sc, machine, waiting: state.queue.length }, now)}`;
}

// The dev frame draws the status bar outside the page; on a root screen it turns
// white over the hatch, and the root ticket lights the frame (B4.1).
let chromeSent = '';
function chrome() {
  if (!framed || parent === window) return;
  const sc = state.screen;
  const root = !!sc?.request?.root && (sc.name === 'ticket' || (sc.name === 'result' && sc.allow));
  const msg = { flint: 'chrome', hatch: root, glow: root && sc.name === 'ticket' };
  const key = JSON.stringify(msg);
  if (key === chromeSent) return;
  chromeSent = key;
  parent.postMessage(msg, location.origin);
}

// The view is redrawn whole (every second, for the countdowns). The rail keeps its
// scroll, a newly selected machine is scrolled into view, and focus stays on the
// control that had it (data-key).
let shown = null;
function render() {
  const now = backend.now();
  const focus = document.activeElement?.dataset?.key;
  const railScroll = app.querySelector('.mrail')?.scrollLeft ?? 0;
  // B1.0 has no dock, so no room is kept for it.
  app.classList.toggle('no-dock', !state.machines.length);
  mount(app, !state.machines.length ? firstRunView(state.version)
    : state.tab === 'log' ? logTabView(state, now) : state.tab === 'settings' ? settingsView(state, now) : homeView(state, now));
  const rail = app.querySelector('.mrail');
  if (rail) {
    rail.scrollLeft = railScroll;
    if (shown !== state.selected) {
      shown = state.selected;
      rail.querySelector('.mt.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  if (state.screen || state.pair) {
    mount(layer, layerView(now));
    layer.hidden = false;
  } else if (!layer.hidden) {
    layer.hidden = true;
    layer.textContent = '';
    layer.scrollTop = 0;
  }
  app.inert = !!(state.screen || state.pair);
  const field = focus && (state.screen || state.pair ? layer : app).querySelector(`[data-key="${focus}"]`);
  if (field) {
    field.focus({ preventScroll: true });
    if (field.tagName === 'INPUT') field.setSelectionRange(field.value.length, field.value.length);
  }
  chrome();
  noteScreen();
}
subscribe(render);

// ---------- Data ----------

async function refresh() {
  const [machines, queue] = await Promise.all([backend.machines(), backend.pending()]);
  // The machine on screen may be gone (the computer unpaired this phone, §2.3): home
  // moves to the first one left, or to the first run (B1.0) when none is.
  const selected = machines.some((m) => m.id === state.selected) ? state.selected : (machines[0]?.id ?? null);
  if (selected !== state.selected) note(`machine gone ${state.selected ?? '-'} → ${selected ?? 'first run'}`);
  const detail = selected ? await backend.machine(selected) : null;
  const patch = { machines, queue, selected, detail };
  // A ticket whose request is gone closes: answered at the computer or withdrawn. One
  // that ran out at 0:00 while open says so (B4.3, milestone 106).
  const sc = state.screen;
  if (sc?.name === 'ticket' && sc.phase === 'choose' && !queue.some((r) => r.id === sc.request.id)) {
    const ranOut = backend.now() >= sc.request.expiresAt - EXPIRY_SLACK_MS;
    note(`request gone ${sc.request.id}${ranOut ? ' expired' : ''}`);
    patch.screen = ranOut ? { name: 'expired', request: sc.request } : null;
  }
  // A grant on screen that ended meanwhile (it ran out, or was stopped at the computer):
  // back to where it was opened from. The machine's detail tells, when it is home's.
  if (sc?.name === 'grant' && (sc.phase === 'view' || sc.phase === 'confirm') && detail && selected === sc.machine && !detail.grants.some((g) => g.id === sc.grant.id)) {
    note(`grant gone ${sc.grant.id}`);
    patch.screen = sc.from ?? null;
  } else if (sc?.name === 'grant' && detail && selected === sc.machine) {
    const g = detail.grants.find((x) => x.id === sc.grant.id);
    if (g && sc.phase !== 'stopped') patch.screen = { ...state.screen, grant: g };
  }
  set(patch);
  logFollow();
}

async function select(id) {
  const detail = await backend.machine(id);
  set({ selected: id, detail });
  // The log follows the rail (milestone 107): the same filter on the machine chosen.
  if (state.tab === 'log' && state.log && state.log.machine !== id) openLog(id, { keep: true });
}

// The language row (B8.2) and B8.5 read the setting the core keeps (milestone 108).
async function loadLanguage() {
  try {
    set({ language: await backend.languageGet() });
  } catch (err) {
    note(`language not read ${err?.message ?? err}`);
  }
}

// ---------- The log (milestone 107) ----------

const LOG_LIMIT = 50;
const LOG_FOLLOW_MS = 2000;  // how often an open log of today is read again as lines arrive
let logSeq = 0;

function serverOf(machine) {
  return state.pairings?.find((p) => p.machine === machine)?.host ?? '';
}

/** Opens the log tab on `machine`: today, unfiltered, or the filter kept (`keep`), or
 * one grant's log (B5.1g). */
function openLog(machine, { keep = false, grant = null } = {}) {
  const prev = keep && state.log ? state.log : null;
  const lg = {
    machine, period: prev?.period ?? 'today', from: prev?.from ?? 0, to: prev?.to ?? 0,
    hosts: prev?.hosts ?? [], callers: prev?.callers ?? [], outcomes: prev?.outcomes ?? [],
    grant: grant ?? prev?.grant ?? null, phase: 'loading', page: null, more: false, server: serverOf(machine), liveOk: false,
  };
  set({ tab: 'log', log: lg });
  loadLog();
  backend.pairings().then((rows) => {
    state.pairings = rows;
    if (state.log?.machine === machine && !state.log.server) set({ log: { ...state.log, server: serverOf(machine) } });
  }).catch(() => {});
}

function logQueryOf(lg, extra = {}) {
  const w = lg.grant ? { from: 0, to: 0 } : periodWindow(lg, backend.now());
  return {
    query: `q-${++logSeq}`, from: w.from, to: w.to, hosts: lg.grant ? [] : lg.hosts, callers: lg.grant ? [] : lg.callers,
    outcomes: lg.grant ? [] : lg.outcomes, grant: lg.grant?.id ?? '', before: 0, limit: LOG_LIMIT, ...extra,
  };
}

/** Reads the log page the tab asks for. A machine that is off or locked is not asked
 * (B5.6, its log lives there); one that does not answer in 10 s shows B5.6b. `quiet`:
 * an open log read again as lines arrive keeps what it shows until the page is in. */
async function loadLog({ more = false, quiet = false } = {}) {
  const lg = state.log;
  if (!lg) return;
  const m = machineOf(lg.machine);
  if (!m || m.state === 'off') return set({ log: { ...lg, phase: 'off', page: null } });
  if (m.state === 'lock') return set({ log: { ...lg, phase: 'locked', page: null } });
  const last = lg.page?.lines.at(-1);
  const q = logQueryOf(lg, more && last ? { before: last.id } : {});
  if (more) set({ log: { ...lg, loadingMore: true } });
  else if (!quiet) set({ log: { ...lg, phase: 'loading', page: null } });
  note(`log query ${lg.machine}${lg.grant ? ` grant ${lg.grant.id}` : ` ${lg.period}`}${more ? ' more' : ''}`);
  let page;
  try {
    page = await backend.log(lg.machine, q);
  } catch (err) {
    const code = String(err?.message ?? err).split(/\s/)[0];
    note(`log refused ${code}`);
    if (state.log?.machine !== lg.machine) return;
    if (quiet || more) return set({ log: { ...state.log, loadingMore: false } });
    return set({ log: { ...state.log, phase: code === 'unreachable' ? 'off' : 'noanswer', page: null } });
  }
  const cur = state.log;
  // A newer query, or another machine, since this one went out: it is not shown.
  if (!cur || logKey(cur) !== logKey(lg)) return;
  note(`log page ${page.lines.length} of ${page.total}${page.more ? ' more' : ''}`);
  const merged = more ? { ...page, lines: [...(cur.page?.lines ?? []), ...page.lines], hosts: cur.page?.hosts ?? page.hosts, callers: cur.page?.callers ?? page.callers } : page;
  set({ log: { ...cur, phase: 'ready', page: merged, more: page.more, loadingMore: false, liveOk: true, readAt: backend.now() } });
}

const logKey = (l) => JSON.stringify([l.machine, l.period, l.from, l.to, l.hosts, l.callers, l.outcomes, l.grant?.id ?? '']);

// `● live` (B5.1): today's log, or a grant's, is read again as the machine's state
// changes, at most every LOG_FOLLOW_MS, while it shows only its first page.
let followAt = 0;
function logFollow() {
  const lg = state.log;
  if (state.tab !== 'log' || !lg || lg.phase !== 'ready' || state.screen) return;
  if (!(lg.grant || lg.period === 'today') || (lg.page?.lines.length ?? 0) > LOG_LIMIT) return;
  if (backend.now() - followAt < LOG_FOLLOW_MS) return;
  followAt = backend.now();
  loadLog({ quiet: true });
}

// The B5.2 draft's count and choices, read from the machine as the filter changes.
let countSeq = 0;
async function countDraft() {
  const sc = state.screen;
  if (sc?.name !== 'query') return;
  const mine = ++countSeq;
  const d = sc.draft;
  // The choices are the period's, before its host and caller filters narrow it.
  const w = periodWindow(d, backend.now());
  try {
    const [narrow, all] = await Promise.all([
      backend.log(sc.machine, { ...logQueryOf(d), limit: 1 }),
      backend.log(sc.machine, { query: `q-${++logSeq}`, from: w.from, to: w.to, hosts: [], callers: [], outcomes: [], grant: '', before: 0, limit: 1 }),
    ]);
    if (mine !== countSeq || state.screen?.name !== 'query') return;
    set({ screen: { ...state.screen, draft: { ...state.screen.draft, total: narrow.total, choices: { hosts: all.hosts, callers: all.callers } } } });
  } catch (err) {
    note(`log count refused ${err?.message ?? err}`);
  }
}

function setDraft(patch) {
  const sc = state.screen;
  if (sc?.name !== 'query') return;
  set({ screen: { ...sc, draft: { ...sc.draft, ...patch, total: null } } });
  countDraft();
}

// ---------- Live views (milestone 107, DM-014) ----------

// The one live view open: a grant's screen (B6.1) or a result's (B3.4, B4.1c). It ends
// when that screen goes.
let liveCur = null;

async function startLive(machine, { grant = '', request = '' }, { result = false } = {}) {
  stopLive();
  const id = grant || request;
  liveCur = { machine, id };
  note(`live open ${id}`);
  let page;
  try {
    page = await backend.live(machine, { grant, request });
  } catch (err) {
    note(`live refused ${err?.message ?? err}`);
    return;
  }
  const sc = state.screen;
  if (liveCur?.id !== id || sc?.liveId !== id) return;
  // A result opened it just after the Allow: all of it ran since (B3.4: "Nothing earlier").
  const lv = result
    ? { loaded: true, fresh: page.lines, earlier: [], total: 0, more: false }
    : { loaded: true, fresh: [], earlier: page.lines, total: page.total, more: page.more };
  note(`live page ${page.lines.length} of ${page.total}`);
  set({ screen: { ...sc, live: lv } });
}

function stopLive() {
  if (!liveCur) return;
  const { machine, id } = liveCur;
  liveCur = null;
  note(`live stop ${id}`);
  backend.liveStop(machine).catch(() => {});
}

// A screen that is not the live view's any more ends it.
subscribe((s) => {
  if (liveCur && s.screen?.liveId !== liveCur.id) stopLive();
});

function takeLine(ev) {
  const sc = state.screen;
  if (!sc?.live?.loaded || sc.liveId !== ev.live) return;
  const lv = sc.live;
  const same = (l) => l.id === ev.line.id;
  let fresh = lv.fresh;
  let earlier = lv.earlier;
  if (fresh.some(same)) fresh = fresh.map((l) => (same(l) ? ev.line : l));
  else if (earlier.some(same)) earlier = earlier.map((l) => (same(l) ? ev.line : l));
  else fresh = [ev.line, ...fresh];
  note(`live line ${ev.line.id}${ev.line.running ? ' running' : ''}`);
  state.screen = { ...sc, live: { ...lv, fresh, earlier } };
}

backend.onEvent((ev) => {
  const sc = state.screen;
  if (ev.type === 'line') {
    takeLine(ev);
    if (state.screen !== sc) set({});
    return;
  }
  if (ev.type === 'ran' && sc?.name === 'result' && sc.request.id === ev.requestId) {
    state.screen = { ...sc, line: ev.line };
  }
  refresh();
});

// ---------- Actions ----------

export const actions = {
  async open(id) {
    const request = await backend.request(id);
    if (!request) return refresh();
    set({ screen: { name: 'ticket', request, duration: 'once', phase: 'choose', hold: 0 }, toast: null });
  },

  choose(duration) {
    const sc = state.screen;
    if (sc?.name !== 'ticket' || sc.phase !== 'choose') return;
    set({ screen: { ...sc, duration, hold: 0 } });
  },

  // A normal command: a tap, then Face ID (B3.3).
  async allow() {
    const sc = state.screen;
    note(`allow ${sc?.name ?? '-'} ${sc?.phase ?? '-'}`);
    if (sc?.name !== 'ticket' || sc.phase !== 'choose' || sc.request.root) return;
    set({ screen: { ...sc, phase: 'faceid' } });
    await allowAfterFaceId();
  },

  // Root: the 2-second hold is complete, then Face ID (B4.1b).
  async held() {
    const sc = state.screen;
    if (sc?.name !== 'ticket' || sc.phase !== 'choose' || !sc.request.root) return;
    set({ screen: { ...sc, phase: 'faceid', hold: 1 } });
    await allowAfterFaceId();
  },

  // A tap is enough to say no: no Face ID (B4.2).
  async deny() {
    const sc = state.screen;
    if (sc?.name !== 'ticket' || sc.phase !== 'choose') return;
    await answer(false);
  },

  // Later or a swipe down: never an answer (B3.5, B3.6).
  async later() {
    const sc = state.screen;
    if (sc?.name !== 'ticket' || sc.phase !== 'choose') return;
    const r = sc.request;
    state.later.add(r.id);
    await select(r.machine);
    set({
      screen: null,
      toast: { machine: machineOf(r.machine).name, requestId: r.id, expiresAt: r.expiresAt, until: backend.now() + TOAST_MS },
    });
  },

  async next() {
    const first = state.queue[0];
    if (first) await actions.open(first.id);
  },

  async back() {
    const sc = state.screen;
    await select(sc.request.machine);
    set({ screen: null });
  },

  // ---- A live grant (B6.1–B6.3, milestone 105) ----

  // From home's grant line, or a result screen's (B3.4b, B4.1c); `confirm` straight to
  // B6.2, as the line's Stop does.
  grantOpen(machine, id, confirm = false) {
    const sc = state.screen;
    const from = sc?.name === 'result' ? sc : null;
    const g = from?.grant?.id === id ? from.grant : state.detail?.grants?.find((x) => x.id === id);
    if (!g || (sc && !from)) return;
    note(`grant open ${id}${confirm ? ' stop' : ''}`);
    // B6.1's lines: the grant's live view (milestone 107).
    set({ screen: { name: 'grant', machine, grant: g, phase: confirm ? 'confirm' : 'view', from, stoppedAt: 0, liveId: id, live: null }, toast: null });
    startLive(machine, { grant: id });
  },

  // B6.1's *log ›*: the log tab, filtered to this grant (B5.1g).
  grantLog() {
    const sc = state.screen;
    if (sc?.name !== 'grant') return;
    const g = sc.grant;
    const label = `${g.caller} · ${g.untilLocked ? t('log.dur.lock') : t(`log.dur.${g.duration}`)}`;
    note(`grant log ${g.id}`);
    set({ screen: null });
    openLog(sc.machine, { grant: { id: g.id, caller: g.caller, label } });
  },

  // B6.1b's *Show earlier*: older lines of the grant, below the separator.
  async liveMore() {
    const sc = state.screen;
    if (sc?.name !== 'grant' || !sc.live?.loaded || !sc.live.more || sc.live.loadingMore) return;
    set({ screen: { ...sc, live: { ...sc.live, loadingMore: true } } });
    const last = sc.live.earlier.at(-1);
    try {
      const page = await backend.log(sc.machine, { query: `q-${++logSeq}`, from: 0, to: 0, hosts: [], callers: [], outcomes: [], grant: sc.grant.id, before: last?.id ?? 0, limit: LOG_LIMIT });
      const cur = state.screen;
      if (cur?.liveId !== sc.liveId) return;
      set({ screen: { ...cur, live: { ...cur.live, earlier: [...cur.live.earlier, ...page.lines], more: page.more, loadingMore: false } } });
    } catch (err) {
      note(`live more refused ${err?.message ?? err}`);
      const cur = state.screen;
      if (cur?.liveId === sc.liveId) set({ screen: { ...cur, live: { ...cur.live, loadingMore: false } } });
    }
  },

  // ---- The log (B5.1–B5.6b, milestone 107) ----

  tab({ tab } = {}) {
    if (state.screen || state.pair) return;
    if (tab === 'log') {
      note('tab log');
      if (state.selected) openLog(state.selected, { keep: state.log?.machine === state.selected });
      return;
    }
    if (tab === 'settings') {
      note('tab settings');
      set({ tab: 'settings' });
      loadLanguage();
      return;
    }
    note('tab home');
    set({ tab: 'home' });
  },

  // ---- The phone's own settings (B8.2–B8.5, milestone 108) ----

  machinePageOpen({ id } = {}) {
    const m = machineOf(id);
    if (state.screen || state.pair || !m) return;
    note(`machine page ${id}`);
    set({ screen: { name: 'machinePage', machine: id, phase: 'view', last: m } });
  },

  settingsBack() {
    const sc = state.screen;
    if ((sc?.name === 'machinePage' && sc.phase !== 'unpairing') || sc?.name === 'language') set({ screen: null });
  },

  unpairAsk() {
    const sc = state.screen;
    if (sc?.name === 'machinePage' && sc.phase === 'view') set({ screen: { ...sc, phase: 'confirm' } });
  },

  unpairKeep() {
    const sc = state.screen;
    if (sc?.name === 'machinePage' && sc.phase === 'confirm') set({ screen: { ...sc, phase: 'view' } });
  },

  // B8.4's Unpair: the pairing leaves through its computer (D-205); the machine leaves
  // the page at once. The last one gone, the first run (B1.0).
  async unpairYes() {
    const sc = state.screen;
    if (sc?.name !== 'machinePage' || sc.phase !== 'confirm') return;
    set({ screen: { ...sc, phase: 'unpairing' } });
    note(`unpair ${sc.machine}`);
    try {
      await backend.unpair(sc.machine);
      note(`unpaired ${sc.machine}`);
      set({ screen: null });
    } catch (err) {
      note(`unpair refused ${sc.machine} ${err?.message ?? err}`);
      set({ screen: { ...state.screen, phase: 'view' }, notice: { text: t('settings.unpair_failed'), until: backend.now() + TOAST_MS } });
    }
    await refresh();
    if (!state.machines.length) set({ tab: 'home' });
  },

  languageOpen() {
    if (state.screen || state.pair) return;
    note('language open');
    set({ screen: { name: 'language' } });
    loadLanguage();
  },

  // B8.5: kept on the phone; the page and the Face ID prompt follow it at once.
  async languagePick({ value } = {}) {
    if (state.screen?.name !== 'language' || value === state.language?.setting) return;
    try {
      const l = await backend.setLanguage(value);
      await useLanguage(l.language);
      note(`language set ${l.setting} ${l.language}`);
      set({ language: l });
    } catch (err) {
      note(`language refused ${err?.message ?? err}`);
    }
  },

  logQueryOpen() {
    const lg = state.log;
    if (state.screen || !lg || lg.grant) return;
    const draft = { period: lg.period, from: lg.from || dayStartOf(backend.now()) - 6 * 86_400_000, to: lg.to || backend.now(), hosts: [...lg.hosts], callers: [...lg.callers], outcomes: [...lg.outcomes], grant: null, choices: { hosts: lg.page?.hosts ?? [], callers: lg.page?.callers ?? [] }, total: lg.page?.total ?? null };
    note('log query open');
    set({ screen: { name: 'query', machine: lg.machine, draft } });
    countDraft();
  },

  logQueryToggle({ kind, value } = {}) {
    const d = state.screen?.draft;
    if (!d || !['hosts', 'callers', 'outcomes'].includes(kind)) return;
    setDraft({ [kind]: d[kind].includes(value) ? d[kind].filter((x) => x !== value) : [...d[kind], value] });
  },

  logQueryPeriod({ value } = {}) {
    if (state.screen?.name === 'query') setDraft({ period: value });
  },

  logQueryDate(kind, value) {
    const ms = new Date(`${value}T00:00:00`).getTime();
    if (state.screen?.name === 'query' && Number.isFinite(ms)) setDraft({ [kind]: ms });
  },

  logQueryClear() {
    if (state.screen?.name === 'query') setDraft({ period: 'today', hosts: [], callers: [], outcomes: [] });
  },

  logQueryClose() {
    if (state.screen?.name === 'query') set({ screen: null });
  },

  logQueryApply() {
    const sc = state.screen;
    if (sc?.name !== 'query') return;
    const d = sc.draft;
    note(`log query apply ${d.period}`);
    set({ screen: null, log: { ...state.log, period: d.period, from: d.from, to: d.to, hosts: d.hosts, callers: d.callers, outcomes: d.outcomes } });
    loadLog();
  },

  logClearGrant() {
    if (!state.log?.grant) return;
    set({ log: { ...state.log, grant: null, period: 'today' } });
    loadLog();
  },

  logWiden() {
    if (!state.log) return;
    set({ log: { ...state.log, period: '7d' } });
    loadLog();
  },

  logRetry() { loadLog(); },

  logMore() {
    if (state.log?.more && !state.log.loadingMore) loadLog({ more: true });
  },

  // B5.3, B5.3b, B5.3s: one line, as the page already has it.
  logEvent({ line } = {}) {
    const lg = state.log;
    const l = lg?.page?.lines.find((x) => String(x.id) === String(line));
    if (!l || state.screen) return;
    const live = !!l.grant && lg.machine === state.selected && !!state.detail?.grants?.some((g) => g.id === l.grant);
    note(`log event ${l.id}${live ? ' grant live' : ''}`);
    set({ screen: { name: 'event', machine: lg.machine, line: l, live } });
  },

  logEventBack() {
    if (state.screen?.name === 'event') set({ screen: null });
  },

  // B5.3's Grant row, while its grant lives: B6.1.
  logGrantOpen({ grant } = {}) {
    const sc = state.screen;
    if (sc?.name !== 'event') return;
    const g = state.detail?.grants?.find((x) => x.id === grant);
    if (!g) return;
    set({ screen: null });
    actions.grantOpen(sc.machine, grant);
  },

  // B4.3's OK: back to home.
  expiredOk() {
    if (state.screen?.name === 'expired') set({ screen: null });
  },

  grantBack() {
    const sc = state.screen;
    if (sc?.name !== 'grant' || sc.phase === 'stopping') return;
    // The result screen it came from shows the grant still open: once stopped, home.
    const back = sc.phase === 'stopped' ? null : sc.from ?? null;
    set({ screen: back });
    if (sc.phase === 'stopped' || !sc.from) select(sc.machine);
    // Back on the result: its live view again (the grant's screen had taken it).
    if (back?.liveId && back.grant) startLive(back.request.machine, { grant: back.grant.id }, { result: true });
  },

  grantStopAsk() {
    const sc = state.screen;
    if (sc?.name === 'grant' && sc.phase === 'view') set({ screen: { ...sc, phase: 'confirm' } });
  },

  grantStopKeep() {
    const sc = state.screen;
    if (sc?.name === 'grant' && sc.phase === 'confirm') set({ screen: { ...sc, phase: 'view' } });
  },

  // B6.2's Yes: only sealed, no Face ID (stopping gives nothing). The machine ends it
  // and sends a state without it; one that cannot be reached leaves it as it was.
  async grantStopYes() {
    const sc = state.screen;
    if (sc?.name !== 'grant' || sc.phase !== 'confirm') return;
    set({ screen: { ...sc, phase: 'stopping' } });
    note(`grant stop ${sc.grant.id}`);
    try {
      await backend.stop(sc.machine, sc.grant.id);
      note(`grant stopped ${sc.grant.id}`);
      set({ screen: { ...state.screen, phase: 'stopped', stoppedAt: backend.now() } });
    } catch (err) {
      note(`grant stop refused ${sc.grant.id} ${err?.message ?? err}`);
      const name = machineOf(sc.machine)?.name ?? '';
      set({ screen: { ...state.screen, phase: 'view' }, notice: { text: t('grantv.stop_failed', { machine: name }), until: backend.now() + TOAST_MS } });
    }
    await refresh();
  },

  // ---- Pairing (B1.0–B1.3b) ----

  // B1.0's button or the rail's "+" (B1.3): the paste screen, 1 of 2 or 2 of 2.
  pairOpen() {
    if (state.screen || state.pair) return;
    note('pair open');
    set({ pair: { step: 'paste', index: state.machines.length ? 2 : 1, link: '', error: null, busy: false } });
  },

  pairSetLink(link, redraw = false) {
    const pr = state.pair;
    if (pr?.step !== 'paste') return;
    // A changed link clears the error, and Continue follows whether the field is empty;
    // other typing is not redrawn, so the caret stays put.
    const replaces = replacesOf(link);
    if (redraw || pr.error || !pr.link.trim() !== !link.trim() || pr.replaces?.id !== replaces?.id) set({ pair: { ...pr, link, error: null, replaces } });
    else pr.link = link;
  },

  async pairPaste() {
    if (state.pair?.step !== 'paste') return;
    let text = null;
    try {
      text = await navigator.clipboard.readText();
    } catch (err) {
      note(`pair paste refused ${err?.name ?? 'error'}`);
    }
    if (text == null) {
      layer.querySelector('[data-key="pairLink"]')?.focus();
      return;
    }
    note(`pair pasted ${text.trim().startsWith('flint-pair:') ? 'link' : 'other'} ${text.length}`);
    set({ pair: { ...state.pair, link: text.trim(), error: null, replaces: replacesOf(text) } });
  },

  async pairContinue() {
    const pr = state.pair;
    if (pr?.step !== 'paste' || pr.busy || !pr.link.trim()) return;
    if (pr.error && !RETRY_PAIR.has(pr.error.code)) return;
    set({ pair: { ...pr, busy: true, error: null } });
    note('pair begin');
    try {
      const s = await backend.pairBegin(pr.link);
      note(`pair offered ${s.pairing} via ${s.host}`);
      // The link is dropped here: the core has wiped its secret (DM-047's rule, phone side).
      set({ pair: { step: 'code', index: pr.index, pairing: s.pairing, code: s.code, host: s.host, colour: s.colour, expires: s.expires, machine: null, name: '', os: '', replaces: pr.replaces ?? null } });
      pollPairing(s.pairing);
    } catch (err) {
      const [code, host = ''] = (err?.message ?? String(err)).split(/\s+/);
      const known = has(`pair.err.${code}`) ? code : 'failed';
      note(`pair refused ${known}`);
      set({ pair: { ...pr, busy: false, error: { code: known, host } } });
    }
  },

  async pairPollNow() {
    if (state.pair?.step === 'code' || state.pair?.step === 'paired') await pollOnce(state.pair.pairing);
  },

  async pairColour(colour) {
    const pr = state.pair;
    if (!pr || (pr.step !== 'code' && pr.step !== 'paired') || pr.colour === colour) return;
    set({ pair: { ...pr, colour } });
    try {
      await backend.pairColour(pr.pairing, colour);
    } catch (err) {
      console.error(err);
    }
    if (pr.step === 'paired') await refresh();
  },

  // *They don't match* on the phone: nothing is kept here (§2.2 step 5).
  async pairNoMatch() {
    const pr = state.pair;
    if (pr?.step !== 'code') return;
    stopPolling();
    await backend.pairCancel(pr.pairing);
    note('pair cancelled on the phone');
    set({ pair: { ...pr, step: 'ended', reason: 'phone' } });
  },

  async pairDone() {
    const pr = state.pair;
    if (pr?.step !== 'paired') return;
    stopPolling();
    set({ pair: null });
    await refresh();
    const id = pr.machine ?? state.machines[state.machines.length - 1]?.id;
    if (id && state.machines.some((m) => m.id === id)) await select(id);
  },

  pairAgain() {
    const pr = state.pair;
    if (pr?.step !== 'ended') return;
    set({ pair: { step: 'paste', index: state.machines.length ? 2 : 1, link: '', error: null, busy: false } });
  },

  // Close on the paste screen or once ended; a pending pairing is never left by Close
  // (B1.2a has none: *They don't match* ends it).
  pairClose() {
    const pr = state.pair;
    if (!pr || pr.step === 'code') return;
    stopPolling();
    set({ pair: null });
  },
};

const RETRY_PAIR = new Set(['unreachable', 'busy', 'failed']);

// B1.1r (milestone 105): the machine a pasted link names, when this phone already has
// it; pairing again replaces that pairing once the computer confirms (D-204 (2)). Only
// the link's machine id is read here: the link itself still reaches the core only
// through pairBegin().
function replacesOf(link) {
  const m = /^flint-pair:1:([A-Za-z0-9_-]+)$/.exec(String(link ?? '').trim());
  if (!m) return null;
  let id = '';
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    id = String(JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))).m ?? '');
  } catch {
    return null;
  }
  const machine = state.machines.find((x) => x.id === id);
  return machine ? { id: machine.id, name: machine.name, colour: machine.colour } : null;
}

// B1.2a → B1.2 or B1.2x: the server is asked every few seconds while the code shows,
// and once paired, until the computer's first hello names it.
let polling = null;
function stopPolling() {
  clearInterval(polling);
  polling = null;
}
function pollPairing(pairing) {
  stopPolling();
  polling = setInterval(() => pollOnce(pairing), POLL_MS);
}
async function pollOnce(pairing) {
  const pr = state.pair;
  if (!pr || pr.pairing !== pairing) return stopPolling();
  if (pr.step === 'code') {
    let st;
    try {
      st = await backend.pairPoll(pairing);
    } catch (err) {
      // The server out of reach: the pairing stays pending, the next poll asks again.
      note(`pair poll refused ${err?.message ?? err}`);
      return;
    }
    if (state.pair?.pairing !== pairing || state.pair.step !== 'code') return;
    if (st === 'ended') {
      stopPolling();
      const reason = backend.now() >= pr.expires ? 'timeout' : 'nomatch';
      note(`pair ended ${reason}`);
      set({ pair: { ...state.pair, step: 'ended', reason } });
      return;
    }
    if (st !== 'active') return;
    note('pair active');
    set({ pair: { ...state.pair, step: 'paired' } });
    await refresh();
  }
  // Paired: the name and the OS arrive with the computer's first hello.
  const cur = state.pair;
  if (cur?.step !== 'paired' || cur.name) return;
  const row = (await backend.pairings()).find((x) => x.pairing === pairing);
  if (!row || state.pair?.pairing !== pairing) return;
  if (row.name) {
    note('pair named');
    stopPolling();
    set({ pair: { ...state.pair, machine: row.machine, name: row.name, os: row.os } });
    await refresh();
  } else if (!cur.machine) {
    state.pair.machine = row.machine;
  }
}

// Inside the app the core asks for Face ID itself when it signs (rpc.js); in the
// browser the page shows the step for a moment (faceid.js).
async function allowAfterFaceId() {
  if (backend.signsWithFaceId || (await verify())) await answer(true);
  else set({ screen: { ...state.screen, phase: 'choose', hold: 0 } });
}

// Refusals after which the request is gone: the desktop already answered or denied it.
const GONE = new Set(['closed', 'expired']);

async function answer(allow) {
  const sc = state.screen;
  note(`answer start ${sc.request.id} ${allow ? 'allow' : 'deny'}`);
  try {
    const res = await backend.answer(sc.request.id, allow ? { allow, duration: sc.duration } : { allow });
    state.later.delete(sc.request.id);
    // The flow check reads how long the grant has left and how long the ticket had, on
    // the page's clock: a time from another clock shows as 0:00 (milestone 9).
    const left = res.grant?.endsAt ? Math.round((res.grant.endsAt - backend.now()) / 60_000) : 0;
    note(`answer ${allow ? 'allowed' : 'denied'} ${sc.request.id} grant ${left}m`);
    const liveId = allow ? (res.grant?.id ?? res.request.id) : null;
    set({ screen: { name: 'result', allow, request: res.request, grant: res.grant, duration: sc.duration, line: null, at: backend.now(), liveId, live: null } });
    // The result's live view (milestone 107): what runs under the grant, or the request.
    if (allow) startLive(res.request.machine, res.grant ? { grant: res.grant.id } : { request: res.request.id }, { result: true });
  } catch (err) {
    const code = err?.message ?? String(err);
    note(`answer refused ${sc.request.id} ${code} left ${Math.round((sc.request.expiresAt - backend.now()) / 1000)}s`);
    console.error(err);
    // Face ID cancelled, or the desktop refused the answer and changed nothing: the
    // ticket is still there to answer again. Gone (it ran out while Face ID was up,
    // or was answered at the desk): it closes. A refusal says why in the toast, in
    // the page's words for its code (`error.<code>`); a cancel says nothing. The
    // refusal's own screen comes later.
    const word = code.split(/[\s(]/)[0];
    const notice = word === 'cancelled' ? null
      : { text: t(has(`error.${word}`) ? `error.${word}` : 'error.unknown'), until: backend.now() + TOAST_MS };
    if (notice) note(`notice ${word} ${notice.text}`);
    set({ screen: GONE.has(code) ? null : { ...sc, phase: 'choose', hold: 0 }, notice });
  }
  await refresh();
}

// ---------- Input ----------

app.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-machine]');
  if (tab) {
    select(tab.dataset.machine);
    return;
  }
  const req = e.target.closest('[data-request]');
  if (req) {
    e.preventDefault();
    actions.open(req.dataset.request);
    return;
  }
  const act = e.target.closest('[data-action]');
  if (act && act.dataset.action.startsWith('pair')) {
    actions[act.dataset.action]?.();
    return;
  }
  if (act && (act.dataset.action === 'grantOpen' || act.dataset.action === 'grantStop')) {
    e.preventDefault();
    actions.grantOpen(state.selected, act.dataset.grant, act.dataset.action === 'grantStop');
    return;
  }
  // The dock's tabs and the log's controls (milestone 107) take their data-* along.
  if (act && actions[act.dataset.action] && act.getAttribute('aria-disabled') !== 'true') {
    e.preventDefault();
    actions[act.dataset.action]({ ...act.dataset });
    return;
  }
  // Links that lead nowhere do nothing.
  if (e.target.closest('a[href="#"]')) e.preventDefault();
});

let swallowClick = false;
layer.addEventListener('click', (e) => {
  if (swallowClick) {
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
    return;
  }
  const d = e.target.closest('[data-duration]');
  if (d) return actions.choose(d.dataset.duration);
  const c = e.target.closest('[data-colour]');
  if (c) return actions.pairColour(c.dataset.colour);
  const a = e.target.closest('[data-action]');
  if (a && (a.dataset.action === 'grantOpen' || a.dataset.action === 'grantStop')) {
    const sc = state.screen;
    if (sc?.name === 'result') actions.grantOpen(sc.request.machine, a.dataset.grant, a.dataset.action === 'grantStop');
    return;
  }
  if (a && a.tagName === 'INPUT') return;
  if (a && a.dataset.action !== 'hold' && a.getAttribute('aria-disabled') !== 'true') actions[a.dataset.action]?.({ ...a.dataset });
}, true);

// B5.2's dates (Range).
layer.addEventListener('change', (e) => {
  if (e.target.dataset?.action === 'logQueryDate') actions.logQueryDate(e.target.dataset.kind, e.target.value);
});

// The pairing link's field (B1.1p): typed or pasted by hand; Go is Continue.
layer.addEventListener('input', (e) => {
  if (e.target.dataset?.key === 'pairLink') actions.pairSetLink(e.target.value);
});
layer.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.dataset?.key === 'pairLink') {
    e.preventDefault();
    e.target.blur();
    actions.pairContinue();
  }
});

// Root's hold: press and keep pressing for 2 s (pointer, or Space/Enter on the
// button). Letting go early empties it. The fill is moved here, between redraws, and
// kept in state so a redraw draws it where it is.
let holdStart = null;
function paintHold(p) {
  const fill = layer.querySelector('.hold .fill');
  if (fill) fill.style.width = `${(p * 100).toFixed(1)}%`;
  const lbl = layer.querySelector('.hold .lbl');
  if (lbl) lbl.style.color = p > 0.5 ? 'var(--text-on-danger)' : '';
}
function startHold() {
  const sc = state.screen;
  if (holdStart != null || sc?.name !== 'ticket' || sc.phase !== 'choose' || !sc.request.root) return;
  holdStart = performance.now();
  note('hold start');
  const tick = (t) => {
    if (holdStart == null) return;
    const p = Math.min(1, (t - holdStart) / HOLD_MS);
    state.screen.hold = p;
    paintHold(p);
    if (p < 1) requestAnimationFrame(tick);
    else {
      holdStart = null;
      note('hold complete');
      actions.held();
    }
  };
  requestAnimationFrame(tick);
}
function stopHold() {
  if (holdStart == null) return;
  note(`hold released ${((performance.now() - holdStart) / 1000).toFixed(2)}s fill ${layer.querySelector('.hold .fill')?.style.width}`);
  holdStart = null;
  if (state.screen?.name === 'ticket') state.screen.hold = 0;
  paintHold(0);
}
layer.addEventListener('pointerdown', (e) => {
  if (e.button === 0 && e.target.closest('[data-action="hold"]:not([disabled])')) {
    e.preventDefault();
    startHold();
  }
});
addEventListener('pointerup', stopHold);
addEventListener('pointercancel', stopHold);
addEventListener('blur', stopHold);
layer.addEventListener('keydown', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('[data-action="hold"]')) {
    e.preventDefault();
    if (!e.repeat) startHold();
  }
});
layer.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') stopHold();
});

// Swipe a ticket down: it follows the finger over a dimmed home (B3.5); far enough
// and it is Later, else it springs back. Not from the hold, which has its own gesture.
// Under iOS WebKit a finger pulling down at the top of the ticket is taken for the
// scroll view's pull (milestone 8): WebKit sends pointercancel and no pointerup, so
// the drag never ended. The touchmove listener (not passive) keeps a pull down at the
// top for the page; a scroll up still scrolls, and a cancelled drag springs back.
let drag = null;
layer.addEventListener('touchmove', (e) => {
  if (drag && layer.scrollTop <= 0 && e.touches.length === 1 && e.touches[0].clientY >= drag.y) e.preventDefault();
}, { passive: false });
layer.addEventListener('pointerdown', (e) => {
  const sc = state.screen;
  if (sc?.name !== 'ticket' || sc.phase !== 'choose' || layer.scrollTop > 0) return;
  if (e.target.closest('[data-action="hold"]')) return;
  drag = { y: e.clientY, dy: 0, moved: false };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  drag.dy = Math.max(0, e.clientY - drag.y);
  if (!drag.moved && drag.dy < 8) return;
  drag.moved = true;
  layer.classList.add('dragging');
  layer.classList.remove('settle');
  layer.style.transform = `translateY(${drag.dy}px)`;
  dim.hidden = false;
  dim.style.opacity = String(Math.min(0.6, drag.dy / 500));
});
function endDrag(cancelled) {
  if (!drag) return;
  const { moved, dy } = drag;
  drag = null;
  if (!moved) return;
  const later = !cancelled && dy > SWIPE_PX;
  note(`swipe ${later ? 'later' : cancelled ? 'cancelled' : 'back'} ${Math.round(dy)}`);
  if (!cancelled) {
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 0);
  }
  layer.classList.add('settle');
  layer.style.transform = '';
  dim.hidden = true;
  const done = () => layer.classList.remove('dragging', 'settle');
  if (later) {
    done();
    actions.later();
  } else {
    layer.addEventListener('transitionend', done, { once: true });
  }
}
addEventListener('pointerup', () => endDrag(false));
addEventListener('pointercancel', () => endDrag(true));

// Swipe left or right on the hero to move along the rail (B2.2: "swiped to forge").
let startX = null;
app.addEventListener('pointerdown', (e) => {
  startX = e.target.closest('.hero-swipe') ? e.clientX : null;
});
app.addEventListener('pointerup', (e) => {
  if (startX == null) return;
  const dx = e.clientX - startX;
  startX = null;
  if (Math.abs(dx) < 60) return;
  const ids = state.machines.map((m) => m.id);
  const next = ids[ids.indexOf(state.selected) + (dx < 0 ? 1 : -1)];
  if (next) select(next);
});

// A finger (or a button) is down, or was let go a moment ago: the clock's redraw waits.
const SETTLE_MS = 200;  // WebKit's click comes ~35 ms after touchend
let fingerDown = false;
let settle = 0;
addEventListener('pointerdown', () => { clearTimeout(settle); fingerDown = true; }, true);
for (const ev of ['pointerup', 'pointercancel']) {
  addEventListener(ev, () => {
    clearTimeout(settle);
    settle = setTimeout(() => { fingerDown = false; }, SETTLE_MS);
  }, true);
}

// What reaches the page from a finger, in the touch check: the element under it and how
// far the layer had scrolled, so a cancelled pull explains itself (rule 9, 2026-11-27).
const under = (e) => {
  const el = e.target instanceof Element ? e.target : null;
  const what = el ? `${el.tagName.toLowerCase()}${el.classList.length ? '.' + [...el.classList].join('.') : ''}` : '-';
  return `at ${Math.round(e.clientX)},${Math.round(e.clientY)} on ${what} scroll ${Math.round(layer.scrollTop)}`;
};
addEventListener('pointerdown', (e) => note(`pointerdown ${e.pointerType} ${under(e)}`), true);
addEventListener('pointercancel', (e) => note(`pointercancel ${e.pointerType} scroll ${Math.round(layer.scrollTop)}`), true);
addEventListener('click', (e) => note(`click ${under(e)}`), true);
// The release side of a touch (rule 9, milestone 105: a tap's pointerdown with nothing
// after it, ROADMAP §11): which of them WebKit sends, if any.
addEventListener('pointerup', (e) => note(`pointerup ${e.pointerType} ${under(e)}`), true);
addEventListener('lostpointercapture', (e) => note(`lostpointercapture ${e.pointerType}`), true);
addEventListener('touchend', (e) => note(`touchend ${e.changedTouches.length}`), true);
addEventListener('touchcancel', (e) => note(`touchcancel ${e.changedTouches.length}`), true);

// ---------- Start ----------

async function boot() {
  const mode = await checkMode();
  touchNotes = mode === 'touch' || mode?.startsWith('flow');
  // The language: ?lang= in the browser (shots.sh, flow.sh), else the device's, which
  // the core reads in the app (milestone 10), else the browser's. Spanish for Spanish,
  // English for every other one (languageOf, the desktop's rule).
  const lang = languageOf(params.get('lang') ?? (await backend.language()) ?? navigator.language);
  await useLanguage(lang);
  note(`language ${lang}`);
  await loadSprite('assets/icons.svg');
  const [machines, queue, version, language] = await Promise.all([backend.machines(), backend.pending(), backend.version(), backend.languageGet()]);
  set({ machines, queue, version, language });
  // Start on the first machine that waits for you, else the first one.
  const first = machines.find((m) => m.state === 'wait') ?? machines[0];
  // Nothing paired yet (milestone 16): home has no machine to show.
  const start = params.get('machine') ?? first?.id;
  if (start) await select(start);
  // A pairing still pending (the app was closed on B1.2a): its code again, and the wait.
  const pending = (await backend.pairings()).find((p) => p.state === 'pending' && p.expires > backend.now());
  if (pending) {
    note(`pair resumed ${pending.pairing}`);
    set({ pair: { step: 'code', index: machines.length ? 2 : 1, pairing: pending.pairing, code: pending.code, host: pending.host, colour: pending.colour, expires: pending.expires, machine: pending.machine, name: '', os: '' } });
    pollPairing(pending.pairing);
  }
  // Countdowns, drains and grant rings move once a second, but never under a finger:
  // the redraw replaces the nodes, and iOS WebKit sends no touchend and no click for a
  // touch whose node went away (milestone 8). The tick waits until the click is in.
  setInterval(() => {
    // A machine away under 30 s keeps its state until `offAt` (§8): then ask again.
    if (state.machines.some((m) => m.offAt && m.offAt <= backend.now())) refresh();
    if (!fingerDown && !state.pair) render();
  }, 1000);
  // Development only: ?go= walks the flow to a screen, for the screenshots (dev.js).
  if (params.has('go')) await (await import('./dev.js')).go(params.get('go'), actions);
  document.body.dataset.ready = '1';
  await backend.ready(lang);
}

boot().catch((err) => {
  console.error(err);
  app.textContent = t('app.could_not_start', { message: err.message });
});
