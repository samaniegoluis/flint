// Start-up: theme, the design's icon sprite, then the home screen.

import { backend } from './backend.js';
import { state, set, subscribe } from './state.js';
import { loadSprite, mount } from './dom.js';
import { homeView } from './views/home.js';

const params = new URLSearchParams(location.search);
const app = document.getElementById('app');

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
if (params.has('frame')) {
  document.documentElement.style.setProperty('--sim-safe-top', '54px');
  document.documentElement.style.setProperty('--sim-safe-bottom', '34px');
}

// The view is redrawn whole (every second, for the countdowns); the rail keeps its
// scroll, and a newly selected machine is scrolled into view.
let shown = null;
function render() {
  const railScroll = app.querySelector('.mrail')?.scrollLeft ?? 0;
  mount(app, homeView(state, backend.now()));
  const rail = app.querySelector('.mrail');
  if (!rail) return;
  rail.scrollLeft = railScroll;
  if (shown !== state.selected) {
    shown = state.selected;
    rail.querySelector('.mt.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
subscribe(render);

async function select(id) {
  const detail = await backend.machine(id);
  set({ selected: id, detail });
}

app.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-machine]');
  if (tab) {
    select(tab.dataset.machine);
    return;
  }
  // The ticket (B3.2) arrives in milestone 3; links that lead nowhere yet do nothing.
  if (e.target.closest('a[href="#"]')) e.preventDefault();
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

async function boot() {
  await loadSprite('assets/icons.svg');
  const machines = await backend.machines();
  set({ machines });
  // Start on the first machine that waits for you, else the first one.
  const first = machines.find((m) => m.state === 'wait') ?? machines[0];
  await select(params.get('machine') ?? first.id);
  // Countdowns and grant rings move once a second.
  setInterval(render, 1000);
}

boot().catch((err) => {
  console.error(err);
  app.textContent = `Could not start: ${err.message}`;
});
