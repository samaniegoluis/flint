# Flint — v19 Technical Specification: Many hosts in one tab

**Scope of this document:** version 19 only. The versions it builds on are archived in
[`spec-v1.md`](./spec-v1.md) (MVP), [`spec-v2.md`](./spec-v2.md) (daily driver),
[`spec-v3.md`](./spec-v3.md) (Flint holds the vault), [`spec-v4.md`](./spec-v4.md) (Files),
[`spec-v5.md`](./spec-v5.md) (Between servers), [`spec-v6.md`](./spec-v6.md) (Tunnels),
[`spec-v7.md`](./spec-v7.md) (Paste into the terminal), [`spec-v8.md`](./spec-v8.md)
(Embedded RDP), [`spec-v9.md`](./spec-v9.md) (Versions and a faster desktop),
[`spec-v10.md`](./spec-v10.md) (The desktop, finished), [`spec-v11.md`](./spec-v11.md)
(Your vault on every machine), [`spec-v12.md`](./spec-v12.md) (Toasts),
[`spec-v13.md`](./spec-v13.md) (Releases), [`spec-v14.md`](./spec-v14.md) (RDP for daily
work, root for a while, server resources), [`spec-v15.md`](./spec-v15.md) (Flint waits
for you), [`spec-v16.md`](./spec-v16.md) (Hardening and polish),
[`spec-v17.md`](./spec-v17.md) (The app in English and Spanish) and
[`spec-v18.md`](./spec-v18.md) (Tunnels and the remote vault, in daily use); everything
beyond v19 lives in [`ROADMAP.md`](../ROADMAP.md). This file is static: a decision that
changes goes into [`decisions.md`](./decisions.md), which supersedes the line here.

## Problem

v18 shipped (milestones 70-71, `v0.34.0`). Split panes (milestone 20, D-061) give a tab up
to four panes, but they serve one server better than several, and the owner's daily work is
several (D-149):

- **A split repeats the host it came from.** ⌘D and ⇧⌘D connect the focused pane's host
  again, so four splits are four sessions to one server; another host needs the palette's
  ⇧⌘↵, which is hard to find. The owner asked on 2026-11-09 and 2026-11-12 for splits and
  layouts that leave the new panes empty, each connected to the host he picks.
- **Nothing typed reaches more than one pane.** Running the same command on four servers
  (`sudo apt update`) means typing it four times.
- **A layout of hosts is built again every time.** "My four production servers" is four
  splits and four picks after every start, and there is no way to keep it or have it on
  another machine.
- **A restart loses every tab.** Quitting Flint (an update's Relaunch included) closes every
  session, and its tabs, layouts and hosts come back only by hand.

Signing and installers still wait for outside steps (the Apple Developer membership,
SignPath's approval), so they move to v20 and this version goes first (owner, 2026-11-26).

## Scope

**In scope (v19), six milestones sized for one session each** (76 and 77 added on 2026-11-26, D-153):
- **Split with another host** (72): a split or a layout opens empty panes, each with a host
  picker in its middle, the focused pane's host first, so ⌘D then ↵ still repeats today's
  split. Duplicate (⌥⌘D) is unchanged. What does not take the keys is dimmed: the panes
  that are not focused, and the whole window while another app has the focus.
- **Broadcast input** (73): a per-pane toggle picks which panes of a tab receive what is
  typed or pasted, shown on every receiving pane and in a bar over the tab; it never turns
  on by itself.
- **Workspaces** (74): a tab saved as a workspace (its layout, divider positions and each
  pane's host), or one made from scratch, kept in the vault so it syncs; opened in one
  click from the side rail.
- **Restore open sessions** (75): at start, after the vault is unlocked, the tabs open at
  the last quit come back in their layouts and connect, with a setting to turn it off.
- **The window's size from the screen, and remembered** (76): the first launch opens at 85 %
  of the screen's height, 16:10, centred; the window then reopens filling the screen if it
  filled it when closed, or at its last size and place when they fit the screen it lands on.
- **`flint agent-guide`** (77): the CLI's long-form guide for the person's agents, named by
  `--help`, generated from the CLI's own command table; an agent may offer to turn it into
  a skill. Flint installs nothing in other apps' folders.
- Docs site, the landing and the CLI demo follow every user-visible change (CLAUDE.md rules
  5 and 6), and a release closes each milestone with a `feat` or `fix` (rule 10).

**Every system:** each milestone is verified on macOS and the Docker Linux check, and on the
Windows VM where it touches keys (73), the vault's format (74) or the window (76).

**Out of scope (v19), tracked in the roadmap:** workspaces in the CLI (`flint workspace`);
broadcast across tabs, or saved in a workspace; snippets; the last command's duration per
pane (OSC 133); RDP tabs in splits, broadcast or workspaces (an RDP tab stays alone in its
tab, spec v8; restore does bring it back); signing and installers (**v20**).

## Stack

v18's. No new dependency.

| Layer | Choice | Why | Rejected |
|---|---|---|---|
| Language | **cfire** (→ C++23), pinned to `v0.12.2` (D-105) | Dogfood the friend's language and feed back real gaps. Native speed, a single binary | Go + Wails (Tether's stack, known-good), Rust + Tauri |
| Desktop shell | **cfire `ext:webui`** (WKWebView / WebKitGTK / WebView2) | Wails-like typed RPC + events, native webview, no bundled browser. Release builds have no inspector and no engine menu | Electron (heavy), raygui (no rich UI) |
| Frontend | **React + Vite**, CSS Modules + design tokens | Proven in Tether; the frontend is largely portable | Svelte/Solid: no strong reason to switch while the backend is new |
| Toasts | **Flint's own component** (`ui/`, v12) | Notices, updates and grants share one corner | A toast library |
| Terminal | **xterm.js** (pinned beta + WebGL addon) | Kitty keyboard protocol; WebGL renderer fixes cell sizing | — |
| SSH | **libssh** via `import cpp` (D-012) | Covers PTY, exec channels, SFTP, agent, forwarding and known_hosts | libssh2, writing SSH ourselves |
| RDP | **FreeRDP 3** via `import cpp` (D-070) | One engine on macOS, Linux and Windows; Apache 2.0 | The RDP ActiveX control (`later`), the system client |
| Crypto | **libsodium**: Argon2id + XChaCha20-Poly1305; Ed25519 for updates; random topics | Vetted, constant-time | cfire `core:crypto` |
| Vault store | **SQLite, whole-file encrypted** with SQLCipher (D-013) | Queryable and transactional. No plaintext metadata on a synced disk | Per-field encryption, a KeePass-style blob |
| Activity store | **A second SQLCipher file per machine** (D-092) | The one table that grows with use | A plain log file, keeping it in the vault |
| Keychain | macOS Security.framework, Linux libsecret, Windows Credential Manager | *Remember on this computer* (D-048) and the server token | Storing either in a file |
| HTTP client | **libcurl** | Sync, the manifest, the download, an ntfy publish | A second HTTP stack |
| Alerts | **ntfy** (ntfy.sh or the person's own server), behind a notifier port | Open source, free, iOS and Android, no account (D-134 (4)) | Telegram, Pushover, Bark, Gotify; each may be an adapter later |
| QR code | **`qrcode-generator` 2.0.4** in the frontend (M63) | Subscribing from the phone is a scan | Drawing QR in the core |
| Linux tray check | **The X11 `_NET_SYSTEM_TRAY_S0` selection** (D-138 (3)) | cfire's Linux icon is a `GtkStatusIcon` (XEmbed): a tray that shows it owns that selection; a Wayland session shows none | A D-Bus `StatusNotifierWatcher` check (says "tray" where an XEmbed icon still never shows) |
| Sync server | **`flint-vault-server`**, cfire on `core:net/http` (D-050, D-092) | Same language and toolchain, same repo | A repo of its own |
| Packages and updates | v13's: portable packages, `.deb`/`.rpm`, Flint's signed self-update (D-111, D-124) | Every v16 release reaches people on its own | — |
| Docs | **Astro + Starlight** | Landing and Docs in one site | Docusaurus, VitePress |
| Changelog | **git-cliff**, run locally | Reads the Conventional Commits already in use | release-please, semantic-release |
| Translation | **Flint's own `t(key, params)`** over JSON catalogs (`ui/src/i18n/en.json`, `es.json`), `Intl.PluralRules` for plurals, `Intl.NumberFormat`/`DateTimeFormat` for numbers and dates (D-140) | A few dozen lines, no dependency to pin or update, the same choice as Flint's own toasts | i18next + react-i18next (two dependencies for what Flint uses of them) |

## Architecture

Hexagonal, as in v18. v19 is mostly the page's: the core gains one vault table and its use
cases (74) and one more key in the per-machine UI state (75); no socket, CLI or server API
change.

- **An empty pane** (72, refines D-061 (1)). A pane is a session **or a place waiting for
  one**: the session store (`ui/src/sessions/store.ts`) gets a pane kind with no session
  worker and no terminal. `split()` opens one and focuses it; choosing a layout on a tab
  with fewer panes fills the new places with empty ones. The empty pane shows a host picker
  in its middle: the focused pane's host first and preselected, then recent hosts, then a
  search with the palette's matching (`ui/src/lib/fuzzy.ts`). Choosing a host turns the
  place into that host's session (`sessions.connect`), with the same prompts as any connect;
  Esc or ⌘W closes the empty pane. The core is unchanged: an empty pane makes no
  `session_open`.
- **Dimmed when it does not take the keys** (72, page only, D-150). One rule: what is drawn
  at full contrast receives what is typed. In a split, every pane but the focused one is
  dimmed; while the window does not have the focus (`blur`/`focus` of the page), every pane
  is. The dim is a CSS change on the pane's container (lower contrast, about 70-80 %, the
  value from the design), never a change to xterm.js's renderer; an RDP pane is dimmed less
  or not at all, as the design decides. *Dim what does not have focus* in Settings turns it
  off, on by default.
- **Broadcast input** (73, page only). A tab holds the set of its panes that receive input,
  off on every tab and never saved. A key typed into the focused pane is handed to each
  receiving pane's own terminal to encode, so a pane in Kitty keyboard mode (herdr, Neovim)
  and a plain shell each get the bytes their program asked for, as does application cursor
  mode; how the key is handed over (the keydown re-dispatched to each terminal, or an
  xterm.js API) is settled at 73's plan with a test. A text paste goes to each receiving
  pane through its own paste path (bracketed paste per terminal, the paste limit per pane);
  an image or a file goes to the focused pane only. A pane that is lost, reconnecting or
  empty receives nothing. Receiving panes are drawn at full contrast, as the focused one
  is (72's rule). Every receiving pane draws a border in the broadcast colour and the
  tab shows a bar *Typing into N panes* with a way to stop.
- **A workspace** (74). One appended migration adds a `workspaces` table to the vault: an id
  (128 bits), a name, the layout, the track sizes and the ordered places, each a host id or
  empty. It syncs like every other table, record by record (D-093). A workspace changes only on an explicit action (save, *Update workspace*, rename, delete): a divider drag or a split in a tab opened from one never rewrites the vault, which is why UI state stays out of it (D-030). An older Flint refuses a vault with the new table ("written by a newer Flint", as after every migration), so every machine on that vault updates; the self-update carries it. Application use cases
  save, rename, delete and list workspaces; the GUI's RPC calls them. Opening a workspace
  switches to the tab already opened from it, or opens a new tab in its layout with every
  place connecting; a place whose host was deleted opens as an empty pane. *Save as
  workspace* reads the tab's layout, tracks and hosts. No CLI command in v19; vault export
  and import carry the table.
- **Restore** (75, per machine, D-030). `ui-state.json` keeps, per vault (keyed by the hash
  of its salt, as the collapsed groups are), the open tabs in order: each tab's kind, layout,
  tracks and places (host ids, or empty), and the active tab. Only opaque ids, never a name
  (Principle 5). It is written, debounced, when a tab opens, closes, splits or changes
  layout. At start, once that vault is unlocked, the tabs come back and their panes connect
  as a workspace's do; a deleted host's place is an empty pane. Locking keeps sessions
  running (D-042), so restore runs only at a start. A setting (*Reopen tabs at start*, on by
  default) turns it off. The shape of a tab (layout, tracks, places) is one type shared by
  74 and 75.

Contracts (v18's, plus):
- **A split never connects a host the person did not choose**: an empty pane holds no
  session until a host is picked.
- **Broadcast never starts by itself**: off on every new, opened or restored tab; nothing
  stores it.
- **A broadcast key reaches each pane encoded for that pane's own terminal.**
- **What restore keeps on disk is ids and layout only**; a workspace's name lives inside the
  vault.
- **The vault's format changes by one appended migration** (74); the socket, the CLI and
  the server's API do not change.

## Principles

Checkable rules. Every milestone is checked against them before it is closed. Rules marked
**(owner review)** stop `lean-build` for the owner whenever a diff touches them. v18's, plus 22 (broadcast).

1. The domain and application layers import no adapter and no I/O module (`ext:webui`,
   `ext:db/sqlite`, sockets, HTTP, keychain, files).
2. No business logic in drivers: a GUI binding, socket handler, HTTP handler or CLI command
   body only parses input, calls one use case and formats output.
3. Native C++ appears only inside `adapters/`, and each block carries
   `// CFIRE-UPSTREAM: CF-NNN` with a matching entry in `docs/cfire-upstream.md`.
4. **(owner review)** No hand-rolled cryptography. Key derivation, AEAD, hashing of tokens,
   signatures and random secrets go through libsodium only.
5. **(owner review)** The vault file on disk is encrypted in full. No hostname, user or label
   from inside a vault is ever written in clear text, including in logs. (The recent-vaults
   list keeps each vault's file path and name in clear, D-021.) The vault schema and file
   format change only through an appended migration. The per-machine activity file is
   encrypted in full the same way.
6. **(owner review)** Secret values never appear in RPC results, socket responses, CLI
   output (`--json` included), logs or error messages. **One exception (D-029):** the GUI's
   explicit *reveal* action on a password, while the vault is unlocked, returns that one
   value to the page. *Copy* and *Type <host>'s password* never do: the core writes it to
   the clipboard or types it itself. The CLI has no reveal. A token's secret is shown once,
   at creation, to whoever created it. The server token is a secret under this rule.
7. Every CLI command supports `--json`, writes data to stdout and diagnostics to stderr, and
   exits non-zero with a stable error code on failure.
8. Every network operation (dial, auth, exec, SFTP request, forward channel open, RDP
   connect and reconnect, every sync request, the update check and download, the
   resources channel, an alert's publish) and every socket and HTTP request the server
   handles has an explicit timeout.
9. Every user-visible change updates the docs site (`site/`) in the same commit.
10. Schema migrations are append-only. An applied migration is never edited or reordered.
11. **(owner review)** The CLI never opens a vault with a key it did not derive from a
    master password typed for that command: it goes through the app's socket, or the
    person types the password. The socket is mode 0600 in the config folder, and a peer
    whose uid differs from the app's is refused before any request is read.
12. **(owner review)** Every request on the socket is checked against a live grant or token
    before its use case runs. A privileged step (`--sudo`) is approved one by one, **except
    inside a root period** (D-117): given in the root window, only while *Allow sudo for a
    while* is on, for one caller anchor on one host, at most 15 minutes, with presence
    confirmed once and every command it allows shown in a notice. No grant, token or
    exec grant ever implies root, and no root period covers a group or the whole vault.
13. **(owner review)** The sync server never receives a key, a master password or anything
    decrypted: its API carries only the encrypted vault file, a version, the vault id, the
    bearer token and an optional label the person chose, which the server keeps in clear
    and never logs (D-103). It never logs a blob or a token, compares the token in constant
    time through libsodium, refuses to start with a weak one, and caps request size and
    rate.
14. A sync never loses a change: the client never overwrites its local copy with a
    downloaded one, and never uploads over a version it has not merged. Plain `http://` is
    refused for any server other than `localhost`.
15. **(owner review)** An update is applied only after the manifest's Ed25519 signature
    verifies against the public key compiled into Flint and the package's SHA-256 matches
    the verified manifest; a failure discards the download and is never retried from the
    toast (D-106 (5)). The update check sends one GET and nothing else, can be turned off,
    and never restarts Flint without the person's Relaunch. The signing key's secret lives
    only in the workflow's `release` environment and the owner's Infisical, never in the
    repository, a log or a package.
16. The packaging scripts hold all the build logic and read no secret: the workflow only
    installs the pinned cfire and calls them, so every package can be rebuilt by a person
    on the Mac, Linux or the Windows VM (D-107 (2)). User data never lives in the
    package's folder.
17. **(owner review)** A Linux update gets root only through `flint-update-root` and its
    polkit action `dev.flint.update` (`auth_admin`, never kept). The helper accepts no path
    or URL from its caller and verifies a copy root owns, never the file the user's process
    wrote: the manifest's Ed25519 signature against the compiled-in key, the package's
    SHA-256 from that manifest, and a version newer than the installed one. Only a file that
    passed all three is handed to `apt` or `dnf`; any failure installs nothing and is never
    retried from the toast (D-106 (5)). A package built with a test feed or key is refused
    by `release-draft.sh`.
18. Flint never leaves a process of its own running on a server: anything it starts there
    for itself (the resources loop) ends with the channel, the tab or the session, and is
    read-only (it writes no file and changes nothing on the server).
19. **(owner review)** Nothing leaves the machine to tell a person something unless that
    person turned it on, and what leaves carries no content: an alert names no host, user,
    command, caller, vault or count, and no alert can approve, deny or unlock anything.
20. The webview is never a browser in a release: no inspector, no engine menu and no
    autofill unless `FLINT_DEVTOOLS=1` is set (autofill stays off even then), and nothing
    in the page reloads, prints or saves it.

21. The core is never translated and the page holds every translation: text the page shows
    comes from its catalog (`t()`), or from a core message's `message` when the catalog has
    no entry for its id; a core message's `params` carry only what its English `message`
    already shows (Principle 6 unchanged).

22. **(owner review)** Input reaches a pane other than the focused one only while broadcast
    is on for that tab, shown on every receiving pane and in the tab's bar. No workspace,
    restore, start or setting turns broadcast on, and it is never saved.

## Milestones

Each milestone is built **whole** with `lean-build` and verified by the agent, sized to fit
one session; each commits per area so a cut session resumes from `git log`. Owner checks
happen only where a human is required (see `CLAUDE.md`). Progress is recorded in
`docs/build-log.md`, not here. Numbering continues from v18. The new screens come from a
Claude Design run (designs 28) before 72's plan.

| # | Milestone | Delivers |
|---|---|---|
| 72 | **Split with another host** | The store's empty pane; `split()` and the layouts opening empty panes; the empty pane's picker (the focused pane's host first and preselected, recent hosts, search), ↵ or a click connecting it, Esc and ⌘W closing it; the Split menu, the toolbar's Split button and the palette's actions saying what they open; ⇧⌘↵ in the palette unchanged; an RDP host in the picker as the open question below settles; the panes that are not focused, and every pane while the window has no focus, dimmed, with *Dim what does not have focus* in Settings. Verified: vitest of the store (a split adds an empty pane, a layout on one pane adds empty ones, connecting one turns it into a session, closing one leaves the others); gui-e2e: ⌘D then ↵ connects the same host as before, ⌘D then a typed host connects another, a 2 × 2 from one pane connected place by place, Esc closes an empty pane, an empty pane makes no `session_open`, an unfocused pane and a blurred window read as dimmed and the setting turns it off; gui-e2e's existing split steps updated; docs (the desktop app guide's split panes; keyboard shortcuts); the landing's split section if its wording changes |
| 73 | **Broadcast input** | The per-tab broadcast set and its toggle (per pane, all panes, stop), with a shortcut chosen at plan; keys handed to each receiving terminal to encode; text paste through each pane's own paste path, image and file paste to the focused pane only; lost, reconnecting, empty and RDP panes excluded; the border on each receiving pane, receiving panes at full contrast, and the *Typing into N panes* bar; nothing of it saved. Verified: vitest of the broadcast set (off on a new tab, a pane that drops leaves it, never in a saved shape); gui-e2e on macOS, Linux and the Windows VM: one pane in Kitty mode and one plain shell, Shift+Enter and a Ctrl chord typed once reach each as its own encoding (checked on the remote side), a pasted line arrives once in each, an image paste reaches the focused pane only; docs (the desktop app guide: broadcast, its warning; keyboard shortcuts); the landing if the owner wants it there |
| 74 | **Workspaces** | The `workspaces` table by an appended migration and its record merge; save, rename, delete and list use cases and their RPC; *Save as workspace* and *Update workspace* on a tab (only these write the vault, never a drag or a split), a workspace made from scratch (a name, a layout and a host per place), opening one (switch to its tab or open it, a deleted host's place empty), the workspaces in the side rail. Verified: `cfire test` of the migration, the use cases and the merge (a workspace added on two machines merges; a deleted host leaves an empty place); vitest of the tab shape; sync-e2e: a workspace saved on one client opens on the other; gui-e2e: save a 2 × 2 of hosts, quit, open it, every pane connects; a second open switches to its tab; docs (a Workspaces guide; the vault format reference: the new table); the landing (workspaces as a headline feature, in the split section or its own) |
| 75 | **Restore open sessions** | The tabs of each vault in `ui-state.json` (ids and layout only), written debounced; restore after the vault's unlock at start, panes connecting, a deleted host's place empty, RDP tabs coming back as tabs; *Reopen tabs at start* in Settings, on by default. Verified: vitest of the restore state (written on a split, a close, a layout change; ids only; a damaged file falls back to no tabs); gui-e2e: open two tabs (one split in a grid), quit, start, unlock, the same tabs and layout come back connected; with the setting off nothing comes back; `ui-state.json` read back holding no host name; docs (the desktop app guide: restore and its setting) |
| 76 | **The window's size from the screen, and remembered** | Native code beside `flint_window.hpp` and `flint_monitors.hpp` (a CF entry for what `ext:webui` lacks): the screen's work area, the window's frame, moving and sizing it. First launch, and the fallback: 85 % of the work area's height, 16:10 wide but never over 85 % of its width, centred on the screen it opens on. On close, per machine in `ui-state.json` (D-030): whether the window filled its screen's work area (a flag with a few pixels' tolerance, so Windows' and Linux's maximize, the Mac's zoom and tiling tools count alike), else its size and place. On open: filling the screen it lands on with the flag; else the saved size and place when they fit a connected screen, else the first-launch size, centred. System full screen reopens filling the screen, not in its own Space. Verified: `cfire test` of the size rules (first launch on a MacBook, 2K and ultrawide work area; a saved size larger than the screen; a place on a screen no longer connected; the flag on a smaller screen); gui-e2e on macOS, Linux and the Windows VM: fill the screen, quit, start: it fills again; a manual size comes back; a damaged `ui-state.json` falls back to the first-launch size; docs (the desktop app guide: the window) |
| 77 | **`flint agent-guide`** | A CLI command printing Markdown for the person's agents: the reference generated from the CLI's own command table (commands and flags, `--json`, exit codes, grants and approval, `exec --sudo`, `cp`, root periods) and the rhythm of use `--help` cannot give (status first, wait on approval and never retry in a loop, never ask for a password in the chat), ending with a note to offer the person a skill made from it that keeps a summary and points back to `flint agent-guide`. `--help` names it. Verified: `cfire test` that every command of the table appears in the guide and the guide's exit codes match the CLI's; cli-e2e: `flint agent-guide` prints it, `flint --help` names it; docs (the AI agents page gains the guide, generated from the same text); the landing's CLI demo and the agents section (rules 5 and 6) |
| 78 | **The vault server on cfire's HTTP server** | **A, the audit (no code change):** for CF-137, CF-138, CF-140, CF-141 and every other `confirmed` entry about threads, sockets, HTTP or WebSocket (today also CF-098, CF-112, CF-142, CF-146), a repro kept under the entry (a `cfire test` block or a small probe), run on cfire `v0.12.7` on macOS, in Docker (`scripts/linux-check.sh`) and on the Windows VM (`windows/remote.sh`, `--no-shard` through `windows/bin/cfire-shim`, CF-207), each entry gaining an **At `v0.12.7`** [ran] line; the 2026-11-26 probe (two WebSockets echoing at once, a GET served while another client stalls mid-body, 408 at `body_timeout_ms`) turned into those repros; whether user code can start a thread (`spawn`, or `async.scope`'s tasks, CF-098) answered there. **B, the move:** `listen.cf`'s own `core:net` loop replaced by `make(http.Server, …)` with `host`, a `Router` and explicit `http.ServerLimits` (header and body deadlines, the body cap answered `413`, `workers`, `max_pending`, keep-alive, `max_connections`, `max_websockets` 0); the CF-137/140/141 workarounds removed where A showed them unneeded and those headings `resolved ✓`, CF-138 `partly resolved` if `spawn` is still missing. Kept: the header and whole-request deadlines (Principle 8), `413` above the cap, `411` to a chunked body unless `v0.12.7` decodes it under the cap, `FLINT_VAULT_LISTEN` and `FLINT_VAULT_TRUST_PROXY`, the constant-time token check, rate limits and lockouts, logs with no token or blob (Principle 13); with requests now concurrent, a vault's version check and write stay one step (a lock per vault or over the store) and the rate-limit state is shared under a lock (Principle 14). No new route. ROADMAP: *Serve more than one request at a time* done; a note on whether the native-thread shims (CF-138 in `flint_ssh.hpp`, `flint_tunnel.hpp`, `flint_rdp.hpp`) could move to cfire and what blocks it. Verified: `cfire test` of the listener (every existing test kept; new: a client dripping its body does not delay another client's GET, two PUTs to one vault at once give one `200` and one `409`, a deadline answers `408` or drops as before); server-e2e and sync-e2e on macOS, Docker Linux and the Windows VM; `scripts/server-image.sh` builds and its container serves; docs (the vault-server guide: limits, concurrency, any changed default); the release per rule 10 |
| 79 | **macOS signing** (D-157, D-158) | The bundle id `engineer.samaniego.flint.desktop` in `build.cf` (D-158 (1)); `scripts/macos/sign.sh` (inside out, hardened runtime, timestamp, the audio-input entitlement, the exact identity and its Team ID checked after signing), called by `scripts/package.sh macos` when `FLINT_MACOS_SIGN_IDENTITY` is set (ad-hoc otherwise, said so); `scripts/macos/keychain.sh` (the `.p12` into a temporary keychain, removed after) and `scripts/macos/notarize.sh` (`notarytool` with the API key, `stapler`, the zip rebuilt), both reading `APPLE_*` from the environment only; the workflow's macos job in the `release` environment calling them; the self-update on macOS refusing a downloaded `.app` that fails `codesign --verify` or, over a Developer ID install, has another Team ID (after Download and before the swap). Verified: `cfire test` of the acceptance rule (signed over signed same team, another team, ad-hoc over signed, anything over ad-hoc); gui-e2e selfupdate on macOS with a `signed` scenario (a signed install refuses an ad-hoc package and takes a signed one); a local signed, notarized package: `codesign --verify --strict`, `spctl -a -vv`, `stapler validate`, and a quarantined copy opened; docs (install without the quarantine step, updates, build from source: signing your own build, the release guide's secrets); the landing if it warns about Gatekeeper; the release per rule 10 |
| 80 | **The keychain by signed identity** (D-099, D-157, D-170) | On macOS, a server token is created with an access list naming Flint.app and the `flint` CLI inside it by their signed identity when both carry the same Developer ID Team ID (ad-hoc builds unchanged); a token item made before it gains the list the first time a signed Flint reads it, if the probe shows that needs no dialog; Linux and Windows unchanged; whether sync-e2e's `FLINT_KEYCHAIN_SERVICE` seam can go, answered. Verified: `scripts/macos/keychain-acl-probe.sh` on a temporary keychain (the peer reads with no UI, also after it is rebuilt and re-signed; an ad-hoc program is refused); `cfire test` of `domain.keychain_shared`; sync-e2e's app part on macOS unattended with signed builds; docs (remote vault, security model, updates, build from source); the release per rule 10 |
| 81 | **Touch ID to open a vault** (D-099, D-157, D-171) | On macOS, where this Flint can keep a key behind presence (a Developer ID app with its provisioning profile, on a Mac with biometrics), every vault key *Remember on this computer* keeps lives in the data-protection keychain with a `.userPresence` access control, **on by default** (owner at build time): released after Touch ID or the Mac's password, one prompt per open through Flint's own `LAContext` (the window's language, a deadline, Principle 8); the first start of such a Flint moves the keys already remembered behind it with no prompt; **Settings → Vault → Touch ID** turns it off, an explicit choice said in a confirmation, then one Touch ID, the keys moved back (cancelled: nothing changes); the box under *Remember on this computer* says the key goes behind Touch ID there; the unlock screen offers **Unlock with Touch ID** after a cancelled prompt, and keeps *Remember* ticked (unticking it removes the key) after a cancelled prompt or a Keychain *Deny*; `scripts/macos/sign.sh` embeds `packaging/macos/flint.provisionprofile` (committed, not a secret) and gives the app, never the CLI, its application identifier and keychain access group; ad-hoc builds, the CLI, Linux and Windows unchanged. Verified: `cfire test` of the use cases over the fake keychain (moves, asks, the start's move, a cancelled prompt, the page unable to change it); `scripts/macos/keychain-presence-probe.sh` (the profiled app keeps a key behind presence and a silent read is refused; a copy without the profile, an ad-hoc copy cannot reach it); the GUI build; docs (vaults, security model, the desktop app, build from source), the landing's key card; the release per rule 10; the real Touch ID dialog is the owner's |
| 82 | **A signed Mac's loose ends** (D-157, D-172) | **Touch ID after a lock** (refines D-042, D-172): when a vault's remembered key is behind Touch ID, a vault locked in this run shows *Unlock with Touch ID* beside the master password field, on the unlock screen and on the one a waiting `flint` command shows; the person picks one, no prompt on its own after a lock; the core's `relocked` refusal lifted only for a key behind presence; with Touch ID off, D-042 as before. **The master password not forgotten:** a line under *Remember on this computer* saying only the master password opens the vault on a new Mac or if the key is lost, and it cannot be recovered (the optional *do you still remember it?* check stays in the ROADMAP). **`flint vault lock`** locks and exits 0 when the keychain refuses to remove a key another Flint saved, saying the key stays and how to forget it. **A macOS `.dmg`** (`Flint.app` and an `Applications` link, signed and notarized as the zip) from `scripts/package.sh macos`, uploaded by the release workflow and offered by the Releases page's macOS download; the self-update keeps the zip, and a Flint run from the mounted image or translocated says to move it to Applications first. **The README's Downloads table**, macOS first, rewritten by `scripts/release.sh` with each release's file links. Verified: `cfire test` of the reopen rule over the fake keychain, of the update's install place and of `vault lock` with a refusing keychain; vitest of the unlock screen; gui-e2e's lock steps; `hdiutil verify`, `codesign`, `spctl` and `stapler` on a signed, notarized dmg, mounted and its link checked; `release-test.sh`'s README case; docs (vaults, security model, install, updates, the CLI reference, the release guide), the agent guide and the CLI demo if `vault lock`'s output changes; the release per rule 10; the real Touch ID after ⌘L and the dmg in Finder are the owner's |
| 83 | **Checks measured, domain once, the Linux release in parallel** (D-161) | **The baseline:** `scripts/check-times.sh` times every `cfire test` suite and every e2e run, cold (a fresh cache) and warm, and writes `docs/check-times.md` (system, cfire version, commit, seconds per suite and run, own tests against `[auto]` ones); run once cold and warm on the Mac, Docker on OrbStack, Zorin (detached with `setsid nohup`, polled) and the Windows VM. **Domain once:** what cfire `v0.12.7` allows (a library in `build.cf` the suites link, one `cfire test` over several packages sharing objects, whether the per-suite prefix is needed), adopted if it works with every suite still per package and every test kept; else a CF entry with these numbers, a repro and what it would save. **The release:** the workflow's `linux` job split into `linux-deb` and `linux-rpm` (each `scripts/package.sh linux <format>`, `package-test.sh` of its own package, its own artifact, retried alone), `draft` waiting on the four; each keeping its build between runs: the image through buildx's GitHub Actions cache, cfire's caches in a folder `scripts/package.sh` takes from `FLINT_PACKAGE_CACHE` (a named volume by default, as today) under `actions/cache` keyed on cfire's version and the format; a `packages_only` input that builds and tests the packages and skips `draft` and `publish`. If cfire's cache does not survive a fresh checkout (its files' times), a CF entry with a repro. Verified: `docs/check-times.md` holding the four systems; `scripts/test.sh` green on the Mac and in Docker; `packages_only` run twice on `v0.39.0`, cold then warm, both jobs' times in `docs/check-times.md`; the release guide (site) and the build-from-source page if `FLINT_PACKAGE_CACHE` is worth naming there |
| 84 | **Suites in parallel and caches kept** (D-161) | `scripts/test.sh -j N` (default: the cores, less one), the suites that time sockets or deadlines (the vault server's, the socket's, any the baseline shows) kept serial, its summary unchanged (passes, failures, every suite that did not build); the repeated `[auto]` json round-trips run once per struct, by a cfire setting if one exists, else a CF entry with the counts; Zorin and the Windows VM building in one fixed folder per branch instead of a fresh one per run (`linux-check.sh`, `windows/remote.sh`, the battery); Docker's volume kept. Rule 9 holds: a suite that fails only in parallel is understood and fixed or kept serial with a note, never rerun into a pass. Verified: `scripts/test.sh -j` green on the Mac and in Docker, each suite's result the same as serial; the time against the baseline in `docs/check-times.md` (the Mac, Docker, Zorin, the VM, warm) |
| 85 | **The checks a diff needs** (D-161) | **An inventory** in `docs/check-times.md` (or its own page under `docs/`): every suite and e2e run, what it covers, its own tests, its time, what overlaps; then a proposal of what to merge, split, drop or move to a lower layer, each with its reason, applied only with the owner's yes and no test lost without a written reason. **`scripts/checks-for-diff.sh [<base>]`** reads `git diff <base>...HEAD` and prints the checks to run, finer than rule 11's table: docs and `site/` only → the site build and its tests; a CLI command's text → the `clicmd` suite, cli-e2e and the site; `src/domain` → the suites and e2e runs that import what changed, and a build of every binary; keys, the vault format, the socket, the window, a migration, `build.cf` or cfire's version → the whole set on all three systems; a path it does not know → the whole set. The whole set also at each spec's close (`lean-spec`'s next-spec run) and before a cfire upgrade. Rule 11 in `CLAUDE.md` then points at the script (a rule change, brought to the owner before it lands). Verified: a `--self-test` (or a test script) over fixed diffs (a docs-only change, a CLI string, a domain function, a migration, an unknown path) printing the expected checks; the script run on milestones 77's and 79's real diffs, its choice compared with what was run |
| 86 | **cfire `v0.13.1`** (D-162) | The move from cfire `v0.12.7` to `v0.13.1` (or the `v0.13.x` out by then), reviewed in `../cfire-version-review/` as the moves before it: `pub` on every declaration another package uses (`cfire fix --only cfire/PRIVATE-SYMBOL`, the diff read, never a plain `cfire fix`), the new unused-symbol warnings answered or silenced with a reason, every CF entry re-run (`tools/cfire-repros/run.sh`) and its status line updated (CF-215's cross-suite reuse, CF-218, CF-219), the workarounds of milestone 83 kept or removed by what the repros show, the pin moved in every place it lives (`scripts/install-cfire.sh`, the Dockerfiles, the Windows setup, `CLAUDE.md`'s cfire rule). Verified: the whole set on the three systems (a cfire move is the whole set), then `scripts/check-times.sh` cold and warm on the Mac, Docker, Zorin and the VM against milestone 83's baseline, the numbers added to `docs/check-times.md` |
| 87 | **cfire `v0.13.3` and the workarounds it ends** (D-165) | The move from `v0.13.1` to `v0.13.3`, reviewed in `../cfire-version-review/`: the pin moved in every place it lives (`scripts/install-cfire.sh`, the Dockerfiles, the Windows setup, `CLAUDE.md`'s cfire rule, the build-from-source page); the stricter `pub` check answered and CF-224's redundant `pub` dropped; `scripts/package.sh`'s workarounds for CF-218, CF-219 and CF-220 removed; the Windows `--no-shard` shim removed if Flint links without it (CF-207); then a sweep of every `CFIRE-UPSTREAM` tag whose entry is a cfire bug or missing API (not a `declined`, `not adopted` or `deferred` one): a minimal repro in `tools/cfire-repros/` per entry, run on `v0.13.3`, and what passes rewritten in pure cfire with its entry `resolved ✓`, the rest given an **At `v0.13.3`** [ran] line; code under the owner-review principles 4, 5, 15 and 17 is touched only with the owner's yes. Verified: the whole set on the three systems (a cfire move is the whole set), then `scripts/check-times.sh` cold and warm on the Mac, Docker, Zorin and the VM against milestone 86's numbers (noting that `--no-cache` keeps the binary since `v0.13.3`), two `scripts/package.sh linux` runs in a row compiling nothing the second time, and `scripts/linux/selfupdate-test.sh` |
| 88 | **The native shims cfire `v0.13.3` can replace** | A repro in `tools/cfire-repros/cf-099/` of what Flint needs of `core:fs` (`stat` on files, folders and links, `create_new`'s mode and refusal, the error codes, `open` on a folder, `remove` and links), run on macOS, Docker Linux and the Windows VM; then CF-099's sites in pure cfire where it passes (`adapters/process/local_fs.cf` and `drop_stage.cf`, `adapters/vault`'s `rekey.cf` and `activity.cf`, the server store's lock as an exclusive file), keeping Windows' semantics; CF-024's sites `core:os` covers (`os.stderr()`, `os.stdin()`); with the owner's yes, CF-124 (`Crypto.wipe` takes `mut`, Principle 4) and CF-158/187 in `adapters/process/update.cf` (Principles 15 and 17); a stdlib check of CF-136, 171, 175, 180, 190 and 194. Each entry gains an **At `v0.13.3`** [ran] line, what core:fs still lacks (chmod, a folder's mode and fsync, a non-recursive remove, `ENOTDIR`) named in CF-099. Verified: each site's tests, `scripts/checks-for-diff.sh` against `main` and what it prints |
| 89 | **cli-e2e and sync-e2e in named sections** (D-163, D-167) | Each of `scripts/cli-e2e.sh`'s and `scripts/sync-e2e.sh`'s `==` blocks a named section, chosen with `FLINT_CLI_E2E_ONLY` / `FLINT_SYNC_E2E_ONLY` (comma-separated; `__list__` names them), each able to run alone (its own vault and hosts, or the sections it declares it needs run first), the leak checks in every choice, each section's seconds in the run's output; `checks-for-diff.mjs` maps a command's own file (`clicmd/ssh_commands.cf`, `files_commands.cf`, `tunnel_commands.cf`, `tokens.cf`, `agent_guide.cf`, `cli/update_apply.cf`) and the app's code to its sections, through `linux-check.sh` and the VM too; `drivers/cli`'s copy of `is_absolute_path` replaced by `domain.apply_paths_absolute`, its test moved to `domain`, the suite gone. Verified: every section alone and all together with today's check count (cli 527, sync on the Mac), `--self-test` cases for the mapping, the per-section times in `docs/check-times.md` |

## Open questions

Settled with the owner on 2026-11-26 (D-149): ⌘D and ⇧⌘D open an empty pane with the
current host preselected; workspaces live in the vault; broadcast stays inside one tab and
never turns on by itself; restored tabs connect on their own, with a setting to turn it off;
what does not take the keys is dimmed (D-150).
Open, to settle at each milestone's plan:

- **An RDP host chosen in an empty pane** (72): left out of the picker, or listed as opening
  in a tab of its own (the empty pane then stays).
- **How a key is handed to another terminal** (73): the keydown re-dispatched to each
  terminal, or an xterm.js API; a test with Kitty mode on one pane decides.
- **Where workspaces sit in the side rail** (74): the design brief left room above Keys; the
  design run decides how many show and how the rest are reached.
- **A restored tab whose vault is not the one unlocked** (75): restore runs per vault, at
  that vault's first unlock after a start; whether opening a second vault later also
  restores its tabs.
- **What `ServerLimits` cannot hold** (78): today's loop has a whole-request deadline (60 s),
  a 64 KB header cap and a 30 s write timeout; if `body_timeout_ms` is a per-read idle
  timeout or there is no header cap, the plan decides from Part A between a check in the
  handler that keeps the behaviour and a new CF entry.
