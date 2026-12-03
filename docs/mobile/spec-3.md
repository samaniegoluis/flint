# Flint mobile — spec 3: Pairing and the relay

Spec 3 of the app (a sibling project in Flint's repository, DM-015). It covers this spec
only; everything beyond it lives in [`ROADMAP.md`](../../ROADMAP.md) §11. Earlier:
[`spec-1.md`](spec-1.md) (Foundations, milestones 1–4), [`spec-2.md`](spec-2.md) (the app
on cfire 0.12.7, milestones 5–10).

What the app is: `../flint-cloud/docs/mobile-approver.md`. The project's rules:
[`README.md`](README.md). The protocol it builds: [`protocol.md`](protocol.md). The
spec's shape and what it left out: DM-030.

## Problem

Spec 2 showed the app real on iOS: it signs behind Face ID with a key that never leaves
the phone, seals with libsodium and runs the approval flow on the core, but against a
relay faked inside the app. Nothing yet links a phone to a machine. Spec 3 makes the link
real: a phone pairs with a desktop through the open vault server, the server relays
sealed messages between them, and an agent's `flint exec` waiting on the desktop is
allowed from the phone, the signature checked by the desktop before the grant is made.

It is the first spec that changes code the desktop, the CLI and the server use, so it
also shows that the app can grow on Flint without reshaping anything Flint already does.

## Scope

**In (spec 3):**
- A WebSocket on `flint-vault-server`, added beside its plain handler, and the relay of
  protocol §7: the WebSocket and the routes of §7.2 except the fallback polling ones,
  machine and device records on disk, mailboxes and the `state` slot in memory, presence,
  caps, and a `relay` section in the server's commands. Always on, no switch (DM-031).
- The sealed envelope of §3.2 in the core, and a real `Relay` adapter over a WebSocket,
  used by both ends.
- Pairing (§2): on the desktop, *Settings → Phone* (the QR and a copyable
  `flint-pair:1:…` link, the 12-digit code, the paired phones, *Approve from this phone*
  per machine, off by default, unpair), after a Claude Design pass; on the phone, the
  payload pasted (DM-034), the offer, the code (B1.2), a second machine (B1.3), `hello`,
  and each pairing's own keys and ids.
- The desktop's side of an approval: a pending `exec`, `exec --sudo` or `read` sent to a
  paired phone (DM-011), the answer checked by §6 with `application.desk_check_answer`,
  the phone's P-256 signature verified by an OpenSSL adapter (DM-005), and the grant,
  root period or one-time allow made as today, `approved.by = phone`, with its notices.
- The suspected bug *after cancelling Face ID, Allow does not ask again*: diagnosed, and
  fixed or explained, with a check that taps the system's Cancel.
- The server image of the branch on Dokploy for the real checks (DM-032).

**Out (spec 3), in [`ROADMAP.md`](../../ROADMAP.md) §11:** the fallback polling routes, push and
APNs, the log, active grants and Stop, the full heartbeat and home states, the phone's
Settings and unpair from the phone, ntfy, a refused answer's own screen, scanning the QR
with the camera, the activity file's new fields (a migration), the iPad, choosing the
language, forward secrecy, unlocking from the phone, `site/` pages (DM-001).

## Stack

Spec 2's stack holds (cfire 0.12.7 and `ext:webui` for iOS, the app's nested `build.cf`,
the page with no build step, the Secure Enclave shim, libsodium 1.0.22 on iOS, checks by
layer). Spec 3 adds:

| Choice | Why | Rejected |
|---|---|---|
| **The WebSocket inside `flint-vault-server`, on cfire's `http.Server`** (`Router.ws` beside the plain handler, or an upgrade inside it: milestone 11 decides) | DM-013: one socket per end, messages at once; milestone 78 (D-156) put the server on `http.Server`, which serves WebSockets on threads of their own | A separate relay service (DM-008); polling only (DM-013) |
| **The relay's logic in `application/vaultserver/` and its records in `adapters/serverfs/`, new files** | Where the server's sync logic and storage already live (main's Principles 1–2); the driver only routes | Relay logic in the driver |
| **One `Relay` adapter over a WebSocket for both ends** | One implementation of the protocol's transport, tested on the Mac against a local server; the fake stays for the app's checks | A client per end |
| **P-256 verification on the desktop with OpenSSL** | DM-005: already linked for libssh and FreeRDP; the one exception to main's Principle 4 | A hand-written verifier; libsodium (no P-256) |
| **The server image of the branch on Dokploy, its own tag** | DM-032: the owner checks from several devices against the real instance; checks that a script runs use a server on `localhost` | A local TLS server for the iPhone; a second Dokploy deployment (DM-006) |

## Checks

Spec 2's checks by layer (DM-016) hold. Main's `CLAUDE.md` rule 11 (D-159) and the
README's check rules pick what each milestone runs, from its diff:

| The milestone's diff touches | Runs |
|---|---|
| Only the app (`src/drivers/mobile/`, `scripts/mobile/`, `_ios.cf`) | The app's own: `sim.sh` and its `--check` modes, `flow.sh`, `shots.sh`, `node --check`, `i18n-check.mjs`; a root `cfire build` |
| A shared file only the app uses (`domain/mobile_*`, `application/mobile*`, `adapters/relay`, `adapters/signer`) | `cfire test` of its packages and a root `cfire build` |
| The server (`src/drivers/vault-server/`, `application/vaultserver/`, `adapters/serverfs/`) | Their `cfire test` suites, `scripts/server-e2e.sh`, the full `scripts/test.sh`, the server built and its tests run in Docker Linux (`FLINT_LINUX_STEPS=tests`); the relay scripted against a server on `localhost`; the image deployed on Dokploy and today's sync checked against it |
| The desktop's screens, `ui/`, a page string | The gui-e2e run that drives it (`FLINT_E2E_ONLY=<run>`), vitest and tsc for `ui/`, the full `scripts/test.sh` |
| Keys, an encrypted file, the socket, a native adapter (the pairing store, the OpenSSL verifier) | The whole set on all three systems (Mac, Linux in Docker or Zorin, the Windows VM) |

The real path, phone to server to desktop, is checked against Dokploy: in the simulator
by a script, on the owner's iPhone by the owner. Every check left out goes into the
build-log line with its reason.

## Architecture

- **The server** (`src/drivers/vault-server/`): routes `GET /v1/relay/ws` and the
  `/v1/relay/` routes to `application/vaultserver`'s relay use cases; machine and device
  records in the data folder through `adapters/serverfs`; mailboxes, the `state` slot,
  pending pairings and presence in memory. The `/v1/vault` and `/v1/vaults` routes are
  untouched.
- **The core**: `domain/` gains the envelope's header, additional data and `seq` rules
  (§3.2) beside spec 2's approval bytes; `application/mobile.cf` the phone's pairing and
  the desktop's relay use cases: register the machine, pair, send a pending approval,
  check an answer (`desk_check_answer`, §6) and make the grant through the existing
  access code.
- **Ports and adapters**: `ports.Relay` gains a WebSocket implementation in
  `adapters/relay/` beside the fake; `ports.ApprovalVerifier` an OpenSSL one for the
  desktop (native C++, with its `CF-NNN` entry made on `main`, DM-033); the desktop's
  pairing store (machine id, `D`, each pairing's `P`, `S`, device id, `seq` counters) is
  a new file, encrypted like the activity file.
- **The desktop** (`src/drivers/gui/`, `ui/`): *Settings → Phone*, and the relay started
  only while at least one phone is paired.
- **The app** (`src/drivers/mobile/`): the pairing screens (paste, code, paired), the
  real relay in place of the fake when a pairing exists; the fake stays for the
  `--check` modes.

## Principles

Main's Principles in `docs/spec.md` apply to code in this project. In addition:

1. **(owner review)** The phone never holds the master password, the vault key or anything
   decrypted from a vault, read as *nothing secret* (DM-009): a request's metadata (caller,
   command, host alias, jump host, user, root, times, outcomes) reaches it sealed and held in
   memory; never a password, a key, the vault or a command's output.
2. **(owner review)** The signing key's private part never leaves the phone: never
   exported, logged, sent or shown, and every use needs Face ID.
3. **(owner review)** What the phone signs binds the request id, a hash of the command,
   the host, root or not, the duration, an expiry and a nonce, in one canonical encoding
   defined once and covered by tests.
4. No Apple account, team id, Apple ID or certificate name in code, docs or commits (DM-004).
5. **(owner review)** Server and desktop changes are additive (DM-035): no existing route,
   command, flag, setting, public function's signature or file format changes, only new
   ones beside them; with no phone paired the desktop opens no relay connection and sends
   nothing; the pairings live in a new file, never in a migration of the vault or the
   activity file; every existing suite and e2e run passes unchanged. Main's state files
   are never edited here, except DM-033's entries in `docs/cfire-upstream.md`, committed
   on `main`.
6. The page reuses the design's tokens, fonts and icons from `docs/mobile/design/`, never a
   redrawn or second copy, and follows its rules: grant durations, root's hold and minutes
   only, *until locked* with no countdown, notifications with no content.
7. The app connects only to the relay of the server a pairing named, and loads nothing
   else from the network: fonts, icons and the page are in the bundle (DM-035).
8. iOS-only code lives in `_ios.cf` files or in the app's own project: the desktop's
   `cfire build`, `cfire test` and `scripts/test.sh` neither change nor link anything for
   iOS (DM-015).

## Milestones

Numbered across specs; spec 2 ended at 10.

| # | Milestone | Delivers |
|---|---|---|
| 11 | **The WebSocket on the server (spike)** | How a WebSocket joins `flint-vault-server` additively: `Router.ws` beside the plain handler, or an upgrade inside it, shown by a repro in the shape of `tools/cfire-repros/`; `GET /v1/relay/ws` taking a token at the upgrade and echoing, with every existing route unchanged; whether cfire 0.12.7 has a WebSocket client that builds and connects from `ios-sim` and `ios`. A gap goes to main's `docs/cfire-upstream.md` (DM-033) or `cfire-upstream-ios.md`. **Check:** the repro and a scripted client; the server's suites and `server-e2e.sh`; the app's client probe in the simulator |
| 12 | **Cancel, then Allow again** | Rule 9's diagnosis pass on the suspected bug (memory: Allow → Face ID → Cancel → Allow does not ask again): a touch-mode run with the timeline on; fixed if it is the app's, explained if not. `sim.sh --check flow-cancel`: Allow, the system alert's *Cancel* tapped (`find-label.py`), the ticket back to its choice, Allow again, Face ID asked, allowed (the roadmap's *Cancel on the page, under a finger*). **Check:** the new check fails without the fix (if there is one); the app's checks |
| 13 | **The relay on the server** | The routes of §7.2 but the fallback ones, machine and device records on disk, pending pairings, mailboxes and the `state` slot in memory, presence frames, acks, pings, the caps of §7.3 (message, mailbox, 30 minutes, sockets per token, offers per client), the `relay` commands (list and remove devices), always on (DM-031); `scripts/mobile/server-image.sh` (DM-032). **Check:** the server's suites; a scripted relay run against `localhost` (pairing, two sockets, a message both ways at once and from the mailbox, caps, a wrong token, an expired pairing); `server-e2e.sh` and `scripts/test.sh`; Docker Linux; the image on Dokploy with today's sync from the owner's installs |
| 14 | **The envelope and the relay client in the core** | §3.2 out of `check_crypto.cf` into the core (header, additional data, padding, `seq` kept per direction), tested on the Mac against `envelope.py`'s vectors, the crypto check calling it; the WebSocket `Relay` adapter (connect with a timeout, reconnect, send, receive, ack). **Check:** `cfire test` of the touched packages; the adapter against a local server; `sim.sh --check crypto`; `scripts/test.sh` |
| 15 | **Pairing, the desktop's side** | After a Claude Design pass for *Settings → Phone* (its prompt given at the plan): the machine id and `D` made once, the pairing store (a new encrypted file), the screen (the QR and the copyable link, the code, the paired phones, *Approve from this phone* off by default, unpair) in English and Spanish, the machine registered and the pairing routes called; no relay connection while nothing is paired. **Check:** the screen's gui-e2e run, vitest, tsc; the store's suite; the whole set on all three systems; a pairing driven by a scripted phone against `localhost` |
| 16 | **Pairing, the phone's side** | The payload pasted and checked (version, `https://`, expiry), `P` and `S` made under the pairing id (the roadmap's *each pairing's own id*), the offer sealed and MACed, the code (B1.2), confirm, `hello`, a second machine (B1.3); the device id and colour kept on the phone; the app on the real relay once paired, the fake for the `--check` modes. **Check:** in the simulator paired with the Mac's Flint through Dokploy, the codes equal on both; a wrong code refused on both; `cfire test`; on the iPhone, by the owner |
| 17 | **An approval from the desktop to the phone** | The desktop sends a pending `exec`, `exec --sudo` or `read` to a paired phone with *Approve from this phone* on (`state` slot, §8); the OpenSSL `ApprovalVerifier` (DM-005, its CF entry on main, DM-033); the answer checked by §6 (`desk_check_answer`) and the grant, root period or one-time allow made by the existing access code, `approved.by = phone`, its notices; a deny as the window's. **Check:** the verifier against §5.3's signature and a changed one on all three systems; `flint exec` → the simulator through Dokploy → Allow → the command runs, and a tampered answer refused; the access suites and gui-e2e unchanged; on the iPhone, by the owner. **Owner review:** Principles 2, 3, 5 and main's 4, 12, 13 |
| 18 | **The app's icon** (DM-053) | Flint's logo (`assets/app-icon/flint-app-icon.svg`, the desktop's `Flint.icns`) in the iOS sizes, carried by the `ios` build (an `AppIcon` asset catalog or `CFBundleIcons`); if `cfire build` cannot carry one, a CFI entry and the smallest shim in `scripts/mobile/`. **Check:** the icon on the simulator's and the iPhone's home screen, in light, dark and tinted; the bundle's `Info.plist` names it; `sim.sh` and `device.sh` unchanged otherwise |

## Open questions

- **How the WebSocket joins the server** (milestone 11): `Router.ws` beside the plain
  handler, or an upgrade read inside it; whichever keeps every existing route's
  behaviour, its `405` with `Allow` included, untouched.
- **A WebSocket client on iOS** (milestone 11): whether cfire 0.12.7's client builds and
  holds a `wss://` connection from the app; if not, a shim (a CFI entry) or the page's own
  `WebSocket` with the core sealing and opening.
- **Where the OpenSSL verifier lives** (milestone 17): its own adapter package, or beside
  the iOS verifier in `adapters/signer/`, as long as the desktop's build never links an
  `_ios.cf` file and the app never links OpenSSL.
