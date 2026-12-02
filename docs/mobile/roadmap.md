# Flint mobile — roadmap

Everything beyond the current [`spec.md`](spec.md). Specs stay small, each milestone ends
in something to see, and the next spec is drawn from here once the current one ships.
Nothing here is decided until a spec takes it.

## In spec 3

Pulled into [`spec.md`](spec.md) (spec 3, milestones 11–17, DM-030): pairing, the relay
on the open server, the desktop's side, the envelope in the core, the desktop's verifier,
each pairing's own id for the signing key, and Cancel on the page under a finger
(milestone 12: not reproduced, see below).

## Later, in no order

- **Home and heartbeat** per machine: agent working, waiting for you, idle, vault locked,
  Flint not running (B2.1, B2.2, B8.1).
- **The log**, read from the desktop's activity database on demand (B5.1–B5.5).
- **A ticket that runs out** while it is open: the expired screen (B4.3). Spec 1 only
  closes the ticket and goes home.
- **Active grants and Stop** (B6.1–B6.3); the Stop buttons on the result screens.
- **Settings, ntfy, unpair** (B8.2–B8.4): the phone's side; spec 3 unpairs from the
  desktop only.
- **Push** through APNs, only by the owner's hosted service (DM-054): the open server
  never pushes; its users are woken by the desktop's ntfy alert (D-134) and open the app.
  With it: the content-free lock-screen notice (B3.1), Live Activities and the Dynamic
  Island (B7.1–B7.3). TestFlight is separate and needs no push.
- **A local notification while the app is open or just backgrounded** (DM-054):
  `UNUserNotificationCenter`, no APNs, from the relay's socket; what the open-source app
  can do on its own besides ntfy.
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
- **Choosing the app's language in Settings** (owner, 2026-11-26; DM-019): the device's
  language decides since milestone 10, like the desktop's *system*; a choice of English,
  Spanish or the system's comes with the Settings screen (B8.2), after a Claude Design
  pass adds it there. The core then takes the setting in place of the device's tag
  (`domain.app_language`, as the desktop does), for the page and the Face ID prompt.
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
- **`sim.sh --check touch`: the short pull down sometimes gets `pointercancel`**
  (2026-11-27): one light run's 60 pt pull logged `pointercancel touch` and `swipe
  cancelled 12`, the milestone 8 symptom; the runs before and after it passed. Not
  reproduced since. The pull now starts from a rectangle the page measured (under Later),
  and each `pointerdown` note names the element under the finger and the layer's scroll,
  so the next failure explains itself (rule 9). Read that note before anything else.
  (The other finding of that day, the first Face ID prompt after a cold boot taking
  iOS more than its own 5 s to bring up, coreauthd's `UI activation timed out`, was
  handled by moving Face ID's answer out of the touch check into the flow check, once
  per run; `mobile-touch-flaky`.)
- **Cancel, then Allow did not ask again: not reproduced** (milestone 12, rule 9). Seen
  twice by hand on 2026-11-27 (the build at c0242b45, iPhone 18 Pro, outside sim.sh, no
  notes: which element was tapped, and whether the request had run out, are unknown).
  One diagnosis pass with the timeline on (`sim.sh --check flow-cancel`, iPhone 17 and
  iPhone 18 Pro): after the system alert's Cancel the page is back at `choose` with
  Allow enabled, the second tap reaches the core (`flow answer start` twice), coreauthd
  scans again and the answer is allowed. The cancel path in `main.js` is the same in
  c0242b45 but for the notice. flow-cancel stays as the guard; if it is seen again,
  read its notes (`click`, `allow`, `answer start`) and the coreauthd log first.
- **`flow.sh`'s first start timed out once** (milestone 14, rule 9, to watch): the first
  scenario of an English run (`run: Allow (1 hour) on the Mac`) did not see the page's
  `data-ready` within 5 s, after the Mac had been building for an hour; the Spanish run
  right after, `shots.sh` and three English runs then passed (0 of 3; `ui/` unchanged in
  that milestone). `flow.mjs` now prints where the page was when a start times out
  (`diag: the page did not start …`: its readyState, URL, body and `data-ready`). If it
  comes back: read that line; a cold headless Chromium may want a longer first wait.
- **A cold boot's Face ID reads as "not available"** (milestone 12): the first prompt
  after a fresh boot that iOS fails to bring up in 5 s (coreauthd: `UI activation timed
  out`, LA -1000) is refused `signer_unavailable`, and the notice says *Face ID isn't
  available on this phone right now* although a second tap works. Seen in the simulator
  only; whether an iPhone does it is unknown. Possibly a code (and words) of its own,
  *Face ID did not come up, try again*, with the shim keeping -1000 apart.
  Likely the same family (2026-11-29, the move to cfire `v0.13.3`): one `sim.sh --check
  signer` failed with `signer_unavailable (Se ha cancelado la autenticación.)`, a system
  or app cancel (LA -4 or -9) before Face ID scanned, and passed when run again. Its
  coreauthd stream then held only the scan lines; it now takes all of coreauthd's and
  the prompt's, and a failure prints coreauthd's errors, so the next one says which
  (rule 9).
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
- **A refused answer's own screen** (milestone 9): when the desktop refuses an answer
  that leaves the request waiting (`bad_signature`, `periods_off`, `no_password`,
  `not_allowed`, `locked`, `bad_duration`), the page goes back to the ticket and says
  nothing; `closed` and `expired` close it. The design has no screen for them: a prompt
  for the Claude Design chat, then the words in M10's catalog.
- **B1.1e's *Update in the App Store*** (mobile milestone 16): a link from a newer Flint
  shows its error with Continue disabled; the design's button waits until the app is in
  the App Store and has a URL to open.
- **B1.3's home lede, *Approving from this phone is off on <name>*** (mobile milestone
  16): home needs to know whether *Approve from this phone* is on for the machine, which
  the `state` message does not carry yet; with milestone 17, which reads that setting.
- **A paired phone that only watches** (owner, 2026-12-02, at milestone 16's check; for
  milestone 17's plan, where it is reviewed in detail before anything is built): with
  *Approve from this phone* off, the request still reaches the phone in full but marked
  read-only; the ticket shows it with no Allow or Deny, only *Answer at the computer*;
  alerts stay as this roadmap has them. For two phones where only the safer one
  approves, for tests, or to be told on the phone and answer at the desk. Today the
  protocol sends `pending` only as what the phone may answer (§4), so off means the
  request does not reach it; this would change that rule, not the switch's authority. Reviewed at
  milestone 17's plan and not built: with the switch off the phone is sent nothing to
  answer and the requests are counted in `desk_waits` (*waiting at the computer*).
- **Scanning the pairing QR with the camera** (DM-034): spec 3 takes the payload pasted,
  which the simulator needs anyway. Scanning needs an AVFoundation shim (a CFI entry) and
  `NSCameraUsageDescription`, or a QR decoder bundled in the page (Principle 7). Read
  inside Flint's app; the system Camera reaches the app only if it registers the
  `flint-pair` URL scheme (`CFBundleURLTypes`), which would open the paste screen with the
  link filled in, still waiting for *Continue*. Used once or twice per phone, so not
  first (owner, 2026-12-02).
- **The desktop learns a phone's *They don't match*** (milestone 16, the owner's check):
  the phone forgets `P` and `S` and asks the person to cancel on the computer too
  (protocol §2.2 step 5), but nothing tells the desktop, which keeps showing *They match*
  until Cancel or the link's 10 minutes. A phone-side route that drops the pending offer
  (its device token, before the confirm), seen by the desktop's next poll, would end both.
- **An approval from the phone in the activity log** (milestone 17): the log's line says
  the window (`via`), as the activity file has no value for the phone; `phone` and the
  device that signed come with the activity file's new fields (below). The grant itself
  carries `approved_by` and `approved_device` while it lives.
- **The answer's own word when the computer is out of reach** (milestone 17): an answer
  sent while the machine went offline, or with no `answered` in 15 s, says the catalog's
  *The answer could not be sent*; a word of its own (and whether to try again) comes with
  *a refused answer's own screen* above.
- **The fallback polling routes** (`protocol.md` §7.2): for a phone woken in the
  background by a notification, or a proxy that refuses the upgrade. They come with push.
- **The activity file's new fields** (`protocol.md` §11: `jump`, `waited`,
  `grant_duration`, `request`, `grant_stopped`): an appended migration, with the log.
- **The phone sees a locked machine as off** (milestone 15): the pairing file's key lives
  in the activity file, which opens only with the vault, so the desktop's relay loop
  connects only while the vault is unlocked. `state` `lock` (protocol §8) and an
  approval waiting on an unlock need the socket while locked: the machine's relay
  identity and the phones' keys kept apart from the vault's key (a keychain item, like
  the server's token), or the loop holding the book it read at the last unlock.
  Milestone 17 kept it as it is (DM-058): the phone shows nothing of a machine offline.
  **The owner (2026-12-02): to review when it
  comes, dropped if it cannot be done or is too complex.** Flint locks its vault when the
  screen locks (the auto-lock setting), while an agent keeps running, so a request made
  with the Mac's screen locked waits on a locked vault (today ntfy's *Flint is locked and
  an agent waits*). The phone can at most say so (*the vault on <machine> is locked*);
  answering it needs the vault unlocked, which is *Unlocking from the phone* and its
  threat model, or the screen-lock setting off. Whether an agent should keep working
  behind a locked screen at all is the owner's open question. A machine that sleeps
  cannot speak: out of scope.
- **Two gui-e2e steps failed once each, cause unknown** (milestone 15, rule 9; neither touches the app's code): on the Mac, the `vault` run's *browser keys* ("Ctrl+R and F5 echoed by the remote"; known on Windows, never seen on the Mac before) passed in the next run, which now logs the terminal's tail when it times out (`diag:`); on the Windows VM, the `terminal` run's *files view* ("a file's path opens its folder with the file selected") passed in the diagnosis run of `terminal` and `phone` alone. For main's ROADMAP when the app is adopted, or earlier on the owner's word.
- **The pairing QR is never scanned yet** (milestone 15): the page draws it, the app takes
  the link pasted (DM-034); the camera is the roadmap's item above.
- **A `state` older than a queued message, at a reconnect** (milestone 14): the relay
  sends a mailbox's queue, then its `state` slot, while `seq` is one counter per direction
  (§3.2); a `state` sealed before the last queued message arrives after it, at or below
  the last `seq` taken, and is dropped as old. Harmless while the desktop sends its state
  again on each connect (§7.3); if a phone's own state or a long-lived one ever matters,
  take `seq` per slot, or let the relay send in `seq` order.
- **The relay's mailboxes across a restart** (protocol §7.3): in memory by design; a
  restart loses them and the desktop sends its `state` again. If an approval ever waits
  across a server update, keep the `state` slots on disk.
- **A device's last connection in `relay devices`**: the command reads the records on
  disk, which hold no presence; a running server could write the time a device's socket
  last closed, if the owner wants to see a phone that has not come back.
- **A switch to turn the relay off on the server** (DM-031): it is always on; an
  environment variable if a deployment ever needs it off.
- **The desktop's *Settings → Phone* in `site/`** (DM-001): the screen ships on the branch
  with its docs in `docs/mobile/`; its pages and a landing mention are owed when the app
  reaches `main`.
- **WebKit's `sandbox_extension_issue_file failed … Operation not permitted`**, to watch
  (2026-11-27): logged once on the iPhone while the page loaded; the page loaded and the
  flow passed. Harmless so far. If it comes back with a page that does not load or a
  resource missing, read the app's log around it first (rule 9).
- **More time to decide, and a long command made readable** (owner, 2026-12-02, mobile
  milestone 17's real check). A ticket can be wanted but not answerable now (a meeting,
  away from the desk): instead of letting it run out, which pushes the agent to look for
  another way, a *Give me more time* button. Not a pause (it could last forever): either
  the desktop's deadline grows by a fixed step (10 or 30 min), or the request ends with
  a distinct answer (*the owner will review it in 30 min*) that the CLI reports with its
  own exit code, so the agent can wait and ask again or move on. Which one, the caps, how
  the CLI and `flint agent-guide` say it, and what the window shows are open. With it, a
  long command shown readably (broken at `;`, `&&`, `|`, kept on one line when it cannot
  be parsed) and a *show full command* view; the signed bytes never change (Principle 3).
- **Two failures seen once, with no log to explain them** (milestone 17, owner: note
  them; rule 9's diagnosis pass if they come back): gui-e2e's `terminal` failed in a
  full run, then passed alone and in three full runs; `flow.sh` in Spanish failed once,
  its log not kept, then passed twice.
- **A locked vault shows as locked, not as Flint closed** (owner, milestone 17's real
  check on the iPhone): locking with a request open showed *Closed: Flint is closed on
  this computer*, though Flint was open and a CLI can still reach it (and, later, ask the
  owner to unlock). The protocol and the design already have it (`state` `lock`,
  `lock_wait_since`; B4.4 *Vault locked*, "Agent waits 8:40"), but the pairing's keys are
  in the vault, so a locked desktop cannot seal anything (`relay: not sealed … locked`)
  and its relay goes offline (DM-058): to the phone, locked and closed are both offline.
  Options: a last sealed `state` `lock` sent as the vault locks, before the keys go (the
  phone then keeps *Locked* while offline, until a `hello` or a new state); or a key
  outside the vault that can only seal "locked". Either touches what the desktop keeps
  while locked (an `(owner review)` Principle), so its own milestone.
- **Root's hold felt longer than its 2 s** (owner, same check): the hold is 2.0 s from
  the touch (`HOLD_MS`), then Face ID and the relay's round trip. Options: a shorter
  hold (the design's B4.1, the owner's call), or Face ID asked as the hold ends; the
  app's console could log `hold start/complete` with times to measure it.
