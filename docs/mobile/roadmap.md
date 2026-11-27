# Flint mobile — roadmap

Everything beyond the current [`spec.md`](spec.md). Specs stay small, each milestone ends
in something to see, and the next spec is drawn from here once the current one ships.
Nothing here is decided until a spec takes it.

## Spec 3 · Pairing and the relay (tentative)

`main`'s milestone 78 shipped (v0.37.0, D-155, D-156) and is merged here:
`flint-vault-server` runs on cfire's `http.Server`, requests at once, the prerequisite of
the WebSocket relay (DM-013). It serves through a plain handler, not a `Router`, and has
no WebSocket; its audit did not cover WebSocket. Before the relay: how a WebSocket joins
that server additively (`Router.ws` beside the handler, or an upgrade inside it), with a
repro in the shape of `tools/cfire-repros/`. Drawn from *Later* once spec 2 ships; it
likely pulls these:

| Milestone | Delivers |
|---|---|
| Pairing | The desktop's QR and code (B1.1–B1.3), the phone's side, the keys of protocol §2 |
| The relay on the open server | The additive WebSocket and routes of protocol §7 |
| The desktop's side | Sending a request to a paired phone, checking the answer (§6), the grant as today |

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
- **Design gaps the protocol found** (milestone 4), for the Claude Design chat: a home
  or ticket for an approval that only the computer can answer (`desk_waits`, DM-011), the
  root ticket when Flint has no sudo password (*Allow it at the computer*), the
  Face ID step when the phone uses Touch ID or the passcode (DM-012), the message when a
  removed passcode has deleted the key (re-pair), the live view's separator between what
  ran before and what arrives now (DM-014), and the log's *open Flint there* when the
  machine is off. B5.3's host address and
  caller chain are not carried (`protocol.md` §10): drop them from the screen.
- **The app in English and Spanish** (owner, 2026-11-26), like the desktop (main's spec
  v17): the device's language, Spanish for Spanish and English for every other one, by
  the desktop's rules (`language_of_locale`) and the same shape of catalog. Two parts:
  (1) the page's strings out of the views into an en/es catalog, with screenshots in
  both languages; now spec 2's milestone 10 (DM-019); (2) choosing the language in Settings, with the Settings
  screen (B8.2), after a Claude Design pass adds the choice to it.
- **An iPad layout of its own**, never a stretched iPhone page (owner, 2026-11-26): the
  same screens arranged for a large screen (the rail as a sidebar, home and the ticket
  side by side), in `app.css` by size plus a view that composes the existing ones; the
  core and the RPC do not change. Until then the app is iPhone only and runs on an iPad
  as an iPhone app (DM-017). Needs the design chat for the arrangement.
- **Forward secrecy for the relay:** the session keys are static per pairing
  (`protocol.md` §3.1); a ratchet or periodic re-keying if that ever matters.
- **`shots.sh` takes a blank screenshot now and then** (milestone 4: 9 of 46 app shots in
  one full run were the empty frame, 12 KB; the same shots rendered when run alone with a
  filter). Not understood yet. Rule 9's diagnosis pass: one shot with `--enable-logging
  --v=1` and the server's log, to see whether the modules load before the virtual-time
  budget ends; likely the one-threaded `http.server` under Chromium's parallel requests.
  Until then, check each app shot's size before comparing.
- **`sim.sh --check touch`: the system's Face ID prompt sometimes never comes up**
  (2026-11-27, `mobile-bundle-id`; next: its own branch `mobile-touch-flaky`). In the
  dark run, the first after a cold boot, root's hold reached `ticket faceid`, but
  coreauthd logged `showUI result: … Code=-1000 "UI activation timed out after 5
  seconds"` and the app got `signer_unavailable (Authentication failure.)`; a second hold
  9 s later timed out the same way, so it is not just a slow first prompt. In other runs
  the same step passed (3 faces), and the flow check, also from a cold boot, got its
  prompt. Unknown cause. Rule 9's diagnosis pass: the full coreauthd + SpringBoard log
  around `showUI`, and a screenshot at `ticket faceid`, to see whether SpringBoard
  receives the request and what holds it (AXe's HID session after many touches is a
  suspect: the flow check touches far less before its prompt).
- **`sim.sh --check touch`: the short pull down sometimes gets `pointercancel`**
  (2026-11-27, same branch): the light run's 60 pt pull from (201, 140) logged
  `pointercancel touch` and `swipe cancelled 12`, the milestone 8 symptom; the run before
  it passed. The pull starts at a fixed point, not one the page notes. Diagnosis pass: note
  the element under (201, 140) and the layer's scroll position at `pointerdown`, and start
  the pull from a noted rectangle.
- **The status bar's ink on iOS 17–25** (milestone 8): on iOS 27 the status bar turns its
  ink to the content under it by itself (white over root's hatch in both themes, dark on
  a light home), so the app sets nothing. Earlier iOS follows the system's appearance
  only, which would leave dark ink on the hatch in light mode. Check on an older
  simulator runtime or the owner's iPhone if it runs one; the fix then needs
  `set_status_bar_style`, which cfire's `ext:webui` lacks (CFI-005).
- **The page redraws whole every second** (milestone 8): `mount` replaces home and the
  layer each tick, which is why a tap could be lost under iOS WebKit; the tick now waits
  for the finger. Updating only the countdowns in place would remove the cause, and the
  short freeze of a countdown during a hold.
- **The envelope in the core** (milestone 7): protocol §3.2's additional data, the `seq`
  rules and the 512-byte padding are built in `src/drivers/mobile/check_crypto.cf`, for its
  check only. When the relay carries messages (spec 3), they move into the core beside
  milestone 9's approval bytes, tested on the Mac against `envelope.py`'s vectors, and the
  check calls them.
- **A refused answer's own screen** (milestone 9): when the desktop refuses an answer
  that leaves the request waiting (`bad_signature`, `periods_off`, `no_password`,
  `not_allowed`, `locked`, `bad_duration`), the page goes back to the ticket and says
  nothing; `closed` and `expired` close it. The design has no screen for them: a prompt
  for the Claude Design chat, then the words in M10's catalog.
- **Cancel on the page, under a finger** (milestone 9): a cancelled Face ID returns the
  ticket to its choice (`cancelled`, main.js), checked in `application` with a fake
  signer and on the iPhone by hand; `sim.sh --check flow` does not tap the system
  alert's Cancel as `--check signer` does. Worth adding with the refusal screen.
- **The desktop's verifier** (milestone 9): `application.desk_check_answer` is the §6
  check the desktop will run; on the desktop its `ApprovalVerifier` is OpenSSL (DM-005),
  an adapter that spec 3's "desktop's side" adds, tested against §5.3's signature. The
  app's Security.framework verifier (DM-023) goes with the fake relay.
- **Each pairing's own id for the signing key** (milestone 9): with no pairing yet, the
  app makes one key per fake machine under the machine id. Pairing (spec 3) keys it by
  the pairing id (§2, DM-005) and stores the device id and colour on the phone, which
  the fake relay holds today (`MobilePeer`).
