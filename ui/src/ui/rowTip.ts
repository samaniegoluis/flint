// The app's own tooltip for a row's name (milestone 109). WebKit's native `title`
// tooltip outlives its element: hiding the second file pane with the pointer on a row
// left "flint-polkit-config" floating over the approval window. This one is drawn by
// the page (RowTipHost) and goes the moment its row leaves the screen: unmounted,
// hidden with its pane, scrolled, clicked or left.
//
// rowTip(text) gives a row its handlers; `cut` names the element whose text may be
// truncated, and then the tip shows only when it is.

import type { MouseEvent as ReactMouseEvent } from 'react';

export interface Tip { text: string; x: number; top: number }

/** What the store needs of a row: a real element, or a stand-in in a test. */
export interface TipOwner {
  isConnected: boolean;
  getClientRects(): { length: number };
  getBoundingClientRect(): { bottom: number };
  querySelector(sel: string): { scrollWidth: number; clientWidth: number } | null;
}

export const TIP_DELAY_MS = 500;
const WATCH_MS = 150;

let tip: Tip | null = null;
let owner: TipOwner | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let watch: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<(t: Tip | null) => void>();

function emit() { for (const l of listeners) l(tip); }

/** On screen: still in the document and drawn (a hidden pane has no boxes). */
function shown(o: TipOwner): boolean {
  return o.isConnected && o.getClientRects().length > 0;
}

export function hideTip() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (watch) { clearInterval(watch); watch = null; }
  owner = null;
  if (tip) { tip = null; emit(); }
}

export function showTipSoon(o: TipOwner, text: string, x: number, cut?: string) {
  hideTip();
  if (!text) return;
  owner = o;
  timer = setTimeout(() => {
    timer = null;
    if (owner !== o || !shown(o)) return;
    if (cut) {
      const el = o.querySelector(cut);
      if (el && el.scrollWidth <= el.clientWidth) return;
    }
    tip = { text, x, top: o.getBoundingClientRect().bottom + 4 };
    emit();
    watch = setInterval(() => { if (owner && !shown(owner)) hideTip(); }, WATCH_MS);
  }, TIP_DELAY_MS);
}

export function onTip(fn: (t: Tip | null) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** The handlers a row spreads: `<div {...rowTip(name, { cut: '.trunc' })}>`. */
export function rowTip(text: string, opts: { cut?: string } = {}) {
  return {
    onMouseEnter: (e: ReactMouseEvent<HTMLElement>) => showTipSoon(e.currentTarget, text, e.clientX, opts.cut),
    onMouseLeave: () => hideTip(),
  };
}

// Anything that moves the page or acts on it ends the tip.
if (typeof window !== 'undefined') {
  for (const ev of ['mousedown', 'keydown', 'wheel', 'blur'] as const) window.addEventListener(ev, hideTip, true);
  window.addEventListener('scroll', hideTip, true);
}
