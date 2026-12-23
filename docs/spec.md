# Flint — v23 Technical Specification: The desktop, polished

**Scope of this document:** version 23 only. The versions it builds on are archived in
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
[`spec-v19.md`](./spec-v19.md) (Many hosts in one tab),
[`spec-v20.md`](./spec-v20.md) (Daily use polish),
[`spec-v21.md`](./spec-v21.md) (The vault holder on its own, and files in RDP) and
[`spec-v22.md`](./spec-v22.md) (The phone, beyond approving); everything beyond v23 lives
in [`ROADMAP.md`](../ROADMAP.md). This file is static: a decision that changes goes into
[`decisions.md`](./decisions.md), which supersedes the line here.

## Problem

v22 shipped as `v0.46.0` on 2026-12-11. The last four specs went to the holder, RDP and the
phone; the desktop's own page has gathered small faults that show every day, most of them
on Windows and Linux and in Spanish (owner, 2026-12-11, D-210):

- **Chords are long off the Mac, and they break layouts.** Almost every app chord there is
  `Ctrl+Shift+<key>`, some `Ctrl+Alt+Shift+<key>`, written in full on every chip (the tab
  bar, cards, hints, the palette, Settings → Shortcuts). With Spanish labels they no
  longer fit: on the lost-connection card (11c, milestone 92) *Reconectar ahora
  Ctrl+Shift+R* runs past the card's right edge; the empty page's hints (13b, milestone 93)
  break *ir al host* and *cambiar de bóveda* onto two lines beside their chips. The Mac's
  `⌘`/`⇧⌘` are short and known; Windows and Linux repeat one prefix, as tmux's `Ctrl+B`.
- **Settings takes the whole window.** Its column is capped at 860 px, so a wide monitor
  shows it narrow beside empty space; nothing shows what was behind (a tab reconnecting, a
  transfer), and Esc does nothing: only a click on another rail item leaves it (ROADMAP §6,
  owner, 2026-12-10).
- **The light theme and the accents** were never polished past the base design (§6,
  `next` since v2).
- **Small faults in the window:** only the active tab shows a ✕, so another tab is
  closed only by first opening it or by a middle click nobody discovers; ⌘K over an open
  drawer opens the palette under it, out of sight, and still runs what is typed; a drag
  over panel heads, breadcrumbs and the transfer queue's header paints half the window in
  the selection colour; a row's native tooltip can outlive its pane.

## Scope

**In scope (v23), three milestones sized for one session each, in this order (owner,
D-210):**
- **Small faults in the window** (109): a ✕ on inactive tabs on hover, the palette over
  drawers, text selection where nobody copies, the tooltip that stays. No design.
- **Short chords and layouts that hold** (110): on Windows and Linux one compact *base
  key* chip in place of `Ctrl+Shift`, the full chord on hover, its meaning in Settings →
  Shortcuts; the Mac unchanged; every screen with a chord swept in both languages and both
  notations, the two faults above among them, and a gui-e2e check that fails on overflow.
  **Pending design.**
- **Settings as a floating panel, and the light theme polished** (111): a centred panel
  over a dimmed view of what was open, closed with Esc or a click outside; the light
  theme's contrast and surfaces and more accents. **Pending design**, in the same Claude
  Design run as 110.
- Docs site, the landing and the CLI demo follow every user-visible change (CLAUDE.md rules
  5 and 6). One release at the spec's close (rule 10).

**Every system:** each milestone runs the quick tier (`scripts/checks-for-diff.sh`); the
whole set at the close. 110 is about Windows and Linux first: its screens are checked in
both notations on the Mac (vitest over `chordLabel`, and the page's notation forced for a
test, which the plan adds: today `os` comes only from the core), then on the VM and Zorin
at the whole set.

**Out of scope (v23), tracked in the roadmap:** shortcuts the person can change (§6,
`idea`), and with them a base key the person picks; macOS one title bar and the side panel
pinned or floating (§6, `next`: each needs design of its own); the tray relabelled live
(waits on cfire); *Signing on macOS, the rest* (desktop ids on Linux, the core's messages by
area), moved to *Later* (D-210); signing and an installer on Windows (waits on SignPath);
the phone's APNs and the rest of §11.

## Stack

v22's. No new dependency: v23 is the page's components, styles and catalogs.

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

Hexagonal, as in v22. v23 changes the page (`ui/`) only: no RPC, event, socket, vault,
CLI or server change is expected; one that a plan finds needed is named there.

- **One place writes a chord** (110). `ui/src/lib/keymap.ts`'s `chordLabel` and
  `modLabel`, drawn by `ui/src/ui/Kbd.tsx`, already produce every chord the page shows.
  They gain a structured form (the base, the extra modifier, the key) beside today's
  string; `Kbd` draws the base as one chip on Windows and Linux and gives the full chord
  as its tooltip and accessible name. A chord written outside them (an `aria-label`, a
  catalog string with `{chordLabel}`, a hint) is moved onto them, so nothing still spells
  `Ctrl+Shift` by hand; the Mac's notation does not change. Chords that do not use the
  base (`Ctrl+Alt+Enter`, `Shift+<key>`, the terminal's own copy and paste) stay written
  in full.
- **Settings as a layer** (111). Settings leaves the rail's pages and opens over the
  current view as a modal layer (the existing `Modal` layers and `useTrapFocus`'s stack),
  so what was open keeps running and drawing behind the scrim. Opening a section from
  elsewhere (an approval's *Settings → Access*, a toast's link, the palette) opens the
  panel on that section. Esc closes the innermost dialog first (pairing, change password,
  the RDP certificate), then the panel; the focus returns where it was.
- **Which layer takes a key** (109): the palette and every app chord ask the focus-trap
  stack first, so a chord never acts on a layer the person cannot see.
- **Themes are tokens** (111): `ui/src/styles/tokens.css`'s light block and the
  `data-accent` sets; new accents are sets there and swatches in Settings → Appearance,
  never a colour written in a component.

Contracts (v22's, plus):
- **A chord is shown only through `keymap.ts`**: no component or catalog string writes a
  modifier name itself.
- **A layer the person cannot see takes no key.**

## Principles

Checkable rules. Every milestone is checked against them before it is closed. Rules marked
**(owner review)** stop `lean-build` for the owner whenever a diff touches them. v22's
unchanged: v19's, with the app's joined at milestone 97 (4, 12 and 13 extended, 23-29
added; D-185). v23 is the desktop page's look and layout: no milestone is expected to
touch an (owner review) rule; a plan that finds it does stops for the owner as always.
Principle 21 holds every new label (the base key's line, the tooltips) to the catalogs.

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
happen only where a human is required (see `CLAUDE.md`): here, the look of the new screens
on Windows and in both themes (the owner's eyes). Progress is recorded in
`docs/build-log.md`, not here. Numbering continues from v22. **Order: 112, 109, 113, 114,
110, 111** (owner, D-210, D-211, D-215, D-218): 112, the move to cfire `v0.14.1`, goes first, before any
of the spec's own work; 109 needs no design and goes while the Claude Design run for 110 and
111 is out; 113, the move to cfire `v0.15.5`, goes next, before 110 and 111;
114, cfire's list brought up to date, needs no design either and follows it.

**Pending design** marks a milestone whose screens are not all in `docs/design/screens/`
yet: `lean-build` does not start it until the Claude Design run lands them there (with
their rows in `docs/design/README.md`), and its plan names each new screen it builds.

| # | Milestone | Delivers |
|---|---|---|
| 112 | **cfire `v0.14.1`** (D-211) | The move from `v0.13.3` to `v0.14.1`, reviewed in `../cfire-version-review/` (its 2026-12-11 section) as the moves before it, for the desktop, the CLI, the servers and the iOS app (one tree). **The renames:** `.len()` to `.length()` (`i64`) with `cfire fix --only cfire/RETIRED-API` (about 2,400 sites), its diff read; `map[K]V` to `collections.Map[K, V]`; the type errors the signed lengths bring (`i64` against `usize`, a `u8` against a character, narrowing) fixed by hand, about 600, never silenced wholesale; never a plain `cfire fix`. **The `str` audit:** `str.length()` and `str` indexing and slicing count code points since `v0.13.6`, so every use of them in code that means bytes (wire protocols, the terminal's streams, framing and sizes against the relay's and the socket's limits, offsets from `find`, base64 and hex, anything fed to libsodium or OpenSSL) is read and moved to `.bytes()` or kept with a reason, each kind of site given a test with non-ASCII text (Spanish names, emoji); code under the owner-review principles 4, 5, 13, 15, 23, 24 and 25 is touched only with the owner's yes. **The rest:** every CF entry rerun (`tools/cfire-repros/run.sh`) and its status line updated (CF-227 is fixed: GUI units build with the PCH again, no workaround to remove); a new backend error from `v0.14.0`'s typed HIR codegen gets its entry and repro at once (rule 4); the `PREFER-ENUM` warnings left (no constant becomes an enum in this move); the pin moved in every place it lives (`scripts/install-cfire.sh`, the Dockerfiles, the Windows setup, `CLAUDE.md` and `.claude/rules/cfire.md`, the build-from-source page). Verified: the whole set on the three systems (a cfire move is the whole set), the iOS line whole (`sim.sh` and its checks, `flow.sh` en/es) and a short iPhone pass, then `scripts/check-times.sh` cold and warm on the Mac against milestone 87's numbers |
| 109 | **Small faults in the window** | **Tabs:** an inactive tab shows a ✕ in place of its chord while hovered (the active one keeps its ✕), with the active one's tooltip and accessible name; the middle click that already closes any tab stays. **The palette over drawers:** ⌘K (Ctrl+Shift+K) with a drawer or modal open either opens the palette above every layer or does nothing (chosen at the plan), and never runs what is typed out of sight; checked over the Keys, credentials and Edit key drawers, the stacked credential drawer and the host editor. **Selection:** panel heads, item counts and the transfer queue's header take no drag selection; breadcrumb paths and error messages stay selectable. **Tooltips:** a row's name tooltip does not outlive its pane (no `title` where the name is not cut, or the app's own tooltip; chosen at the plan). Verified: vitest (the hover ✕, the palette's layer rule); gui-e2e `terminal` or `vault` (hover an inactive tab: its ✕ closes it and not the active one; ⌘K over the Add SSH key drawer, then `light` + ↵ changes nothing out of sight); `ui` tsc; `i18n-missing.sh`; docs (the desktop app's tabs, the shortcuts page if the palette's rule shows there) |
| 113 | **cfire `v0.15.5`** (D-215, D-216) | The move from `v0.14.1` to `v0.15.5` (`v0.15.1` slowed `cfire check` and `cfire fix` about tenfold on Flint; `v0.15.2` fixed it; `v0.15.5` fixes CF-257, a `str()` of a slice that was no copy, D-216), reviewed first in `../cfire-version-review/` (a section of its own, as 112's) for the desktop, the CLI, the servers and the iOS app (one tree). **Inline `cpp { ... }` is gone** (`cfire/SYNTAX` since `v0.15.0`): each of the 372 blocks in 64 files, all under `src/adapters/`, is lifted into a small `inline` free function in its adapter's `native/flint_*.hpp` (a new `adapters/crypto/native/flint_sodium.hpp` for `sodium.cf` and `kx.cf`; a one-line helper in `flint_gui.hpp` for `uievents`' hidden window, CF-251) and called from `.cf` through its `import cpp`, a `[]byte` or `str` passed whole (no `.data()`), results returned or through a small out-struct or a `mut` scalar, never a `.cf` local written from C++; the opaque handles (`cpp.flint_db::Db`, `cpp.flint_ssh::SshSession`, `shared[cpp.std::mutex]`) stay as they are; the header-only shims and the per-OS pkg-config files unchanged. Adapter by adapter, each `cfire test`ed as it is done, in the order that builds the small binaries first: `crypto`, `serverfs`, `rootupdate` (the vault server and the root helper), then the CLI's, then the GUI's, then the phone's. **`.join()` is retired:** `str.join(items, sep)` by `cfire fix --only cfire/RETIRED-API`, one package path per run (about 61 sites), its diff read; never a plain `cfire fix`. **No new linking:** `build.cf` keeps every native library inside its own `build.Executable`, no top-level `build.CC`; `flint-vault-server` and `flint-update-root` link libsodium alone (D-092, D-124; Principle 17), checked with `otool -L` and `ldd`. Code under the owner-review principles is moved, not changed: a lifted block keeps its logic line for line, and any block that cannot be lifted as it is goes to the owner at the plan. **The rest:** every CF entry rerun (`tools/cfire-repros/run.sh`, on the three systems) and a *Status at cfire `v0.15.5`* section in `docs/cfire-upstream.md` (CF-196, CF-233, CF-236, CF-248 to 251 checked); a new gap gets its entry and repro at once (rule 4); the pin moved in every place it lives (`scripts/install-cfire.sh` with the release's SHA-256 sums, the Dockerfiles, the Windows setup and env, `CLAUDE.md` and `.claude/rules/cfire.md`, the build-from-source page). Not here: `import c`, `.c`/`.cpp`/`.mm` sources and a backend other than C++ (ROADMAP §5). Verified: the whole set on the three systems (a cfire move is the whole set), the iOS line whole (`sim.sh` and its checks, `flow.sh` en/es) and a short iPhone pass, then `scripts/check-times.sh` cold and warm on the Mac against milestone 112's numbers |
| 114 | **cfire's list, up to date** (D-218) | `docs/cfire-upstream.md` fit to hand to cfire's author, who sets it aside today because resolved things keep coming up in it: 272 entries, 162 not marked resolved, 123 of those with no repro. **Every entry not resolved is checked on the pinned cfire** and gets its status and an **At `v0.15.5`** line saying how (**[ran]**, **[compiled]** or **[read]**). First the ones the repros already contradict: open in the list and passing (CF-099, 124, 138, 142, 146, 208, 209; CF-230, 259 and 269 judged on Windows, Flat-C11 and Linux, where they fail), and resolved in the list with a repro that does not pass (CF-137, 141, 215, 220: come back, or an old repro). A new repro only for an entry worth sending. **Old entries:** one of little value that cfire has not taken is closed as staying so, with the shim it leaves; one still worth a fix is marked, and why. **The resolved ones leave the way,** into `docs/cfire-upstream-resolved.md`, IDs kept. **Flint's code follows:** a workaround whose entry is resolved goes, with its `CFIRE-UPSTREAM` tag, where it is small and covered by a test; a stale tag or comment is corrected; a large one, or one that would change code under an (owner review) principle, becomes a ROADMAP row. The shims for what cfire will not take (SSH, crypto, RDP, SQLCipher, the keychain) stay. **For the author:** `docs/cfire-upstream-brief.md`, short, only what is open today, most valuable first (CF-269, 268, 266 and 264, then the build times, CF-271 and CF-272), each with a repro that runs on the current release; the owner sends it. Not here: a cfire upgrade, the Mac app compiled once (ROADMAP §5). Verified: the repros on the three systems, and what `scripts/checks-for-diff.sh` asks for the workarounds removed |
| 110 | **Short chords and layouts that hold** · *pending design* | **Windows and Linux:** one *base key* chip (its look from the design) in place of `Ctrl+Shift` on every chord that uses it, so `Ctrl+Shift+P` reads as base + `P` and `Ctrl+Alt+Shift+O` as base + `Alt+O`; hovering any chord chip shows it in full; Settings → Shortcuts opens with a line saying what the base is (*base = Ctrl+Shift*); chords without the base stay in full; the Mac unchanged. **Every screen with a chord swept** in English and Spanish, in the Mac's and the others' notation, at 900 × 600 and wide: the tab bar, the lost-connection card's actions (11c: no button past the card), the empty page's hints (13b: a label stays on one line beside its chip, or the row wraps whole), the RDP and SSH cards, the palette's footer and rows, the split menu, Settings → Shortcuts; a button's label and chip never wrap apart. **A check that fails on overflow:** gui-e2e measures the cards and hints above in Spanish with the other notation forced (a child past its parent's edge, a label split from its chip). Verified: vitest of `chordLabel`'s forms on each OS (every action, the base and non-base chords); gui-e2e's overflow checks; `i18n-missing.sh` and the i18n guard (no modifier written in a catalog string); `ui` tsc; on the VM and Zorin at the whole set; docs (the shortcuts page and the desktop app's screenshots, which show Mac chords; the landing's demo if it shows a chord) |
| 111 | **Settings as a floating panel, and the light theme polished** · *pending design* | **The panel:** ⌘, (Ctrl+Shift+,), the Settings button or the palette open Settings as a centred panel of about 85–90 % of the window (its sidebar and sections as today) over a dimmed view of what was open, which keeps running; at small windows (900 × 600) it fills the window; Esc, a click outside or its close button return to what was open with the focus where it was; Esc in a nested dialog (pairing, change password, the RDP certificate) closes that one first; a link to a section from elsewhere (an approval's *Settings → Access*, a toast, the palette) opens the panel on it; not movable. **The light theme:** contrast and surfaces from the design across the shell, terminal chrome, cards, drawers and toasts; **more accents** in Settings → Appearance as token sets. Verified: gui-e2e `vault` (open with the chord and the button, Esc and a click outside close it, Esc inside the change-password dialog closes the dialog first, a section opened from an approval's link; a terminal tab behind it still connected); vitest (the panel's open and close state, the section link); the light theme's contrast checked over the tokens (WCAG AA for text on its surfaces, a small script or vitest over `tokens.css`); `npm run shots:gui` for the landing's screenshots if they show Settings or the light theme; docs (Settings in the desktop app's page, Appearance's accents) |

## Open questions

Settled with the owner on 2026-12-11 (D-210): v23 is the desktop's polish; three
milestones, the small faults first; one Claude Design run for 110 and 111; *Signing on
macOS, the rest* moves to *Later*. Open, to settle at each milestone's plan:

- **The palette over a drawer** (109): above every layer, or ⌘K ignored while a dialog
  holds the focus.
- **The lingering tooltip** (109): drop `title` where the name is not cut, or the app's
  own tooltip component.
- **The base key's look** (110): a glyph, Flint's mark or a compact `⌃⇧`, from the design;
  and whether the tab bar's `Ctrl+Shift+1…9` become base + digit or are hidden until hover.
- **Where the base is explained beyond Settings → Shortcuts** (110): the first run, the
  palette's footer, or nowhere else.
- **Settings as a page in the rail** (111): whether the rail keeps a Settings item at all
  once it is a panel, and what ⌘, does with the panel already open (closes it, or nothing).
- **How many accents** (111), and whether the light theme changes the terminal's own
  palettes or only the chrome.
