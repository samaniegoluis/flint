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
  if (sc?.name === 'grant') return `grant ${sc.phase} ${sc.grant.id}`;
  if (sc?.name === 'expired') return `expired ${sc.request.id}`;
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
      : '#app [data-machine], #app [data-request], #app [data-action]';
    for (const el of document.querySelectorAll(pick)) {
      const d = el.dataset;
      // The link's field by its key, never its value (it holds the pairing's secret).
      const name = d.key === 'pairLink' ? 'field:link' : d.action ? `action:${d.action}` : d.duration ? `duration:${d.duration}`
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
  const root = !!sc && sc.name !== 'grant' && sc.request.root && (sc.name === 'ticket' || sc.allow);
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
  mount(app, state.machines.length ? homeView(state, now) : firstRunView(state.version));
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
    if (g && sc.phase !== 'stopped') patch.screen = { ...sc, grant: g };
  }
  set(patch);
}

async function select(id) {
  const detail = await backend.machine(id);
  set({ selected: id, detail });
}

backend.onEvent((ev) => {
  const sc = state.screen;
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
    set({ screen: { name: 'grant', machine, grant: g, phase: confirm ? 'confirm' : 'view', from, stoppedAt: 0 }, toast: null });
  },

  // B4.3's OK: back to home.
  expiredOk() {
    if (state.screen?.name === 'expired') set({ screen: null });
  },

  grantBack() {
    const sc = state.screen;
    if (sc?.name !== 'grant' || sc.phase === 'stopping') return;
    // The result screen it came from shows the grant still open: once stopped, home.
    set({ screen: sc.phase === 'stopped' ? null : sc.from ?? null });
    if (sc.phase === 'stopped' || !sc.from) select(sc.machine);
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
    set({ screen: { name: 'result', allow, request: res.request, grant: res.grant, duration: sc.duration, line: null, at: backend.now() } });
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
  // Log and Settings come with later milestones; links that lead nowhere do nothing.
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
  if (a && a.dataset.action !== 'hold' && a.getAttribute('aria-disabled') !== 'true') actions[a.dataset.action]?.();
}, true);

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
  const [machines, queue, version] = await Promise.all([backend.machines(), backend.pending(), backend.version()]);
  set({ machines, queue, version });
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
