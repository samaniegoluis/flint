import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hideTip, onTip, showTipSoon, TIP_DELAY_MS, type Tip, type TipOwner } from './rowTip';

// Milestone 109: a row's tooltip never outlives its row.
function row(opts: { cut?: boolean } = {}) {
  const r = {
    isConnected: true,
    boxes: 1,
    getClientRects: () => ({ length: r.boxes }),
    getBoundingClientRect: () => ({ bottom: 100 }),
    querySelector: () => ({ scrollWidth: opts.cut ? 300 : 100, clientWidth: 100 }),
  };
  return r as typeof r & TipOwner;
}

describe('rowTip', () => {
  let seen: Tip | null = null;
  let off: () => void;
  beforeEach(() => { vi.useFakeTimers(); off = onTip((t) => { seen = t; }); });
  afterEach(() => { hideTip(); off(); vi.useRealTimers(); seen = null; });

  it('shows after the delay, below the row', () => {
    showTipSoon(row(), 'flint-polkit-config', 40);
    expect(seen).toBeNull();
    vi.advanceTimersByTime(TIP_DELAY_MS);
    expect(seen).toEqual({ text: 'flint-polkit-config', x: 40, top: 104 });
  });

  it('goes when its row is unmounted or its pane hidden under the pointer', () => {
    const r = row();
    showTipSoon(r, 'a', 0);
    vi.advanceTimersByTime(TIP_DELAY_MS);
    expect(seen).not.toBeNull();
    r.boxes = 0; // display: none, no mouseleave
    vi.advanceTimersByTime(200);
    expect(seen).toBeNull();
    const r2 = row();
    showTipSoon(r2, 'b', 0);
    vi.advanceTimersByTime(TIP_DELAY_MS);
    r2.isConnected = false;
    vi.advanceTimersByTime(200);
    expect(seen).toBeNull();
  });

  it('never shows for a row that left before the delay', () => {
    const r = row();
    showTipSoon(r, 'a', 0);
    r.isConnected = false;
    vi.advanceTimersByTime(TIP_DELAY_MS);
    expect(seen).toBeNull();
  });

  it('with `cut`, shows only when the name is truncated', () => {
    showTipSoon(row({ cut: false }), 'short', 0, '.trunc');
    vi.advanceTimersByTime(TIP_DELAY_MS);
    expect(seen).toBeNull();
    showTipSoon(row({ cut: true }), 'a-very-long-name', 0, '.trunc');
    vi.advanceTimersByTime(TIP_DELAY_MS);
    expect(seen?.text).toBe('a-very-long-name');
  });
});
