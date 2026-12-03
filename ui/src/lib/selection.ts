// The sidebar's selected host follows the catalog (milestone 93): a host renamed stays
// selected under its new alias, and one deleted (here, from the CLI or by a sync)
// leaves the selection for the active tab's host, or none, so ⌘I and ⌘N never act on a
// host that no longer exists.

/**
 * The selection after the catalog changed from `before` to `after` (aliases). A rename
 * is read as the selected alias gone and exactly one new alias come in the same change.
 */
export function followSelection(selected: string | null, before: string[], after: string[], activeAlias: string): string | null {
  if (selected === null) return null;
  const now = new Set(after);
  if (now.has(selected)) return selected;
  const was = new Set(before);
  const gone = before.filter((a) => !now.has(a));
  const added = after.filter((a) => !was.has(a));
  if (gone.length === 1 && gone[0] === selected && added.length === 1) return added[0];
  return activeAlias && now.has(activeAlias) ? activeAlias : null;
}
