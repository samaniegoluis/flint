// The shape of a tab (milestone 74; shared with 75's restore): its layout, the grid's
// tracks and its places in order, each a host alias or '' for an empty place. The
// vault keeps tracks as whole thousandths (domain/workspace.cf), so a shape crosses
// the RPC in those and the page draws fractions.

import { trackCounts, MAX_PANES, type Layout } from './layout';

export interface TabShape {
  layout: Layout;
  cols: number[];
  rows: number[];
  places: string[];
}

/** The vault's bounds for one track, in thousandths. */
export const TRACK_MIN = 1;
export const TRACK_MAX = 100000;

export function toThousandths(tracks: number[]): number[] {
  return tracks.map((x) => Math.min(TRACK_MAX, Math.max(TRACK_MIN, Math.round((Number.isFinite(x) ? x : 1) * 1000))));
}

export function fromThousandths(tracks: number[]): number[] {
  return tracks.map((x) => x / 1000);
}

/** Whether `tracks` fit `n` places in `layout` (else the layout's defaults are used). */
export function tracksFit(layout: Layout, n: number, cols: number[], rows: number[]): boolean {
  const c = trackCounts(layout, n);
  return cols.length === c.cols && rows.length === c.rows && [...cols, ...rows].every((x) => Number.isFinite(x) && x > 0);
}

/** A shape the page can open: one to MAX_PANES places. */
export function shapeOk(s: TabShape): boolean {
  return s.places.length >= 1 && s.places.length <= MAX_PANES;
}
