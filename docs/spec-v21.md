# Flint — v21 Technical Specification: The vault holder on its own, and files in RDP

**Scope of this document:** version 21 only. The versions it builds on are archived in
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
[`spec-v17.md`](./spec-v17.md) (The app in English and Spanish),
[`spec-v18.md`](./spec-v18.md) (Tunnels and the remote vault, in daily use),
[`spec-v19.md`](./spec-v19.md) (Many hosts in one tab) and
[`spec-v20.md`](./spec-v20.md) (Daily use polish); everything beyond v21 lives in
[`ROADMAP.md`](../ROADMAP.md). This file is static: a decision that changes goes into
[`decisions.md`](./decisions.md), which supersedes the line here.

## Problem

v20 shipped (milestones 90 and 92-99, D-181; its whole set passed on 2026-12-07 with two
fixes found by it). Two needs come next (owner, 2026-12-07, D-195):

- **The vault holder lives inside the GUI.** The app is a front plus the holder: the key
  in memory, the socket and its gate and grants, auto-lock, sync and the phone's relay
  loop. The logic below it is in `application/`, but its orchestration (about 2,000 lines
  in `drivers/gui/serve.cf`, `phone.cf`, `access.cf`, `sync.cf`, `remote.cf`) calls the
  window's `app.emit` directly. So the holder cannot run without a window. *Flint on a
  headless Linux* (ROADMAP §3: `codebox`, an agent's `exec` approved on the phone or in
  another terminal) starts by moving that orchestration out, and the move pays even if
  nothing else follows: the holder can be tested without the GUI, and later work (the
  phone's desktop side among it) is written on the new layout.
- **Files cannot cross an RDP session.** The RDP clipboard is text only (milestone 31,
  D-074). A file copied in Finder, Explorer or Nautilus cannot be pasted on the remote, and
  nothing on the remote comes back but text. The owner uses RDP every day.

Two smaller ones were added on 2026-12-07, after milestone 100 (owner, D-197), from daily
use: a changed RDP certificate can only be cleared by finding its row in Settings → Known
hosts, a long list with no filter (SSH's card replaces a changed key in place, D-025); and
a link printed in the terminal cannot be opened from it (ROADMAP §6, settled 2026-12-04).

## Scope

**In scope (v21), five milestones sized for one session each:**
- **The vault holder out of the GUI** (100): the holder's orchestration moved from
  `drivers/gui` to `application/` behind a port that notifies the front; no visible
  change; the app stays the one holder.
- **Files onto the remote desktop** (101): a short spike, then files and folders copied
  on this machine pasted on the remote over cliprdr, on macOS, Linux and Windows.
- **A folder shared with the remote, and *Save copied files…*** (102): a redirected
  folder (`\\tsclient\Flint`) both ways, and the RDP toolbar's action that downloads what
  the remote copied to a folder chosen here.
- **A changed RDP certificate replaced from its card, and a filter in Known hosts** (103):
  SSH's flow (D-025) for RDP, and Known hosts searchable and opened on the address.
- **Open a link from the terminal** (104): ⌘-click on macOS, Ctrl+click elsewhere, any
  http(s) link, in this machine's browser.
- Docs site, the landing and the CLI demo follow every user-visible change (CLAUDE.md rules
  5 and 6). One release at the spec's close (rule 10).

**Every system:** each milestone runs the quick tier (`scripts/checks-for-diff.sh`); the
whole set at the close.

**Out of scope (v21), tracked in the roadmap:** the rest of the headless path (`flint
serve` with no front, approvals from another terminal, the phone paired on `serve`, the
CLI-only package, a TUI: a spec of its own after this one); the phone's desktop side (left
out while the mobile work waits, D-195); *Connect once* for a changed key or certificate
(trust without recording, rejected in D-025); virtual files on the local clipboard (remote →
this machine through the OS clipboard); desktop ids on Linux and the core's messages by
area (still in *Next specs*); signing and an installer on Windows (waits on SignPath);
what a phone may approve, chosen per kind (§11).

## Stack

v20's. No new dependency: cliprdr and the drive channel are FreeRDP 3's.

| Layer | Choice | Why | Rejected |
|---|---|---|---|
| Language | **cfire** (→ C++23), pinned to `v0.13.3` (D-165) | Dogfood the friend's language and feed back real gaps. Native speed, a single binary | Go + Wails (Tether's stack, known-good), Rust + Tauri |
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

Hexagonal, as in v20. v21 moves code between layers (100) and widens the RDP adapter's
clipboard and channels (101, 102); no vault format, socket, CLI or server API change.

- **The holder in `application/`** (100). What `drivers/gui/serve.cf`, `phone.cf`,
  `access.cf`, `sync.cf` and `remote.cf` orchestrate (the socket's serve loop, the gate's
  approvals and grants, auto-lock, sync and the remote vault, the phone's relay loop)
  moves to `application/` as a holder the driver starts and stops. Everything it tells
  the window goes through one new port (`ports.HolderEvents`, its name settled at the
  plan): the GUI's adapter turns each call into today's `app.emit` event, with the same
  names and payloads, so the page does not change. The window's own work (RPC handlers,
  dialogs, the tray) stays in `drivers/gui`. A fake of the port lets `cfire test` drive
  the holder with no window.
- **Files onto the remote** (101, RDP adapter). cliprdr's file list (`FileGroupDescriptorW`:
  relative paths, folders as entries) is offered when this machine's clipboard holds
  files, and the contents the server asks for are served in ranges from disk. The file
  list is read natively: `NSPasteboard` on macOS, `CF_HDROP` on Windows, `text/uri-list`
  through Flint's GTK clipboard shim on Linux (the webview's paste event carries no files
  there). The spike settles how much winpr's clipboard helpers already do, and whether
  Flint's RDP test server can serve and check file lists, so gui-e2e covers it.
- **The shared folder and *Save copied files…*** (102, RDP adapter and page). FreeRDP's
  drive channel (`rdpdr`, already loaded with no device for audio, D-133) redirects one
  local folder as `\\tsclient\Flint`. *Save copied files…* in the RDP toolbar reads the
  remote's file list from cliprdr and downloads it to a folder chosen here, outside the OS
  clipboard.

Contracts (v20's, plus):
- **The holder never reaches the window but through its port**: no `app.emit`, webui or
  page type in `application/`.
- **A file crosses to the remote only when the person pastes it or puts it in the shared
  folder**, and only the files named in the list the server asked for.

## Principles

Checkable rules. Every milestone is checked against them before it is closed. Rules marked
**(owner review)** stop `lean-build` for the owner whenever a diff touches them. v20's
unchanged: v19's, with the app's joined at milestone 97 (4, 12 and 13 extended, 23-29
added; D-185). Milestone 100 brings the holder's orchestration in line with Principle 2.

1. The domain and application layers import no adapter and no I/O module (`ext:webui`,
   `ext:db/sqlite`, sockets, HTTP, keychain, files).
2. No business logic in drivers: a GUI binding, socket handler, HTTP handler or CLI command
   body only parses input, calls one use case and formats output.
3. Native C++ appears only inside `adapters/`, and each block carries
   `// CFIRE-UPSTREAM: CF-NNN` with a matching entry in `docs/cfire-upstream.md`.
4. **(owner review)** No hand-rolled cryptography. Key derivation, AEAD, hashing of tokens,
   signatures and random secrets go through libsodium only. **One exception (DM-005,
   D-185):** the desktop verifies a phone's P-256 signature with OpenSSL
   (`adapters/p256`), and the phone signs in the Secure Enclave; nothing else.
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
    **A paired phone (DM-010, D-185):** an Allow signed with Face ID on a phone that has
    *Approve from this phone* on (per machine, off by default) stands for the presence
    check, once the desktop has verified the signature against what it asked; a root
    period from the phone keeps every rule above.
13. **(owner review)** The sync server never receives a key, a master password or anything
    decrypted: its API carries only the encrypted vault file, a version, the vault id, the
    bearer token and an optional label the person chose, which the server keeps in clear
    and never logs (D-103). It never logs a blob or a token, compares the token in constant
    time through libsodium, refuses to start with a weak one, and caps request size and
    rate. **The relay (DM-008, D-185)** adds only sealed envelopes, machine, device and
    pairing ids, each device token's hash and times: machine and device records on disk,
    queues in memory only, capped and dropped after 30 minutes; never a token or an
    envelope's body in a log.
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

**The iOS app** (`src/drivers/mobile/`, adopted at milestone 97, D-184, D-185): its spec
3's Principles 1-3 and 6-8, 4 reworded, 5 dropped as a spike's rule.

23. **(owner review)** The phone never holds the master password, the vault key or anything
    decrypted from a vault, read as *nothing secret* (DM-009): a request's metadata (caller,
    command, host alias, jump host, user, root, times, outcomes) reaches it sealed and held
    in memory; never a password, a key, the vault or a command's output.
24. **(owner review)** The phone's signing key's private part never leaves the phone: never
    exported, logged, sent or shown, and every use needs Face ID.
25. **(owner review)** What the phone signs binds the request id, a hash of the command, the
    host, root or not, the duration, an expiry and a nonce, in one canonical encoding
    defined once and covered by tests.
26. No Apple ID, team id, certificate name, device UDID, private key or app provisioning
    profile in code, docs or commits: the app's signing details live outside the repo
    (DM-004). The desktop's Developer ID profile, `packaging/macos/flint.provisionprofile`
    (D-171), is the one exception: embedded in every released `Flint.app`, it is public
    by construction.
27. The app's page reuses the design's tokens, fonts and icons from `docs/mobile/design/`,
    never a redrawn or second copy, and follows its rules: grant durations, root's hold and
    minutes only, *until locked* with no countdown, notifications with no content.
28. The app connects only to the relay of the server a pairing named, and loads nothing
    else from the network: fonts, icons and the page are in the bundle (DM-035).
29. iOS-only code lives in `_ios.cf` files or in the app's own project
    (`src/drivers/mobile/build.cf`): the desktop's `cfire build`, `cfire test` and
    `scripts/test.sh` neither change nor link anything for iOS (DM-015).

## Milestones

Each milestone is built **whole** with `lean-build` and verified by the agent, sized to fit
one session; each commits per area so a cut session resumes from `git log`. Owner checks
happen only where a human is required (see `CLAUDE.md`). Progress is recorded in
`docs/build-log.md`, not here. Numbering continues from v20. **Order: 100, then 103, 104,
101, 102** (owner, D-197): the two small ones first. 101 and 102 need designs only
for what the plan finds missing (the toolbar's action, the shared folder's setting); a
Claude Design run is asked for then.

| # | Milestone | Delivers |
|---|---|---|
| 100 | **The vault holder out of the GUI** | The holder's orchestration (`drivers/gui/serve.cf`, `phone.cf`, `access.cf`, `sync.cf`, `remote.cf`) moved to `application/` behind one port that notifies the front; the GUI's adapter emits today's events with the same names and payloads; the window's RPC handlers, dialogs and tray stay in `drivers/gui`; no visible change, no socket or vault change. Verified: `cfire test` of the holder over a fake of the port (an approval asked and answered, a grant expiring, auto-lock, a sync tick, a phone's request); the GUI builds with nothing of the holder left in `drivers/gui` but its start and stop; the whole e2e set the quick tier asks for (serve-e2e, sync-e2e, gui-e2e `phone` and `vault`); `application/` imports no webui or GUI package; docs: the architecture page of the site if it names the files |
| 103 | **A changed RDP certificate replaced from its card, and a filter in Known hosts** | The RDP card of a changed certificate gains SSH's flow (D-025): **Replace certificate and connect**, enabled only once the host's alias is typed, forgets the old certificate and connects again, which asks to verify the new one as a first contact; *Close tab* keeps the focus, no ↵ action; the core still refuses a changed certificate (no silent trust, no *Connect once*). Settings → Known hosts gains a filter above the table (address, host, key or fingerprint, as typed); *Open Known hosts…* on the SSH and the RDP cards opens it filtered to that address. Verified: gui-e2e `rdp` (a changed certificate from the test server: the button disabled until the alias, then the first-contact card, then connected) and the SSH card's run unchanged; a Known hosts filter case (by address, by host, nothing found); `cfire test` if the core gains anything; docs (the RDP guide's certificate section, Known hosts) |
| 104 | **Open a link from the terminal** | ⌘-click (macOS) or Ctrl+click (Windows, Linux) on a link in a terminal pane opens it in this machine's browser: OSC 8 links (Claude Code's) through xterm's `linkHandler`, plain URLs through `@xterm/addon-web-links`; http(s) only; a plain click stays a selection; the link shows its URL on hover. The backend gains an open for any http(s) URL beside `open_url`'s own pages (`domain.url_open_allowed`), refusing every other scheme (as settled on 2026-12-04, ROADMAP §6). Verified: `cfire test` of the URL check (http, https, `localhost:port`, an IP; `file:`, `javascript:` and others refused); gui-e2e prints an OSC 8 link and a plain URL and ⌘/Ctrl-clicks each (the e2e's `would open`), a plain click opens nothing; docs (the terminal page, the shortcuts list) |
| 101 | **Files onto the remote desktop** | **A short spike first:** winpr's clipboard helpers, what the shim must write, whether Flint's RDP test server serves and checks file lists, a folder of thousands of entries and a file of several GB. **Then:** files and folders copied in Finder, Explorer or Nautilus pasted on the remote over cliprdr, the contents served in ranges from disk; read natively on each system (`NSPasteboard`, `CF_HDROP`, `text/uri-list` through the GTK shim); text paste unchanged. Verified: `cfire test` of the file list's encoding (paths, folders, sizes, names in Unicode) and of the range reads; gui-e2e `rdp` against the test server where the spike allows it (a file and a folder offered, their contents asked for and matched); on Windows (the VM and the owner's real session) and on `zorinos-rdp` where GNOME Remote Desktop supports it; docs (the RDP guide) |
| 102 | **A folder shared with the remote, and *Save copied files…*** | A redirected folder through FreeRDP's drive channel (`\\tsclient\Flint` on Windows), its local folder chosen per host or in Settings (settled at the plan), off unless chosen; *Save copied files…* in the RDP toolbar downloads what the remote copied (cliprdr's file list) to a folder chosen here, with the transfer queue's progress where it fits. Verified: `cfire test` of the drive's path checks (nothing outside the chosen folder, no `..`); gui-e2e `rdp` where the test server allows it; on Windows, a file both ways through `\\tsclient\Flint` and a folder saved with *Save copied files…*; docs (the RDP guide, the security model's line on the shared folder) |

## Open questions

Settled with the owner on 2026-12-07 (D-195): v21 is the holder move and files in RDP;
the phone's desktop side stays out while the mobile work waits.
Open, to settle at each milestone's plan:

- **The holder's port** (100): one port for every event, or one per area (access, sync,
  phone); and whether the tray's state goes through it too.
- **What the RDP test server can check** (101): file lists and range reads in gui-e2e, or
  only `cfire test` of the encoding and a hand check on Windows.
- **GNOME Remote Desktop's file support** (101): checked on `zorinos-rdp`; out of scope
  there if it has none.
- **What the filter matches** (103): the table's columns only, or the fingerprint too;
  and whether a filter from a card can be cleared to the whole list in one step.
- **The hover** (104): xterm's own tooltip or the app's, and whether a link under a
  broadcast or a split pane behaves the same.
- **Where the shared folder is chosen** (102): per host (the host editor's RDP section),
  one folder in Settings, or both; and whether it may be written by the remote or read
  only.
