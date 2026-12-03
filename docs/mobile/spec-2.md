# Flint mobile — spec 2: The app, on cfire 0.12.7

Spec 2 of the app (a sibling project in Flint's repository, DM-015). It covers this spec
only; everything beyond it lives in [`ROADMAP.md`](../../ROADMAP.md) §11. Spec 1 (Foundations,
milestones 1–4): [`spec-1.md`](spec-1.md).

What the app is: `../flint-cloud/docs/mobile-approver.md`. The project's rules:
[`README.md`](README.md). The protocol it builds: [`protocol.md`](protocol.md).

## Problem

Spec 1 showed the page, the approval flow and the protocol in a browser. Before the
server or the desktop is touched, the app must show it is real: built in cfire for iOS,
running in the simulator and on the owner's iPhone, signing behind Face ID with a key
that never leaves the phone, and sealing with libsodium. If one of those fails, it fails
here, where dropping the app costs nothing outside `docs/mobile/` and `src/drivers/mobile/`.

## Scope

**In (spec 2):**
- The app: an `ext:webui` executable that serves spec 1's page from its bundle, in the
  simulator and on the owner's iPhone.
- The signing key of DM-005: P-256 in the Secure Enclave, every signature behind Face ID
  (`.userPresence`, DM-012), with a dev-only stand-in in the simulator.
- libsodium 1.0.22 on iOS and the existing crypto adapter running there.
- The page's gestures under iOS WebKit with touch.
- One approval end to end inside the app against a faked relay: the canonical bytes
  (protocol §5) computed by the core, signed by the key, the answer checked.
- The app in English and Spanish, by the device's language (DM-019).

**Out (spec 2), in [`ROADMAP.md`](../../ROADMAP.md) §11:** the real relay and any change to
`flint-vault-server` (it waits for main's milestone 78, D-155), pairing, the desktop's
side, push and APNs, the log, active grants and Stop, settings, unlocking from the phone.

## Stack

| Choice | Why | Rejected |
|---|---|---|
| **cfire 0.12.7, `ext:webui`, target `ios-sim` / `ios`** | Main's pin (D-154); 0.12.7 brings `IosMin`, `InfoPlist`, `Resources`, `Entitlements`, signing and `cfire run --ios-device` (CF-249, CF-250), which 0.12.2 lacked (DM-002) | Swift or SwiftUI shell around the core: a second language and toolchain for one app |
| **The app's own `build.cf`, nested in `src/drivers/mobile/`** | DM-015: the desktop's build and `cfire test` never link an iOS-only package; milestone 5 checks cfire supports it | A target in the root `build.cf` (`cfire test` links the union of every executable's `PkgConfig`) |
| **The page of spec 1, unchanged in shape** | Plain HTML, CSS and ES modules for WebKit on iOS 17+; `backend/rpc.js` (same calls as `contract.js`) replaces the fake inside the app, the fake stays for the browser | A bundler or framework |
| **Design assets copied by `Resources`** | One copy in `docs/mobile/design/assets/` (DM-003); the build copies it into the bundle | A second copy in the app's folder |
| **The Secure Enclave key through a native shim** | cfire 0.12.7's `core:keychain` has `authenticate_biometric()` (a yes/no prompt) but no key bound to biometrics; the shim goes in `src/adapters/`, tagged `CFIRE-UPSTREAM: CFI-001` | A yes/no Face ID prompt before a software key (DM-005 rejected it) |
| **libsodium 1.0.22, static, built for `iphonesimulator` and `iphoneos`** | The version and SHA-256 pinned in `scripts/deps-macos.sh`; reached through `src/adapters/pkgconfig/ios-sim/` and `ios/` (CF-031 pattern) | CryptoKit for the box and kx (two implementations of one protocol) |
| **Checks by layer (DM-016)** | See *Checks* below | Every test in the simulator |

## Checks

Each thing is checked where it can behave differently, and nowhere slower (DM-016):

| What | Where |
|---|---|
| The core's logic: canonical bytes, the `Relay` port and its fake, protocol messages | `cfire test` on the Mac, like the desktop's suites |
| The page: views and flow | Headless Chromium, `scripts/mobile/flow.sh` and `shots.sh`, as in spec 1 |
| What only iOS has: the app starts and serves the page, the RPC, libsodium built for iOS, touch gestures in WebKit, the status bar | The simulator, driven by a script (`xcrun simctl`: boot, install, launch, the app's log, screenshots) |
| The Secure Enclave and real Face ID | The owner's iPhone (developer mode, free personal team), by the owner |

Playwright's WebKit on the Mac may speed up iterating on gestures; it is not iOS WebKit,
so it never replaces the simulator's check.

## Architecture

- **`src/drivers/mobile/`**: the app's `main.cf` and its `build.cf`; `ui/` is spec 1's page.
  `main.cf` binds the RPC calls of `contract.js` to the core.
- **The core** (`domain/`, `application/`, `ports/`): the canonical approval bytes and the
  answer's checks (protocol §5–§6), and a `Relay` port. In spec 2 the port's only
  implementation is an in-memory fake that plays the desktop: it hands the app a request
  and checks the signed answer.
- **A `Signer` port**, implemented on iOS by the Secure Enclave shim (`_ios.cf`) and in the
  simulator by a stand-in that refuses to build for `ios` (dev only).
- **The crypto adapter** (`adapters/crypto`, libsodium) unchanged, built for iOS.

## Principles

Main's Principles in `docs/spec.md` apply to code in this project. In addition:

1. **(owner review)** The phone never holds the master password, the vault key or anything
   decrypted from a vault.
2. **(owner review)** The signing key's private part never leaves the phone: never
   exported, logged, sent or shown, and every use needs Face ID.
3. **(owner review)** What the phone signs binds the request id, a hash of the command,
   the host, root or not, the duration, an expiry and a nonce, in one canonical encoding
   defined once and covered by tests.
4. No Apple account, team id, Apple ID or certificate name in code, docs or commits (DM-004).
5. Server and desktop changes are additive, and main's state files are never edited here.
6. The page reuses the design's tokens, fonts and icons from `docs/mobile/design/`, never a
   redrawn or second copy, and follows its rules: grant durations, root's hold and minutes
   only, *until locked* with no countdown, notifications with no content.
7. Neither the page nor the app loads anything from the network in spec 2: fonts, icons
   and data are local or in the bundle, and the relay is a fake.
8. iOS-only code lives in `_ios.cf` files or in the app's own project: the desktop's
   `cfire build`, `cfire test` and `scripts/test.sh` neither change nor link anything for
   iOS (DM-015).

## Milestones

Numbered across specs; spec 1 ended at 4.

| # | Milestone | Delivers |
|---|---|---|
| 5 | **The app in the simulator** | `src/drivers/mobile/main.cf` and its nested `build.cf` (`ios-sim`, `IosMin`, `BundleId`, `InfoPlist` with `NSFaceIDUsageDescription`, the page and the design's assets by `Resources`); one RPC round trip (the app's version from the core) shown on the page; `scripts/mobile/sim.sh` (boot, install, launch, the app's log, a screenshot). Answers the open questions on the nested `build.cf` and on running tests in the simulator. **Check:** the simulator's screenshot of home next to spec 1's shot; the version in the log; the root `cfire build` and `cfire test` unchanged (Principle 8) |
| 6 | **The key that signs behind Face ID** | The `Signer` port; the Secure Enclave shim (P-256, `.userPresence`, one key per pairing id, DM-005) with CFI-001; the simulator's dev-only stand-in; a device build signed from `~/.config/flint-mobile/signing.env` (DM-004), installed with `cfire run --ios-device`. **Check:** in the simulator, a signature over protocol §5.3's bytes verified with `openssl`; on the iPhone, by the owner: Face ID asked on each signature, the signature verified, a cancelled prompt refused |
| 7 | **libsodium on iOS** | libsodium 1.0.22 built static for `iphonesimulator` and `iphoneos` by a script (pinned SHA-256), `src/adapters/pkgconfig/ios-sim/` and `ios/`; the crypto adapter called from the app. **Check:** in the simulator, the `crypto_kx` and envelope of protocol §3 round-trip against values computed on the Mac; a device build links and runs it once |
| 8 | **The gestures in WebKit** | Swipe down (Later) and root's 2-second hold with touch events under iOS WebKit, and the status bar's ink over root's hatch, fixed where WebKit differs from Chromium. **Check:** in the simulator, a scripted touch run (or the owner's, if touch cannot be scripted) through Later and the hold; screenshots of the root ticket in both themes |
| 9 | **The ticket against a faked relay** | The canonical approval bytes and the answer's checks in the core (protocol §5–§6), tested against §5.3's worked example; the `Relay` port and its in-memory fake; `ui/js/backend/rpc.js` with `contract.js`'s calls, so the app runs spec 1's flow on the core: request → ticket → Allow → Face ID → signature → the fake checks it → allowed. **Check:** `cfire test` for the bytes and checks; the flow in the simulator ending in *allowed*; a tampered answer refused; on the iPhone, the owner runs it once |
| 10 | **The app in English and Spanish** | The page's strings out of the views into an en/es catalog of the desktop's shape; the device's language picks it, Spanish for Spanish and English for every other one, by the desktop's rules (`language_of_locale`, main's spec v17); the core's error codes worded in both. Choosing the language in Settings waits for the Settings screen (roadmap, DM-019). **Check:** `shots.sh` and `flow.sh` in both languages (a `?lang=` for the browser); in the simulator, `sim.sh` with the device in Spanish and in another language (English shown) |

## Open questions

- **A nested `build.cf`:** whether cfire 0.12.7 builds a project in `src/drivers/mobile/`
  that imports `../../domain` and the rest. If not, a target in the root `build.cf` with
  the iOS packages kept out of the desktop's link, and a CFI entry (milestone 5).
- **Tests in the simulator:** whether `cfire test` runs a suite on `ios-sim`; if not, a
  small check executable launched with `cfire run` that prints its results to the log
  (milestone 5).
- **The simulator's stand-in key:** a software P-256 key in the simulator's keychain is
  enough for checks; how it is kept out of a device build (a build flag, a file excluded
  from the `ios` target) is decided in milestone 6.
