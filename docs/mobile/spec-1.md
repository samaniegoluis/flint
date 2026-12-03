# Flint mobile — spec 1: Foundations, before cfire

Spec 1 of the `mobile` branch. Its milestones need no cfire build: the branch's files,
the app's page in a browser, the approval flow clickable against fake data, and the
protocol on paper. Spec 2 (the app itself on cfire 0.12.7, [`ROADMAP.md`](../../ROADMAP.md) §11)
starts once `main` has migrated and been merged here (DM-002).

What the app is: `../flint-cloud/docs/mobile-approver.md`. The branch's rules:
[`README.md`](README.md).

## Problem

Flint asks for approval before an agent runs a command or takes root, and the agent waits
when nobody is at the desk. The phone app would let the owner approve from anywhere and see
what agents ran. Before investing in it, the spike must show it can be built in cfire with
the chosen design, step by step, with something to see at each step.

## Scope

**In (spec 1):**
- The branch's own files in `docs/mobile/`.
- The app's page in `src/drivers/mobile/ui/`: plain HTML, CSS and JS, the design's tokens,
  fonts and icons, dark and light, safe areas; a dev page that shows it in a 390 × 844
  frame in any browser.
- The approval flow, clickable with fake data: the ticket (B3.2), Face ID (B3.3), allowed
  (B3.4), denied (B4.2), the root ticket and its hold (B4.1).
- The protocol between phone, server and desktop, written down: the pairing payload, the
  request and answer messages, the exact bytes the phone signs, the relay routes, and the
  signing key's shape.

**Out (spec 1):** any cfire code, the iOS build, libsodium on iOS, the Secure Enclave,
any change to the server or the desktop. All in [`ROADMAP.md`](../../ROADMAP.md) §11.

## Stack

- **The page:** plain HTML, CSS and ES modules, no bundler and no framework. It is the same
  page the iOS app will serve from its bundle in spec 2 (`ext:webui`, WKWebView), so it is
  written for WebKit on iOS 17+.
- **Design assets:** one copy only, in `docs/mobile/design/assets/` (`flint-ios.css`,
  `direction-b.css`, `fonts.css`, the two variable fonts, `icons.svg`). The page links them
  where they are; spec 2's build copies them into the app (DM-003).
- **Checks:** a headless browser at 390 × 844 for screenshots in both themes, and the
  owner's eye against the design screens.

## Architecture

The page is split the way the app will be: views that only draw, a small state module, and
a `backend` object that is the only thing that would talk to the core. In spec 1 `backend`
is a fake with canned data; in spec 2 it becomes the `ext:webui` RPC bindings, and the
views do not change.

## Principles

Main's Principles in `docs/spec.md` apply to code on this branch. In addition:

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
7. The page loads nothing from the network: fonts, icons and data are local, and in spec 1
   every piece of data comes from the fake `backend`.

## Milestones

1. **The branch's files.** `docs/mobile/`: README, this spec, roadmap, build-log,
   decisions, cfire-upstream-ios (empty until spec 2 runs on 0.12.7). The design copy is
   already in `design/`. Check: links resolve, nothing in main's state files changed.
2. **The page's shell in a browser.** `src/drivers/mobile/ui/`: `index.html` with
   `viewport-fit=cover`, the design's stylesheets and fonts linked from
   `docs/mobile/design/assets/`, the theme from `prefers-color-scheme`, safe-area insets,
   the views/state/`backend` split with a fake `backend`, and `dev.html`, which frames the
   page at 390 × 844 with a status bar, a notch and a theme switch. A first screen: the
   machine rail and the home hero (B2.1) with fake machines. README's *How to run*. Check:
   headless screenshots in dark and light next to the design's B2.1.
3. **The approval flow, clickable.** From a fake request: the ticket (B3.2) with the exact
   command, host and machine band, the duration options and their scope line; Allow → the
   Face ID step (B3.3, faked) → allowed (B3.4); Deny → denied (B4.2); the root ticket
   (B4.1) with the hazard band, minutes only and the 2-second hold. Check: each screen's
   screenshot in both themes next to the design's; a scripted run through Allow, Deny and
   the root hold; the owner's visual call.
4. **The protocol on paper.** `docs/mobile/protocol.md`: the pairing payload
   (`flint-pair:1:<base64>`: server URL, pairing token, the desktop's public key) and the
   key exchange; the request and answer messages and their encryption end to end; the
   canonical bytes the phone signs (Principle 3) with a worked example; the relay routes
   the open server would add; the heartbeat; and the signing key's shape, chosen by the
   owner (DM-005). Check: the owner reads it; every field in the design's screens comes
   from a message in it.
