// The palette in context (milestone 93, design 09): actions named after what they act
// on, built from what is focused: *New host in <group>* (the group of the host chosen
// in the sidebar, where ⌘N puts the new one), *Reconnect <host>* (the focused pane),
// *Open Files on <host>* (the focused terminal). They lead the Actions group while
// nothing is typed; with no such context each keeps its plain title, and Reconnect,
// with no pane to reconnect, is not offered. Hosts with nothing typed come recent
// first; while typing, recency only breaks a tie.

import type { Action } from '../lib/keymap';
import { t } from '../i18n';

export interface PaletteContext {
  /** The group of the host selected in the sidebar ('' for none or the top level). */
  group: string;
  /** The focused pane's host ('' for none, or an empty pane). */
  pane: string;
  /** Whether that pane is a terminal (Files acts on SSH only). */
  ssh: boolean;
}

/** An action's title here, whether it names its context, or null when not offered. */
export function contextTitle(a: Action, plain: string, ctx: PaletteContext): { title: string; contextual: boolean } | null {
  if (a === 'newHost' && ctx.group) return { title: t('command_palette.new_host_in', { group: ctx.group.split('/').join(' / ') }), contextual: true };
  if (a === 'reconnect') return ctx.pane ? { title: t('command_palette.reconnect_alias', { alias: ctx.pane }), contextual: true } : null;
  if (a === 'viewFiles' && ctx.pane && ctx.ssh) return { title: t('command_palette.open_files_on', { alias: ctx.pane }), contextual: true };
  return { title: plain, contextual: false };
}

/**
 * What a host row's score gains from being recent (`recent`, newest first): with nothing
 * typed, enough to order the hosts by it; while typing, less than any difference a
 * match makes (search scores are whole numbers).
 */
export function recencyBonus(alias: string, recent: string[], typing: boolean): number {
  const i = recent.indexOf(alias);
  if (i < 0) return 0;
  const rank = recent.length - i;
  return typing ? rank / (recent.length + 1) : rank;
}
