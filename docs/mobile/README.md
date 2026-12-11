# Flint mobile, the iOS app

A small iOS companion for Flint: approve what an agent asks Flint for with Face ID, from
the phone, paired with a desktop through the open vault server's relay. Built as a spike
on a local branch (specs 1-3, milestones 1-18) and adopted into `main` at Flint's
milestone 97 (D-184, DM-061).

What the app does and its security model: [`protocol.md`](protocol.md) and the site's
security model. The agent's router for it: [`.claude/rules/mobile.md`](../../.claude/rules/mobile.md).

## The app's rules on main

- **One Lean flow.** The app's milestones are main's: in `docs/spec.md`, built with
  `lean-build` from `main` like any other change, logged in `docs/build-log.md`. Its ideas
  live in `ROADMAP.md` (*Flint mobile*), its new decisions in `docs/decisions.md`. The
  files below marked *history* are kept as they were at the adoption.
- **Main's Principles hold for the app's code, the app's own among them** (23-29 in
  `docs/spec.md`, from spec 3's 1-3 and 6-8; 4 reworded for the app's signing).
- **No Apple account in the repo** (DM-004, Principle 26): no Apple ID, team id,
  certificate name, device UDID, private key or app provisioning profile in code, docs or
  commits. A device build reads them from `~/.config/flint-mobile/signing.env`, outside
  the repo. The desktop's Developer ID profile (`packaging/macos/flint.provisionprofile`,
  D-171) is the one exception: `sign.sh` embeds it in every released `Flint.app`, so it is
  public by construction.
- **iOS-only code stays out of the desktop's build** (Principle 29): `_ios.cf` files, or
  the app's own `build.cf` in `src/drivers/mobile/`.
- **Which checks run:** `scripts/checks-for-diff.sh` maps the app's paths to its checks
  (`sim.sh` and its `--check` modes, `flow.sh`, `i18n-check.mjs`, `relay-e2e.sh`,
  `link-e2e.sh`, `curl-ws-e2e.sh`, `cfire test` of the shared packages it touches);
  `docs/checks.md` lists them. They run on the Mac: the simulator needs Xcode.
- **The relay ships in the server's image** (`scripts/server-image.sh`, the release's
  tag), like the rest of `flint-vault-server`.

## Files of its own

| File | Holds | Numbering |
|---|---|---|
| [`spec-1.md`](spec-1.md), [`spec-2.md`](spec-2.md), [`spec-3.md`](spec-3.md) | *History:* the app's specs before the adoption (Foundations; the app on cfire 0.12.7; Pairing and the relay) | M1–M18 across specs |
| [`protocol.md`](protocol.md) | The protocol between phone, server and desktop: pairing, sealed messages, the signed bytes and their worked example, the relay routes, the heartbeat | — |
| [`build-log.md`](build-log.md) | *History:* one line per milestone 1–18; later ones are in `docs/build-log.md` | — |
| [`decisions.md`](decisions.md) | *History:* the app's decisions before the adoption; new ones go into `docs/decisions.md` | `DM-001`–`DM-061` |
| [`cfire-upstream-ios.md`](cfire-upstream-ios.md) | cfire gaps found on iOS, same conventions as `docs/cfire-upstream.md` | `CFI-001`…, shims tagged `// CFIRE-UPSTREAM: CFI-NNN` |
| [`design/`](design/) | The Signal design (direction B), from the Claude Design chat. **The source of truth:** new screens from the chat land here as-is; the older copy in `../flint-cloud/design/ios-approver/` is left behind. The app's reference: its tokens, fonts and icons are reused, never redrawn (DM-007: a style guide, its data corrected) | — |

## Where the code goes

| Path | What |
|---|---|
| `src/drivers/mobile/` | The app: `main.cf` and its own `build.cf` (from spec 2), and `ui/`, the page |
| `src/adapters/<name>/` | iOS shims, as `_ios.cf` files, from spec 2: `signer/` (the Secure Enclave key, milestone 6) |
| `src/adapters/p256/` | The desktop's check of a phone's signature on OpenSSL (milestone 17, DM-005, CF-242), linked by the desktop's GUI alone through `flint-p256.pc` |
| `src/ports/signer.cf` | The `Signer` port (milestone 6), beside main's ports in the same package: a new file, nothing existing changed |
| `src/ports/relay.cf`, `approval_verifier.cf` | The `Relay` and `ApprovalVerifier` ports (milestone 9): new files |
| `src/domain/mobile_approval.cf`, `mobile_view.cf` | The protocol's messages, the approval's canonical bytes (§5, Principle 3), the desktop's checks (§6 steps 2–4) and the page's shapes (milestone 9) |
| `src/application/mobile.cf` | The phone's use cases (`phone_*`) and the desktop's check of an answer (`desk_check_answer`, §6) |
| `src/domain/mobile_desk.cf`, `src/application/mobile_desk.cf` | The desktop's side of an approval (milestone 17): which requests reach a phone and as what, the nonces, §6's steps 2–6 and the change to the access book; the holder's relay loop (`src/application/holder_phone.cf`, milestone 100) sends and takes them |
| `src/drivers/mobile/ui/i18n/` | The page's catalogs, `en.json` and `es.json` (milestone 10); `ui/js/i18n.js` reads them |
| `src/drivers/mobile/es.lproj/` | The Face ID usage description in Spanish, for iOS (milestone 10) |
| `src/adapters/relay/` | The fake relay: spec 1's flow scenario as paired desktops, in memory (DM-025) |
| `src/adapters/crypto/kx.cf` | `crypto_kx` and `sodium_pad` on the desktop's `Sodium` (milestone 7, DM-021): additive, tested on the Mac with the rest of the adapter |
| `src/adapters/pkgconfig/ios-sim/`, `ios/` | pkg-config files for the iOS targets (CF-031 pattern): `libsodium.pc`, the archive of `build/deps/ios-sim-arm64` or `ios-arm64` (milestone 7) |
| `src/application/vaultserver/relay*.cf`, `src/drivers/vault-server/relay_ws.cf` | The relay on the server (milestones 11 and 13; DM-036, DM-040): the hub, the routes, the upgrade's admission, the session threads |
| `src/ports/relay_store.cf`, `src/adapters/serverfs/relay_store.cf`, `relay_socket.cf` | The relay's records on disk, and the socket's wait and close (CF-233's shim, `native/flint_relay_socket.hpp`) |
| `src/domain/mobile_envelope.cf`, `mobile_relay.cf` | The envelope's header, additional data and `seq` rules (§3.2), the relay's frames (§7.1), the client's retry rules and socket URL (milestone 14) |
| `src/application/mobile_envelope.cf`, `relay_client.cf` | Sealing and opening an envelope (`mobile_seal`, `mobile_open`), and the relay's client for both ends: `relay_turn`, `relay_send`, `relay_ack`, `relay_take` (milestone 14, DM-043) |
| `src/ports/envelope_crypto.cf`, `relay_socket.cf` | The `EnvelopeCrypto` port (`Sodium` already is one) and the `RelaySocket` port, the raw socket (milestone 14): new files |
| `src/adapters/relaysocket/` | `RelaySocket` on the system's WebSocket (`native/flint_relay_ws.hpp`): `URLSessionWebSocketTask` on Apple systems (CFI-008, CF-213; DM-043), libcurl's WebSocket on Linux and Windows (`flint_curl_ws.hpp`, DM-045). The app and the desktop's GUI import it; the CLI and the server never do |
| `src/domain/mobile_pair.cf`, `src/application/mobile_pair.cf` | Pairing, the desktop's side (milestone 15, protocol §2): the payload, the offer's MAC, the code, the key id, the pairing file (`PairBook`); the use cases `desk_pair_start`, `_poll`, `_confirm`, `_end`, `desk_unpair`, `desk_phone_approve`, `desk_seal`, `desk_hello` |
| `src/ports/pair_crypto.cf`, `pair_store.cf`, `relay_api.cf` | The ports pairing needs (milestone 15): libsodium's box and keyed BLAKE2b (`Sodium`, `adapters/crypto/kx.cf`), the pairing file and its key (`adapters/config/pair_file.cf`, `adapters/vault/pair_key.cf`, DM-046), the relay's routes (`adapters/vaultremote/relay_api.cf`) |
| `src/drivers/gui/phone.cf`, `ui/src/pages/PhoneSettings.tsx`, `ui/src/lib/phone.ts` | Settings → Phone (designs 29*, milestone 15); the desktop's relay loop is the holder's, `src/application/holder_phone.cf` (milestone 100); `adapters/process/machine.cf` names the machine in `hello` |
| `src/domain/mobile_pair_phone.cf`, `src/application/mobile_pair_phone.cf`, `src/ports/phone_pair.cf` | Pairing, the phone's side (milestone 16, DM-050, DM-051): the pasted link read and checked, the record kept per pairing (`PhonePairing`), the use cases `phone_pair_begin`, `_poll`, `_cancel`, `_colour`, `_channel`, `phone_take_hello`; the ports `PhonePairCrypto` (`Sodium`), `PhoneRelayApi`, `PhonePairStore` |
| `src/adapters/phonestore/`, `src/adapters/relayhttp/` | iOS only (`_ios.cf`): the pairings in the Keychain, this device only (CFI-009), and the relay's routes the phone calls over `NSURLSession` (CFI-008) |
| `src/drivers/mobile/links.cf`, `check_pair.cf` | The phone on the real relay, one socket per pairing on one thread (milestone 16), and `sim.sh --check pair` |
| `src/drivers/mobile/icon/` | The app's icon (milestone 18, DM-060): `flint-ios-icon.svg`, the desktop's icon full bleed, and the opaque PNG `build.cf`'s `Icon` names, rendered by `scripts/mobile/make-icon.sh` |
| `scripts/mobile/` | The app's scripts; `repros/`, cfire repros in the shape of `tools/cfire-repros/`; `link-check/`, a workspace of its own: the relay's client on the Mac (milestone 14); `pair-phone.py`, a scripted phone, and `curl-ws/`, the libcurl socket's harness (milestone 15); `pair-desk.py`, a scripted desktop (milestone 16) |

## How to run

**The page, in a browser** (spec 1). Plain HTML, CSS and ES modules, no build step:

```sh
scripts/mobile/serve.sh            # → http://127.0.0.1:8790/dev.html
scripts/mobile/shots.sh [filter]   # → build/mobile/shots/: the page and the design, both themes
scripts/mobile/flow.sh             # the approval flow clicked through by a script (CDP)
```

- `dev.html` shows the page inside the design's iPhone frame (390 × 844), dark and light
  side by side. `?theme=dark|light` shows one, `?machine=<id>` starts on a machine
  (`mac`, `forge`, `win`, `tp`), `?bare` drops the chrome for screenshots.
- `index.html` is the app's page itself; on its own it follows the system's theme.
- `ui/assets` is a link to `docs/mobile/design/assets` (DM-003): the page uses the design's
  stylesheets, fonts and icon sprite in place.
- All data comes from `ui/js/backend/`: `contract.js` holds the calls and the shapes the
  views get, `fake.js` implements them over canned data, `rpc.js` over the core's
  `ext:webui` bindings (`mobile_*`, milestone 9), `index.js` picks one: the core inside
  the app, the fake in the browser. `?scenario=flow` (default: a request on the Mac and a
  root one on forge), `home` (milestone 2's data), `pair` (nothing paired, B1.0) or
  `paired` (the Mac alone, B1.3).
- Pairing (B1.0–B1.3b, milestone 16) is `ui/js/views/pair.js`, drawn over home from
  `state.pair`. In the browser, `fakeLink(kind)` in `fake.js` makes links the fake pairs
  with, and `globalThis.flintFakeDesk` plays the computer (`confirm`, `reject`,
  `timeout`). The pasted link holds the pairing's secret: only `pairBegin()` gets it, the
  page drops it once the offer went, and the touch notes name the field, never its value.
- A pasted link for a computer already paired says so under the field (B1.1r) and, once
  confirmed, reads *Paired again* (B1.2r, milestone 105). The page reads only the link's
  machine id for that line; the link itself still reaches only `pairBegin()`. In the core
  the older pairing becomes `leaving` (D-205): hidden, it tells its machine `unpair` once
  that is online (at once if its socket already heard so: `LinkConn.online`, the fix after
  105's owner check), and after seven days removes its own device on the server.
  `sim.sh --check pair` pairs its first machine again while it is online on a socket
  the app holds, and checks the `unpair` comes on that socket.
- A live grant (B6.1–B6.3, milestone 105) is `ui/js/views/grant.js`, opened from home's
  grant line or a result's Stop; `stop` (contract.js) is sealed, never signed, and the
  core waits for a `state` without the grant (`relay_stop`). The go steps: `grant:<id>`,
  `stopask`, `stopkeep`, `stopyes`.
- In the browser Face ID is faked in the page (`ui/js/faceid.js`); inside the app the
  core asks for it when it signs, inside `answer()` (`signsWithFaceId`).
- `?go=open:req-1,dur:1h,allow` walks the flow to a screen and `&freeze=faceid` stops its
  last step at Face ID (`ui/js/dev.js`, development only): `shots.sh` uses them. The
  pairing's steps: `pair`, `link:<kind>`, `continue`, `confirm`, `reject`, `timeout`,
  `nomatch`, `colour:<c>`, `done`, `again`, `close`.
- `shots.sh` and `flow.sh` need a headless Chromium: `$FLINT_CHROMIUM`, or the newest one
  in the Playwright cache. `flow.sh` also needs Node 22+ (its own WebSocket).

**The app in English and Spanish** (milestone 10). Every string the page shows comes from
`ui/i18n/en.json` or `es.json`, in the desktop's shape (main's `ui/src/i18n`): flat keys
by area, `{parameters}`, plural forms `key.one` / `key.other` chosen by `count`; a key
missing in Spanish reads the English one. `ui/js/i18n.js` gives `t()` for text and
`th()` for markup (the text escaped, a line break as `<br>`, parameters as given).

```sh
node scripts/mobile/i18n-check.mjs        # same keys and {parameters} in both, every key used, no English left in the views
FLINT_LANG=es scripts/mobile/flow.sh      # the flow in Spanish: the catalog's words, and no English sentence left on screen
FLINT_LANG=es scripts/mobile/shots.sh     # → build/mobile/shots/<screen>.<theme>.es.app.png
scripts/mobile/sim.sh --lang es-MX        # the simulator in that language for the run (home.<theme>.es-MX.png), then put back
scripts/mobile/sim.sh --lang es-MX --app-lang en   # milestone 108: the app's own setting over the device's
```

- The language: `?lang=en|es` in the browser; inside the app the device's, which the
  core reads at start (`src/drivers/mobile/language.cf`, the desktop's CF-191 shim) and
  turns into `es` or `en` by `domain.language_of_locale`; Spanish for Spanish, English
  for every other one. Since milestone 108 the app's own setting (Settings → Language,
  B8.5: System, English, Español) comes first: a small file in the app's Library
  (`adapters/phonestore/settings_ios.cf`), read by `application.phone_language_get` at each
  use, for the page and the Face ID prompt.
- `sim.sh` checks that the core's and the page's language are the one the device's (or
  `--app-lang`'s setting) stands for (`language es (device es-MX, setting system)`,
  `page ready (es)`), with or without `--lang`; the
  flow checks also check the Face ID prompt's words and the refusal's in that language.
- A refused answer says why in B3.6's toast, in the catalog's words for its code
  (`error.<code>`); a cancelled Face ID says nothing.
- The Face ID prompt's words are the core's (`domain.mobile_sign_reason`, in `en` or
  `es`), never the page's (DM-027); `es.lproj/InfoPlist.strings` holds the usage
  description iOS shows in Spanish.

**The app, in the simulator** (spec 2). No Apple account: the simulator takes cfire's
ad-hoc signature.

```sh
scripts/mobile/sim.sh              # → build/mobile/sim/home.{dark,light}.png and app.{dark,light}.log
scripts/mobile/sim.sh --keep       # leaves the simulator booted and the app running
scripts/mobile/sim.sh --warm       # boots, warms Face ID's prompt once, leaves the simulator booted
scripts/mobile/sim.sh --shutdown   # shuts it down again
scripts/mobile/sim.sh --check signer   # the signing key behind Face ID (milestone 6)
scripts/mobile/sim.sh --check crypto   # libsodium in the app, against the Mac's (milestone 7)
scripts/mobile/sim.sh --check touch    # the page's gestures under real touches (milestone 8)
scripts/mobile/sim.sh --check flow     # the approval flow on the core, signed and checked (milestone 9)
scripts/mobile/sim.sh --check flow-tamper   # the same with the answer changed on the way: refused
scripts/mobile/sim.sh --check flow-cancel   # Face ID cancelled, then Allow again: asked again, allowed (milestone 12)
scripts/mobile/deps-ios.sh         # libsodium for the simulator and the iPhone (sim.sh runs it)
(cd src/drivers/mobile && CFIRE_CXX="$PWD/../../../scripts/mobile/cxx.sh" FLINT_MOBILE_PKGS=libsodium \
   PKG_CONFIG_PATH= PKG_CONFIG_LIBDIR="$PWD/../../adapters/pkgconfig/ios-sim" cfire build --target ios-sim)
                                   # the bundle alone → build/mobile/FlintMobile.app
```

**Face ID's first prompt after a boot** (milestone 102). In the simulator iOS's own Face
ID prompt is slow to come up the first time after a boot: past iOS's own 5 s coreauthd
gives up (`UI activation timed out`, LA -1000) and the app's answer is refused
`signer_unavailable`; every prompt after it comes up at once. `sim.sh` warms the prompt
once per boot before any check that asks for Face ID (signer, the flow checks, approve):
the app's signer mode, launched until coreauthd scans (at most three launches), a
matching face, stopped. A line of checks boots and warms once (`--warm`), runs every
check on that boot and ends with `--shutdown`, as `scripts/checks-for-diff.sh` prints
it; a check run alone on a simulator it boots itself warms it first. On a simulator
booted by hand, run `--warm` before the checks. The checks themselves take no retry:
a prompt that does not scan fails them.

- The app has its own `build.cf` in `src/drivers/mobile/` (DM-017); the root `build.cf`
  knows nothing of it, so the desktop's `cfire build` and `cfire test` stay as they were.
- `sim.sh` writes the version (`scripts/version.sh --write`), builds, boots
  `$FLINT_SIM` (a name or UDID; default iPhone 17) headless, pins the status bar to
  10:21, installs, and launches once per theme with the app's console in the log. It
  waits for `flint-mobile: page ready` (the page's `page_ready` call after home is
  drawn), takes the screenshot and checks that the version the app logged is
  `version.cf`'s. A simulator it booted is shut down at the end.
- Inside the app every call goes to the core (`backend/rpc.js`, milestone 9), over the
  fake relay's machines. The version shows as one line at the end of home, only in the
  app.
- iPhone only, portrait: on an iPad it runs as an iPhone app (roadmap: an iPad layout).
- `cfire test` has no iOS target: the core's tests run on the Mac (DM-016, DM-018).
- Every app build goes through `scripts/mobile/cxx.sh` as `CFIRE_CXX`: it takes out the
  quotes cfire leaves around the iOS sysroot (CFI-002, still at v0.13.3) and, with
  `FLINT_MOBILE_ENTITLEMENTS`, links the simulator's entitlements (`sim.entitlements`,
  a keychain group) into the binary, where the simulator reads them (CFI-003). With
  `FLINT_MOBILE_PKGS` it adds the pkg-config flags cfire gives an iOS target none of
  (CFI-004), from `PKG_CONFIG_LIBDIR`: `pkgconfig/ios-sim` or `ios`. A plain
  `cfire build --target ios-sim` fails on the signer's header.

**The signing key** (milestone 6). The `Signer` port (`src/ports/signer.cf`) is
implemented on iOS only, by `src/adapters/signer/` (CFI-001): a P-256 key per pairing id,
in the Secure Enclave on an iPhone (`.privateKeyUsage | .userPresence`: Face ID, Touch ID
or the passcode on every signature), a software stand-in in the simulator that a device
build does not contain (DM-020). Its signatures are raw `r ‖ s` with a low `s`
(`signature.cf`, tested on the Mac with `cfire test src/adapters/signer`).

- `sim.sh --check signer` launches the app with `FLINT_MOBILE_CHECK=signer`
  (`src/drivers/mobile/check.cf`): it makes a key, signs protocol §5.3's bytes, signs
  again, deletes the key, and logs each step. The script enrols the simulator's Face ID,
  shows a matching face to the first prompt and verifies the signature with openssl
  (`scripts/mobile/verify-signature.sh`: verifies, fails over a changed byte, low `s`),
  then a face not recognised to the second, taps the alert's *Cancel* (AXe, milestone 8)
  and checks nothing was signed and the refusal is `signer_cancelled`. Screenshots:
  `build/mobile/sim/faceid.{asking,refused}.png`.
- `scripts/mobile/device.sh [--check signer]`: the app on the owner's iPhone with
  `cfire run --ios-device`, signed with what `~/.config/flint-mobile/signing.env` holds
  (identity, provisioning profile, optionally bundle id and device; DM-004, the script's
  header lists the names). With `--check signer` the owner approves the first prompt and
  cancels the second; the script verifies the signature, the refusal and the delete.

**libsodium on iOS** (milestone 7). `scripts/mobile/deps-ios.sh` builds libsodium 1.0.22
static for `iphonesimulator` and `iphoneos` (arm64, iOS 17), from the version, URL and
SHA-256 pinned in `scripts/deps-macos.sh`, into `build/deps/ios-sim-arm64` and
`ios-arm64`, and checks each archive's platform. The app calls the desktop's crypto
adapter (`adapters/crypto`), which gained `crypto_kx` and `sodium_pad` (DM-021).

- `sim.sh --check crypto` launches the app with `FLINT_MOBILE_CHECK=crypto`
  (`src/drivers/mobile/check_crypto.cf`): key pairs from fixed, public seeds, the phone's
  session keys (protocol §3.1), an m2p envelope sealed on the Mac opened (§3.2: header as
  additional data, 512-byte padding) and refused once changed or renumbered, and a p2m
  envelope sealed for the Mac. `scripts/mobile/envelope.py verify` checks the log with the
  Mac's own libsodium (Homebrew's, through ctypes): the keys match, the app's envelope
  opens, and it is refused changed, renumbered or turned around. `envelope.py vectors`
  printed the values the check and `kx_test.cf` hold.
- `scripts/mobile/device.sh --check crypto`: the same on the iPhone, nothing to answer on
  the phone; the script verifies the log the same way.

**Touch in the simulator** (milestone 8). Real touches come from
[AXe](https://github.com/cameroncooke/AXe) (`brew install cameroncooke/axe/axe`; DM-022):
HID events into a headless simulator, the path a finger takes, so WebKit's own touch
handling is what is checked. `sim.sh --check touch` and `--check signer` need it.

- `sim.sh --check touch` launches the app with `FLINT_MOBILE_CHECK=touch` in each theme.
  The page then notes each screen it shows, with the rectangles of what can be tapped,
  and what each gesture did (`page_note`, `flint-mobile: touch …` lines); nothing is
  noted in any other launch. `scripts/mobile/touch.py` reads the notes and touches:
  a 1.1 s press on a request across the clock's redraw, a short pull down (springs back),
  a long one (Later, B3.6's toast), the toast, Deny, Back, forge's root request, root's
  hold let go at 1 s (the fill near half, nothing else) and held 2.5 s (Face ID comes
  up). It stops there: answering Face ID is `--check flow`'s, once per run, since the
  first prompt after a cold boot can outlast iOS's own 5 s (roadmap). Each step prints a
  `diag:` line; each `pointerdown` note names the element under the finger and the
  layer's scroll. Screenshots: `build/mobile/sim/ticket-root.{dark,light}.png`.
- `scripts/mobile/find-label.py <udid> <label>` finds a system alert's button by its
  label (the Face ID alert is outside the app's accessibility tree, so `axe tap --label`
  cannot see it; `axe describe-ui --point` can).
- What WebKit does differently from Chromium, fixed in `main.js`: a pull down at the top
  of the ticket was taken by the scroll view (`pointercancel`, no `pointerup`), and the
  once-a-second redraw lost a tap whose node it replaced under the finger (no `touchend`,
  no `click`). The status bar's ink needed nothing on iOS 27 (DM-022).

**The ticket against a faked relay** (milestone 9). The app runs spec 1's flow on the
core: `main.cf` binds contract.js's calls (`mobile_machines`, `mobile_machine`,
`mobile_pending`, `mobile_request`, `mobile_answer`, events as `mobile:event`) to
`application.phone_*` over the fake relay (`adapters/relay`), which plays the paired
desktops with spec 1's scenario; the Mac's request carries protocol §5.3's machine,
device, request id, command and nonce. An Allow builds the approval's bytes from what
the ticket showed (`domain.approval_bytes`, the command hash through libsodium), signs
them behind Face ID (milestone 6's key, one per machine, made at start), and the fake's
desktop checks the answer with `application.desk_check_answer` (§6), whose signature
check is Security.framework in the app (DM-023). `cfire test` covers each layer on the
Mac: `src/domain` (§5.3's 248 bytes field by field, §6's codes in order),
`src/application` (signed what was shown, tampered, replayed, cancelled), `src/adapters/relay`,
`src/adapters/crypto` (§5.3's command hash) and `src/adapters/signer` (r ‖ s ↔ DER).

- `sim.sh --check flow` (light theme): `touch.py`'s flow taps the Mac's request, 1 h and
  Allow, answers the system's Face ID with the enrolled face, and checks the result, the
  grant's hour on the phone's clock, the command's line (`ran`) and the desktop's verdict;
  then Back, forge's root request, 2 min, the 2 s hold, Face ID, root for 2 minutes and
  the desktop's verdict on it (`result-root.light.png`).
  `verify-flow.py` then checks, with openssl and no code of the app's, that the desktop's
  rebuilt bytes are §5.3's but for the expiry and that the signature verifies over them.
  → `build/mobile/sim/flow.log`, `result-flow.light.png`.
- `sim.sh --check flow-tamper`: the fake relay turns 1 h into 4 h on the way; the answer
  is refused (`bad_signature`), the ticket stays with its time, nothing runs, and the
  signature verifies over the 1 h the phone signed, not the 4 h the desktop saw.
  → `flow-tamper.log`, `ticket-refused.light.png`.
- `sim.sh --check flow-cancel` (milestone 12): Allow, a face not recognised, the system
  alert's *Cancel* tapped (`find-label.py`), the ticket back to its choice with no notice
  and the core's refusal `cancelled`, Allow again, a new Face ID scan, allowed and the
  desktop's verdict once; `verify-flow.py` checks the signature as `flow`'s. In the flow
  checks the page also notes each click, the Allow it took and its call to the core, the
  core logs `flow answer start`, and sim.sh streams coreauthd and
  LocalAuthenticationUIService into `<check>.coreauthd.log`, from which `touch.py` counts
  each scan.
  → `flow-cancel.log`, `faceid-alert.light.png`, `ticket-cancelled.light.png`,
  `result-cancel.light.png`.
- `scripts/mobile/device.sh --check flow`: the same flow on the iPhone, by hand; Ctrl-C
  once `flow ran` shows, and the script checks the Secure Enclave signed it and runs
  `verify-flow.py`.
- In the flow checks only, the app logs the desktop's side (the scenario's invented
  bytes, the public key, the signature). Times are the wall clock (DM-025).

**The relay on the server** (milestones 11 and 13, DM-036, DM-040, DM-041; protocol
§7). `flint-vault-server` serves a `Router`: `GET /v1/relay/ws` with `Upgrade:
websocket` is admitted by the gate and a token before the 101 (the vault token with
`?machine=<id>` for a desktop, a device token for a phone; 401, 404, 429; 400 for another
method), the `/v1/relay/` routes go to the relay's use cases, and every other request
reaches the vault's plain handler as before. Always on (DM-031): until a desktop
registers, nothing is written and no `relay/` folder exists.

- **Where it lives.** The hub in memory (pending pairings, mailboxes and the `state`
  slot, who is online, presence) in `application/vaultserver/relay_hub.cf`; the routes,
  the tokens and the upgrade's admission in `relay_routes.cf`; machine and device records
  (a device's token as its BLAKE2b hash) in `<data>/relay/machines/` and
  `relay/devices/` through `ports.RelayStore` (`adapters/serverfs/relay_store.cf`); the
  session threads in `drivers/vault-server/relay_ws.cf`.
- **The socket.** One session thread per socket takes turns (DM-040): it sends what the
  hub holds for its end, waits up to 100 ms for a frame through `serverfs.relay_wait_frame`
  (CF-233's shim: cfire's `Conn` closes on a read timeout, cannot be sent on from another
  thread and hides a pong), pings every 25 s (`FLINT_VAULT_RELAY_PING_MS` for the checks)
  and drops an end after two pings with nothing back. It reads the records again every
  5 s, so a device `relay remove` took away is told `unpaired` and closed.
- **The log:** one line per relay route (method, path, status, time, size, the reply's
  code), one at each 101 and one at each close (the end, why, counts). Never a token, an
  offer or a `box`.
- **The commands:** `flint-vault-server relay devices [--json]` (device, machine, when
  paired; never the token's hash) and `relay remove <device or a prefix> [--yes]`.
- **Caps** (DM-041): a message 64 KB (close 1009); a mailbox 256 messages and 1 MB, the
  oldest dropped, nothing past 30 minutes; 16 pending pairings of at most 10 minutes; 32
  machines; 32 devices; one socket per end (a new one replaces it, close 4000); 16
  desktop sockets on the vault token; 5 offers per client in 10 minutes; 32 sockets in
  all (`max_websockets`).

```sh
scripts/mobile/relay-e2e.sh                    # the real binary, driven by relay-run.py; FLINT_SERVER_IMAGE=… for the image
(cd scripts/mobile/repros/router-ws && cfire test .)   # the shape: Router.ws + Router.all keeps every plain reply
scripts/server-image.sh                        # the server's image, relay included: FLINT_SERVER_IMAGE=… for relay-e2e.sh
FLINT_RELAY_TOKEN=… scripts/mobile/ws-client.py ws://127.0.0.1:8787/v1/relay/ws status
scripts/mobile/sim.sh --check ws               # cfire's client in the app: ws://, wss://, the relay
```

- `relay-e2e.sh` runs a server on loopback with a 1 s ping and `relay-run.py` against
  it: a pairing through the routes, two sockets with a message both ways at once, the
  mailbox after a reconnect and its acks, the `state` slot, the caps, a wrong token, an
  expired pairing, unpairing by the route and by `relay remove`, a silent end dropped; then
  the vault routes beside it and the log (no token, no box, no offer). A failure prints
  the server's relay lines and, for the unpaired socket, the client's timeline (`diag:`).
- `ws-client.py` is a small client on Python's standard library that sends the token at
  the upgrade, which cfire's client cannot (CF-213 in main's `docs/cfire-upstream.md`).
  The token comes from `$FLINT_RELAY_TOKEN`, never the command line; `relay-run.py`
  loads it.
- The relay ships in the server's own image, `scripts/server-image.sh` (the release's
  version and `latest`), since milestone 97; spec 3's `mobile-<version>` tags (DM-032)
  and their script are gone.
- `sim.sh --check ws` runs `check_ws.cf` against three servers on the Mac's loopback: an
  echo server with no token (`ws-echo-server.py`), the same under TLS with a throwaway
  self-signed certificate, and `flint-vault-server`. Found on cfire 0.12.7, unchanged at 0.13.3 (DM-039): `ws://`
  connects and holds; `wss://` fails, because cfire's TLS `dlopen`s OpenSSL, which iOS
  has none of (CFI-008); the relay refuses the client with 401 (no `Authorization`,
  CF-213). The script asserts the first and the third and reports the second as it is.
- So the app's relay client cannot be `core:net/websocket` on 0.12.7 or 0.13.3: milestone
  14 put it on `URLSessionWebSocketTask` (DM-043), below.

**The relay's client** (milestone 14, DM-043). The core seals and opens the envelope
(`application/mobile_envelope.cf`: the message padded to 512-byte blocks, XChaCha20-Poly1305
under the end's `tx`, the header as additional data, `seq` per direction) and runs the
client (`application/relay_client.cf`), the same for both ends over `ports.RelaySocket`:

- **Opening:** the end's token in `Authorization` at the upgrade, at most 10 s.
  `https://` becomes `wss://`; `http://` only to `127.0.0.1` or `localhost` (the checks).
  A desktop names its machine.
- **Trying again:** after a drop or a failed open, 1 s doubling to a minute; a 429 waits the
  minute. It **stops for good** on 401, 403 or 404 (a token or machine trying again cannot
  fix, and each try is a bad token in the server's gate), on `unpaired` (4001), on another
  socket of the same end (4000) and on a refused frame (1008, 1009).
- **Sending:** frames sent while down wait in an outbox (the newest 256) and go first, in
  order, once up.
- **Taking:** `relay_take` opens an envelope and acks it; a repeat (the relay sends the
  mailbox again on each socket until acked) is acked again and dropped.
- **The socket:** `adapters/relaysocket` over `URLSessionWebSocketTask`: the system's TLS
  and trust store, the header, a refused upgrade's HTTP status. It is Objective-C++, which
  cfire builds for any program that imports `ext:webui` (the app, the macOS GUI). On
  Linux and Windows the desktop's socket is libcurl's WebSocket (milestone 15, DM-045),
  through the same libcurl as the remote vault's shim.

```sh
scripts/mobile/link-e2e.sh                     # both ends on the Mac against a server on loopback
scripts/mobile/sim.sh --check relay            # the app as a paired phone; FLINT_MOBILE_RELAY_REMOTE=https://… adds a real server
scripts/mobile/sim.sh --check crypto           # the envelope through the core in the app, against envelope.py
FLINT_RELAY_TOKEN=… scripts/mobile/relay-pair.sh <base> <machine> <out-dir>   # a device paired through the routes
```

- `link-e2e.sh` builds `scripts/mobile/link-check` (a workspace of its own that imports
  `ext:webui` only to be built as Objective-C++) and runs both ends through the core and
  the Mac's libsodium, 17 checks:
  - each end connects with its token; the presence and machine frames;
  - a message each way;
  - the mailbox after a reconnect, in order, and not sent again once acked;
  - a message taken but not acked, sent again and dropped as a repeat;
  - 401 and 404 stop; no server retries in a second;
  - `relay remove` gives `unpaired` and a stop;
  - no token in the server's log.
- `sim.sh --check relay` runs `check_relay.cf`: the app pairs through `relay-pair.sh` with
  a server on the Mac's loopback, while `link-check`'s desktop role plays the desktop. The
  check:
  - connects, opens the desktop's sealed hello and seals a reply the desktop opens;
  - opens `wss://` through the system's TLS to an echo server whose throwaway CA (RSA:
    `simctl` refuses an EC root) the script adds to the simulator's trust store;
  - is refused as `tls` by an untrusted certificate;
  - with `FLINT_MOBILE_RELAY_REMOTE`, a real server: the 401 of a token that is no one's,
    read through its proxy. The host is never written into the repo or a log line.

**Pairing, the desktop's side** (milestone 15, protocol §2, DM-045 to DM-047). *Settings →
Phone* (designs 29a–29d) pairs an iPhone with the open vault through the server it syncs
with; a vault kept only on this computer gets 29a1 and a link to Settings → Vault.

- **Start:** the machine's id and box key `D` are made with the first pairing and kept in
  the vault's pairing file; the machine is registered and a pairing made on the server
  for ten minutes; the page gets the `flint-pair:1:` link (QR and Copy). The link holds
  the pairing's secret `s`, so it reaches the page only from `phone_pair_start`, while the
  modal waits, and no log names it (DM-047).
- **The answer:** the page asks once a second; the core opens the phone's offer with `D`,
  checks its MAC with `s`, its keys' shape and its name, and shows the 12-digit code.
  An offer that fails any of it is refused (29b4b) and the pairing dropped on the server.
- **They match:** the server activates the phone's token; the phone (`P`, `S`, its device
  id, name, `seq` counters, *Approve from this phone* off) goes into the pairing file,
  and the relay loop sends it `hello`, sealed. *They don't match*, *Cancel* or ten minutes
  drop the pairing on the server and keep nothing.
- **The pairing file** is `<config folder>/mobile/<vault id>.pairs` (0600 in a 0700
  folder), XChaCha20-Poly1305 under a 32-byte key kept as one row of the activity file's
  `meta`, so it is as encrypted as the activity file and a new master password carries it
  with no step of its own; its additional data names the vault (DM-046).
- **The relay's connection** is one loop in the GUI (`phone.cf`): open only while the
  vault is unlocked, syncs with a server and has a phone; closed on a lock, on the last
  unpair, on a disconnect. Messages from a phone are opened, acked and their `seq` kept;
  milestone 17 reads answers.
- **Unpair** removes the device on the server (its socket closes `unpaired`, 4001) and
  then here; the other phones are untouched.

```sh
FLINT_E2E_ONLY=phone scripts/gui-e2e.sh      # the screen against a scripted phone and a local server (32 checks)
scripts/mobile/curl-ws-e2e.sh                # libcurl's socket against a local server (Homebrew's curl on the Mac)
python3 -I scripts/mobile/envelope.py pair   # §2's MAC, code and key id for the fixed test keys
```

- The `phone` run starts a `flint-vault-server` and `pair-phone.py` (the phone's side of
  §2 with the Mac's libsodium, over a control port the page calls) and checks: 29a1, the
  vault connected, 29a2, the link's payload, the code equal on both ends, 29b3, the
  phone opening the machine's `hello` (its key id the phone's, padded to 512), 29a3 and
  its key id, *Approve from this phone* on, a forged MAC refused (29b4b), codes that
  differ (29b4c), unpair (29c1) and the phone's socket closed 4001. The script then
  checks the desktop's socket opened only after a phone was paired and closed after the
  last unpair, and no log holds the server's token. The token is kept in the OS keychain
  under the run's own service (`Flint e2e phone`), removed at the end.

**The app on TestFlight** (main's milestone 98, D-187). The release build,
`engineer.samaniego.flint.mobile`, goes to App Store Connect (the app *Flint SSH*; on the
home screen it is still *Flint*) and from there to the internal testers through the
TestFlight app:

```sh
sec with APPLE_DISTRIBUTION_P12_BASE64 APPLE_DISTRIBUTION_P12_PASSWORD APPLE_APPSTORE_PROFILE_BASE64 \
         APPLE_NOTARY_KEY_ID APPLE_NOTARY_ISSUER_ID APPLE_NOTARY_KEY_P8 -- \
  scripts/mobile/testflight.sh             # build, sign for the App Store, validate, upload
# … testflight.sh --dry-run                # the same without the upload (without the three APPLE_NOTARY_*, without Apple's check)
```

- Every signing detail comes from the environment (Infisical `/flint` on the owner's Mac,
  DM-004, D-187): the Apple Distribution certificate as a `.p12`, imported into a
  temporary keychain (`scripts/macos/keychain.sh create distribution`) and removed at
  exit, and the App Store profile for the release id; both made in the developer portal.
  It refuses a development or ad hoc profile, and a tree with uncommitted changes.
- The version is the last release's (`0.43.0`, Apple takes `X.Y.Z` only) and the build
  number `scripts/version.sh --build-number`, the count of commits on `HEAD`, so every
  upload from a newer commit of `main` has a new one.
- cfire writes the Info.plist with a fixed version and no `DTCompiler` or
  `UIRequiredDeviceCapabilities` (CFI-010): the script sets them, signs again with the
  profile's entitlements and packs the `.ipa` (`build/mobile/testflight/`).
- The upload is `xcrun altool` with an App Store Connect API key of the Developer role
  (the notarization key in Infisical `/flint` serves); its `.p8` goes to a private
  temporary file and is removed at exit. App Store Connect processes a build in 5-30
  minutes; the internal group gets every build on its own.
- Export compliance: `ITSAppUsesNonExemptEncryption` is `false` in `build.cf` (D-187).
- Each app is signed with its own keychain group only (CFI-011), so the TestFlight app and
  a development build on the same iPhone keep their pairings apart; testflight.sh and
  device.sh narrow the profile's `<team>.*`.
