---
title: The desktop app
description: Open or create a vault, browse your hosts, connect in tabs, and answer the prompts a connection can raise.
---

The desktop app reads and writes the same vault as the CLI. A host added in one shows up
in the other, and a server key trusted in one is trusted in both.

## First launch

With no vault yet, Flint shows the welcome screen:

- **Create a new vault**: a name, where to save the file, and a master password (at
  least 8 characters).
- **Open a vault file…**: pick an existing `.flint` file.
- **Connect to a remote vault** (<kbd>⌥⌘O</kbd>): download a vault kept on your own
  [`flint-vault-server`](/guides/vault-server/) and keep it in step with your other
  machines ([Sync a vault across machines](/guides/remote-vault/#add-another-machine)).

After that, Flint reopens the last vault on every launch and asks for its master
password, or opens it without a prompt if you ticked **Remember on this computer** at
unlock ([what that means](/guides/vaults/#remember-on-this-computer)). You can turn the
reopening off in **Settings → Appearance → Window**.

**Closing the window keeps Flint running** in the menu bar (macOS), the notification
area (Windows) or the system tray (Linux), serving the programs you approved, with the
window locked: opening it again asks for Touch ID, polkit or the master password
([the window's own lock](/guides/vaults/#the-windows-own-lock)). **Quit Flint** in the
tray icon, ⌘Q or the command palette quits it.

**On a Linux desktop with no tray** (any Wayland session, which is the default on Zorin
and Ubuntu, or GNOME on Xorg without a tray extension), a hidden window would have no icon
to come back from. On Zorin's Xorg session the panel shows Flint's icon, and ✕ hides the
window as on macOS and Windows. There, the first ✕ asks **Keep Flint running in the background?**:
**Keep running** hides and locks the window as above (launch Flint again to show it),
**Quit** quits. The answer is kept on this computer, and **Settings → Access → When you
close the window** changes it (**Ask**, **Keep running**, **Quit**); that row only shows
on a desktop with no tray. Flint looks for a tray at each close: a panel that owns the
X11 system tray counts.

## The main window

| Area | What it holds |
|---|---|
| Title bar | The vault and the active session; the command palette button |
| Activity bar (left) | **Hosts**, **Files** and **Tunnels** (all three in the sidebar; Tunnels counts the ones running), **Keys**, **Credentials**, and **Settings** at the bottom |
| Sidebar | **Hosts**: the vault button (switch vaults), a filter, and your hosts in their groups. **Files**: the focused pane's host, over SFTP ([The Files view](/guides/files-view/)). **Tunnels**: every tunnel by host, with a switch and its state ([Tunnels](/guides/tunnels/#in-the-app)) |
| Main area | The tabs, the session toolbar and the terminals: up to four panes in a tab ([Split panes](#split-panes)) |
| Status bar | Lock state, the number of open sessions, the [server resources](#server-resources) of the active tab's host, **N tunnels up** while any runs (it opens the Tunnels view), **Lock**, and **Agents: N** while programs you approved may use the vault (it opens Settings → Access, and shows **N waiting** while a request waits and Flint is not in front) |

Click **Hosts** again (or press <kbd>⌘B</kbd>) to hide the sidebar and give the terminal
the whole width; it stays hidden when you come back to **Hosts** from another view. Drag the sidebar's right edge to make it wider or narrower (200 to 400 px;
double-click the edge for the default width, or focus it and use <kbd>←</kbd> <kbd>→</kbd>).
Below about 1040 px of window width the sidebar starts hidden and opens over the terminal.

Flint remembers the layout on this machine: whether the sidebar is open, its width, and
which groups are collapsed in each vault. See [Layout on this machine](#layout-on-this-machine).

### The window's size

The first time Flint opens on a machine, its window takes 85 % of the screen's height (the
part the menu bar and Dock, or the taskbar, leave free), 16:10 wide but never more than
85 % of its width, centred on the screen your pointer is on. On a smaller screen
(1280 × 800, 1366 × 768), where 16:10 would hide the side panel, it takes 85 % of the
width instead. After that it opens the way
you left it:

- **It filled the screen** when you quit or closed it (maximized on Windows or Linux,
  zoomed on the Mac, snapped to the whole screen by a tiling tool, or in full screen): it
  opens filling the screen again, the one it was on if it is still connected. A window
  that was in full screen opens filling the screen, not in full screen.
- **Otherwise** it opens at its last size and place, when they still fit a connected
  screen. A size that no longer fits (a smaller screen, a monitor that is gone) falls back
  to the first launch's size, centred.

Each machine keeps its own (see [Layout on this machine](#layout-on-this-machine)).

### Right-click and the browser's keys

Flint's window is not a browser. A right-click in a text field opens Flint's own menu:
**Cut**, **Copy**, **Paste** and **Select all** (Cut and Copy need a selection, and a
password field never offers them). Anywhere else a right-click does nothing, except where
Flint has a menu of its own: the terminal, a tab, a host. **Paste** does not paste a
password Flint copied for you (**Copy password**): it says to press <kbd>⌘V</kbd>
(<kbd>Ctrl+V</kbd> on Linux and Windows), which pastes it as usual.

The keys a browser uses to reload, print, save or view the page (<kbd>F5</kbd>,
<kbd>Ctrl+R</kbd>, <kbd>Ctrl+P</kbd>, <kbd>Ctrl+S</kbd>, <kbd>Ctrl+U</kbd>, and their
<kbd>⌘</kbd> forms on macOS) do nothing in the window, so a stray reload never restarts
it over your sessions. In a terminal they go to the program on the server, as in any
terminal, and Flint's own shortcuts on them (Reconnect, Go to host) still work.

On Windows the web view can still act on them before Flint sees them, for example right
after the window comes to the front and before you click in it, and a reload there
restarts the window over your open sessions. Turning the web view's own keys
off is waiting on cfire, the language Flint is written in.

### Toasts

Flint tells you what happened in a toast, in the bottom right corner by default (move it in
**Settings → Appearance → Toasts**). Up to three show at once, the newest closest to
the corner.

- A toast leaves after about 6 seconds, one with a button after 15, an error after 30.
  Pointing at the stack, or moving the focus into it, pauses that while you read.
- A message that comes again replaces its toast instead of stacking a copy: a second
  *needs your input* for the same pane, a second copy of a password, a newer result of
  **Test connection**.
- A toast that shows progress stays until the work ends.
- Every toast has a **✕**. <kbd>F6</kbd> reaches the toasts like any other part of the
  window (the terminal keeps <kbd>Tab</kbd>); there, <kbd>Esc</kbd> closes the toast and the
  focus goes back where it was.
- A long message is cut at two lines; **More** shows the rest.
- A toast may carry a button or two (*Stop them*, *Details*). Clicking one does what it says
  and closes the toast.
- A program you approved shows what it runs in a notice of its own, one per grant, updated
  in place, with **View** and **Stop** (see [See what a grant runs](/guides/ai-agents/#see-what-a-grant-runs)).
- Screen readers announce each toast, errors at once. With reduce motion on, toasts appear
  and leave without the slide.

### The host tree

- Double-click a host, or select it and press <kbd>↵</kbd>, to connect. If the host
  already has an open tab, Flint switches to it; <kbd>⌘↵</kbd> always opens a new tab.
- <kbd>↑</kbd> <kbd>↓</kbd> move, <kbd>←</kbd> <kbd>→</kbd> collapse and expand groups,
  <kbd>⌘I</kbd> edits the selected host, <kbd>⌫</kbd> deletes it after a confirmation.
- Each host carries its type after its colour mark: a prompt for an SSH host, a window
  for a [remote desktop (RDP) host](#remote-desktop-rdp-hosts). The same mark shows in
  the command palette and on tabs.
- Right-click a host to connect, edit or delete it. An RDP host's menu has **Connect**,
  **Edit host…**, **Copy address** and **Delete host**: no new tab, files, tunnels or
  panes, which are SSH's. Right-click a group for **New host
  here**, **New subgroup**, **Rename** and **Delete** (only an empty group can be
  deleted).
- The filter matches aliases, labels, hostnames and tags.
- A host with tunnels up carries a small tunnel mark with their count; hover it for the
  list. Its tabs carry the same mark.
- **Collapse all** and **Expand all** sit beside **New group** at the top of the tree, and
  in the command palette.
- The selected host follows its changes: renamed, it stays selected under its new alias;
  deleted (here, from the CLI or by a sync), the selection moves to the active tab's host,
  or to none, so <kbd>⌘I</kbd> never opens a host that is gone.

## Hosts, keys and credentials

**New host** (<kbd>⌘N</kbd>, the sidebar's **+**, or **New host…** in the command palette)
first asks what kind of host it is: **SSH** or **Remote desktop (RDP)** (<kbd>←</kbd>
<kbd>→</kbd> or <kbd>1</kbd> <kbd>2</kbd> to choose, <kbd>↵</kbd> to continue). The
palette's **New SSH host** and **New RDP host** skip that step. The type is fixed once the
host is added: the editor shows it as a badge, and to change it you remove the host and
add it again.

The SSH host editor holds: alias, label, hostname and port,
folder, authentication, user, jump host, a command to run on connect, tags, colour and
notes. A space typed in the alias becomes a dash (`web 01` is `web-01`), and so does one
in a key's or a credential's name. Authentication is one of (a new host starts on
**Password**):

- **Credential**: a saved login shared by many hosts. The host's **User** field, when
  set, overrides the credential's user. **New credential…** at the foot of the picker
  opens the credential drawer above the editor, which stays open behind it with what you
  typed: **Add credential** saves it and chooses it for the host; **Cancel** or
  <kbd>Esc</kbd> closes the drawer alone.
- **Key**: a key stored in the vault.
- **Password**: saved in the vault, sealed. It stays hidden; leave the field empty to
  keep it. The eye button shows it for 10 seconds, read-only, and the copy button puts
  it on the clipboard without showing it. Flint marks the copy so clipboard managers do
  not keep it (macOS, KDE) and clears the clipboard after 30 seconds, unless you copied
  something else since. The CLI never prints a password.
- **Agent**: the keys in your SSH agent (`SSH_AUTH_SOCK`).

Whatever the choice, Flint tries the methods in the [order the CLI
uses](/guides/connecting/#how-flint-logs-in), then the agent, then asks for a password.

Below authentication, **Sudo password** sets what [`flint exec
--sudo`](/guides/ai-agents/#sudo) types when sudo asks: **Same as the login password**
(it says where that comes from, the host's password or its credential's, or that there is
none and the approval window asks each time), or **Its own password**. A saved one shows
as **Saved**, never its value, with **Change** and **Remove**.

**On connect** is a command that every new session on the host runs, such as `herdr`
or `tmux new -A -s main`. It runs in your login shell with your profile and `PATH`, as
if you had typed it. With **Return to a shell when it exits** (the default) a shell
follows; without it, the session ends with the command. See [Run a command on
connect](/guides/hosts/#run-a-command-on-connect).

**Test connection** tries what the form says right now, saved or not: it goes through
every jump host, checks each host key and logs in, then hangs up. A server Flint has not
seen asks to be verified inside the editor; a key you trust there is kept, and belongs
to the host once you save it. The result appears above the buttons: **Connection
works** with the address it reached and how long it took, or **Test failed** with the
reason. It shows in a toast too, so you see it on a small window; testing again replaces
that toast. A test never asks for a password. `flint host test` does the same in the CLI.

### Remote desktop (RDP) hosts

The RDP host editor holds the alias, label, **Address** and **Port** (3389 when left
empty), folder, **User**, an optional **Domain** (`DOMAIN\user` and `user@domain` work in
User too), the login, tags, colour and notes. The login is the host's **Own password**,
saved in the vault like an SSH host's, or a **Credential** that has a password: a
credential with only an SSH key is listed but cannot be chosen, since RDP signs in with a
password. **New credential with a password…** opens the credential drawer above the
editor, with a password only. Its **Audio** section sets where the remote's sound plays (**On this
computer**, **On the remote computer** or **Off**) and the **Microphone** switch (off);
see [Sound and the microphone](/guides/remote-desktop/#sound-and-the-microphone). There
is no jump host, command on connect, sudo password or tunnels, and no **Test
connection** yet.

Opening an RDP host (double-click, <kbd>↵</kbd>, the palette) opens its desktop in a tab
of its own: see [Remote desktop](/guides/remote-desktop/). See [Remote desktop (RDP)
hosts](/guides/hosts/#remote-desktop-rdp-hosts) for the CLI.

**Keys** lists the vault's SSH keys with their type, fingerprint and how many hosts or
credentials use them. **Add key** takes a pasted private key or a file, plus its
passphrase if it has one. **Copy** puts the public key on the clipboard. **Edit**, in a
key's row menu, opens a drawer with its type and fingerprint, its name, and its
passphrase: **Set** (or **Change**) types one, kept only if it opens the key, and
**Remove** forgets it, so an encrypted key asks for it at each connect. The passphrase is
never shown back; see [Change a key's passphrase](/guides/keys/#change-a-keys-passphrase).
A key or a credential that is in use cannot be deleted.

**Credentials** lists your shared logins. Each one is a username plus a password, a key,
or the agent. A saved password can be shown or copied the same way as a host's. A
credential's name is what `flint cred` and `--cred` take: 1–64 letters without accents,
digits, `.`, `_` or `-`, not starting with `-` or `.`, as the hint under it says. For
Windows, its user can hold the domain: `DOMAIN\user` or `user@domain`, so one credential
serves every server of the domain.

A form's error (a name already taken, a port out of range) shows in the app's language.

## Connecting

A session opens in its own tab. While it connects, the tab shows a card over the
terminal; other tabs keep working. When a background tab needs you, a toast names it and
its shortcut.

The active tab shows a ✕; any other tab shows its shortcut (<kbd>⌘1</kbd>…<kbd>⌘9</kbd>),
which turns into a ✕ while the pointer is over it, so a tab closes without opening it
first. A middle click closes a tab too.

### Recent hosts

With no tab open, the window shows **No open sessions**: the palette's search, then the
**Recent hosts**, the ones you connected last on this computer, newest first, each with
its folder and when (*Production / api · 2 h ago*). <kbd>↑</kbd> <kbd>↓</kbd> move between
them, <kbd>↵</kbd> connects and <kbd>⌘↵</kbd> opens it in a new tab. A host counts once
its session is up, so one that never answered does not lead the list. Each vault has its
own list, kept across restarts ([Layout on this machine](#layout-on-this-machine)), and a
deleted host leaves it. Until you have connected to any host, the page lists the first
hosts by alias. The same list comes first in an [empty pane's picker](#split-panes) and in
the [command palette](#the-command-palette).

### A host Flint has not seen before

Flint shows the server's address, key type and SHA-256 fingerprint. Compare it with one
from the server's admin or console, then **Trust and connect**. The key is stored in the
vault, so the CLI trusts it too. **Cancel** (<kbd>esc</kbd>) stops the connection.

### A host whose key changed

Flint stops before logging in and shows both fingerprints: the trusted one and the one
presented now. Someone may be intercepting the connection; it also happens when a
server is rebuilt. **Close session** is the default. To accept the new key, type the
host's alias, then **Replace key and connect**: Flint forgets the old key (as
`flint known-host rm` does) and asks you to verify the new one. **Open Known hosts…**
opens Settings → Vault → Known hosts filtered to the host's address. An RDP host's
changed certificate works the same way (see
[Remote desktop](/guides/remote-desktop/)).

### A password prompt

When no saved method is accepted, Flint asks for the password once. Unless you tick
**Save to vault**, the password is used for that connection only and wiped afterwards.
Ticked, the password is saved once the server accepts it, and the line under the box
says where:

- the host's own password, when the host has one (the one that was just refused);
- otherwise the password of the host's credential (every host that uses it gets it);
- otherwise a new credential named `<user>-<alias>` (for example `luis-prod-api-02`),
  linked to the host.

A toast confirms what was saved. A password the server refuses is never saved. An RDP
host's password prompt has no **Save to vault**; save it in the host editor.

### A key's passphrase

A key stored [without its passphrase](/guides/keys/#a-key-without-its-passphrase) asks
for it when it is used: the card names the key, its type and fingerprint. A wrong
passphrase asks again, up to three times. **Store passphrase in the vault** keeps it
(encrypted) once it has opened the key; otherwise Flint asks at each connect. An
automatic reconnect never asks, so a key that needs its passphrase stops the retries on
the Reconnect card.

### When a session ends

The terminal and its scrollback stay. A card says why the session ended (the shell's
exit status, a failed login, a lost connection) with **Reconnect** (<kbd>⌘R</kbd>), which
keeps the scrollback. **Duplicate** (<kbd>⌥⌘D</kbd>, <kbd>Ctrl+Alt+D</kbd> on Linux)
opens another session to the same host in a new tab.

### A lost connection reconnects on its own

When a terminal session that was up is lost (the network dropped, the server restarted,
the Mac woke from sleep), the pane tries again by itself. The card says **Connection
lost**, why and when, and counts down: **Retrying automatically in 5 s · attempt 1 of 5**;
after a try that failed it also says why (**Last try: …**), and the status bar counts the
pane as **1 reconnecting**.
Each try waits longer than the one before, 5, 10, 20, 40 and then 60 seconds; after the
fifth, the card stays with **Reconnect** and says how many times Flint tried. The tab
says **reconnecting** meanwhile, and once a try gets through the terminal gets a dim line,
**Reconnected on its own at …**, and the session goes on below its old scrollback.

- **Reconnect now** (<kbd>⌘R</kbd>, <kbd>Ctrl+Shift+R</kbd> on Linux and Windows) tries at
  once; if it fails too, the countdown goes on.
- **Stop retrying** (<kbd>esc</kbd>) ends the countdown and leaves the card with
  **Reconnect**. **Cancel** on a try that is still connecting does the same.
- A try never asks you anything. A host whose password is not saved stops at the first
  try with the failed login card; a host whose key changed stops with the changed key
  card, and nothing is trusted until you say so.
- Nothing is tried while the vault or the window is locked, or while any pane is asking
  for a password or a host key: the countdown waits and the try runs once neither is so.
- Only a lost connection retries. Typing `exit`, closing the tab, a failed login, a
  changed key and a first connection that never got through do not. A pane opened
  without its initial command reconnects without it, and a pane that was in a broadcast
  is not added back. Remote desktop tabs keep their own reconnect.

**Settings → Terminal → Reconnect on its own** (on) turns it off; a countdown already
running stops.

### Tabs come back at start

When Flint starts again (after you quit it, or after an update's **Relaunch**), the tabs
that were open come back as soon as the vault is unlocked: in their order, with their
layouts and divider positions, the tab that was active in front, and every pane
connecting to its host again, with the same prompts as any connect. A remote desktop tab
comes back as a tab of its own. A pane whose host was deleted since comes back empty,
with its host picker; an empty pane comes back empty. A tab opened from a
[workspace](/guides/workspaces/) still stands for it. Broadcast input is never kept: every
restored tab starts with it off.

Each vault keeps its own tabs, and they come back at its first unlock after Flint
starts. Unlocking after a lock does not reopen anything, since locking leaves the
sessions running. Opening another vault later brings back that vault's tabs too.
What comes back is the tabs, not their sessions: the scrollback and what was running on
the server are not saved.

Turn it off with **Settings → Appearance → Reopen tabs at start** (on by default). Off,
this machine keeps no tabs, and the ones it kept are forgotten at once. What is kept is
in [Layout on this machine](#layout-on-this-machine): host ids and layouts, never a name.

### Tunnels from a session

The session toolbar's **Tunnels** button counts the host's tunnels that are up; its menu
has a check per tunnel, with its state, and **Manage tunnels…** (the host editor's
Tunnels section). Connecting to a host starts its tunnels marked *Open when I connect*.
Tunnels run in a session of their own, so reconnecting or closing the tab leaves them up.
See [Tunnels](/guides/tunnels/#in-the-app).

### Split panes

A tab holds up to four panes, each its own SSH session with its own login, scrollback,
prompts and **Reconnect**, and each on the host you pick. One pane losing its connection
leaves the others alone.

- **Split right** (<kbd>⌘D</kbd>) and **Split down** (<kbd>⇧⌘D</kbd>) open an **empty
  pane** beside the focused one. On Linux they are <kbd>Ctrl+Shift+D</kbd> and
  <kbd>Ctrl+Alt+Shift+D</kbd>. The session toolbar's **Split** button has the same
  actions, the layouts and **Close pane**.
- An empty pane asks for its host: a search field with the focused pane's host first and
  already chosen (**same as pane 1**), then your [recent hosts](#recent-hosts), then the
  rest. <kbd>↵</kbd> connects the chosen one, so <kbd>⌘D</kbd> then
  <kbd>↵</kbd> opens the same host again; type to find another, as in the command
  palette. <kbd>Esc</kbd> or <kbd>⌘W</kbd> closes the empty pane. Until you pick a host
  it opens no connection. An empty pane without the focus shows **Connect to a host**.
- Remote desktops are not in the picker: a remote desktop always has a tab of its own,
  so open it from the command palette (<kbd>⌘K</kbd>).
- To open *another* host in a new pane straight away, search for it in the command
  palette and press <kbd>⇧⌘↵</kbd>, or pick **Open <host> in a new pane**.
  **Duplicate** (<kbd>⌥⌘D</kbd>) still opens the same host in a new tab.
- Two panes sit side by side or stacked, as you split them; three become one large and
  two small, four a 2 × 2 grid. Change the layout from the **Split** menu or with
  <kbd>⌥⌘1</kbd> to <kbd>⌥⌘4</kbd> (<kbd>Ctrl+Alt+1</kbd> to <kbd>4</kbd> on Linux):
  side by side, stacked, grid, one large + two small. A layout with more places than the
  tab has panes fills them with empty panes: **Grid 2 × 2** on one pane gives you three
  more to connect, one by one.
- Drag the line between two panes to resize them; double-click it to even them out, or
  focus it with <kbd>Tab</kbd> and use the arrow keys. New panes and new layouts start
  even.

The **focused pane** has an ember border and a tinted header. Click a pane to focus it, or
press <kbd>⌘]</kbd> and <kbd>⌘[</kbd> for the next and previous one
(<kbd>Ctrl+Shift+]</kbd> and <kbd>[</kbd> on Linux). The header of the pane next to the
focused one shows <kbd>⌘]</kbd>, and the previous one's <kbd>⌘[</kbd>, so you can see the
way there. The tab's title, the session toolbar
(with **pane 2 of 4**), **Reconnect**, the title bar and the
[Files view](/guides/files-view/) follow the focused pane.

<kbd>⌘W</kbd> closes the focused pane and hangs up its session; the last pane closes the
tab. The tab's **×** closes the tab and every pane in it. A prompt that opens in a pane
without the focus shows a note naming its pane. Layouts are not kept when Flint quits;
save a tab you open often as a [workspace](/guides/workspaces/).

#### What does not take the keys is dimmed

One rule: what is drawn at full contrast receives what you type. In a split, every pane
but the focused one is dimmed, and while Flint's window is in the background every pane
is, with the tab bar, toolbar and sidebar a little quieter too. The dim only lowers the
contrast, so a log you watch from another window stays readable. A remote desktop is never
dimmed, since it may be playing video. Turn it off in **Settings → Terminal → Dim what
does not have focus**.

#### Broadcast input

Broadcast sends what you type in one pane to other panes of the same tab at once, for
example `sudo apt update` on four servers. It is **off** until you turn it on, on every tab,
and nothing turns it on for you: not a new split, a new tab or a setting, and Flint never
keeps it.

- Each connected pane's header has a **broadcast** toggle: click it on the panes that should
  receive. Or open the **Split** menu, or the command palette, and choose **Broadcast to
  all panes**.
- Every receiving pane gets a thick teal border and a **Receiving** tag, the tab shows the
  broadcast icon, and a bar under the toolbar reads **Typing into 3 panes** with their
  hosts. With only one pane chosen the bar asks you to choose the others. **Choose panes**
  outlines the toggles of the panes not chosen until you press **Done**; **Stop** turns it off, as does
  **Stop broadcast** in the Split menu or the palette. Receiving panes stay at full
  contrast; the others are dimmed.
- Whatever you type into a receiving pane goes to all of them: letters, <kbd>↵</kbd>,
  <kbd>⌫</kbd>, arrows, <kbd>Tab</kbd>, <kbd>Esc</kbd> and control keys such as
  <kbd>Ctrl+C</kbd>. Each pane's terminal turns the key into what *its* program asked for,
  so a pane running Neovim or herdr (the Kitty keyboard protocol) and a plain shell each
  get the right bytes. Flint's own shortcuts (<kbd>⌘D</kbd>, <kbd>⌘W</kbd>, <kbd>⌘]</kbd>…)
  act once, on the app, and the mouse stays with the pane under it.
- Pasted text goes to every receiving pane, through each one's own paste. A pasted image or
  file goes to the focused pane only.
- Typing in a pane that is not receiving reaches that pane alone.
- A pane that loses its connection, reconnects or closes leaves the broadcast: its header
  says **Left broadcast** and the bar names it. Reconnecting does not add it back; click
  its toggle when you want it again. Empty panes and remote desktops never receive.

:::caution
Every key goes to every receiving pane, <kbd>↵</kbd> included. Check the bar before you
type a command that changes something, and stop the broadcast as soon as you are done.
:::

Broadcast has no keyboard shortcut, so a slip of the fingers never turns it on.

### The terminal

The terminal is xterm.js with the Kitty keyboard protocol. Plain <kbd>Ctrl</kbd> chords
always reach the shell; on Linux, Flint's own shortcuts use <kbd>Ctrl+Shift</kbd>. Copy
and paste with <kbd>⌘C</kbd> <kbd>⌘V</kbd> on macOS and <kbd>Ctrl+Shift+C</kbd>
<kbd>Ctrl+Shift+V</kbd> on Linux. On Windows, also <kbd>Ctrl+Insert</kbd> or
<kbd>Ctrl+C</kbd> over a selection to copy, and <kbd>Ctrl+V</kbd> or
<kbd>Shift+Insert</kbd> to paste, as in Windows Terminal. Right-click copies the
selection, or pastes when nothing is selected. <kbd>⌘+</kbd> <kbd>⌘−</kbd> <kbd>⌘0</kbd> change the font size of
open sessions. Its colours come from **Settings → Terminal → Colours**.

**Open a link.** <kbd>⌘</kbd>-click a link in a terminal (<kbd>Ctrl</kbd>+click on
Linux and Windows) and it opens in this computer's browser: a URL printed as text, or a
link a program wrote with the OSC 8 sequence, as Claude Code does (its text need not be
the URL). Point at a link to see the address it opens at the pane's edge. A plain click
still selects. Only `http` and `https` links open, whatever the server printed: a
`localhost:3000` address or an IP opens on the computer running Flint, not on the server
(through a [tunnel](/guides/tunnels/) when the page is served there). Flint checks the
address again before handing it to the browser, and never opens a `file:`, `javascript:`
or any other kind of link. The same in every pane of a split, and under broadcast: a
click sends nothing to any pane.

**Copy from a remote program.** Neovim, tmux and Zellij can copy to your clipboard over
SSH with the OSC 52 sequence: a yank in Neovim (with `clipboard=unnamedplus`, or its
built-in OSC 52 provider), a copy-mode selection in tmux (`set -g set-clipboard on`) or
in Zellij lands on your Mac's or Linux desktop's clipboard. Flint only lets a remote
program *write* the clipboard: a request to read it is ignored, so nothing on the server
can see what you copied. A single copy is limited to 1 MB.

**Paste an image for a program on the server.** Paste a screenshot (<kbd>⌘V</kbd>, or
<kbd>Ctrl+Shift+V</kbd> on Linux) into a session and Flint uploads it to the server,
over that pane's own connection, and pastes its path where you are typing. A program
there that reads images by path, such as Claude Code, gets the picture; a plain shell
just gets the path, ready for `ls`, `scp` or anything else. Nothing is typed after it, so
you finish the line and press <kbd>Enter</kbd> yourself.

- The file lands in `~/.cache/flint/paste/<id>/` with its name cleaned up (letters,
  digits, `.`, `_` and `-`). The folders are readable only by you (mode `0700`) and the
  file is `0600`. When the home folder cannot hold it, Flint uses `/tmp/flint-<uid>/`,
  and refuses one there that someone else made.
- Each paste removes what earlier pastes left there more than a day before. Nothing is
  removed when the session closes, so a program you left running can still open it.
- A clipboard with text in it pastes the text, as before, even when it also carries a
  picture (cells copied from a spreadsheet, for example).
- Images up to **Settings → Terminal → Largest file to paste** (20 MB unless you change
  it) are uploaded; a larger one is refused with its size. Use the
  [Files view](/guides/files-view/) for big files: it shows progress and has no limit.
- While it uploads, Flint shows *Pasting image to &lt;host&gt;…*, and that toast turns into
  the result: *Pasted the image on &lt;host&gt;*, or, if the upload fails (no SFTP on the
  server, no permission, a lost connection), why.

### Server resources

While a terminal tab is open on a Linux server, the status bar shows that server's
**CPU**, **RAM** (used of total), network (**↓** received, **↑** sent, per second),
**Disk** (how full `/` is) and how long it has been **up**, refreshed every 2 seconds.
With split panes it follows the focused pane. Hover over it, or click it, for the detail:
cores and system, the load averages, memory and swap, the disk's free space, the
interfaces counted, and when the last sample came.

- CPU, RAM and disk are green under 60 %, amber to 85 % and red above, unless you turn
  **Colour values by load** off.
- Flint reads them over a second channel of the tab's **own** connection: no new login.
  It runs one small read-only `sh` loop that prints `/proc/stat`, `/proc/meminfo`,
  `/proc/net/dev`, `/proc/loadavg`, `/proc/uptime` and `df -Pk /` each time Flint asks,
  and that ends as soon as the tab or its connection closes. It writes nothing and
  changes nothing on the server. Loopback and virtual interfaces (Docker's `veth` and
  bridges, VPN tunnels) are left out of the network figures.
- A server Flint cannot read (macOS, Windows, a restricted shell, a router, a server that
  refuses another channel) shows nothing, and says no error. A host that gives only some
  of the figures shows those.
- Inside a container without lxcfs, `/proc` shows the host machine's figures, so that is
  what Flint shows.
- A server that logs every command (auditd, a recording bastion) logs these reads. Turn
  them off in **Settings → Terminal → Show server resources**.
- In a narrow window the bar keeps CPU and RAM, as percentages with a small bar each.

**Accents and other layouts.** Dead keys (US International, ABC Extended, most ISO
layouts) and input methods (Japanese, Chinese, Korean) compose as they do in any other
app: <kbd>'</kbd> <kbd>e</kbd> types `é`, and <kbd>'</kbd> <kbd>s</kbd> types `'s`, not
`''s`. Dictation and text expansion insert the whole phrase. Everything you type reaches
the server in the order you typed it, also when the terminal answers a burst of
queries from a full-screen program.

## The command palette

<kbd>⌘K</kbd> searches hosts, actions and vaults. <kbd>⌘P</kbd> (**Go to host**)
searches hosts only, and <kbd>↵</kbd> takes you to the host's open tab or connects it if it
has none. <kbd>⌘T</kbd> (**New session**) searches hosts too, but <kbd>↵</kbd> always opens
a new tab, so pressing it twice on the same host gives you two sessions. In the other
palettes <kbd>⌘↵</kbd> opens a host in a new tab. With a tab open, <kbd>⇧⌘↵</kbd> opens
the host in a new pane of that tab ([Split panes](#split-panes)), and while you search the
best matches are also offered as **Open <host> in a new pane**. <kbd>⌘I</kbd> edits the
host, and <kbd>Tab</kbd> moves between result groups.

With nothing typed, the hosts you connected last come first. The actions start with the
ones about what you are doing: **New host in <group>** (the group of the host selected in
the sidebar, where <kbd>⌘N</kbd> puts the new host), **Reconnect <host>** (the focused
pane) and **Open Files on <host>** (the focused terminal). With no such context they read
**New host…** and **Files view**, and Reconnect is not offered. In <kbd>⌘K</kbd>,
<kbd>⌘P</kbd> keeps the results to hosts, as the footer says.

### How the search matches

The palette finds what you typed, word by word:

- **Every word must appear whole**, as you typed it, in one of a host's fields: its alias,
  label, hostname, a tag or its folder. Each word may come from a different field, so
  `triara prod` finds the hosts in the *Triara/…/PROD* folder and `stg db` finds
  `bp-stg-db01`.
- **Word order does not matter** (`db stg` is the same search), and what you type together
  is matched together: `stg-db` is one word, dash included.
- **Case and accents are ignored**, both ways: `produccion` finds *Producción*.
- **Letters scattered across a name do not match**, and neither do initials: `pinf` finds
  `pinflix` but not `vm-de-billing-de-produccion`, and `cdbx` finds nothing.
- Hosts whose **alias** starts with a word come first, then those where it starts a part
  of the alias (after `-`, `_` or `.`), then anywhere in the alias, then the other fields.

What matched is highlighted, in the alias and in the folder. A match in a field the row
does not show is named at the end of the row: `· tag: db`, `· host: db1.lan`,
`· label: Billing`. Actions, tunnels and vaults are searched by the same rule, so
`stop web` still finds **Stop tunnel web on …**.

Search and name fields in Flint do not autocorrect or check spelling, so macOS never
rewrites an alias or a search into a word it knows.

While you search, tunnels are offered too: **Start tunnel <name> on <host>**, **Stop
tunnel …**, **Connect to <host> with tunnels** and **Manage tunnels of <host>…** (see
[Tunnels](/guides/tunnels/#in-the-app)).

When the search finds a host with an [initial command](/guides/hosts/#run-a-command-on-connect),
a second row, **Connect without command**, opens it in a new tab with a plain shell, as
`flint connect --no-command` does. Use it when that program is broken: the command
stays saved, and **Reconnect** in that tab keeps skipping it.

While you search, the palette also offers the [language](#language) and the theme:
**Language: System**, **Language: English**, **Language: Español**, and **Theme: Dark**,
**Theme: Light**, **Theme: Match system**. The current one is marked **Current**. Each
applies at once, like the row in Settings → Appearance. The rows are found by their words
in either language, `language` or `idioma`, `light` or `claro`, so someone in the wrong
language finds the way back. A row always reads in the window's language. An action also
matches its name in the other language, so `workspace` or `split` find their action in a
Spanish window; hosts match as they are named.

## Vaults

The vault button at the top of the sidebar (<kbd>⇧⌘O</kbd>) lists your recent vaults,
with **Open vault…**, **Create vault…**, **Connect to a remote vault…** and **Manage
vaults…**. A cloud marks the vaults kept in step by a server. Switching vaults closes
the sessions of the current one. **Manage vaults** can forget a vault's remembered key on
this machine, or remove it from the list; the file itself is never deleted. It also has
**Rename** for the open vault, as does **Settings → Vault**: the name changes inside the
vault and in the list, and the file keeps its name and place (see
[Rename or move a vault](/guides/vaults/#rename-or-move-a-vault)).

**Lock** (<kbd>⌘L</kbd>) wipes the vault key from memory and shows the lock screen over
the window. **Open sessions keep running** behind it and are there when you unlock; the
`flint` CLI and new sessions wait. Once locked, the vault opens again only with its master
password, never from the keychain, until Flint restarts, unless its key is behind Touch
ID: then **Unlock with Touch ID** sits under the password field. The unlock screen keeps
**Remember on this computer** ticked for a vault this computer remembers; untick it to
remove its key. **Close vault** on the lock
screen ends its sessions instead.

On a Mac with Touch ID, Flint asks for Touch ID before it opens a vault it remembers, at
launch too, and the unlock screen offers **Unlock with Touch ID** after a cancelled prompt
and after a lock (never a prompt on its own);
**Settings → Vault → Touch ID** turns it off. See [Touch ID to open a vault](/guides/vaults/#touch-id-to-open-a-vault-macos).

The vault also locks on its own: after **Settings → Vault → Lock after** (1 hour by
default; 1 minute to 4 hours, or never) with nobody using Flint or its CLI, when the
screen locks, and before the computer sleeps. See [Locking](/guides/vaults/#locking).

When a `flint` command finds the vault locked and has no terminal to ask on (an agent, a
script), Flint comes to the front on the unlock screen and names the command: *"`flint
exec web -- uptime` wants to use this vault."* A command longer than one line says how
much is left (*+1,240 more characters*) and has **Show full command**. With **Allow … for 1 hour** ticked, the
program that ran it is approved in the same step, for that host (or the whole vault for a
command that names none); the master password you type confirms it. Unlock, and the
command can run again. With Flint closed, `flint` starts it.

### Approving a program

The first time a program runs `flint` while the vault is unlocked, Flint comes to the
front with the approval window: who asks (*"flint, started by Claude Code"*, with its
chain of processes), the command, and what to allow: the host, its group or the whole
vault; reading, running commands, changing the vault; for 15 minutes, 1 hour, 4 hours or
until the vault locks; and **Notify me of each command**, ticked as the default in
**Settings → Access** says, for this grant only. The action the command needs is marked
*needed*; a choice that does not cover it says so, and that request will still be refused. **Allow**
(<kbd>⌘↵</kbd>, <kbd>Ctrl+↵</kbd> on Linux) asks for Touch ID or your Mac's password
(macOS), your login password through polkit (Linux), or the master password. **Deny**
has the focus (<kbd>Esc</kbd>), unless the window asks for a password; it refuses, and so
does no answer within the approval wait (2 minutes unless **Settings → Notifications**
says otherwise; the countdown shows it). Several requests wait in
turn: the window says *1 of N waiting* and names the next one. See
[Approve a program](/guides/ai-agents/#approve-a-program).

The command is shown on one line. When it is longer, the window says how much is left
and **Show full command** opens all of it (up to 16 KB) in a scrolling panel with
**Copy**; <kbd>Esc</kbd> or **Close** goes back to the request, which is still waiting.
Viewing it asks for no Touch ID or password. What the window shows is read from the
arguments Flint will run, not from words the program sends.

`flint cp` is a request to run commands on that host (reading or writing its files has
that power), and the window says so: **wants to copy files to** (or **from**) the host.
A strip shows the direction (*This computer → host*, marked Upload or Download), then
**From** and **To** with the whole path on each end, never cut. A folder copy (`-r`) says
so, and `--force` adds a warning that files already in the destination are replaced. See
[Copying files](/guides/files/).

`flint tunnel up` shows the host, then `127.0.0.1:<port>` on this machine → the
destination on the host, and says the grant would also let the program run commands
there. When that port is already in use here, the window says so, names the program that
holds it when it runs as you, and **Allow** is off: the tunnel could not open. See [Tunnels](/guides/tunnels/#through-an-agent).

`flint token create` brings up the same window showing the token instead: its name, what
it allows, which hosts and when it expires. **Allow** (with presence) creates that one
token; it never becomes a grant, so the next `token create` asks again. See
[Tokens for scheduled jobs](/guides/ai-agents/#tokens-for-scheduled-jobs).

`flint exec <alias> --sudo -- <command>` brings it up for one command as root: the
host, the login user, and the command's arguments, one per chip, after the `sudo --`
Flint adds (tinted), never cut short. **Run as root** (with presence) allows that command
only. When Flint holds no
password for sudo on that host, the window asks for one, with **Save it for this
host**. With **Allow sudo for a while** on in **Settings → Access**, the window also has
**Allow for: Each command · 2 min · 5 min · 15 min**; a period shows its warning every
time, **Notify me of each command** checked and disabled (*Always on for root*), and
**Allow root for 5 min**. See [sudo](/guides/ai-agents/#sudo) and [Root for a
while](/guides/ai-agents/#root-for-a-while).

## Settings

Settings belong to this machine, not to the vault, and save as you change them.

- **Appearance**: dark, light or matching the system; the [language](#language); the
  accent colour; row density;
  the corner [toasts](#toasts) appear in (any of the four; bottom corners sit
  above the status bar, top corners under the tab bar); whether to follow the system's
  reduce-motion setting; reopening the last vault; **Reopen tabs at start** (on; see
  [Tabs come back at start](#tabs-come-back-at-start)).
- **Terminal**: the colours (Default, Catppuccin, Tokyo Night, Aura, Dracula or Nord, each
  in a dark and a light variant that follows the app's theme), the font (any monospaced
  font installed on this machine, or the bundled JetBrains Mono), size, line height,
  cursor, the **largest file to paste** (10, 20, 50 or 100 MB; see
  [The terminal](#the-terminal)), **Dim what does not have focus** (on; see
  [Split panes](#what-does-not-take-the-keys-is-dimmed)), **Reconnect on its own** (on; see
  [A lost connection reconnects on its own](#a-lost-connection-reconnects-on-its-own)), and
  **Show server resources** (on) with **Colour values by load** (on; see
  [Server resources](#server-resources)).
- **Remote desktop**: the **Graphics** a new remote desktop tab uses, **Automatic**,
  **Pipeline** or **Compatible**, which each tab's toolbar can switch while connected (see
  [Graphics](/guides/remote-desktop/#graphics)), and on macOS what
  this Mac's modifier keys send in an RDP tab, as the **Mac** or **Windows** preset or a
  **Custom** table (see [Modifier keys on a Mac](/guides/remote-desktop/#modifier-keys-on-a-mac)).
- **Keyboard shortcuts**: the full map for macOS and Linux. Custom shortcuts are coming
  in a later version.
- **Vault**: the open vault's file and counts, **Rename**, whether this machine remembers
  its key, **Lock now**, **Lock after**, the known hosts, each of which you can forget,
  with a filter above them (address, host, key type or fingerprint, as typed; the ×
  or <kbd>esc</kbd> clears it),
  its **Server** (connect, Sync now, Check every, Replace token, Disconnect; see
  [Sync a vault across machines](/guides/remote-vault/)), and **Change master
  password…**, with the new password's strength shown as you type
  (see [Change the master password](/guides/vaults/#change-the-master-password)).
- **Access**: **Notify me of commands run under a grant** (on: the default for new grants),
  then the programs you approved, with what they may do and until when, a **bell** that
  turns that grant's notices off or on, and **Revoke** for each (or all); a root period
  shows a **Root** badge and its time left to the second, its bell always on. Grants end when the vault locks or Flint quits. Then
  **Run as root**: **Allow sudo for a while** (off), which lets the root approval window
  offer 2, 5 or 15 minutes on one host; turning it off ends every period
  ([Root for a while](/guides/ai-agents/#root-for-a-while)). Below
  them, the vault's **tokens** (**Revoke** ends one; **Show ended** lists the expired
  and revoked ones) and the **activity log**: when, which program or token, the command
  and whether it was allowed, denied or left unanswered (**Missed · alerted** when a
  phone alert went out for it), newest first, with **Load more**. Allowed reads are not recorded; refused ones are. Click an entry, or press
  <kbd>Enter</kbd> on it, for its detail: the exact time with seconds, the caller, how it
  was allowed, the host and the whole command, with **Copy**. **Keep** sets how long the
  log keeps entries: 30 days, 90 days (the default), 1 year or no limit. A shorter
  choice that removes entries says how many and asks first. The log and this setting
  are this computer's: kept encrypted in Flint's config folder, never in the vault, so
  they never sync. Only this window changes the setting. **Back up
  activity…** saves a copy of the log's file, still encrypted, where you choose.
- **Notifications**: **Approval wait** (2, 5, 10 or 30 minutes; 2 by default) sets how
  long every approval window, and a command waiting for the vault's unlock, waits for
  you; at 30 it notes that the program must be able to wait that long
  ([How long Flint waits](/guides/ai-agents/#how-long-flint-waits)). **Phone alerts**
  (off): the ntfy server and this machine's topic, a QR and a link to subscribe,
  **Send test**, **New topic** and the last alert's outcome
  ([Alerts on your phone](/guides/notifications/)).
- **About**: the version this build was made from (also at the right of the status bar,
  which opens this section) and the libraries linked into it
  (libssh, libsodium, SQLite with SQLCipher, FreeRDP). What changed in each version is
  on the [Releases](/releases/) page. **Command line**, in a package from a release
  (macOS): where the `flint` command can be linked from, `/usr/local/bin` or
  `~/.local/bin`, what is there now, and **Install**, **Use this copy** or **Remove**
  ([The flint command](/start/install/#the-flint-command)).

They are kept in `settings.json` in Flint's config folder (`~/Library/Application
Support/Flint` on macOS, `~/.config/flint` on Linux), next to the recent-vaults list.

### Language

The window is in English or Spanish. **Settings → Appearance → Language** offers
**System**, **English** and **Español**, and so does the
[command palette](#the-command-palette) (`language` or `idioma`). System, the default,
follows this computer's language (Spanish when it starts with `es`, English for anything
else) and is set per machine, like the theme.

A change applies at once, with no restart: open tabs, their sessions and the windows of a
desktop across monitors keep running and relabel themselves. Dates, times and numbers
follow the language (`14:05`, `1,5 MB` in Spanish). Two things change differently:

- The **tray** or menu bar icon's menu (*Open Flint*, *Lock Vault*, *Quit Flint*) and, on
  a Mac, the **menu bar** (*Quit Flint*, *Edit* with *Cut*, *Copy*, *Paste* and *Select
  All*, *Window*) follow the language from the next start.
- A [toast](#toasts) already on screen keeps the language it was shown in.

On a Mac, the **Touch ID** or Mac password dialog names what it confirms in the chosen
language; the words macOS puts around it follow the system's. On Linux, polkit's dialog
reads its message from Flint's policy file, in English. The
`flint` command, its output and its errors are always English.

The reasons the app shows for a failed connection, a refused unlock or a remote desktop
that did not open are in the chosen language too: why a server could not be reached, a
login that was refused, an unknown or changed host key or certificate, a wrong password, a
locked vault, the keychain. A detail that comes from the SSH or RDP engine itself, such as
`ERRCONNECT_LOGON_FAILURE` or *Connection refused*, stays as the engine wrote it. Other
messages from the core are still English and are translated over time.

## Layout on this machine

The sidebar (open or closed, and its width) and the collapsed groups of each vault are
kept in `ui-state.json` in the same config folder, not in the vault: a vault synced
between machines is not rewritten each time you fold a group, and each machine keeps its
own layout. It also lists the RDP hosts whose server takes only the graphics pipeline, so
*Automatic* goes straight to it ([Remote desktop](/guides/remote-desktop/#graphics)), and
each vault's open tabs for [the next start](#tabs-come-back-at-start): their kind, layout,
divider positions and the host id in each pane, the monitors a desktop across monitors
last used, [the window's size](#the-windows-size): whether it filled the screen, and
its size and place as numbers, and each vault's [recent hosts](#recent-hosts): a host id
and when, for the last ten. The file holds only ids: a vault is named by its id (kept inside it), and a group or a host
by its random id, so it never contains a vault, group or host name or an address. A vault that is moved
or renamed keeps its layout, and so does a renamed group. If the file is damaged, Flint
starts from the default layout and the first launch's window size.
