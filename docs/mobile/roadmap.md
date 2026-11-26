# Flint mobile — roadmap

Everything beyond the current [`spec.md`](spec.md). Specs stay small, each milestone ends
in something to see, and the next spec is drawn from here once the current one ships.
Nothing here is decided until a spec takes it.

## Spec 2 · The app, on cfire 0.12.7

Starts once `main` runs cfire 0.12.7 and has been merged here (DM-002). 0.12.7 adds what
0.12.2 lacked for iOS: `InfoPlist`, `Entitlements`, `ProvisioningProfile`, `SignIdentity`,
`IosMin`, `Frameworks`, `Resources` on `build.Executable`, and device install and launch
through `devicectl`. Check each against Flint before relying on it; gaps go to
[`cfire-upstream-ios.md`](cfire-upstream-ios.md).

- **The page in the simulator.** `src/drivers/mobile/main.cf`, an `ext:webui` app that
  serves spec 1's page with the design's assets, `NSFaceIDUsageDescription` in its
  Info.plist, one RPC round trip (the app's version from the core). Open question: whether
  the app is a target in the root `build.cf` or a nested one: `cfire test` links the union of
  every executable's `PkgConfig`, so an iOS-only package must not break the desktop's tests.
- **libsodium on iOS.** The pinned 1.0.22 of `scripts/deps-macos.sh` (same SHA-256), built
  static for `iphoneos` and `iphonesimulator`, reached through
  `src/adapters/pkgconfig/ios-sim/` and `ios/`; the existing crypto adapter running in the
  simulator; a device build that links.
- **A key that signs behind Face ID, on the iPhone.** The shape of DM-005; a simulator
  stand-in marked dev-only (the simulator has no Secure Enclave); a device build with the
  owner's free personal team, read from outside the repo (DM-004).
- **The page's gestures in WebKit.** Spec 1 checks the swipe down (Later) and root's
  hold in Chromium only; in the simulator, check them with touch (WebKit has no
  `touch-action: pan-up`, so the swipe may need touch events), and the status bar's ink
  over root's hatch, which on a device the page cannot draw itself.
- **The ticket against a faked relay.** The approval request and its canonical signed bytes
  in the core (cfire tests); a `Relay` port with an in-memory fake; spec 1's flow wired
  to it through RPC.

## Later, in no order

- **Pairing:** the desktop shows a QR (`flint-pair:1:…`); the phone scans it, or takes it
  pasted (the simulator has no camera); the code to compare (B1.2); a second machine (B1.3).
- **The relay on the open server:** additive routes on `flint-vault-server` that pass opaque
  blobs between a paired phone and its machine; the desktop's one outbound connection.
- **The desktop's side:** the pairing screen, sending a request to the phone, verifying
  the answer and creating the grant as today.
- **Home and heartbeat** per machine: agent working, waiting for you, idle, vault locked,
  Flint not running (B2.1, B2.2, B8.1).
- **The log**, read from the desktop's activity database on demand (B5.1–B5.5).
- **A ticket that runs out** while it is open: the expired screen (B4.3). Spec 1 only
  closes the ticket and goes home.
- **Active grants and Stop** (B6.1–B6.3); the Stop buttons on the result screens.
- **Settings, ntfy, unpair** (B8.2–B8.4).
- **Push** through APNs (needs the paid Apple account), the content-free lock-screen notice
  (B3.1), Live Activities and the Dynamic Island (B7.1–B7.3), TestFlight.
- **Unlocking from the phone** (in `mobile-approver.md`): only after approving works, and
  only with its own threat-model pass.
