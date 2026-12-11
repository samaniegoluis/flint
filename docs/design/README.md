# Flint — desktop UI handoff (MVP)

Direction **A (Editor)** as the base, plus B's command palette and unlock layout and C's in-pane session cards.

## What's in this folder

| Path | What it is |
|---|---|
| `screens/NN-screen-name.{dark,light}.html` | One plain HTML file per screen and theme. Open in a browser at ≥ 1280 px wide. |
| `screens/v3-*.html` | v3 · milestone 12: caller approval, unlock with a waiting caller, Settings › Access, and the Agents status item. |
| `tokens.css` | **The source of truth.** CSS custom properties keyed by `html[data-theme="dark"\|"light"]`. Import once at the app root. |
| `flint.css` | The mockups' component classes. It's a reference for your CSS Modules, not production CSS. It uses tokens only. |
| `components.{dark,light}.html` | The component sheet. |
| `tokens.html`, `terminal-palette.html`, `notes.html` | Spec boards: swatches, ANSI tables and these notes, rendered. |
| `fonts/` | The bundled font files, their `@font-face` rules and their OFL licences. |

The screens use only `var(--…)`. The only hex values live in `tokens.css`.

## Tokens (summary)

- **Surface scale**, from back to front: `--surface-desk`, `--surface-sunken` (terminal, inputs), `--surface-base` (window), `--surface-chrome` (title bar, rail, sidebar, tabs, status bar), `--surface-raised` (cards, footers), `--surface-hover`, `--surface-active` (selected row, pressed segment), `--surface-overlay` (popover, menu, modal, drawer).
- **Borders:** `--border-subtle`, `--border-default`, `--border-strong`.
- **Text:** `--text-primary`, `--text-secondary`, `--text-tertiary`, `--text-disabled`, `--text-on-accent`, `--text-on-danger`.
- **Accent (ember):** `--accent`, `--accent-hover`, `--accent-press`, `--accent-text` (ember used as text), `--accent-subtle`, `--accent-border`. `data-accent="sapphire|moss|iris"` swaps the accent.
- **Status:** `--info` (sapphire), `--success`, `--warning` and `--danger`, each with `-subtle` and `-border` variants.
- **Layout:** `--rail-w` 68, `--sidebar-w` 264 (Hosts), `--sidebar-files-w` 340 (Files, 200–480), `--agent-panel-w` 380 (reserved).
- **Spacing (4 px scale):** `--sp-0-5` 2 · `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-5` 20 · `--sp-6` 24 · `--sp-8` 32 · `--sp-10` 40 · `--sp-12` 48 · `--sp-16` 64.
- **Radius:** xs 4 · sm 6 · md 8 · lg 10 · full.
- **Type:** 10.5 / 11 / 12 / 13 / 15 / 18 / 22 / 28 px. UI text is 13 px with line height 1.45. The terminal is 13 px with line height 1.5 by default.
- **Motion:** 60 / 120 / 180 / 240 ms, `--ease-out` cubic-bezier(.2,.8,.2,1). Reduced motion sets every duration to 0.
- **Density:** `data-density="compact|comfortable"` changes `--row-h` (22 / 26 / 30), `--control-h`, `--tabbar-h` and `--toolbar-h`.

Contrast: body text, secondary text, tertiary text (also on selected rows), accent text and status text on their subtle backgrounds all reach at least 4.5:1 in both themes.

## Terminal palette

xterm.js `ITheme`: `black … brightWhite` → `--ansi-0 … --ansi-15`. `background`, `foreground`, `cursor`, `cursorAccent` and `selectionBackground` map to `--term-bg`, `--term-fg`, `--term-cursor`, `--term-cursor-text` and `--term-selection`. Read the values with `getComputedStyle` when the theme changes. The pane padding is 12 × 20 px.

| # | Name | Variable | Dark | Light |
|---|---|---|---|---|
| 0 | black | `--ansi-0` | `#1A1C20` | `#2A2824` |
| 1 | red | `--ansi-1` | `#EE7A66` | `#C2412E` |
| 2 | green | `--ansi-2` | `#A3D17F` | `#3F7D2A` |
| 3 | yellow | `--ansi-3` | `#F2C46D` | `#8F6508` |
| 4 | blue | `--ansi-4` | `#78A9F2` | `#2F6BC9` |
| 5 | magenta | `--ansi-5` | `#C9A0EE` | `#8A4FC4` |
| 6 | cyan | `--ansi-6` | `#72CEC7` | `#1F7F79` |
| 7 | white | `--ansi-7` | `#C9C5BD` | `#D3CEC4` |
| 8 | bright black | `--ansi-8` | `#8F8B84` | `#6B675F` |
| 9 | bright red | `--ansi-9` | `#F59A89` | `#D9553F` |
| 10 | bright green | `--ansi-10` | `#BEE29D` | `#4F9636` |
| 11 | bright yellow | `--ansi-11` | `#F7D68E` | `#A87A12` |
| 12 | bright blue | `--ansi-12` | `#9CC1F7` | `#4683E0` |
| 13 | bright magenta | `--ansi-13` | `#DBBDF4` | `#A266DB` |
| 14 | bright cyan | `--ansi-14` | `#96DED8` | `#2A9A92` |
| 15 | bright white | `--ansi-15` | `#F2EFE9` | `#F6F4F0` |
| — | background | `--term-bg` | `#0B0C0E` | `#FBFAF7` |
| — | foreground | `--term-fg` | `#D9D5CD` | `#2A2824` |
| — | cursor | `--term-cursor` | `#F29A52` | `#D9752A` |
| — | cursor text | `--term-cursor-text` | `#0B0C0E` | `#FBFAF7` |
| — | selection | `--term-selection` | `rgba(120, 169, 242, 0.30)` | `rgba(47, 107, 201, 0.20)` |


## Fonts (bundled locally — no Google Fonts)

| Font | Use | Licence | File |
|---|---|---|---|
| **Geist** (Vercel, with basement.studio) | UI chrome | SIL Open Font License 1.1 | `Geist-Variable.woff2`, weights 100–900 |
| **JetBrains Mono** (JetBrains) | Hostnames, paths, terminal | SIL Open Font License 1.1 | `JetBrainsMono-Variable.woff2`, weights 100–800, Latin subset. For full coverage (box drawing, Greek, Cyrillic), bundle the upstream build from github.com/JetBrains/JetBrainsMono. |
| *JetBrainsMono Nerd Font* (optional, not bundled) | Prompt glyphs | OFL 1.1 (the Nerd Fonts patcher is MIT) | Used first in `--font-mono` if the user has it installed. Settings → Terminal lists every installed monospaced font. |

The licence texts are in `fonts/`. Icons are an in-house stroke set (`icons.svg`) under no third-party licence.

## Keyboard map

The rule is: **macOS ⌘ → Linux Ctrl+Shift**, and **⇧⌘ → Ctrl+Alt+Shift**. Plain Ctrl combos always reach the terminal (Kitty keyboard protocol).

| Action | macOS | Linux |
|---|---|---|
| Command palette | ⌘K | Ctrl+Shift+K |
| Go to host (palette limited to Hosts) | ⌘P | Ctrl+Shift+P |
| Switch vault | ⇧⌘O | Ctrl+Alt+Shift+O |
| Open vault file · Create vault | ⌘O · ⇧⌘N | Ctrl+Shift+O · Ctrl+Alt+Shift+N |
| New session · Close tab | ⌘T · ⌘W | Ctrl+Shift+T · Ctrl+Shift+W |
| Go to tab 1–9 (**tabs only**) | ⌘1…⌘9 | Ctrl+Shift+1…9 |
| Reconnect · Duplicate session | ⌘R · ⌘D | Ctrl+Shift+R · Ctrl+Shift+D |
| Files view (sidebar, SFTP) | ⌘E | Ctrl+Shift+E |
| Split (disabled, "coming soon") | ⌘\ | Ctrl+Shift+\ |
| Toggle sidebar (same as clicking the active view) | ⌘B | Ctrl+Shift+B |
| Activity bar: Hosts view · Keys · Credentials | ⇧⌘H · ⇧⌘K · ⇧⌘C | Ctrl+Alt+Shift+H · K · C |
| Settings | ⌘, | Ctrl+Shift+, |
| New host · Edit host | ⌘N · ⌘I | Ctrl+Shift+N · Ctrl+Shift+I |
| Lock vault | ⌘L | Ctrl+Shift+L |
| Copy · Paste in the terminal | ⌘C · ⌘V | Ctrl+Shift+C · Ctrl+Shift+V |
| Font size | ⌘+ ⌘− ⌘0 | Ctrl+Shift+= − 0 |
| Cycle regions (leave the terminal) | F6 / ⇧F6 | F6 / Shift+F6 |

**Collision you should know about:** with only the ⌘ → Ctrl+Shift rule, ⇧⌘K (Keys) and ⌘K (palette) would both become Ctrl+Shift+K on Linux, and the same goes for ⇧⌘C (Credentials) vs ⌘C (Copy). That is why ⇧⌘ maps to Ctrl+Alt+Shift. The alternative is to drop the rail shortcuts on Linux and reach those views through the palette.

## Interaction notes

**Focus order (main shell).** Title-bar palette button → activity bar → sidebar view → tab bar → session toolbar → terminal → status bar.
- The activity bar is one Tab stop; ↑↓ move between Hosts, Files, Keys, Credentials and Settings.
- In the Hosts view: vault button → filter → tree. In the Files view: path bar → file list → transfer queue.
- The tree, the file list and the tab bar each use a roving tabindex: one Tab stop each, arrow keys inside.
- Tree keys: ↑↓ move, ←→ collapse or expand, ↵ connect (or switch to the open tab), ⌘↵ new tab, ⌘I edit, ⌫ delete with confirmation.
- The terminal keeps Tab for the shell. F6 / ⇧F6 cycles regions, so keyboard users can always leave the terminal.

**States.**
- Hover: `--surface-hover` with text raised to primary, 120 ms ease-out.
- Active: `--surface-active`. Primary buttons use `--accent-press`.
- Focus-visible (keyboard only): `--focus-ring`, a 2 px gap in the base colour plus a 2 px accent ring. Mouse focus shows nothing.
- Inputs on focus: accent border plus a 3 px `--focus-glow`. On error: danger border plus `--danger-glow` and a message tied to the field with `aria-describedby`.
- Disabled: 45 % opacity. Controls with a reason (Split, Delete credential in use) use `aria-disabled`, stay focusable and show their tooltip on focus.

**Activity bar and sidebar views.**
- The rail is a 68 px activity bar. Each item is an icon with a 10.5 px label; the active item is tinted ember (`--accent-subtle` behind `--accent-text`).
- Top group, which switches the single sidebar slot: **Hosts** (⇧⌘H) and **Files** (⌘E). After a divider come the full-page views **Keys** and **Credentials**, which hide the sidebar. **Settings** is pinned to the bottom.
- Clicking the already-active view hides the sidebar; clicking it again restores it. ⌘B does the same. While hidden, the item keeps its ember tint without the fill.
- Each view remembers its own width: Hosts is 264 px by default (200–400 px), Files is 340 px (200–480 px). Drag the sidebar's right edge to resize; a double-click resets it.
- Below about 1040 px of window width, the sidebar starts hidden and opens as an overlay over the terminal; esc or clicking outside closes it. Toolbar labels become icons with tooltips (screen 04c, 900 × 600).
- Width changes animate over 240 ms, or instantly under reduced motion.
- The right side of the window stays free. It is reserved for the future agent activity panel (`--agent-panel-w`).

**Prompts over the terminal.**
- Password, passphrase and host-key prompts belong to their tab, not the window. They render inside the pane over `--pane-dim`, and other tabs keep working.
- The tab shows a short accent label ("needs input", "verify host"). If the prompt opened in a background tab, a toast says "prod-api-02 needs your input ⌘2".
- Focus moves into the prompt when its tab becomes active. ↵ runs the primary action and esc cancels the connection attempt.
- **Host key changed** has no default ↵ action. "Replace key and connect" turns on only after the user types the host label. The safe action, "Close session", gets initial focus.
- Session cards (connecting, auth failed, connection lost) use the same layer. The dimmed terminal and its scrollback stay visible for context, and reconnecting keeps the scrollback.

**Files view (SFTP, in the sidebar).**
- Files belongs to the active tab's session, and its header reads "Files · <host label>". When you switch tabs it follows, keeping each session's last folder and scroll position. The session toolbar's Files button (⌘E) opens the same view.
- Without a connected session, it shows "Open a session to browse its files" with Reconnect or Go to host (screen 14c).
- Path bar: `..` (⌘↑), a breadcrumb, and a crosshair that syncs to the terminal's current folder (OSC 7). Below it: Upload and New folder.
- The context menu offers Download, Rename, Copy path, New folder and Delete.
- Dragging files from the OS turns the **whole sidebar** into the drop target and shows the remote path. Existing files ask before they're replaced.
- The transfer queue is docked at the bottom of the sidebar, with per-file progress and cancel. "Clear done" keeps failed items (with Retry) until they're dismissed, and the queue collapses when it's empty.

**Kept out of the MVP screens:** splits (the button is disabled), saved workspaces, session restore, per-host health or latency in the tree, and agent tokens. Caller approval (v3) is designed separately; see below.

## Agent access — v3, milestones 12a & 12b (screens 16*)

| Screen | What it shows |
|---|---|
| `16a1` approval | A modal over the main shell; Flint comes to the front. It names the program ("flint, started by Claude Code wants to use this vault"), shows the process chain zsh → herdr → zsh → flint with its pid, and the request in mono. There's a "1 of 3 waiting" counter. **Hosts** is a radio list: this host, its group (long paths truncate with a tooltip), whole vault. **Actions** are checkboxes: Read, Run commands (pre-ticked, marked needed), and Change the vault (disabled unless Whole vault). **Duration** is a segmented control. The footer has the countdown, Deny (esc) and Allow (⌘↵). |
| `16a2` | The choice doesn't cover the request. A warning line says so, Allow stays enabled, and this request will be refused. |
| `16a3` | Waiting for Touch ID: the system sheet sits on top and Allow reads "Confirm with Touch ID…". On Linux, polkit's dialog takes the same place. |
| `16a4` / `16a5` | Master-password fallback inside the card, and its error: "That is not the master password. Nothing was allowed." |
| `16b` | The unlock screen when the CLI asked while the vault was locked. A top panel shows the request, "Allow flint, started by Claude Code for 1 hour" (ticked), the hint line and Dismiss. |
| `16c1` | Settings → Access, below Vault, with a shield icon. An intro, then Active grants: program, hosts, actions, time left ("42 min left" / "until the vault locks"), anchor pid, Revoke, and Revoke all. |
| `16c2` | Empty state: "No program may use this vault right now". |
| `16c3` / `16c4` | (12b) The "New token…" sheet: name, hosts, actions, expiry (30 days by default; Never is an option). After creation the secret is shown once, with Copy and a strong "you will not see this again" note. |
| `16c5` | (12b) Activity: caller or token, host, action (exec / connect / test / write, plus approved / denied / revoked events), result, time; filters by host and caller. A note says reads aren't logged. |
| `16d` | The status bar item "Agents: 2" opens Settings → Access. While an approval is pending and the window isn't in front, it shows a highlighted "1 waiting". |

**Behaviour**
- Clicking outside the card does nothing; only Deny, esc or the countdown deny.
- Only the box and its label are clickable on options, not the whole row.
- Deny has initial focus. Allow needs ⌘↵ and then the presence step: Touch ID, polkit, or the master password.

## Run as root — v3, milestone 13 (screens 17*)

| Screen | What it shows |
|---|---|
| `17a1` | The approval window in sudo mode. It's 16a1 without Hosts, Actions or Duration, with a danger tone: tinted header and border, plus "Runs as root, once. Nothing else is allowed by this." It shows Where (label, alias, address), As (`lsamaniego → root (sudo)`), the command as **argument chips** with the Flint-added `sudo --` tinted, and the line "Flint types the sudo password saved for CodeBox". The footer has the countdown, Deny (esc) and Run as root (⌘↵). |
| `17a2` | No saved sudo password: the field "Sudo password for lsamaniego on CodeBox" and "Save it for CodeBox", unticked. |
| `17a3` / `17a4` | Waiting for Touch ID (system sheet on top), and the master-password fallback. The fallback field says it's the vault password, not the host's sudo password. |
| `17a5` | A long command (10 arguments, long paths, an `sh -c` script). The chips wrap inside a scrollable block with an argument count and are never truncated. A multi-line argument gets a full-width chip. |
| `17a6` | "1 of 2 waiting", with a "Next" strip showing the queued grant request. |
| `17b1` / `17b2` | Host editor: the Sudo password setting in the auth section. Options: Same as the login password (the default, offered only when the host or its credential has a password), Its own password (Saved · Change · Remove), None: ask each time. One hint line. |
| `17c` | Activity as shipped (When, Caller, Command, Result). Sudo rows get a danger edge and a `root` badge, show the full command, and carry results Allowed, Denied, Timed out, Not a sudoer, Sudo password refused. |

No grant or token ever covers a root command. Each one needs its own approval with presence.

## Whole commands & activity retention — milestone 15 (screens 16e*)

| Screen | What it shows |
|---|---|
| `16e1a` | The approval (16a1) with a long command. The Request box holds a one-line summary ending in "...", then a quiet row with "+1,240 more characters" and a ghost button, "Show full command". |
| `16e1b` | The same treatment on the unlock screen's caller panel (16b), aligned with its text. |
| `16e2a` | The **Full command** modal over the approval. It sits on a second, darker scrim. The command is a wrapped mono block that scrolls (max 360 px) and here holds a heredoc script; under it, "1,397 characters". The footer has Copy and Close. A footer tag reads "Approval still waiting · 1:31 — Esc returns to it", and the countdown keeps running underneath. |
| `16e2b` | The same modal opened from an activity entry, cut: "Cut at 16 KB: 3,100 more bytes not kept.", with a dashed cut marker at the end of the block. Copy is in its "Copied ✓" state. |
| `16e3a` / `16e3b` | **Activity entry**: a key/value block (When with seconds and offset, Caller with process chain, Allowed via a grant / via token / asked you, Host, Action, Result badge) above the command. The sudo variant (`16e3b`) uses the root tint and argument chips, as in 17a/17c. |
| `16e4a` | Activity (16c5) with **Keep**: 30 days · 90 days · 1 year · No limit, with 90 selected. Rows are buttons with hover and focus states, and commands are clamped to 3 lines. |
| `16e4b` | Confirm when a shorter period removes entries: "Keep activity for 30 days?" / "412 entries are older than 30 days and will be removed now. This cannot be undone." / Cancel (focused) and **Remove 412 entries** (destructive). |

## flint cp — grant request variant (screens 16f*)

These are 16a1 with Hosts, Actions (Run commands marked "needed") and Duration unchanged. The header reads "<caller> wants to copy files to <host>" (or "from <host>"). Under the Request line, a transfer block shows:
- **Direction**, as a strip with a pill for each end and an arrow between them: `This computer → CodeBox` or `CodeBox → This computer`, plus an Upload or Download badge.
- **Paths**: one row for each end, labelled From and To, source first. The path on this computer is always absolute, with `~` expanded. Paths wrap after each `/`, never mid-name, and are never truncated.
- **Optional notes**: "A folder, with everything in it `-r`", and for `--force` a warning that files already in the destination will be replaced.

| Screen | Case |
|---|---|
| `16f1` | Upload a folder (`-r`), with long paths on both ends |
| `16f2` | Download a single file |
| `16f3` | Download a folder with `--force`, showing the warning strip |

## v5 — server to server, and split panes (screens 16g*, 14d*, 18*)

The bytes always flow server A → Flint → server B; no key or password is ever put on a server. The approval window and the Files header both say this ("via Flint").

| Screen | What it shows |
|---|---|
| `16g1` / `16g2` / `16g3` | The approval for copying between two servers, a variant of 16f1. A direction strip reads `prod-api-01 → via Flint → db-primary`. From and To rows show host, alias and path; paths wrap at `/` and are never truncated. Flag chips: "folder (-r)", and "overwrite (--force)" in the warning tone, with the 16f3 strip. Hosts offers "These two hosts" with both chips. 16g3 tags each chip: "already allowed · 32 min left" or "new — this grant adds it". |
| `14d1` | Files header: **Copy to another server…** opens a host picker with a filter, folders as in the sidebar, and the current host greyed out as "this tab". |
| `14d2` | Two file panes. Each has its own header (colour dot, label, role tag **This tab** or **Other server · no tab, Flint-only session**, breadcrumb, `..`, refresh) and its own list. The Files view widens to 700 px, the terminal stays visible with an icon-only toolbar, and **One pane** returns to a single pane. |
| `14d3a` / `14d3b` | Dragging to the other pane: the target pane and folder highlight, and the drag label reads "Copy to db-primary · scripts/". The context menu has **Copy to db-primary** (⌘→). |
| `14d4` | The queue between servers. Each row shows `A → B`, with per-file progress and cancel. A name clash shows a Replace / Skip strip with "Do this for the other N conflicts". |
| `14d5a–d` | The other server, logging in without a terminal, inside its pane: connecting, password (10a), unknown host key (10c), auth failed. |
| `18a1` / `18a2` | Two panes side by side with the **Split** menu open (Split right ⌘D, Split down ⇧⌘D, the four layouts ⌥⌘1–4, Focus next pane ⌘], Close pane ⌘W). Two panes stacked on the same host, with the divider being dragged. |
| `18b` / `18c` | Grid 2 × 2; one large + two small. |
| `18d` | One pane connecting (11a), one with connection lost (11c), two running. The others are untouched. |
| `18e` | Palette: "Open db-primary in a new pane" (⇧⌘↵). |
| `18f` | Four panes at 900 × 600, with the sidebar collapsed and an icon-only toolbar. |
| `18g` | Split panes with the Files view. Files follows the focused pane, and its header carries the same pane number badge. |

**Focus in split panes:** the focused pane has an ember border and a tinted header, and the other panes' output is dimmed to 60 %. Either cue alone is weak with busy output or in light mode; together they hold up. Pane numbers 1–4 appear in pane headers, the toolbar badge ("pane 2 of 4") and the Files header.

**Shortcut change:** Split right takes ⌘D, so **Duplicate session moves to ⌥⌘D**.

## Side panel, pinned or floating — milestone 19 (screens 19*)

**Rule:** one panel and one width for every side view (`--panel-w`, 300 px), with a pin in its header (⌥⌘P).

- **Pinned:** the panel takes the terminal's space, as before.
- **Floating (default):** the panel opens over the terminal with a strong right border, `--shadow-float` (tuned for each theme) and a 1 px inner edge. It never resizes the terminal; the column badge in the terminal shows this.
- **Opening and closing a floating panel:**
  - Hovering a rail icon opens it after about 150 ms. Moving the pointer away hides it after 300–500 ms.
  - It stays open during a drag, an open context menu, a focused field, or a waiting Replace/Skip question. A "held open · …" chip in the header says which.
  - Opened from the keyboard, it stays until Esc or a click in the terminal.
  - Dragging files from the OS onto a rail icon opens it (spring-loaded).
- **Layout:** the rail always stays docked. Anything wider than the panel floats, including the second file pane, which replaces 14d2's docked 700 px.

| Screen | What it shows |
|---|---|
| `19a1`–`19a4` | The pin on Hosts and on Files, pinned and floating. Pinned: filled ember icon, tooltip "Unpin ⌥⌘P". Floating: outlined, tilted icon, tooltip "Pin the panel ⌥⌘P". |
| `19b` | Floating over a full-width vim, which keeps 160 × 42. |
| `19c` | Opened by hovering the Files icon (pointer and rail hover state). A context menu keeps it open, and the header chip reads "held open · menu". |
| `19d1` | Files and the second pane (nas) both floating, with the transfer queue. |
| `19d2` | Second pane hidden. The Files header shows the chip **⇄ nas · 2 copying**, which brings the pane back. |
| `19e` | A drag from the OS held over the Files rail icon (ember ring). The panel springs open with the 14b drop zone. |
| `19f` | Floating over a 2 × 2 split. The header names the pane (badge 2, "pane 2 of 4"), and the focused pane keeps its ember border. None of the panes is resized. |
| `19g1` / `19g2` | 900 × 600, pinned versus floating. Pinned squeezes the terminal to 66 columns; floating keeps 104. |
| `19h` | Settings → Appearance → **Side panel: Pinned / Floating**, with Floating as the default. |

**Proposal:** below about 1040 px of window width, the panel floats even when pinned (compare 19g1 and 19g2).

## Tunnels: local port forwards, milestone 23 (screens 06c*, 20*, 16h*)

**Colour:** sapphire (`--info`) marks tunnels everywhere. That covers the Tunnels rail badge, the tunnel mark on tabs and host rows (`.tun-mark`), the count on the toolbar button (`.tcount`), and the Tunnel badge in the approval window.

**Rows:** each tunnel row has a switch, its name, the mapping `127.0.0.1:L → dest:P` in mono, and a live state line. The state line leaves out the local address, because the mapping line above already shows it.

**States:**
- listening · N connections
- stopped
- starting…
- port L in use · who holds it
- connection lost · reason
- not started · login failed

**Retrying:** nothing retries on its own. A lost connection turns every switch of that host off. Flipping a switch logs in again.

| Screen | What it shows |
|---|---|
| `06c1` / `06c1b` | The Tunnels section of the host editor: rows with "Open when I connect", edit, remove, and **Add tunnel**. `06c1b` is the empty state, one line saying what a tunnel is. |
| `06c2a` | Adding a tunnel whose local port another tunnel in the vault already uses. This is a warning, not an error: it can be saved, but only one of them can run at a time. The local side is fixed at `127.0.0.1 :` and has no bind address field. The destination host's placeholder is "localhost". |
| `06c2b` | Inline errors: a name already used on this host, and a port outside 1–65535. |
| `20a1` | The Tunnels view, grouped by host. db-primary has no tab and its tunnels have their own session. prod-api-01 has a tab open. redis-01 lost its connection, so all its tunnels stopped, with the reason given. stg-web is blocked because pg already holds port 5432. The view has a filter at the top and a 127.0.0.1-only note at the bottom. |
| `20a2` | Empty state: what a tunnel is, an example, and where to add one (the host editor). |
| `20b1–4` | The tunnels' session for a host with no tab, in four states: connecting with steps, password (10a), unknown host key (10c), and auth failed. The cards sit inline in the host's group. |
| `20c1` / `20c2` | The **Tunnels** button in the session toolbar, with a count when any are up. Its menu has a check per tunnel showing its state, then **Manage tunnels…** (opens 06c). In `20c2` the tunnel's port is taken, and the menu says how to fix it. |
| `20d1` / `20d2` | A mark on the tab and on the host row, with a tooltip listing the tunnels. When the tab closes, the tunnels stay up: the sidebar still marks the host, and a toast offers "Stop them". |
| `20e` | The palette: "Connect to db-primary with tunnels", "Start tunnel …", "Stop tunnel …", "Manage tunnels…". The shell equivalent is `flint tunnel up`. |
| `20f1` / `20f2` | 900 × 600: the Tunnels view floating (per the M19 proposal), and the toolbar with icons only, with the menu open. |
| `16h1` | Approval for a program that opens a tunnel. It shows the host, then "127.0.0.1:5432 on this Mac → localhost:5432 on db-primary". The Actions row says the grant covers the host's exec scope, so the program could also run commands there. |
| `16h2` | The same request when port 5432 is already in use on this Mac. A danger strip says so and names the process. **Allow** is disabled, so nobody approves a tunnel that cannot open. |

**Lifecycle (not drawn):**
- Locking the vault leaves tunnels running, like open terminals.
- Quitting Flint closes them all.
- Reconnecting a terminal does not touch them.

**Proposed shortcut:** ⇧⌘T for the Tunnels view.

## Remote desktop (RDP) hosts, v8 (screens 21*, 22*)

**Host type:** chosen in the first step of New host and fixed after that. To change it, remove the host and add it again.
- The sidebar "+" and the palette's "New host…" open the type step.
- "New SSH host" and "New RDP host" skip it.

**Type glyphs:** `i-ssh` is a prompt and `i-rdp` is a window on a stand. Use them as `.htype` at 12 px (tree, tabs, lists), `.md` at 14 px (palette, menus) and `.lg` at 16 px (editor). They are neutral (text-tertiary) and sit after the colour mark, so the host colour keeps its job. The sapphire monitor icon ("On this Mac", 16h) is a different glyph.

| Screen | What it shows |
|---|---|
| `21a1` | Type step: two large radio cards, SSH and Remote desktop (RDP). Keyboard: ← → to move, 1 / 2 to pick, ↵ to continue. |
| `21a2` | Palette entry points: New host… / New SSH host / New RDP host. |
| `21b1` | RDP host editor. The fixed type badge in the header has a tooltip. Fields: Address, Port (placeholder 3389), User, Domain ("optional, e.g. CORP") with the `DOMAIN\user` / `user@domain` hint. Login is either an own password (Saved · Change · Remove) or a credential. The sections for jump host, initial command, sudo and tunnels are absent. A dashed placeholder in the footer reserves the place of **Test connection** (M30). |
| `21b2` | Credential picker. Only credentials with a password can be chosen; key-only ones are listed disabled with the reason. |
| `21b3` | Inline errors: address missing, and port out of range. |
| `21c1–5` | Glyphs in the tree (a folder mixing both types), in tabs, in sidebar search results, in the palette, in 16a1's Hosts row (the group's hosts listed with glyphs), plus a sizes sheet. |
| `21d1` | Context menu for an RDP host: Connect, Edit, Duplicate, Copy address, Remove. |
| `21d2` | Palette on an RDP tab: Files, Tunnels and "Open in a new pane" are greyed; hovering one shows "SSH hosts only". |
| `22a1` | The RDP tab, connected. The remote is scaled to fit and letterboxed on `--surface-desk`. Slim toolbar: host · user · resolution · scale · latency, then Auto-hide, Full screen (⌃⌘F) and Disconnect. |
| `22a2` | The toolbar auto-hidden, leaving a small handle at the top edge. |
| `22b1` | Full screen on macOS, which uses its own full-screen Space. Pointing at the top edge reveals the macOS menu bar, and the connection bar (pin, host, resolution, Exit full screen ⌃⌘F, Disconnect) drops below it, not under it. |
| `22b1b` | The same bar on Linux and Windows: Exit full screen is **Ctrl+Alt+Enter**, and there is no system menu bar. |
| `22b2` | Full screen the first time: the bar is collapsed to a tab, and a one-time note says only "Point at the top edge, or press ⌃⌘F to leave." System keys are **not** captured in this version: Alt+Tab and the Windows key keep going to this computer. |
| `22b3` | The connection is lost in full screen. The window stays full screen, the last frame is greyed, 22c7's card is centred, and the connection bar is pinned open so Exit full screen is one click away. |
| `22b4a` / `22b4b` | Full screen entry points: the toolbar button, the tab's context menu ("Full screen ⌃⌘F"), and the palette, where "Full screen" is greyed with "RDP tabs only" on an SSH tab. |
| `22c1` | Connecting, with steps and Cancel. |
| `22c2–6b` | Failures, one per reason: wrong user or password; certificate changed (→ 22d2); unreachable (VPN hint from the host notes); timed out; refused because Remote Desktop is off; refused because there is no free session (who is signed in). |
| `22c7` | Connection lost: the last frame is greyed, and Reconnect (M31) brings back the same Windows session. |
| `22d1` | First connection, the RDP twin of 10c. It shows subject, issuer (self-signed badge), validity and the SHA-256 fingerprint grouped in bytes, with a note that self-signed is normal and where to compare it (`certlm.msc`). Buttons: Trust and connect ⌘↵, Cancel esc. |
| `22d2` | Certificate changed: a refusal in 10d's tone. Both fingerprints are shown and the old one is struck through. To trust the new one, forget the old one in Settings → Known hosts. There is no button to continue. |
| `22e1–3` | 900 × 600: 21a, 21b (compact, scrolls) and 22a with an icon-only toolbar. |

**Remote desktop drawing:** the desktop inside the tab stands for remote pixels. It uses a generic wallpaper, taskbar and file manager, with no vendor logos, and is identical in both Flint themes.

**Shortcut (M37):** ⌃⌘F on macOS; Ctrl+Alt+Enter on Linux and Windows.

### Full screen across monitors (22f)

Flint's window stays full screen on its own monitor, which is Windows' primary and has the taskbar. Each extra monitor gets a chrome-less full-screen window with its part of the same remote desktop. The connection bar lives only on the main monitor.

| Screen | What it shows |
|---|---|
| `22f1a` / `22f1b` | Full screen gains a small menu, on the toolbar button (a split button with ⌄) and in the tab's context menu, with two items: "Full screen ⌃⌘F" and "Full screen on all monitors". |
| `22f1c` | "Full screen on all monitors" disabled, with a one-line reason. Three variants: "Only one monitor connected", "Not supported on this system yet", and on macOS "Turn on 'Displays have separate Spaces' in System Settings → Desktop & Dock". |
| `22f2a` | The connection bar gains **Monitors**, which opens a to-scale map of this computer's monitors as arranged. The example has a landscape 2560×1440 (main), a portrait 1080×1920 to its left, a laptop 1512×982 below and a 1920×1080 to the right. Checked tiles are in the session. The main tile is always checked and tagged "Main · taskbar". With the cap of 2 reached, the fourth tile is dashed, cannot be checked, and its tooltip says "Up to 2 monitors". |
| `22f2b` | A change applies at once, and the bar shows "Rearranging the desktop…" with a spinner. |
| `22f3a` | An extra monitor's window (540 × 960 board for a portrait 1080 × 1920): only the desktop, edge to edge, continuing the main one, with no bar of its own. |
| `22f3b` | Connection lost on an extra monitor: the last frame is dimmed and a quiet pill says "Connection lost — see the main screen". |
| `22f3c` | Rearranging on an extra monitor: the last frame is dimmed, with a small spinner. |
| `22f4` | The one-time note on the main monitor: "The desktop spans 2 monitors. Move the pointer to the top of the main screen for the bar." |

## A vault kept in step by your own server, v9 (01 and 12d updated; screens 23*)

Every machine keeps a full copy of the vault and works offline. An optional server the person runs (flint-vault-server) keeps the copies in step. It stores only the encrypted file and a version number, never the key.

**Sync item in the status bar (23c):** a cloud glyph plus a word, placed right after "Unlocked · Keychain". It is quiet by default. The states:
- **In step:** neutral, with a tooltip giving the last sync.
- **Syncing:** the cloud pulses softly. With reduced motion, the pulse is off.
- **Waiting · N:** a neutral dot.
- **Offline:** a neutral crossed cloud. Offline is normal, never red.
- **Merged:** sapphire. Click to open 23e.
- **Needs the new password:** warning. Click to open 23f.
- **Needs attention:** warning. Click to open Settings → Server.

Clicking the item opens a popover with the state, last sync, server, version, **Sync now** and **Server settings…**. A vault that isn't connected shows nothing.

| Screen | What it shows |
|---|---|
| `01` | Welcome gets a third card, **Connect to a remote vault** (server icon, ⌥⌘O, a proposal). The iCloud/Dropbox footnote now points to your own server. |
| `12d` | Settings → Vault gets a **Server** section above Lock (not connected: one line and **Connect to a server…**). |
| `23a1` | Step 1: server address (placeholder `https://vault.example.com`) and token (password field plus Paste), and "No server yet? Self-host one in a few minutes". |
| `23a2a–f` | Inline check failures: http refused (allowed only for localhost); unreachable; not a Flint vault server; wrong token; too many attempts (warning, try again in N min); empty server (info callout: connect it from a machine that has the vault). |
| `23a3` | Step 2: "A vault was found", showing size and version only; its name appears once it opens. Then the master password, where to keep the local copy, and Remember on this computer. |
| `23a3b` / `23a3c` | Errors: wrong master password; a file already exists at that path (Flint never overwrites). |
| `23a4` | A single progress line, then straight into the main shell. |
| `23b1` | The Server section, not connected. |
| `23b2a` | The Connect modal with a Fair password: Connect is disabled, and the message is "A vault on a server needs a Strong password — Change master password…". |
| `23b2b` | The Connect modal, ready to connect. |
| `23b2c` | Outcome: the server was empty, so the vault was uploaded and other machines can connect now. |
| `23b2d` | Outcome: merged with the server's copy, with the merge summary as in 23e. |
| `23b2e` | Outcome: refused, because the server keeps a different vault. |
| `23b3` | The Server section, connected: address in mono, "In step · 2 min ago", version (faint), Sync now, Check every (Only on changes and at unlock · 1 min · 5 min · 15 min), token "Saved in the keychain", Replace token…, Disconnect…. |
| `23b3b` | The Disconnect confirm: nothing is deleted. The local copy keeps working, the server keeps its copy, and the token leaves the keychain. |
| `23c1` | Every state of the status bar item, as a sheet. |
| `23c2` / `23c3` | The popover, In step and Needs attention (which offers Replace token…). |
| `23d1` / `23d2` | A cloud mark on connected vaults in the vault switcher and in Welcome's recents, with the server address in the tooltip. |
| `23e1` | The toast "Changes from another machine: 2 hosts added, 1 updated" with Details. |
| `23e2` | The details: changes grouped as Hosts, Credentials, SSH keys, Tunnels, Tokens (labels only, added / updated / removed), then "What the merge did" in plain words. When there are no notes, that section is not shown. |
| `23f1` / `23f2` | The master password changed on another machine: a calm modal with Sync and Later, and an inline error for a wrong password. One line says this machine's vault opens with the new password from now on. |
| `23g` | Unlock for a connected vault: a cloud mark next to the path, and the faint line "3 changes from this machine will sync after unlocking". |
| `23h1` | The palette: Sync vault now, Show last merge, Connect vault to a server… (greyed when already connected), Disconnect vault from server…. |
| `23h2–4` | 900 × 600: step 2, Settings → Server connected ("Check every" becomes a select), and the status bar with the popover (Offline). |

## Updates, What's new and the toast component, spec v12 (12a and 12e updated; screens 24*)

**Toast component (24a):**
- **Look:** `.toasts` stacks `.toast[data-kind]` items. Each toast has a status mark (`.t-mark`: ok is a green dot, info a sapphire dot, error a danger icon), the text (`.t-text`, clamped to 2 lines), an optional progress value (`.t-prog`, 36 px, mono, tabular figures), up to two buttons, and ✕ (`.t-x`), which is always there.
- **Long text:** when the text is clamped, a **More** link (`.t-more`) follows it. It expands the toast (`.toast.expanded`) to the full text, up to about 8 lines, after which it scrolls.
- **Button colour:** ember (`btn-primary`) only for the update's actions: Download, Relaunch, How to update. Every other toast action is `btn-secondary`: Stop them, Retry, Details.
- **Timing:** info and ok toasts leave after 6 s, paused while hovered or focused. Error toasts are sticky until ✕ or their action. So are progress toasts and toasts waiting for a decision (update available, ready).
- **Stacking:** at most three toasts; the newest sits closest to the corner.
- **Existing toasts:** 20d2 and 23e1 use the component.

**Position (24b):** `data-corner` is br (default), bl, tr or tl.
- Bottom corners sit above the status bar, and the stack grows upward.
- Top corners sit under the tab bar and the session toolbar (`top: calc(var(--titlebar-h) + var(--tabbar-h) + var(--toolbar-h) + var(--sp-3))`), and the stack grows downward.
- On pages without a session toolbar (Settings, Keys, Credentials), top corners sit under the title bar.
- Left corners start after the rail, never over it.
- The corner is chosen in Settings → Appearance → Notifications (24h, also in 12a).

**Updates:**
- Checked at launch and then once a day.
- Flint never restarts on its own.
- Releases are verified before anything is applied, and a download that fails verification is never applied. The UI only says "Verified" or "didn't pass verification", with no keys or hashes.
- The automatic check can be turned off. It fetches only a manifest and sends nothing about the person.
- The app and the CLI update together.
- Package-managed installs (Homebrew, .deb/.rpm, winget) only show the command to run.

**Settings nav** (12a, 12e, 24e*, 24h1, 24j3): Appearance, Terminal, Remote desktop, Keyboard shortcuts, Vault, Access, About.

| Screen | What it shows |
|---|---|
| `24a1` | Component sheet: ok; error clamped with More; the same error expanded; info with one action; progress; a stack. |
| `24a2` | A stack of three in the app. |
| `24b1–4` | The same stack in each corner: bottom right (default), bottom left, top right, top left. |
| `24c1–3`, `24c5` | The update toast changing in place. Available: Download. Downloading: 7%, and ✕ cancels. Ready: Relaunch, and ✕ means later, at the next launch. Package-managed: How to update, which opens About. |
| `24c4a` | Network failure: "Couldn't download Flint 1.4.0 · no connection", with Retry and ✕. |
| `24c4b` | Verification failed: "Flint 1.4.0 didn't pass verification and was discarded", with Details (opens About, 24e6) and ✕. There is no Retry. |
| `24d1` | Relaunch with work open: "Relaunch to update? 3 sessions and 2 tunnels will close." With nothing open, Relaunch goes straight through. |
| `24e1–5` | Settings → About, Updates block: Up to date · last checked · Check now; Available · Download; Downloading 42% (with a bar) · Cancel; Ready · Verified · Relaunch; Homebrew with `brew upgrade --cask flint` and Copy. Also the toggle "Check for updates automatically" ("Fetches a small manifest at launch and once a day. Nothing about you is sent."), the link "What's new in …", and the libraries table. |
| `24e6` | About after a failed verification: a calm danger line, "The download of 1.4.0 didn't pass verification and was discarded. Nothing was installed.", with Check again and "Download from the website ↗". |
| `12e` | Settings → About, up to date. |
| `24f1–3` | The version item at the right of the status bar. Idle, it looks as today. Available, downloading or ready, it gets an accent dot, and a click opens a popover with the state, its one action, What's new and About Flint. |
| `24g1` | What's new after relaunching from 1.3.2 into 1.4.0 ("since your 1.3.2"): title, date, summary, Added and Fixed (scope in bold), Full changelog ↗, Close (esc). The status bar shows v1.4.0. |
| `24g2` | What's new after relaunching from 1.2.4: 1.4.0 first, then the versions not seen (1.3.2, 1.3.1, 1.3.0), newest first, scrolling inside the modal. |
| `24h1` | Appearance → Notifications: a window diagram with four corners, bottom right selected. |
| `24i1` | The palette: Check for updates, What's new in Flint, About Flint. |
| `24j1–4` | 900 × 600: toast stack, update ready, About, What's new. |

**Placeholder:** the libraries table in About lists only xterm.js, Geist and JetBrains Mono plus "All 46 licences…". Replace it with the real list.

## Server resources, Type, RDP audio, sudo for a while, v14 (screens 25*)

These screens are on the second canvas, "Flint — Desktop UI (2)", because the first one reached its 512-file limit. Page numbers continue from 15.

**Live server resources (25a):** the active tab's host is sampled every ~2 s over the tab's own SSH session. The fields are CPU %, RAM used / total, network ↓ / ↑, and, where cheap, disk % and uptime.
- **Placement (final):** in the status bar (`.res`), after the tab alias and before tunnels and Agents. The session-toolbar placement (`.res.res-tb`) was considered and rejected; its screens are kept only for reference.
- **Colour:** values are either coloured by load (`.v.ok` green under 60 %, `.v.warn` amber to 85 %, `.v.hot` red above) or plain.

| Screen | What it shows |
|---|---|
| `25a1` / `25a2` | **Chosen:** status bar placement, coloured and plain. |
| `25a5` | A host that only gives CPU and RAM. |
| `25a6` | A host that gives none: nothing is shown, and there is no error. |
| `25a7` | The first ~2 s: skeleton values, which pulse unless reduced motion is on. |
| `25a8a` | Split panes: the values follow the focused pane (db-primary). |
| `25a9` | Detail on hover or click: CPU with load averages, memory with swap, disk with free space, network per interface, uptime, the time of the last sample, the colour thresholds, and a link to Settings. |
| `25a10` | 900 × 600: compact form, CPU and RAM as small bars with %. Uptime collapses first, then disk, then network. The status bar keeps the lock and sync icons, the alias (truncated), **Agents with its waiting badge (never collapses)** and ⌘K. |
| `25a3`, `25a4`, `25a8b`, `25a11` | **Rejected alternative:** the same values beside host and address in the session toolbar. |
| `25b1` | Settings → Terminal: "Show server resources" (on by default), with the line about the tab's SSH session and auditd. Below it, "Colour values by load" (a proposal). |
| `25c1` | RDP toolbar **Type** menu: "Type clipboard" (shows the character count, no shortcut: ⌥⌘V would reach Windows as Ctrl+Alt+V) and "Type win-01's password". The text is sent as keystrokes, for places paste doesn't reach. |
| `25c2` | "Type clipboard" disabled, with the reason "The clipboard holds no text". |
| `25c3` | Confirmation toast: "Typed 24 characters". |
| `25d1` | RDP host editor, **Audio**: Play remote audio (On this computer · On the remote computer · Off) and Microphone (off by default), with the note that macOS asks for permission the first time. |
| `25d2` | Microphone on: a callout says the permission prompt comes at the next connection. |
| `25e1` / `25e2` | Settings → Access, **Run as root**: "Allow sudo for a while". The help line follows the switch ("Off: every root command is approved on its own." / "On: the root approval window also offers 2, 5 or 15 minutes."), with a warning line (amber off, danger on). |
| `25e3` | The root approval window with the switch off: each command only, as 17a1. |
| `25e4` | With the switch on: "Allow for" Each command (default) · 2 min · 5 min · 15 min. |
| `25e5` | 5 min picked: no top banner, only the warning under "Allow for" ("Claude Code and everything it starts can run commands as root on db1 for 5 min without asking you."). The primary button becomes "Allow root for 5 min". |

## Live notice of what a grant runs, v14 (screens 26*)

On the second canvas, page 16. Covers D-117 (3)–(4).

**The notice toast (`.toast.notice`):** one per grant, updated in place: "Claude Code ran a command on db1", then "Claude Code ran 10 commands on db1, nas". It names the program and the hosts, never the command text.
- **Actions:** View and Stop, both `btn-secondary` (ember stays for update actions only). The ✕ hides this toast only; notices for the grant keep coming.
- **Stop:** the toast turns into a short confirm (`role="alertdialog"`): "Stop this grant? Claude Code can't run more on db1, nas." with Cancel and `btn-danger` "Stop grant". Stopping revokes the grant.
- **Root period:** `data-kind="root"`, a danger edge and shield mark, "as root" in danger, and the time left of the period (`.t-prog.wide`, e.g. "3:41 left").
- **Timing:** a notice hides by itself ~10 s after the grant's last command (paused while hovered or focused) and comes back, updated, with the next one. Only a root period's notice stays while the period lasts. Each grant gets its own toast, inside the three-visible limit.

| Screen | What it shows |
|---|---|
| `26a1` | First command of a grant: "ran a command on db1". |
| `26a2` | The same toast updated in place: "ran 10 commands on db1, nas". |
| `26a3` | Stop pressed: the in-toast confirm. |
| `26a4` | Root period: danger edge, "as root", "3:41 left". This notice stays while the period lasts. |
| `26b1` | **View:** a variant of the activity entry modal, "Claude Code · what this grant ran". A "Live · 10 commands" pill with a pulsing dot (static when reduced motion is on), and "3 new above · newest first" when rows arrive while scrolled. Each row: time, host, the command cut to one line, duration and exit status (`exit 0` / `exit 1`, "0.4 s"). A command still running shows "running…" and a ticking duration, with no exit yet. A command Flint refused before it ran (e.g. sudo when the user is not a sudoer) is struck through, with the reason ("not a sudoer") and a `refused` badge. Expanded: the exact command and Copy. Footer: "Full log in Settings → Access", Stop grant (danger ghost), Close. |
| `26c1` | Grant approval window (17*): "Notify me of each command", checked from the Access default. |
| `26c2` | Root approval window with a period picked (25e5, 5 min): the checkbox checked and disabled, "Always on for root." The row appears only when 2, 5 or 15 min is picked; with "Each command" (25e4) there is no row. |
| `26d1` | Settings → Access: "Notify me of commands run under a grant" (default on), and a bell per row in Active grants (on / off). |
| `26e1` | Three grants busy at once: three notices, one per grant. Each hides ~10 s after its own grant's last command, so the stack only holds grants that ran something in the last few seconds. |

## Alerts on your phone, spec v15 · milestone 63 (screens 27*)

On the second canvas, page 17. Optional push alerts through ntfy (open source, iOS and Android, no account: the phone subscribes to a topic, Flint publishes one message to it).

**Rules (Principle 19):**
- Off by default. Nothing leaves the machine until the person turns it on.
- An alert carries no content: never a host, user, command, program, vault name or count. Only one of two fixed texts: "An agent is waiting for your approval" (normal priority) or "Flint is locked and an agent is waiting" (high priority).
- An alert never approves, denies or unlocks anything; the person still answers at the machine. The section says so once.
- Sent once per request, never while Flint's window is in front.
- A failed publish never blocks or changes the approval; it only shows in Settings.
- The topic is random and belongs to this machine (not synced with the vault).

**Settings → Notifications** is a new nav item with a bell, between Access and About. The Settings nav is now: Appearance, Terminal, Remote desktop, Keyboard shortcuts, Vault, Access, Notifications, About.
- **Approval wait** (moved from Access): 2 / 5 / 10 / 30 min, with the line "How long a program waits for your answer in an approval window, and for you to unlock the vault when it finds it locked. Then it gets approval_timeout or locked." At 30 min, a warning: the program must be able to wait that long; an agent can run `flint exec` in the background.
- **Phone alerts (ntfy):** a switch whose help line follows its state ("Off: nothing is sent." / "On: your phone is told when an agent is waiting."). Setup rows: Server, Topic, Subscribe on your phone, What your phone shows, Send test with the last publish's state.
- The QR (132 px) sits on a light tile in both themes so it scans. It holds the topic's URL, which is also shown as a link.
- With alerts on, the boards are scrolled so the setup is in view; Approval wait is above.

| Screen | What it shows |
|---|---|
| `27a1` | Off (default): the switch and one line on what would be sent (the two texts, nothing else) and that an alert can't approve anything. |
| `27a1b` | Approval wait at 30 min: the warning callout. |
| `27a2` | Just turned on, wait still 2 min: a callout recommending 5 min or more ("time to see the alert and come back") with **Use 5 min**; it goes away at 5 min or more. Below, the setup: Server (`https://ntfy.sh`), Topic in mono with Copy and New topic, the QR with its link and two steps (install ntfy from the App Store or Google Play; scan or open the link), the two alerts as phone notification rows (app "ntfy", title "Flint", the locked one marked high priority), and Send test with "No alert sent yet." |
| `27a3a` / `27a3b` | Send test: "Sending “Test from Flint”…" (button disabled), then "Test sent 10:42 · check your phone". |
| `27a4a` / `27a4b` | The last publish failed: "Last alert couldn't be sent · 10:42 · couldn't reach ntfy.sh (timed out)", or "· the server answered 403", with "Approvals are unaffected: the window opened and waited as usual." |
| `27a5a` | Own server: a custom https address; the QR and link follow it. |
| `27a5b` | Invalid address: the field's error ("Enter a full address, like https://ntfy.example.com"); the QR tile shows "Fix the server address to get the code". |
| `27a5c` | http:// address: a warning under the field ("Over http:// the topic travels unencrypted. Anyone who reads it could send alerts to your phone, but never read yours."). |
| `27a6` | New topic, confirmed inline under Topic: "Your phone stops getting alerts until you subscribe to the new topic." Cancel · New topic. |
| `27b1` | Settings → Access without an Approval wait block; otherwise as before (notices default, bells, Run as root), with the new nav. The earlier Access boards never drew that block, so nothing else moved. |
| `27c1` | Settings → Appearance: the toast corner row is renamed **Toasts**, so there aren't two "Notifications" in Settings. Same picker. |
| `27d1` | Activity: a request that timed out after an alert has a warning dot and a **Missed · alerted** badge (bell). Normal rows stay as they were: approved, denied, and a plain timeout without an alert ("denied · timed out after 5:00"). |
| `27d2` | Activity entry for it: Result "Missed · alerted · the program got approval_timeout", and an info line "Timed out 5 min after an alert to your phone" with when and where the alert was sent and which of the two texts it carried. |
| `27e1` / `27e2` | 900 × 600: the setup rows stack (label above control); the QR and its steps still sit side by side; the two notification rows wrap one under the other below the QR. Shown at the top of the setup and scrolled to the end. |

## Many hosts in one tab, v19 (screens 28*)

On the second canvas, page 18. Four features that arrive together: split with another host, broadcast input, workspaces, and reopening tabs at start.

**New token:** `--broadcast` (with `--broadcast-text`, `--broadcast-subtle`, `--broadcast-border`, `--text-on-broadcast`) in `tokens.css`, dark and light. It is a teal used only for broadcast input, never for focus (ember) or errors (red), and always paired with the broadcast icon (`i-broadcast`) and a word. Also new: the `i-workspace` icon, and workspace items in the shared rail (hidden unless a board sets `data-workspaces`).

**Split with another host.** A split (⌘D, ⇧⌘D, the Split menu) or a layout with more places than panes opens **empty panes**. An empty pane has no session and shows a compact host picker: the search field (focused), the focused pane's host first and preselected ("same as pane 1", so ↵ repeats the old same-host split), then recent hosts, then matches as you type. Rows show alias, user@address and group, as in the palette. Footer: "↵ Connect · esc Close pane". Choosing a host turns the pane into the usual connecting card (11a). Empty panes that aren't focused stay quiet: one "Connect to a host" button and "⌘] moves here".

**Broadcast input.** Never on by itself. Each connected pane header has a broadcast toggle; the Split menu has "Broadcast to all panes" and "Stop broadcast" (⌥⌘I, proposed). A receiving pane gets a thick teal border and a "Receiving" tag; the focused pane keeps its ember ring outside the teal border. A bar under the toolbar reads "Typing into N panes" with the hosts, Choose panes and Stop; the tab carries the broadcast icon. A receiving pane that drops leaves the set ("Left broadcast"), the count goes down, and reconnecting doesn't add it back.

**Workspaces.** A saved tab (layout, divider positions, one host per place or an empty place), stored in the vault so it follows the person to every machine. They sit in the rail above Keys, each with its layout icon; an open one has an ember edge. The rail shows the first five, then **More** lists all of them with a filter and "New workspace…".

**Reopen tabs at start.** A switch in Settings → Terminal, on by default, remembered on this computer only. After unlock the tabs from the last quit come back in their layouts and connect; a host that needs a password, a passphrase or a host key asks as a normal connect would.

| Screen | What it shows |
|---|---|
| `28a1` | Split right: pane 1 connected, pane 2 empty with the picker, prod-api-01 preselected ("same as pane 1"), then Recent. |
| `28a2` | Grid 2 × 2 from one pane: pane 1 connected; pane 2 focused with "db" typed (matches highlighted); panes 3 and 4 quiet. |
| `28a3` | 900 × 600: the picker in a quarter pane, three rows, no group column. |
| `28b1` | Broadcast to 3 of 4 panes: teal borders and "Receiving" tags, the bar "Typing into 3 panes" with Choose panes and Stop, the icon in the tab; pane 3 (db-primary) looks normal. |
| `28b2` | Turning it on: a toggle in each pane header (one hovered, with its tooltip) and the Split menu open with "Broadcast to all panes" and "Stop broadcast" (disabled while off). |
| `28b3` | A receiving pane drops: the connection-lost card says it left the broadcast; its header shows "Left broadcast"; the bar counts 2 and names the pane that left. |
| `28c1` | The rail with three workspaces above Keys; Deploy is open (ember edge, its tab exists). |
| `28c1b` | Seven workspaces: the rail shows five, then More, open: all seven with their hosts, the two not in the rail, and New workspace…. |
| `28c2` | Save as workspace: name field and a thumbnail of the layout labelled with each place's host; "Saved in the Work vault". |
| `28c3` | New workspace: name, the four layouts (the Split menu's icons), a host per place; place 3 is open with the picker ("⌫ Leave empty"). A place may stay empty. |
| `28c4a` / `28c4b` | A workspace's context menu in the rail (Open, Update from this tab, Rename, Delete…) and the delete confirm ("It goes from the Work vault on every machine. Hosts and open tabs stay as they are."). |
| `28c5` | Opening a workspace whose host was deleted: that place opens as an empty pane with the note "web-old was removed from this vault." |
| `28d1` | Settings → Terminal with "Reopen tabs at start" (on), above Server resources. |
| `28d2` | The first seconds after unlock: three tabs back; the active one (Deploy, 2 × 2) has three panes connecting and one asking to verify a changed host key. |

### Dim what does not take the keys (screens 28e*)

One rule for the whole app: **what is drawn at full contrast receives what you type.**
- In a split, every pane but the focused one is dimmed. Under broadcast, receiving panes stay at full contrast with their border; only the others are dimmed.
- While Flint's window has no focus, every pane is dimmed. The chrome goes only a little quieter (the macOS traffic lights grey out, ember accents such as the active tab's edge, the focused pane's ring and "pane 1 of 4" turn neutral).
- A remote desktop (RDP) is never dimmed, because it may be playing video; with the window inactive only its chrome goes quiet.
- The dim lowers contrast, never an overlay: `--dim-opacity` and `--dim-saturate` in `tokens.css` (dark 0.74 / 0.85; light 0.70 / 0.65, so in light the text goes greyer and lighter), and `--dim-chrome-opacity` for the inactive window's chrome (0.86 / 0.84). `--pane-dim` already names the scrim behind in-pane cards, so the new tokens are `--dim-*`.
- The cursor of a terminal without focus is drawn hollow.
- This replaces the earlier fixed 60 % on unfocused split panes, so the 18*, 25a8, 26* and 28* boards now show the token values.
- Setting: "Dim what does not have focus", on by default, in Settings → Terminal beside "Reopen tabs at start".

| Screen | What it shows |
|---|---|
| `28e1` | 2 × 2 tab, four hosts (shell, htop, a log, Neovim): the top-left pane focused at full contrast, the other three dimmed. |
| `28e2` | The same tab with the window inactive: all four panes dimmed, the chrome slightly quieter, the traffic lights grey. |
| `28e3` | Broadcast to 3 of 4 panes: the receiving panes at full contrast with their border, db-primary dimmed. |
| `28e4` | Two empty panes that aren't focused: their quiet state dimmed the same way. |
| `28e5` | An RDP tab with the window inactive: the remote screen at full contrast, only the chrome quieter. |
| `28e6` | Settings → Terminal: "Dim what does not have focus" (on) next to "Reopen tabs at start". |
| `28e7` | 900 × 600 version of 28e1. |

## Pair a phone (mobile spec 3, milestone 15)

On the second canvas, page 19. The computer's side of pairing the iPhone companion app that will answer approval windows (16a*, 17*). Approving from the phone comes later, so each phone's switch exists but is off.

**Rules:**
- Pairing needs the vault connected to a server (23*). The phone and this computer talk through that server; every message is sealed end to end and the server only relays it.
- Nothing is sent until the person starts a pairing. With no phone paired, Flint keeps no connection open.
- The phone never gets the vault, a password or a key. Each screen says so once.
- Every phone is its own pairing; unpairing one never touches the others.
- "Approve from this phone" is off by default, per phone.

**Settings → Phone** is a new nav item with a phone icon (`i-phone`), between Notifications and About. The nav is now: Appearance, Terminal, Remote desktop, Keyboard shortcuts, Vault, Access, Notifications, Phone, About.

**Pairing** happens in a modal over Settings → Phone (like 28c2): a QR on a light tile (about 180 px, so it scans in both themes) holding the one-use link, the link in mono with Copy, three steps, and a 10-minute countdown. Then the phone answers, the person compares a 12-digit code, and the phone is paired. A failure replaces the QR with an empty tile and a calm danger line, with Try again.

| Screen | What it shows |
|---|---|
| `29a1` | No server: the vault is local only. One explanation and **Connect a server…** (Settings → Vault). |
| `29a2` | Nothing paired yet: what the app does; requests and answers sealed end to end, the server only relays; the phone never holds the vault; the server in mono (`sync.example.dev`); **Pair a phone**; "Nothing is sent until you start a pairing." |
| `29a3` | Paired phones: one row each (name, "Paired 12 Nov 2026", a short device id in mono, "Approve from this phone" off, overflow); **Pair another phone**; "This computer's key 9F3A 51C0 77E2", the same one the phone shows. |
| `29b1` | Waiting for the phone: QR, link `flint-pair:1:eyJ1Ijoi…` (truncated) with Copy, three steps, "Expires in 9:42", Cancel. |
| `29b2` | The phone answered: "4821 7730 9152" in large mono, the phone's name, "Does your phone show the same code?", **They match** and **They don't match** (danger text). |
| `29b3` | Paired: the phone's name, "Approve from this phone" off, "You can turn it on later in Settings → Phone", Done. |
| `29b4a` | "The link expired before a phone answered." |
| `29b4b` | "The answer didn't come from the phone that saw this code. Nothing was paired." |
| `29b4c` | "Pairing cancelled. Nothing was saved on either side." |
| `29b4d` | "Couldn't reach sync.example.dev (timed out)." |
| `29c1` | Unpair confirm: "Unpair Luis's iPhone? It stops getting requests from this computer. Grants already running keep going until they end." Cancel · Unpair (danger). |
| `29d1` / `29d2` | 900 × 600: 29b1 and 29a3. |
| `29a4` | Linux, the system's libcurl has no WebSocket support (Ubuntu 24.04 and derivatives; Debian 13 has it): the 29a1 card with "This system's libcurl can't reach the relay", why pairing is off here, the check (`curl --version` lists `ws` and `wss` under Protocols) and a button to "Approve from your iPhone" in the Flint docs. No Pair a phone. |
| `29a4b` | The same, with phones paired earlier from another computer with this vault: listed read-only, switches disabled, no overflow menu, no Pair another phone. **As built (milestone 108, D-209):** pairing files are per computer, so these are phones paired on this one; the overflow menu keeps **Unpair** (it goes over plain HTTPS) and the footnote says so. |

## RDP: save copied files, shared folder (screens 30*)

On the second canvas, page 20. Small additions to the RDP tab, toasts, the host editor and Settings → Remote desktop.

**Save copied files…** is a toolbar button (download icon + label) before Type ▾, and also sits in the full-screen connection bar. It is enabled only while the remote computer's clipboard holds files; otherwise it is disabled with the tooltip "Copy files on the remote computer first". Clicking it opens the system's folder picker, then the save starts. When the toolbar runs out of room it is the first to collapse to its icon.

**Saving** shows a progress toast (bottom corner, 24* style): "Saving 12 files from win-01…", a thin bar, bytes ("340 MB of 1.2 GB") and files ("4 of 12 files"), and Cancel. It then turns, in place, into one end state. A clean save is ok and leaves after 6 s; anything short of all files stays until dismissed and keeps the Show button so you can see what did arrive. What was already saved is never removed. The button reads Show in Finder on macOS, Show in Files on Linux and Show in Explorer on Windows.

**Shared folder** is off by default. Settings → Remote desktop gets a "Shared folder" section: the folder (or "No folder chosen"), Choose…, and Stop sharing when one is set. Hosts it is turned on for see it as `\\tsclient\Flint` in connections started after the change, and the remote computer can read, change and delete its files. A home folder or a whole drive can't be shared. Each RDP host has a switch "Share the shared folder with this host", off by default and disabled until a folder is chosen. A tab that shares the folder shows a folder chip after the latency.

| Screen | What it shows |
|---|---|
| `30a1` | RDP toolbar with Save copied files… enabled (hovered: "Save the 12 files copied on win-01"). |
| `30a2` | Disabled, with the tooltip "Copy files on the remote computer first". |
| `30a3` | The full-screen connection bar with Save copied files… before Exit full screen. |
| `30a4` | 900 × 600: the button collapsed to its icon. |
| `30b1` | Progress toast: title, bar, "340 MB of 1.2 GB", "4 of 12 files", Cancel. |
| `30b2` | Done toast: "Saved 12 files to Invoices" with Show in Finder. |
| `30b3` | Every end state: all saved; 2 left out (names Flint cannot save here, listed); 2 could not be written (reason and names); cancelled (what was saved stays); the remote computer copied something else; the remote computer stopped sending; the connection closed; and the Linux and Windows button wording. |
| `30c1` | Settings → Remote desktop, Shared folder: "No folder chosen", Choose…, the explanation and the note. |
| `30c2` | A folder set (`~/Flint shared`): Choose…, Stop sharing, and which hosts use it. |
| `30d1` | RDP host editor: the switch disabled, with "Choose a folder in Settings → Remote desktop first" linking there. |
| `30d2` | The switch on, with where it shows up on the remote computer. |
| `30e1` | A tab sharing the folder: the folder chip with "Sharing ~/Flint shared as \\tsclient\Flint". |
