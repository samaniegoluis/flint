---
title: Workspaces
description: Save a tab of split panes, its layout and the host in each pane, as a workspace in the vault, and open it again in one click on any machine that has the vault.
---

A workspace is a tab you open often, saved by name: its layout, where its dividers sit
and the host in each pane. "My four production servers" is four splits and four picks
the first time; after that it is one click in the rail.

Workspaces live **in the vault**, beside the hosts they point at. They sync with the
vault ([remote vault](/guides/remote-vault/)) and travel with a copy of it, so a
workspace saved on your laptop is in the rail of your desktop too.

## Save a tab as a workspace

Lay out a tab as you want it ([split panes](/guides/desktop-app/#split-panes)), then
choose **Save as workspace…** in the session toolbar's **Split** menu, in the tab's
right-click menu or in the command palette (<kbd>⌘K</kbd>). Give it a name and press
**Save workspace**.

What is saved: the layout, the divider positions, and the host of each pane. An empty
pane is saved as an empty place. Not saved: the sessions themselves, what is on screen,
scrollback and broadcast input, which always starts off.

A remote desktop tab cannot be a workspace: a remote desktop always has a tab of its own.

## Make one from scratch

**New workspace…** (in the command palette, or under **More** in the rail) asks for a
name, one of the four layouts (side by side, stacked, grid 2 × 2, one large + two small)
and a host for each place. A place may stay empty: it opens as an empty pane that asks for
its host.

## Open a workspace

Workspaces sit in the rail above **Keys**, each with a small picture of its layout. Click
one to open it:

- If its tab is already open, Flint switches to that tab. An open workspace has an ember
  edge in the rail, and its tab carries the workspace's name.
- Otherwise a new tab opens in its layout and every pane connects, each asking for a
  password, a passphrase or a new host key as any connection would.
- A place whose host was deleted from the vault opens as an empty pane that names the
  host that was there (**web-old was removed from this vault**). Pick another host for it.

The rail shows five workspaces. With more, **More** lists all of them with a filter and
**New workspace…**.

You do not need a workspace for the tabs you had open: Flint reopens them at its next
start on its own ([Tabs come back at start](/guides/desktop-app/#tabs-come-back-at-start)).
A workspace is for a tab you want to open again by name, on any machine.

## Change, rename or delete one

A tab opened from a workspace is a tab like any other: split it, close a pane or drag a
divider and **the workspace does not change**. To keep the new arrangement, choose
**Update workspace *name*** in the Split menu or the tab's menu, or right-click the
workspace in the rail and choose **Update from this tab** while that tab is active.

Right-click a workspace in the rail for **Open**, **Update from this tab**, **Rename**
and **Delete…**. Deleting a workspace removes it from the vault on every machine; the
hosts and any tab you have open stay as they are.

## Two machines

When the same workspace is changed on two machines before they sync, the change made last
wins, as for hosts. Two workspaces given the same name on two machines both stay: the
one saved later becomes `Deploy (2)`. See [Two copies of one vault](/reference/vault-format/#two-copies-of-one-vault).

A Flint without workspaces refuses a vault that has them ("written by a newer Flint"):
update Flint on every machine that opens the vault.

Workspaces are not in the `flint` CLI yet.
