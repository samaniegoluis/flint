# Flint — v20 Technical Specification: Daily use polish

**Scope of this document:** version 20 only. The versions it builds on are archived in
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
[`spec-v18.md`](./spec-v18.md) (Tunnels and the remote vault, in daily use) and
[`spec-v19.md`](./spec-v19.md) (Many hosts in one tab); everything beyond v20 lives in
[`ROADMAP.md`](../ROADMAP.md). This file is static: a decision that changes goes into
[`decisions.md`](./decisions.md), which supersedes the line here.

## Problem

v19 shipped (milestones 72-89, `v0.42.0`, D-149, D-180). Its close ran the whole set on
the three systems and showed two things (owner, 2026-12-01, D-181):

- **Known failures hide new ones.** The whole set on the Windows VM and Zorin carries
  failures that are read, explained and left `next`: they fail every time, but only on a
  system that runs only at a spec's close, so no milestone ever took them. At v19's close
  a real regression (milestone 76's first window hiding the side panel on a 1280 × 800
  screen) sat among them. One of them, `--no-command` on Windows, is intermittent and may
  be Flint's (the remote shell's exit status lost when the channel closes). And cfire
  `v0.13.3`'s runtime already carries the fix of CF-186 (no keys after Alt+Tab on
  Windows), which nobody has checked by hand; the owner's lost first click inside herdr on
  Windows waits on it.
- **The everyday paths still have rough edges the designs already drew.** A workspace
  cannot be found from ⌘K, and the rail holds the first five rather than the ones the
  person picks; a dropped connection waits for a click (design 11c); *No open sessions*
  lists hosts alphabetically, not the recent ones (design 13b); the palette offers the same
  generic actions everywhere (design 09); a key whose passphrase is not stored cannot be
  used (design 10b), and a password typed at the prompt cannot be kept. The Files view's
  Upload button picks one file, though a drop takes many (owner, 2026-12-02). A host's
  credential must exist before the host is edited (*New credential…* leaves the editor and
  its draft), and a key's passphrase, once kept, cannot be seen, changed or removed
  (owner, 2026-12-04, D-191).
- **The forms do not explain themselves in Spanish** (owner, 2026-12-02, from a friend who
  uses Flint daily for RDP; D-182). A credential named `hola mundo` is refused with an
  English message in the Spanish app: the core's name rule was never given an id, like
  most validation messages a form shows. The new-credential drawer learns its rule only
  from that error, shows untranslated placeholders, and gives no hint that a Windows
  domain goes in the user (`DOMAIN\user`).
- **The iOS app is ready to join main** (owner, 2026-12-02, D-184). Flint mobile, the
  phone that approves an agent's `exec`, `exec --sudo` or `read` with Face ID, was built
  as a spike on the local branch `mobile` (`docs/mobile/`, its specs 1-3, its milestones
  1-18): the relay on `flint-vault-server`, pairing from *Settings → Phone*, the desktop's
  check of the phone's signature. Its spec 3 closed; the owner adopted it. Until it is
  merged, nobody but the owner's worktree has it, the server image on Dokploy is a branch
  tag, and the app is not installable by anyone else.

## Scope

**In scope (v20), ten milestones sized for one session each; 97 and 98 first (D-184); 91 deferred (D-188):**
- **The app joins main** (97, D-184): `mobile` merged with its rules rewritten for main
  (one Lean flow, the app's Principles joined to these), the checks script knowing the
  app, the whole set on the merged tree, pushed, the worktree and the branch gone; the
  site's *Settings → Phone* page and the relay in the vault server guide and the security
  model; the landing's *What's next*; the relay in the published server image; a release
  mid-spec.
- **The app on TestFlight** (98): the release bundle id in App Store Connect, an `.ipa`
  from `cfire build`, uploaded and installed on the owner's iPhone through TestFlight,
  paired with the released Flint.
- **Known failures, understood** (90): every known failure of the whole set on the VM and
  Zorin fixed, or rewritten at a lower layer, or removed with a ROADMAP note (rule 9);
  `--no-command`'s lost exit status understood; CF-186 checked on cfire `v0.13.3` and
  `windows/front.py`'s click dropped if no longer needed; the herdr double click traced
  with the owner on Windows.
- **Workspaces in ⌘K, and the rail's favourites** (91): a workspace found in the palette by
  its name or one of its hosts and opened as the rail does; a workspace pinned to or
  unpinned from the rail.
- **A lost connection reconnects on its own** (92): retry with backoff and a countdown
  (design 11c), Reconnect now and Stop.
- **Recent hosts and a palette in context** (93): *No open sessions* lists the hosts used
  last on this machine (design 13b); the palette's contextual actions (design 09); a
  deleted host never stays selected.
- **Prompts that finish the job** (94): a key's passphrase asked for when the vault does not
  hold it (design 10b); *Save to vault* on the password prompt.
- **Forms that explain themselves, in both languages** (95, D-182): the new-credential
  drawer's polish; the name rules as one core id per kind and rule; the validation messages
  the app's forms show migrated to core ids with their Spanish; `DOMAIN\user` in a
  credential checked against a real domain server.
- **Upload picks several files** (96, D-183): the Files view's Upload button opens a
  native dialog that selects several files on macOS, Linux and Windows, into the transfer
  queue that drops already use; a confirmation above a count or size, for a drop too.
- **A new credential from the host editor, and a key's passphrase edited** (99, D-191):
  *New credential…* in the SSH and RDP host editors opens the credential drawer above the
  editor and returns with it chosen; an *Edit* drawer on the Keys page (name and
  passphrase) and `flint key edit`.
- Docs site, the landing and the CLI demo follow every user-visible change (CLAUDE.md rules
  5 and 6). One release at the spec's close (rule 10), and one after 97 at the owner's
  ask (D-184).

**Every system:** each milestone runs the quick tier (`scripts/checks-for-diff.sh`); 90
runs its own fixes on the VM and Zorin as it makes them; the whole set at the close.

**Out of scope (v20), tracked in the roadmap:** dragging a host between groups; the host
health and latency dot; snippets; the encrypted on-disk key file; desktop ids on Linux
(still in *Next specs*); a tree of workspaces; workspaces in the CLI; signing and an
installer on Windows (waits on SignPath); the rest of the core's ~720 untranslated
messages (v21, by area, D-182); a folder from the Upload button (a drop takes one
already, D-183); the app's own roadmap (push, the log, active grants, the phone's
Settings, the camera for the QR, a locked machine, an iPad layout), moved by 97 into
`ROADMAP.md`; TestFlight's external testers and the App Store (98 is internal testing).

## Stack

v19's. No new dependency.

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

Hexagonal, as in v19. v20 is mostly the page's and the tests': the core gains a per-machine
list of recent hosts (93) and a passphrase question in the connect's prompter (94); the
vault's format changes only if 91's favourites live in the vault (an appended migration,
settled at its plan); no socket, CLI or server API change.

- **Known failures** (90, tests and adapters). Each one goes through rule 9's three steps
  with what is already known (ROADMAP §5, §6, §7): `rootupdate`'s three tests skipped off
  Linux, as other Linux-only suites are; the agent guide's comparison after its line
  endings are confirmed (`od -c`), then compared without `\r` or written with `\n`; the
  `vault` run's *browser keys* regex taking MSYS2's empty reprint line as well as `^R`;
  the symbolic-link check skipped, said so, when `ln -s` fails in a non-elevated session;
  Zorin's four gui-e2e runs read again (they passed at v19's close). `--no-command`: a
  timeline of the channel's close on Windows (exit-status, EOF, close, in the order libssh
  gives them) to tell whether the status is lost by the remote, by ConPTY, or by Flint
  reading the close before the status; fixed in the SSH adapter if Flint's. **CF-186:** the
  probe `windows/probes/webui_focus/` run by hand on `v0.13.3`; if keys reach the page
  after Alt+Tab, the entry becomes `resolved ✓`, `windows/front.py`'s click goes, and the
  VM's gui-e2e runs without it. **herdr's double click:** the 2026-11-25 trace's next step
  with the owner on Windows (the same double click in Windows Terminal + `ssh` + herdr),
  then fixed where it breaks, or written up with what is known.
- **Workspaces in the palette** (91, page). The palette's search lists workspaces beside
  hosts, matched on the workspace's name and on its places' host aliases with the
  palette's matching (`ui/src/lib/fuzzy.ts`); choosing one does what the rail does (switch
  to its tab, or open it). **Favourites:** a workspace's menu pins or unpins it; the rail
  shows the pinned ones (and the first five while none is pinned), More the rest. Where the
  pin lives (the vault, so it follows the vault; or per machine in `ui-state.json`, D-030)
  is settled at the plan.
- **Automatic reconnect** (92, page and core). A pane whose session is lost (not closed by
  the person, not an auth failure, not a changed host key) retries with backoff (a few
  seconds, doubling, capped, then stopping after a few minutes), each try under the dial
  timeout (Principle 8); the pane shows the countdown, *Reconnect now* and *Stop*
  (design 11c). A reconnect keeps the pane's choice of *without its command*. Nothing
  reconnects while the vault is locked or a prompt is open; a host key that changed stops
  the retries and asks, as today.
- **Recent hosts** (93, per machine, D-030). `ui-state.json` keeps, per vault (by the hash
  of its salt, as restore does), the host ids last connected and when, capped; never a
  name (Principle 5). *No open sessions* lists them (design 13b: ↵ connects, ⌘↵ in a new
  tab), the empty pane's picker and the palette use the same list, so recency survives a
  restart. **The palette in context** (design 09): actions built from what is focused
  (*Reconnect <tab>*, *Open Files on <host>*, *New host in <group>*), and the footer's
  hint. **A deleted host** leaves the selection: the sidebar's `selected` follows the
  catalog, falling back to the active tab's host.
- **Prompts** (94, core and page). **Passphrase:** when a key's private part is encrypted
  and the vault holds no passphrase for it, the connect asks through the prompter, as the
  password prompt does (design 10b); the typed passphrase is wiped after use and kept only
  if the person ticks *Save to vault*. **Save to vault** on the password prompt: the typed
  password, once accepted, becomes a credential linked to the host. Both write the vault
  through existing use cases; the page sends the typed secret to the core and never gets
  one back (Principle 6).

Contracts (v19's, plus):
- **A known failure is never accepted by repetition**: after 90 the whole set's expected
  failures are none; a check that still fails sometimes stays only with the owner's yes
  and a note.
- **An automatic reconnect never asks anything by itself**, never reconnects a host whose
  key changed, and stops on its own.
- **What the recent list keeps on disk is ids and times only.**
- **A typed secret reaches the vault only by the person's *Save to vault*.**

## Principles

Checkable rules. Every milestone is checked against them before it is closed. Rules marked
**(owner review)** stop `lean-build` for the owner whenever a diff touches them. v19's, with the
app's joined at milestone 97 (4, 12 and 13 extended, 23-29 added; D-185).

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
`docs/build-log.md`, not here. Numbering continues from v19. **97 and 98 are built first**
and sit first in the table (D-184), so `lean-build` with no argument takes them; 90-96
keep their numbers; 99 was added after 90 (D-191). Designs 09, 10b, 11c and 13b
exist; a Claude Design run is asked for only where the plan finds them short (91's pin,
92's countdown).

| # | Milestone | Delivers |
|---|---|---|
| 97 | **The app joins main** (D-184) | **A, the adoption** (on `main`, in `../flint`; the worktree is not used): `mobile` merged with `--no-ff` (it already holds every code change; main's two docs commits since, CF-242 and CF-243, merge clean); then, before anything is pushed: `.claude/rules/mobile.md` rewritten as its own adoption section says (`paths:` frontmatter, no spike section, no branch rules); `docs/mobile/README.md`'s *Rules of the branch* replaced by the app's rules on main (*How to run* kept); **one Lean flow**: `docs/mobile/spec.md` archived as `spec-3.md`, its build-log and decisions kept as history (DM numbering ends with DM-061, the adoption), `docs/mobile/roadmap.md` moved into `ROADMAP.md` as the app's section, the app's Principles (mobile spec 3's 1-3 and 6-8; 4 reworded for the app's signing, the desktop's profile settled at the plan; 5, a spike rule, dropped) added to this spec's; one line in `CLAUDE.md` *Read first* (`docs/mobile/README.md`); `scripts/checks-for-diff.sh` knowing the app's paths and checks (`sim.sh` and its `--check` modes, `flow.sh`, `i18n-check.mjs`, `relay-e2e.sh`, `link-e2e.sh`, `curl-ws-e2e.sh`, `cfire test` of the shared packages), with `--self-test` cases and `docs/checks.md`. **The whole set on the merged tree** (`--whole`: Zorin and the VM on; the Mac's gui-e2e only once the owner's cursor is on the main screen) plus the app's own checks; then pushed (`main` with its unpushed commits); the worktree `../flint-mobile` and the `mobile` branch removed (`git branch -d`); the milestone 17 clones on Zorin and the VM deleted. **B, published:** the site's *Settings → Phone* page (pairing, the code, *Approve from this phone*, unpair; the iOS app not installable yet); the vault server guide's relay (always on, `relay devices` and `relay remove`, the caps, a reverse proxy that must pass the WebSocket upgrade); the security model (what the server keeps for the relay, DM-008; the phone's key and signature, DM-005, DM-009); the landing's *What's next* line; the server image from `scripts/server-image.sh` carries the relay, Dokploy moves from the `mobile-*` tag to the release's, `scripts/mobile/server-image.sh` retired; **a release** (rule 10 at the owner's ask). Verified: the whole set's verdict and the app's checks; `--self-test`; the site build; `relay-e2e.sh` against the release image; today's sync from the owner's installs against Dokploy; the owner pairs the iPhone (dev build) with the released Flint. **Owner review:** main's Principles 4, 12 and 13 as the app changed them (DM-005, DM-010, DM-008), approved within the spike at mobile milestones 13 and 17, confirmed for `main` at the plan; the push and every deletion |
| 98 | **The app on TestFlight** | The release bundle id `engineer.samaniego.flint.mobile` (DM-029) as an App Store Connect record; a distribution certificate and an App Store profile kept outside the repo (as the app's development signing is, DM-004); an `.ipa` from `cfire build --target ios` (where cfire cannot, a CFI entry in `docs/mobile/cfire-upstream-ios.md` and the smallest shim in `scripts/mobile/`); the privacy manifest, `ITSAppUsesNonExemptEncryption` and the export answer, the build number from `scripts/version.sh`; `scripts/mobile/testflight.sh` builds, signs and uploads; installed on the owner's iPhone as an internal tester. Verified: the upload accepted and processed; on the iPhone from TestFlight: the icon, pairing with the released Flint, an `exec` allowed with Face ID and a `read` denied; no Apple identifier in the repo or its history (DM-004's scan); docs: the README's *How to run* gains TestFlight |
| 90 | **Known failures, understood** (D-181) | Every known failure of v19's whole set gone or decided: `rootupdate`'s three tests skipped off Linux; cli-e2e's agent guide comparison on Windows (line endings confirmed with `od -c`, then fixed); gui-e2e `vault`'s *browser keys* on MSYS2's pty; cli-e2e's symbolic-link check skipped when the session cannot make links; Zorin's four gui-e2e runs (read, as they passed at the close); `--no-command`'s lost exit status on Windows, with a timeline of the channel's close and a fix in the SSH adapter if it is Flint's; **CF-186** checked by hand on cfire `v0.13.3` (`windows/probes/webui_focus/`), the entry updated, `windows/front.py`'s click dropped from the VM's gui-e2e if keys reach the page without it; **the herdr double click on Windows** traced with the owner (the 2026-11-25 trace's next step) and fixed where it breaks, or written up. Each ROADMAP entry done or rewritten with what was found. Verified: each fix's own check on the system that showed it (the VM's battery and desktop runs, Zorin's battery), the Mac's quick tier, then the VM's and Zorin's whole runs with no known failure left; the owner's herdr check on Windows |
| 91 | **Workspaces in ⌘K, and the rail's favourites** | The palette lists workspaces by name and by their hosts' aliases, opening one as the rail does (switch to its tab, or open it); pin and unpin from a workspace's menu, the rail showing the pinned ones (the first five while none is), More the rest; where the pin lives settled at the plan (an appended migration if in the vault, Principle 10). Verified: vitest of the palette's rows (a name, a host's alias, both languages) and of the rail's choice; `cfire test` of the migration and its merge if the pin is in the vault; gui-e2e `workspaces`: ⌘K opens a workspace by a host's alias, a pinned one stays in the rail after a restart; docs (the Workspaces guide, keyboard shortcuts) |
| 92 | **A lost connection reconnects on its own** | Retry with backoff and a cap, a countdown in the pane, *Reconnect now* and *Stop* (design 11c); only for a lost session (not a close, an auth failure or a changed key); none while locked or a prompt is open; *without its command* kept; a setting to turn it off if the plan finds it needed. Verified: vitest of the retry schedule (backoff, cap, stop, the cases that never retry); gui-e2e `terminal`: the test sshd killed and started again, the pane reconnects on its own and says so; a changed host key stops the retries; docs (the desktop app guide: sessions) |
| 93 | **Recent hosts and a palette in context** | Recent hosts per vault per machine in `ui-state.json` (ids and times, capped), on *No open sessions* (design 13b: ↵, ⌘↵), in the empty pane's picker and the palette; the palette's contextual actions (design 09: *Reconnect <tab>*, *Open Files on <host>*, *New host in <group>*) and its footer hint; a deleted or renamed host no longer stays selected in the sidebar. Verified: `cfire test` of the recent list's file shape (ids only, a damaged file falls back to none); vitest of the palette's contextual rows and of the selection after a delete; gui-e2e: connect two hosts, restart, *No open sessions* lists them most recent first, `ui-state.json` read back holding no host name; docs (the desktop app guide, the palette) |
| 94 | **Prompts that finish the job** | A key whose private part is encrypted and has no stored passphrase asks for it at connect (design 10b), wiped after use; *Save to vault* there and on the password prompt (design 10a), creating or updating the credential or the key's passphrase through existing use cases; the CLI's `connect` asks the same on a terminal and never saves without a flag chosen at the plan. Verified: `cfire test` of the connect with an encrypted key and no passphrase (asked, wiped, saved only when chosen) over the fake prompter; cli-e2e with an encrypted test key; gui-e2e: the passphrase prompt connects, *Save to vault* then connects with no prompt; no secret in any RPC result, log or output (Principle 6); docs (keys, the desktop app, the CLI reference), the agent guide and the CLI demo if `connect`'s prompts change |
| 95 | **Forms that explain themselves, in both languages** (D-182) | **The new-credential drawer:** Name in mono; its placeholders through the catalog and generic (no `luis`), and the i18n guard catching a literal `placeholder`; the name's rule as a hint under Name from the start; a space typed in Name (and in an alias or a key name) becomes the separator chosen at the plan as it is typed; a hint under Username for `DOMAIN\user` or `user@domain`. **Paste reads through the core:** the token field's Paste button (and a terminal's right-click paste, if it fails the same way) through `field_clipboard_read`, not the webview's clipboard API, which WebKit refuses. **The name rules:** `domain.check_name`'s three messages (length, first character, allowed characters) as one core id per kind and rule (alias, key name, credential name, tag), and the tunnel name's rule, the CLI's English unchanged. **The forms' validation messages:** every `coded(...)` a GUI form can show when it saves (hosts SSH and RDP, credentials, keys, groups, tunnels, workspaces, settings) migrated to `core_msg` with its `es.json` entry, the list made at the plan. **`DOMAIN\user` through NLA:** checked with a credential and no domain on the host against a real domain server (the owner or his friend); split into `FreeRDP_Domain` in the core if it fails. Verified: `cfire test` of `check_name`'s ids and of each migrated message (`core_message_of` finds the id, the English text unchanged); `scripts/i18n-missing.sh`; vitest of the drawer (the separator, the hints, both languages) and the guard's new case; gui-e2e: a credential named with a space saves under the separated name, an invalid one shows its Spanish message; the owner's domain check; docs (credentials, RDP hosts) |
| 96 | **Upload picks several files** (D-183) | The Files view's **Upload** opens a dialog that selects several files on every system: GTK's chooser through the existing shim (`set_select_multiple`), and native shims for macOS (`NSOpenPanel.allowsMultipleSelection`) and Windows (`IFileOpenDialog` with `FOS_ALLOWMULTISELECT`), since cfire's `open_file_dialog` returns one path (CF-241), each tagged in `adapters/uievents/`; the paths go into the transfer queue a drop already fills (one at a time per session), no cap; **a confirmation above a count or a total size** chosen at the plan (*340 files, 2.1 GB to /var/www*), for a drop too; Cancel and a single file behave as today. Verified: `cfire test` of the dialog port's result (none, one, several) over a fake; vitest of the queue fed from several paths and of the confirmation's threshold (count, size, a drop); gui-e2e `files` with several files given through the e2e hook in place of the dialog; the dialog itself checked by hand on the Mac and run on the VM's desktop and Zorin (the owner's look where a person must click); docs (the Files guide) |
| 99 | **A new credential from the host editor, and a key's passphrase edited** (D-191) | **The credential from the editor:** the credential picker's *New credential…* (SSH host editor) and *New credential with a password…* (RDP host editor) open the credential drawer (as 95 leaves it) above the host editor, which stays open, dimmed and unchanged behind it; **Save** creates the credential and returns to the editor with it chosen in the picker; **Cancel** or Escape returns with the draft as it was; no new design (the owner looks at it); the Credentials page's drawer unchanged. **A key's passphrase edited:** the Keys page's row menu gains **Edit**, which replaces the inline *Rename*: a drawer with the key's name, type and fingerprint, its name (renamed as today), and its passphrase: *set* or *change* (typed, never shown back) or *remove*; a passphrase is saved only if it opens the key (the key inspector, as `key add` checks it), a wrong one refused with the field's message; the result carries `has_passphrase` only. **`flint key edit <name>`**: `--name <new>`, `--passphrase` (asked twice on the terminal, never an argument), `--passphrase-stdin` for scripts, `--no-passphrase` to remove it; a `write` command in the command table, so under a grant as `key add`; the drawer and the CLI on one use case in the core (`set_key_passphrase` checked against the key, and a removal). What a PEM key or an unencrypted key does with a set or a removal is settled at the plan. Verified: `cfire test` of the use case (a right passphrase kept, a wrong one refused and nothing written, removed, a missing key) with the inspector against `ssh-keygen`'s encrypted key, and of `key edit`'s arguments; cli-e2e `key edit` (a pty asked twice, stdin, `--no-passphrase`, a wrong one exits with its code and no passphrase in any output); vitest of the stacked drawer (Save chooses, Cancel keeps the draft) and of the Edit drawer; gui-e2e: a host with a credential made from its own editor connects; a key's passphrase removed then set from Edit, the connect then asks or not; no secret in any RPC result, log or output (Principle 6); docs (keys, credentials, the desktop app, the CLI reference), the agent guide and the CLI demo (`key edit`); the owner's look at the stacked drawer (dark and light) |

## Open questions

Settled with the owner on 2026-12-01 (D-181): v20 is daily use polish, the known failures
first; dragging hosts, the latency dot and snippets stay out.
Open, to settle at each milestone's plan:

- **`--no-command`'s exit status** (90): the remote's, ConPTY's or Flint's; if Flint's, whether
  the fix also changes `connect`'s exit code elsewhere.
- **Where a workspace's pin lives** (91): in the vault (follows the vault, a migration) or per
  machine (D-030, no migration).
- **The reconnect's schedule and its setting** (92): the first delay, the cap, when it stops,
  and whether it needs a setting at all.
- **How many recent hosts** (93), and whether the palette's ranking uses them.
- **The CLI's *Save to vault*** (94): a flag, a question on the terminal, or the app only.
- **The separator a typed space becomes** (95): `-` (the app's examples, `domain-login`,
  `win-01`) or `_` (the owner's first idea).
- **Which messages are the forms'** (95): the list of `coded(...)` calls a form can show,
  and whether the page also checks a name as it is typed (the rule then in two places).
- **The upload confirmation's threshold** (96): how many files or how many bytes before it
  asks, and whether it is a setting.
- **The desktop's committed provisioning profile** (97): `packaging/macos/flint.provisionprofile`
  (D-171) carries the team id. It is public by construction: `sign.sh` embeds it in every
  released `Flint.app`, and the team id shows in any signed app's signature, so nothing
  leaks and nothing needs rotating. Kept, with the app's Principle 4 reworded to the app's
  own signing; or moved out of the repo (a CI secret for the release, Infisical locally)
  for one rule across both, at the cost of the release workflow's change.
- **A passphrase set on or removed from a PEM key or an unencrypted key** (99): a PEM key
  needs its passphrase at add (D-190 (5)), so a removal may leave it unreadable; a
  passphrase on a key that is not encrypted means nothing. Refused, or allowed with a
  warning.
- **How the `.ipa` is uploaded** (98): `xcrun altool`, the App Store Connect API, or
  Transporter; and whether App Store Connect's API key goes into Infisical.
