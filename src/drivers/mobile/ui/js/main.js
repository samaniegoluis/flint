// Start-up, navigation and input. Home is always drawn in #app; a ticket or a result
// is drawn over it in #layer. Views only draw; everything they show comes from state,
// and state only from the backend.

import { backend } from './backend/index.js';
import { state, set, subscribe } from './state.js';
import { loadSprite, mount } from './dom.js';
import { verify } from './faceid.js';
import { homeView } from './views/home.js';
import { ticketView } from './views/ticket.js';
import { resultView } from './views/result.js';

const HOLD_MS = 2000;   // root's hold (B4.1)
const TOAST_MS = 6000;  // B3.6's "Still waiting on…"
const SWIPE_PX = 140;   // how far a ticket is pulled down before it counts as Later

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

// ---------- Drawing ----------

const machineOf = (id) => state.machines.find((m) => m.id === id);

function layerView(now) {
  const sc = state.screen;
  const machine = machineOf(sc.request.machine);
  if (sc.name === 'ticket') {
    const i = state.queue.findIndex((r) => r.id === sc.request.id);
    return ticketView({ ...sc, machine, index: i < 0 ? 1 : i + 1, total: Math.max(state.queue.length, 1) }, now);
  }
  return resultView({ ...sc, machine, waiting: state.queue.length }, now);
}

// The dev frame draws the status bar outside the page; on a root screen it turns
// white over the hatch, and the root ticket lights the frame (B4.1).
let chromeSent = '';
function chrome() {
  if (!framed || parent === window) return;
  const sc = state.screen;
  const root = !!sc && sc.request.root && (sc.name === 'ticket' || sc.allow);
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
  mount(app, homeView(state, now));
  const rail = app.querySelector('.mrail');
  if (rail) {
    rail.scrollLeft = railScroll;
    if (shown !== state.selected) {
      shown = state.selected;
      rail.querySelector('.mt.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  if (state.screen) {
    mount(layer, layerView(now));
    layer.hidden = false;
  } else if (!layer.hidden) {
    layer.hidden = true;
    layer.textContent = '';
    layer.scrollTop = 0;
  }
  app.inert = !!state.screen;
  if (focus) (state.screen ? layer : app).querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  chrome();
}
subscribe(render);

// ---------- Data ----------

async function refresh() {
  const [machines, queue] = await Promise.all([backend.machines(), backend.pending()]);
  const detail = state.selected ? await backend.machine(state.selected) : null;
  const patch = { machines, queue, detail };
  // A ticket whose request is gone (it ran out at 0:00) closes. B4.3, the expired
  // screen, comes with a later milestone.
  const sc = state.screen;
  if (sc?.name === 'ticket' && sc.phase === 'choose' && !queue.some((r) => r.id === sc.request.id)) {
    patch.screen = null;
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
    if (sc?.name !== 'ticket' || sc.phase !== 'choose' || sc.request.root) return;
    set({ screen: { ...sc, phase: 'faceid' } });
    if (await verify()) await answer(true);
    else set({ screen: { ...state.screen, phase: 'choose' } });
  },

  // Root: the 2-second hold is complete, then Face ID (B4.1b).
  async held() {
    const sc = state.screen;
    if (sc?.name !== 'ticket' || sc.phase !== 'choose' || !sc.request.root) return;
    set({ screen: { ...sc, phase: 'faceid', hold: 1 } });
    if (await verify()) await answer(true);
    else set({ screen: { ...state.screen, phase: 'choose', hold: 0 } });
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
};

async function answer(allow) {
  const sc = state.screen;
  try {
    const res = await backend.answer(sc.request.id, allow ? { allow, duration: sc.duration } : { allow });
    state.later.delete(sc.request.id);
    set({ screen: { name: 'result', allow, request: res.request, grant: res.grant, duration: sc.duration, line: null, at: backend.now() } });
  } catch (err) {
    // It ran out while Face ID was up: Flint has already denied it.
    console.error(err);
    set({ screen: null });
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
  const a = e.target.closest('[data-action]');
  if (a && a.dataset.action !== 'hold') actions[a.dataset.action]?.();
}, true);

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
  const tick = (t) => {
    if (holdStart == null) return;
    const p = Math.min(1, (t - holdStart) / HOLD_MS);
    state.screen.hold = p;
    paintHold(p);
    if (p < 1) requestAnimationFrame(tick);
    else {
      holdStart = null;
      actions.held();
    }
  };
  requestAnimationFrame(tick);
}
function stopHold() {
  if (holdStart == null) return;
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
// Checked in Chromium; WebKit's touch handling is checked in spec 2's simulator.
let drag = null;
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
addEventListener('pointerup', () => {
  if (!drag) return;
  const { moved, dy } = drag;
  drag = null;
  if (!moved) return;
  swallowClick = true;
  setTimeout(() => { swallowClick = false; }, 0);
  layer.classList.add('settle');
  layer.style.transform = '';
  dim.hidden = true;
  const done = () => layer.classList.remove('dragging', 'settle');
  if (dy > SWIPE_PX) {
    done();
    actions.later();
  } else {
    layer.addEventListener('transitionend', done, { once: true });
  }
});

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

// ---------- Start ----------

async function boot() {
  await loadSprite('assets/icons.svg');
  const [machines, queue, version] = await Promise.all([backend.machines(), backend.pending(), backend.version()]);
  set({ machines, queue, version });
  // Start on the first machine that waits for you, else the first one.
  const first = machines.find((m) => m.state === 'wait') ?? machines[0];
  await select(params.get('machine') ?? first.id);
  // Countdowns, drains and grant rings move once a second.
  setInterval(render, 1000);
  // Development only: ?go= walks the flow to a screen, for the screenshots (dev.js).
  if (params.has('go')) await (await import('./dev.js')).go(params.get('go'), actions);
  document.body.dataset.ready = '1';
  await backend.ready();
}

boot().catch((err) => {
  console.error(err);
  app.textContent = `Could not start: ${err.message}`;
});
