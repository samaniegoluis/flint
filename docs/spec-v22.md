# Flint — v22 Technical Specification: The phone, beyond approving

**Scope of this document:** version 22 only. The versions it builds on are archived in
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
[`spec-v20.md`](./spec-v20.md) (Daily use polish) and
[`spec-v21.md`](./spec-v21.md) (The vault holder on its own, and files in RDP); everything
beyond v22 lives in [`ROADMAP.md`](../ROADMAP.md). The app's own protocol is
[`mobile/protocol.md`](./mobile/protocol.md). This file is static: a decision that changes
goes into [`decisions.md`](./decisions.md), which supersedes the line here.

## Problem

v21 shipped as `v0.45.0` on 2026-12-08. The iOS app (adopted at milestone 97, on
TestFlight since 98) does one thing: it answers an approval with Face ID. Everything else
the design draws and the protocol defines (`protocol.md` §4, §8, §10) is missing, because
the desktop sends only half of `state`: its `pending` and `desk_waits`, with `grants` and
`recent` empty and only `wait` or `idle` as the machine's state; it reads no `stop`,
`log_query`, `live` or `unpair`. So, on the phone today (owner, 2026-12-09, D-203):

- **A grant given from the phone cannot be seen or stopped from it.** An *Allow for 4
  hours* lives on the desktop until it ends or someone opens Settings → Access there.
- **Home cannot tell a machine's state**: an agent working, one waiting, a locked vault
  (which reads as *Flint is closed*, since the relay loop closes with the vault) and Flint
  not running all look alike; a ticket that runs out while open just closes.
- **The log stays on the desk.** What an agent ran under a grant cannot be read away from
  it.
- **The phone has no settings of its own**: it cannot unpair a computer, show whether a
  machine alerts, or choose its language.
- **One bug from milestone 98:** two pairings of the same computer on one phone keep a
  request the person already answered on screen.

## Scope

**In scope (v22), four milestones sized for one session each, in this order (owner,
D-203):**
- **Active grants and Stop on the phone** (105): B6.1–B6.3 and the Stop of the result
  screens and home; the activity file's appended migration for the lines the phone shows;
  a second pairing of the same computer replaces the first. **Pending design** for its one
  line under the paste field.
- **Home and the machine's state** (106): working, waiting, idle, vault locked, Flint not
  running (B2.1, B2.2, B4.4, B8.1, and the idle, locked and not-running heroes the app
  already draws, accepted at mobile milestone 2); the desktop keeps the phone's book across
  a lock (D-204 (1)); the ticket that runs out while open (B4.3).
- **The log, read from the desktop when asked** (107): B5.1–B5.5, and the live view of a
  grant or an allowed request (B6.1's lines, B3.4's and B4.1c's). **Pending design.**
- **The phone's own settings** (108): B8.2–B8.4: unpair from the phone, each machine's
  alerts shown read-only, the app's language (English, Spanish or the system's); and on
  the desktop, Settings → Phone saying when the system's libcurl has no WebSockets.
  **Pending design.**
- Docs site, the landing and the CLI demo follow every user-visible change (CLAUDE.md rules
  5 and 6). One release at the spec's close (rule 10).

**Every system:** each milestone runs the quick tier (`scripts/checks-for-diff.sh`), the
app's checks among it (`sim.sh`, `flow.sh`, `i18n-check.mjs`, gui-e2e `phone`); the whole
set at the close. The iPhone gets a short final pass after the simulator's.

**Out of scope (v22), tracked in the roadmap:** push through APNs and with it the
content-free lock-screen notice, Live Activities and the Dynamic Island (B3.1, B7.1–B7.3);
the iPad layout; unlocking from the phone; forward secrecy for the relay; a local
notification with no APNs (D-204 (5)); *Request access to the beta* (waits for TestFlight's
public link); the phone choosing its own ntfy server and topic (D-204 (3)); what a phone may
approve, chosen per kind; scanning the pairing QR; *Give me more time*; *Signing on macOS,
the rest*, now v23 (desktop ids on Linux, the core's messages by area; D-203); signing and
an installer on Windows (waits on SignPath).

## Stack

v21's. No new dependency: the phone's side is the app's page and core, the desktop's the
holder's relay loop and the activity file.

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

Hexagonal, as in v21. v22 fills in what `protocol.md` already defines; it adds no relay
route, no server API and no vault format change. The one file format change is the
activity file's appended migration (105).

- **The desktop's side, in the holder** (`application/holder_phone.cf`, milestone 100's
  layout). The `state` it builds (`domain.desk_state`) gains `grants` (each `Grant` of
  §4: `caller`, `created`, `expires`, `hosts`, `root`, `approved`, `ran`), `recent` (the
  newest five lines), the machine's `state` as §8's table orders it (`wait`, `work`,
  `idle`, `lock`) and `lock_wait_since`. It is sent on every change while a phone is
  online (§8), not only when `pending` changes. The loop takes `stop` (105), `log_query`,
  `live` and `live_stop` (107) and `unpair` (108); each is only sealed (§3.3) and goes
  through one use case.
- **The phone's book across a lock** (106, D-204 (1)). Today the relay loop closes as
  the vault locks, because the pairing file's key lives in the activity file. The holder
  keeps the book it read at the last unlock in memory (each phone's `P`, `S`, device id
  and `seq`, the machine's `D`, never the vault key or anything from the vault), so the
  socket stays open while locked and `state` says `lock`, with `pending`, `grants` and
  `recent` empty as §4 says. Flint quitting sends a last `state` and closes. A Flint
  started and never unlocked has no book and stays `off` for the phone.
- **The activity file's new fields** (105, `protocol.md` §11): `jump`, `waited`,
  `grant_duration`, `request` and a `grant_stopped` entry, as one appended migration
  (Principles 5 and 10), filled from then on; an older line reads them as empty.
- **The log on demand** (107). `log_query` is answered by a `log_page` from the activity
  file (filters by day, host, caller and outcome; pages of at most 100 by `before`;
  `total`, `hosts`, `callers`); `live` sends the grant's or request's page, then a
  `line` per command that starts or ends under it until `live_stop`, the phone leaving or
  the grant ending. Nothing of a command's output is read or sent (Principle 23).
- **The phone's side** (`src/drivers/mobile/`). Each pairing keeps its machine's state
  apart (105); a new pairing whose payload names a machine already paired replaces the
  old pairing once the computer confirms (D-204 (2)). Home, the grant screens, the log
  and Settings are views of the page over `contract.js`'s calls, the fake first
  (`flow.sh`, `shots.sh`), then the core (`sim.sh`). The language setting is kept on the
  phone and read by the core in place of the device's tag (`domain.app_language`), for
  the page and the Face ID prompt (108).
- **Alerts, read-only on the phone** (108, D-204 (3)). The phone shows whether a machine
  alerts through ntfy and where to change it (Settings → Alerts on that computer), from a
  flag the desktop's `hello` or `state` carries; the phone sends no `alerts` and the
  desktop publishes nothing new (Principle 19 unchanged).
- **libcurl without WebSockets** (108). The desktop's relay socket on Linux and Windows is
  libcurl's (DM-045); a system libcurl built without WebSockets (Ubuntu 24.04's) cannot
  open it. The adapter reports it (`curl_version_info`'s protocols), and Settings → Phone
  says so in place of pairing.

Contracts (v21's, plus):
- **A message from the phone only narrows or reads**: an `answer` is the only one that
  gives anything (§4, Principle 12); `stop`, `log_query`, `live` and `unpair` never
  widen a grant, and each is refused from a device that is not paired with this vault.
- **The book kept across a lock holds no vault secret** (Principle 23 on the desktop's
  side): only the relay's keys and counters; a lock still wipes the vault key, and a
  locked machine answers nothing but `state` and `unpair`.

## Principles

Checkable rules. Every milestone is checked against them before it is closed. Rules marked
**(owner review)** stop `lean-build` for the owner whenever a diff touches them. v21's
unchanged: v19's, with the app's joined at milestone 97 (4, 12 and 13 extended, 23-29
added; D-185). Milestone 105 touches Principle 5 (the activity file's migration), and 106 keeps relay keys
in memory past a lock (D-204 (1)): both plans stop for the owner.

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
happen only where a human is required (see `CLAUDE.md`): here, the app on the owner's
iPhone after the simulator's checks, and the screens' look in the simulator (the owner's
eyes, memory *mobile checks in the simulator*). Progress is recorded in
`docs/build-log.md`, not here. Numbering continues from v21. **Order: 105, 106, 107, 108**
(owner, D-203).

**Pending design** marks a milestone whose screens are not all in `docs/mobile/design/`
yet: `lean-build` does not start it until the Claude Design run lands them there
(`docs/mobile/design/README.md`), and its plan names each new screen it builds.

| # | Milestone | Delivers |
|---|---|---|
| 105 | **Active grants and Stop on the phone** · *pending design (B1.1r only)* | **Desktop:** `state.grants` in full (§4's `Grant`, with `approved` and `ran`) and `state` sent on each grant's change; `stop` ends the grant as Settings → Access does, logs `grant_stopped` and sends a new `state`; a `stop` for a grant gone, or from a device not paired with this vault, changes nothing. The activity file's appended migration: `jump`, `waited`, `grant_duration`, `request`, `grant_stopped` (§11), filled from then on. **Phone:** home's grant rows with Stop (B2.1, B2.2's grant panes), B6.1 (its *Ran under it · N*; its lines come with 107's live view), B6.2's confirmation, B6.3; Stop on the timed results (B3.4b, B4.1c); a Stop that cannot reach the machine says so (B3.6's toast). Each pairing keeps its machine's state apart, and a pasted link whose machine id is already paired says so under the field (B1.1r) and replaces the old pairing once the computer confirms (D-204 (2)). Verified: `cfire test` (the grants in `state`, `stop` applied, refused and repeated; the migration on an older activity file; the replaced pairing); gui-e2e `phone` (`pair-phone.py` stops a grant: gone from Settings → Access, the `grant_stopped` line); `flow.sh` and `shots.sh` on the fake (B6.1–B6.3, both themes, both languages); `sim.sh --check flow` gains Allow 1 h → Stop; `i18n-check.mjs`; docs (the phone page of the site, the security model's line on what a phone can do) |
| 106 | **Home and the machine's state** | **Desktop:** `state.state` as §8 orders it (`wait`, `work`: a command running or ended under 60 s ago, `idle`, `lock`), `lock_wait_since`, `recent` (the newest five lines); the book kept across a lock (D-204 (1)), so a locked machine stays online and says `lock`; a last `state` as Flint quits. **Phone:** home per machine: *Waiting for you* (B2.1), *Agent working* (B2.2), idle, *Vault locked* with and without an agent waiting (B4.4), *Flint not running · last seen* for one machine and *All quiet* for all (B8.1), the tail of recent lines; the rail's dot per state; the ticket that runs out while open (B4.3). Verified: `cfire test` (§8's order, the 60 s of `work`, `lock` with `lock_wait_since`, the book kept and wiped: a lock keeps it, a quit and an unpair drop it, no vault key in it); gui-e2e `phone` (lock the vault: the scripted phone gets `lock`, then a CLI waiting gives `lock_wait_since`; unlock: `idle`; quit: the last `state`); `flow.sh` and `shots.sh` for each home state and B4.3; `sim.sh` home in each state against `link-check`'s desktop; docs (the phone page) |
| 107 | **The log, read from the desktop when asked** · *pending design* | **Desktop:** `log_query` answered by `log_page` from the activity file (day, host, caller, outcome; `before` pages of at most 100; `total`, `hosts`, `callers`; the `grant` filter); `live` on a grant or a request allowed once: its page, then a `line` per command until `live_stop`, the phone leaving or the grant ending. **Phone:** B5.1 (the log, `● live` while today is shown), B5.2 (the query), B5.3 (one event, without the host's address and the caller's chain, `protocol.md` §10), B5.4 (loading), B5.5 (empty, *Widen to 7 days*); the log of a machine that is off, and a query unanswered in 10 s; B6.1's lines and the result screens' live line (B3.4, B4.1c) with the separator between what ran before and what arrives now (DM-014). Verified: `cfire test` (the query's filters and paging over a fixture activity file, `total` narrowed, the live view's start and stop, no output or secret in a `Line`); gui-e2e `phone` (the scripted phone queries and reads a live grant while the CLI runs under it); `flow.sh` and `shots.sh` for B5.1–B5.5 and the off log; `sim.sh` against `link-check`'s desktop; docs (the phone page) |
| 108 | **The phone's own settings** · *pending design* | **Phone:** Settings (B8.2, without Apple push, Live Activity or *Deny from the Lock Screen*, which wait for APNs): the machines and their state, each machine's alerts read-only (ntfy on or off there, and where to change it; D-204 (3)), the language (System, English, Español) kept on the phone and read by the core for the page and the Face ID prompt; a machine's page (B8.4) and unpair from the phone: `unpair` sealed, then `DELETE /v1/relay/devices/<device>`, then its keys deleted (§2.3). **Desktop:** an `unpair` removes the phone from the pairing file, Settings → Phone updates; the flag the phone reads for alerts; Settings → Phone says when the system's libcurl has no WebSockets (Ubuntu 24.04) instead of offering to pair. Verified: `cfire test` (the language setting over the device's tag; `unpair` from the phone; the libcurl check over a fake of the adapter); gui-e2e `phone` (the scripted phone unpairs: gone from the list, its socket closed); on Zorin, gui-e2e `phone` checks the notice instead of failing (ROADMAP §7); `flow.sh` and `shots.sh` for B8.2–B8.4 and the language in both catalogs; `sim.sh --lang` with the setting over the device's; docs (the phone page, the Linux install notes on libcurl) |

## Open questions

Settled with the owner on 2026-12-09 (D-203, D-204): v22 is the iOS app; a locked
machine keeps the phone's book; a second pairing replaces the first; alerts are read-only
on the phone; the libcurl notice is in; the local notification and *Request access to the
beta* are out. Open, to settle at each milestone's plan:

- **`ran` and `approved`** (105): counted from the activity file or kept on the grant,
  and how `approved` names a device that was later unpaired.
- **What the migration fills for old lines** (105): empty, or `request` and `jump`
  recovered where the line already holds them.
- **Where the alerts flag travels** (108): in `hello` (sent once) or in `state` (sent on
  each change), and whether it also says *Approve from this phone* for B1.3's home lede.
- **The libcurl check's wording and place** (108): the notice of 29a1's shape, or a
  screen of its own from the Claude Design run.
- **The book across a lock** (106): whether it is dropped after a time with the vault
  locked (an auto-lock of its own), or held until quit.
