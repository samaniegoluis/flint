---
title: Keyboard shortcuts
description: Every shortcut of the desktop app, on macOS and Linux.
---

On Linux, <kbd>⌘</kbd> becomes <kbd>Ctrl+Shift</kbd>, <kbd>⇧⌘</kbd> becomes
<kbd>Ctrl+Alt+Shift</kbd> and <kbd>⌥⌘</kbd> becomes <kbd>Ctrl+Alt</kbd>. Plain <kbd>Ctrl</kbd> chords always reach the terminal, which
speaks the Kitty keyboard protocol.

| Action | macOS | Linux |
|---|---|---|
| Command palette | ⌘K | Ctrl+Shift+K |
| Go to host (switches to its open tab, or connects) | ⌘P | Ctrl+Shift+P |
| Switch vault | ⇧⌘O | Ctrl+Alt+Shift+O |
| Open vault file | ⌘O | Ctrl+Shift+O |
| Create vault | ⇧⌘N | Ctrl+Alt+Shift+N |
| Connect to a remote vault | ⌥⌘O | Ctrl+Alt+O |
| New session (pick a host; always a new tab) | ⌘T | Ctrl+Shift+T |
| Close the focused pane (the last one closes the tab) | ⌘W | Ctrl+Shift+W |
| Go to tab 1–9 | ⌘1 … ⌘9 | Ctrl+Shift+1 … 9 |
| Reconnect (on a pane counting down, Reconnect now) | ⌘R | Ctrl+Shift+R |
| Full screen (an RDP tab) | ⌃⌘F | Ctrl+Alt+Enter |
| Duplicate session (a new tab on the same host) | ⌥⌘D | Ctrl+Alt+D |
| Split right · split down (an empty pane that asks for its host) | ⌘D · ⇧⌘D | Ctrl+Shift+D · Ctrl+Alt+Shift+D |
| Focus the next · previous pane (shown in that pane's header) | ⌘] · ⌘[ | Ctrl+Shift+] · Ctrl+Shift+[ |
| Layout: side by side · stacked · grid · one large + two small | ⌥⌘1 … ⌥⌘4 | Ctrl+Alt+1 … 4 |
| Toggle the sidebar | ⌘B | Ctrl+Shift+B |
| Hosts · Keys · Credentials | ⇧⌘H · ⇧⌘K · ⇧⌘C | Ctrl+Alt+Shift+H · K · C |
| Files view (show or hide) | ⌘E | Ctrl+Shift+E |
| Tunnels view (show or hide) | ⇧⌘T | Ctrl+Alt+Shift+T |
| Settings | ⌘, | Ctrl+Shift+, |
| New host: asks SSH or RDP first (new key or credential on those pages) | ⌘N | Ctrl+Shift+N |
| Edit host | ⌘I | Ctrl+Shift+I |
| Lock vault | ⌘L | Ctrl+Shift+L |
| Quit Flint (closing the window only hides it in the menu bar or tray) | ⌘Q | Ctrl+Shift+Q |
| Copy · paste in the terminal | ⌘C · ⌘V | Ctrl+Shift+C · Ctrl+Shift+V |
| Terminal font size | ⌘+ ⌘− ⌘0 | Ctrl+Shift+= − 0 |
| Open a link in the terminal (in this computer's browser) | ⌘-click | Ctrl+click |
| Move between regions (leave the terminal; the toasts are one) | F6 · ⇧F6 | F6 · Shift+F6 |

**Broadcast to all panes** and **Stop broadcast** have no shortcut on purpose: use a pane
header's toggle, the **Split** menu or the command palette
([Broadcast input](/guides/desktop-app/#broadcast-input)). While broadcast is on, keys
that are not Flint shortcuts go to every receiving pane.

**Save as workspace…**, **Update workspace** and **New workspace…** have no shortcut
either: they are in the **Split** menu, a tab's right-click menu and the command palette,
and a workspace opens with a click in the rail ([Workspaces](/guides/workspaces/)).

On Windows the shortcuts are the Linux ones, and the terminal also copies and pastes as
Windows Terminal does: <kbd>Ctrl+Insert</kbd> copies, and so does <kbd>Ctrl+C</kbd>
while text is selected (with nothing selected it interrupts the remote program);
<kbd>Ctrl+V</kbd> and <kbd>Shift+Insert</kbd> paste. <kbd>Ctrl+V</kbd> therefore no
longer reaches the remote (vim's visual block: use <kbd>Ctrl+Q</kbd> there).

On a Windows layout with <kbd>AltGr</kbd> characters on the digits or letters
(US-International), Windows takes <kbd>Ctrl+Alt</kbd> as <kbd>AltGr</kbd>: <kbd>Ctrl+Alt+1</kbd>
types ¡ instead of changing the layout. There, run those actions from the command palette
or the toolbar's Split menu. <kbd>AltGr</kbd> itself always types its character.

## In a remote desktop tab

Keys go to the remote desktop, by their place on the keyboard. On macOS <kbd>⌘</kbd> is
sent as <kbd>Ctrl</kbd> by default (<kbd>⌘C</kbd> is <kbd>Ctrl+C</kbd> on Windows); the
modifier keys can be changed in **Settings → Remote desktop** ([Modifier keys on a
Mac](/guides/remote-desktop/#modifier-keys-on-a-mac)). Flint keeps only the command
palette (<kbd>⌘K</kbd> · <kbd>Ctrl+Shift+K</kbd>), **Go to tab 1–9** and **Full screen**
(<kbd>⌃⌘F</kbd> · <kbd>Ctrl+Alt+Enter</kbd>, both ways); the rest is in the palette. On a tab whose connection dropped, **Reconnect** (<kbd>⌘R</kbd> ·
<kbd>Ctrl+Shift+R</kbd>) and **Close tab** (<kbd>⌘W</kbd> · <kbd>Ctrl+Shift+W</kbd>) work
as on an SSH tab. See [Remote desktop](/guides/remote-desktop/#keyboard-and-mouse).

## In lists and dialogs

| Where | Keys |
|---|---|
| Host tree | ↑ ↓ move · ← → collapse or expand · ↵ connect · ⌘↵ new tab · ⌘I edit · ⌫ delete |
| Files list | ↑ ↓ move · ↵ open a folder, rename a file · ⌘↑ up one folder · ⇧⌘G (or `/`, `~`) type a path · ⌘↓ download · ⌘⌫ delete · context-menu key for the menu |
| Files with two servers | ⌘→ copy to the second pane's server · ⌘← (in the second pane) copy back to the first · esc hide the second pane |
| Command palette | ↑ ↓ move · ↵ open · ⌘↵ new tab · ⇧⌘↵ new pane · ⌘I edit host · Tab next group · ⌘P hosts only · esc close |
| No open sessions' recent hosts | ↑ ↓ move · ↵ connect · ⌘↵ new tab |
| Empty pane's host picker | type to search · ↑ ↓ move · ↵ connect · esc close the pane |
| Divider between panes | ← → or ↑ ↓ resize · double-click to even out |
| Prompts over a session | ↵ the primary action · esc cancel. A changed host key has no ↵ action |
| Editors | ⌘↵ save · esc cancel |

While a drawer or a dialog is open (a key, a credential, the host editor, a confirmation),
the app's shortcuts wait until it closes: <kbd>⌘K</kbd> opens no palette under it, and the
keys stay in the drawer.
