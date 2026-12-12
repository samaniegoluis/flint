// Which layer takes an app chord (milestone 109, spec v23: "a layer the person cannot
// see takes no key"). With no dialog or drawer open every chord runs. With the palette
// on top only its own chord does (⌘K over ⌘P's host list widens it to everything).
// Under any other layer (a drawer, the host editor, a confirmation) none does: ⌘K over
// the Add SSH key drawer used to open the palette under it, out of sight, and run what
// was typed there.

import type { Action } from '../lib/keymap';
import { topLayer } from './Modal';

export type Layer = 'none' | 'palette' | 'other';

export function chordTakes(action: Action, layer: Layer): boolean {
  if (layer === 'none') return true;
  return layer === 'palette' && action === 'palette';
}

/** The layer on top now: the focus-trap stack first, then any dialog drawn without it. */
export function currentLayer(): Layer {
  const top = topLayer();
  if (top) return top.classList.contains('palette') ? 'palette' : 'other';
  return document.querySelector('.modal, .drawer') ? 'other' : 'none';
}
