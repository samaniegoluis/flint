// What a tab shows at its end (milestone 109): the active tab its ✕; another tab its
// chord (⌘1…⌘9), or a ✕ over it while the pointer is on the tab, so any tab can be
// closed without opening it first. The ✕ reads the same on every tab. An inactive
// tab keeps its chord (hidden under the ✕) so its width does not change on hover.

import { chordLabel, type Os } from '../lib/keymap';
import { t } from '../i18n';

export interface TabEnd {
  /** The ✕'s accessible name, when the ✕ shows. */
  close?: string;
  /** The tab's chord; shown unless the ✕ is. */
  chord?: string;
}

export function tabEnd(opts: { on: boolean; hovered: boolean; index: number; panes: number; os: Os }): TabEnd {
  const { on, hovered, index, panes, os } = opts;
  const end: TabEnd = {};
  if (!on && index < 9) end.chord = chordLabel(('tab' + (index + 1)) as 'tab1', os);
  if (on || hovered) end.close = panes > 1 ? t('session_area.close_tab_and_its_panes') : t('session_area.close_tab_chordlabel', { chordLabel: chordLabel('closeTab', os) });
  return end;
}
