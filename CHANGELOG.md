# Changelog

What changed in each version of Flint, newest first. Versions follow
[SemVer](https://semver.org): a release with a new feature bumps the minor version, one
with only fixes the patch. Written by `scripts/release.sh` from the commit history.

## 0.47.0 — 2026-12-23

Flint 0.47.0 — a new foundation, and a tidier window. Flint is now built with cfire 0.15.5 on macOS, Windows, Linux, the iPhone and the vault server. Most of that is under the hood: the app, the CLI and your vaults work as before. In the window, an inactive tab shows its ✕ when you hover it, the palette no longer opens beneath an open panel, dragging over a panel's heading no longer selects its text, and long names in lists use the app's own tooltip.

### Added

- **ui:** A ✕ on inactive tabs on hover, no palette under a drawer, no drag selection on panel heads, the app's own row tooltip (milestone 109)

### Fixed

- Byte caps and sizes outside the domain count bytes on cfire v0.14.1 (milestone 112, D-212)
- **windows:** The probes use .length() on cfire v0.14.1 (milestone 112)
- **tests:** Each test file gets 300 s, not cfire v0.14's 30 s watchdog (milestone 112, D-213)
- **release:** The update manifest lists its packages by key, whatever the locale
- **vault-server:** Build on cfire v0.15.2: handlers take Sodium (CF-254), usize for the WebSocket cap (milestone 113)
- **adapters:** The desktop app builds on cfire v0.15.2: method-named native calls wrapped (CF-252), objc's BOOL renamed beside winpr's (CF-258) (milestone 113)
- **relayhttp:** The phone's relay call returns its texts as one value (CF-255); the iOS app builds on cfire v0.15.5 (milestone 113)
- **clipboard:** One name per struct on Linux; the paste value had Linux's own Paste's (milestone 113)
- **webui:** A refused call reaches the page with its message, not cfire's trace (CF-266) (milestone 113)
- **files:** A pasted or dropped file keeps its bytes: cfire's decode_str replaces what is not UTF-8 (CF-268) (milestone 113)
- **linux:** A peer that hangs up no longer ends the process: cfire's sockets lost MSG_NOSIGNAL (CF-269) (milestone 113)
- **mobile:** Device.sh keeps the iPhone's tunnel open while the app builds (milestone 113)
- **windows:** The uievents suite builds: NEAR and FAR defined before the shell headers (CF-228) (milestone 113)


## 0.46.0 — 2026-12-11

Flint 0.46.0 — the phone, beyond approving. The iPhone app now does more than answer an agent's request. It shows each computer's state at a glance (idle, working, waiting, locked) with its latest commands, lists the active grants and stops one with a tap, and reads the activity log with filters and a live view of a grant while it runs. It has its own Settings: each machine's page with its key and alerts, the language (English or Español, Face ID's prompt included), and unpairing from the phone itself. On Linux systems whose libcurl lacks WebSocket support (Ubuntu 24.04 and derivatives), Settings → Phone now says so instead of failing silently.

### Added

- **phone:** The desktop sends its grants to the phone and takes a stop (milestone 105)
- **phone:** A phone's unpair is done on the server too; Settings -> Access reads a stopped grant (milestone 105)
- **phone:** Active grants and Stop on the phone; a computer paired again replaces its old pairing (milestone 105)
- **phone:** The machine's state, home's lines and the phones' book kept across a lock (milestone 106)
- **phone:** Home per state, all quiet, the expired ticket, and a grant's real scope (milestone 106)
- **phone:** The desktop answers a phone's log query and keeps its live view (milestone 107)
- **phone:** The phone's core asks a machine for its log and keeps a live view (milestone 107)
- **phone:** A stopped grant's line keeps how long the grant was open (milestone 107)
- **phone:** The log tab, its filter and events, and the live views of a grant and a result (milestone 107)
- **phone:** The phone's own settings, unpair from the phone, alerts read-only, and the libcurl notice (milestone 108)

### Fixed

- **phone:** A grant's count of commands reaches the phone within two seconds (milestone 105)
- **phone:** A replaced pairing unpairs with its socket up; the paired dialog's switch finds its phone by id
- **phone:** Home's tail says a stopped grant, and a grant's reads reach the whole vault (milestone 106)
- **phone:** Home's tail shows a command still running as running, not failed (milestone 106)
- **phone:** A grant's screen note keeps the shape touch.py reads (milestone 107)
- **phone:** A grant's live view keeps the command its own approval let run (milestone 107)
- **phone:** A log page fits one relay frame, and a state sealed before a queued line still opens (milestone 107)
- **phone:** A gear for Settings, the alerts note names Notifications, a re-pair's real date, and an unpaired phone leaves the relay loop at once (milestone 108)


## 0.45.0 — 2026-12-08

Files in RDP. Copy files and folders on this computer and paste them on the remote desktop, and save what the remote copied into a folder here with Save copied files… (big files and folders of thousands of entries, in ranges, never over a file already there). A folder of this computer can be shared with a host as \\tsclient\Flint, from Settings → Remote desktop. A changed RDP certificate is replaced from its card, and Known hosts gains a filter. In a terminal, ⌘-click (Ctrl+click on Windows and Linux) opens a link in this computer's browser. Under the hood, the vault holder (the key, the socket, grants, auto-lock, sync and the phone's relay) no longer depends on the window, the first step toward Flint on a headless machine. On Windows, file names outside ASCII are now written as named.

### Added

- **rdp:** Replace a changed certificate from its card; filter Known hosts (milestone 103)
- **terminal:** Open a link with ⌘-click, Ctrl+click elsewhere (milestone 104)
- **rdp:** Paste files and folders copied here onto the remote desktop (milestone 101)
- **rdp:** Plan and start a save of the remote's files, the shared folder's settings (milestone 102)
- **rdp:** Share a folder as \\tsclient\Flint and save the remote's copied files, core to shim (milestone 102)
- **ui:** The page's calls and events for the shared folder and Save copied files (milestone 102)
- **rdp:** Save copied files… and the shared folder in the page, from design 30 (milestone 102)

### Fixed

- **checks:** A deleted driver file runs its own checks and the build (milestone 100)
- **checks:** Test.sh pins the shared shard objects while suites run (milestone 100, CF-245)
- **known-hosts:** An RDP host's alias forgets its certificate (milestone 103)
- **rdp:** The file list's descriptors in Flint's own layout, so the shim builds on Windows
- **windows:** Every executable and test binary runs with a UTF-8 code page, so file names outside ASCII are written as named (CF-246)


## 0.44.0 — 2026-12-07

Daily use polish. A dropped connection now reconnects on its own, with a countdown, Reconnect now and Stop. No open sessions lists the hosts you used last, and the palette offers actions for what is in front of you. A key whose passphrase is not stored asks for it at connect, and Save to vault keeps what you typed. Keys gain an Edit drawer (rename; set, change or remove the passphrase, checked against the key) and `flint key edit`. A host's credential can be made from the host editor without leaving it. Upload picks several files and asks first before a large one. The forms explain their rules and show their errors in Spanish too. A password prompt no longer drops an answer typed the moment it shows.

### Added

- **mobile:** Scripts/mobile/testflight.sh builds, signs and uploads the app (milestone 98)
- **mobile:** Testflight.sh signs from Infisical, as the Developer ID (milestone 98, D-187)
- **core:** Recent hosts per vault in ui-state.json, ids and times only (milestone 93)
- **ui:** Recent hosts on No open sessions, the picker and the palette; the palette in context; the selection follows the catalog (milestone 93)
- **core:** An unattended session_open that asks nothing, and the auto_reconnect setting (milestone 92)
- **ui:** A lost terminal session reconnects on its own, with a countdown, Reconnect now and Stop (design 11c, milestone 92)
- **core:** A key whose passphrase is not stored asks for it at connect, and Save to vault keeps a typed passphrase or password (milestone 94)
- **ui:** The key passphrase prompt (design 10b) and Save to vault on the password and passphrase prompts (design 10a), milestone 94
- **core:** The forms' validation messages get ids, a name's rule one per kind, with their Spanish (milestone 95)
- **ui:** Forms show the core's messages in the page's language; the new-credential drawer explains its name and user; a space in a name becomes a dash; Paste reads through the core; a new SSH host opens on Password (milestone 95)
- **cli:** A form's error in --json carries its id, in the demo and the agent guide too; cli-e2e checks it and keeps a message with no id (milestone 95)
- **files:** Upload picks several files, and a large upload asks first
- **keys:** Edit_key renames a key and sets or removes its passphrase, checked against the key
- **cli:** Flint key edit renames a key and sets, changes or removes its passphrase
- **gui:** An Edit drawer on the Keys page, and a new credential from the host editor in a drawer above it

### Fixed

- **mobile:** Each app signs in its own keychain group only (milestone 98, CFI-011)
- **ui:** The palette lists the Files view, so Open Files on <host> shows (milestone 93)
- **core:** Recent hosts take the wall clock, not the monotonic one (milestone 93)
- **ui:** The reconnect card keeps why the session was lost beside the last try's failure; the status bar counts panes reconnecting (milestone 92)
- **ssh:** The OpenSSH key parser wipes the decoded file on every return (milestone 94)
- **connect:** A write that meets a channel the remote just ended keeps the shell's exit status (milestone 90)
- **ui:** The rail's workspaces are cleared at a lock and an unlock, so a click never opens the list from before the lock (milestone 90)
- **ssh:** A private key read without its passphrase never lets OpenSSL ask on the terminal; the Windows console hung on it (milestone 90)
- **ui:** The shell turns inert in the same commit that draws a lock, so the tabs are never in reach behind it; the automatic reconnect's hold stays a plain effect (milestone 90)
- **ui:** The Credentials and Keys tables' header no longer shows {n}, a row's count is plural, the name's hint reads in words (milestone 95, owner's check)
- **keys:** The Edit drawer's fingerprint wraps inside it; ROADMAP: ⌘K over an open drawer
- **cli:** A secret prompt turns echo off before it shows, so a quick answer is not dropped


## 0.43.0 — 2026-12-03

Flint for iPhone joins Flint. The desktop gains **Settings → Phone**: pair an iPhone through your vault server, compare a 12-digit code, and choose per phone whether it may approve what an agent asks for. An Allow from the phone needs Face ID and is signed in the iPhone's Secure Enclave; Flint checks the signature against what it asked before anything runs. `flint-vault-server` now carries the relay the phone and the desktop talk through (always on, sealed messages only; `relay devices` and `relay remove`). The iPhone app itself comes through TestFlight next. On Linux the relay needs a libcurl with WebSockets, which Ubuntu 24.04's lacks.

### Added

- **mobile:** The app's page in a browser, with the home screen
- **mobile:** The approval flow, clickable against a fake backend
- **mobile:** The app in the iOS simulator
- **mobile:** The Signer port and the signature's raw r ‖ s encoding
- **mobile:** The key that signs behind Face ID
- **mobile:** Crypto_kx and sodium_pad in the crypto adapter
- **mobile:** Libsodium on iOS, checked against the Mac
- **mobile:** The page's gestures under real touches in the simulator
- **mobile:** The approval's canonical bytes, the desktop's checks and a fake relay in the core
- **mobile:** The app runs the approval flow on the core against the fake relay
- **mobile:** The page in English and Spanish, from a catalog
- **mobile:** The device's language in the core, and Face ID's words in Spanish
- **mobile:** Bundle ids by form, engineer.samaniego.flint.mobile(.dev) (DM-029)
- **server:** The relay's WebSocket at GET /v1/relay/ws, echoing (mobile spike)
- **mobile:** The ws check, cfire's WebSocket client from iOS
- **mobile:** Sim.sh --check flow-cancel, Allow again after Face ID's Cancel
- **relay:** The relay's records on disk and the socket's wait shim (mobile milestone 13)
- **relay:** The relay on flint-vault-server: routes, mailboxes, presence, pings, caps (mobile milestone 13)
- **relay:** The server's relay commands, a lingering close, and the scripted relay run (mobile milestone 13)
- **mobile:** The envelope and the relay client in the core (mobile milestone 14)
- **mobile:** The relay socket over URLSessionWebSocketTask, checked on the Mac (mobile milestone 14)
- **mobile:** The app's relay check and the crypto check on the core (mobile milestone 14)
- **mobile:** Pairing's payload, offer, MAC, code and key id in the core (mobile milestone 15)
- **mobile:** The desktop's pairing use cases, its pairing file and the relay's routes (mobile milestone 15)
- **mobile:** Settings → Phone, the relay on the desktop, and its socket on Linux and Windows (mobile milestone 15)
- **mobile:** GET /v1/relay/device, where a phone's pairing stands, pending or active (mobile milestone 16)
- **mobile:** Pairing on the phone in the core: the link read, the offer sealed and MACed, the code, the wait for the confirm (mobile milestone 16)
- **mobile:** The app pairs on the real relay: Keychain pairings, the relay's routes over NSURLSession, sim.sh --check pair with a scripted desktop (mobile milestone 16)
- **mobile:** The pairing screens on the page: first run, paste, the code, paired, ended, a second computer, in English and Spanish (mobile milestone 16)
- **mobile:** The desktop's P-256 check of a phone's approval, on OpenSSL (CF-242)
- **mobile:** The desktop's side of a phone's approval in the core
- **mobile:** The desktop sends approvals to a paired phone and takes its answers
- **mobile:** The phone's answer reaches the computer over the relay
- **mobile:** Home says why a request waits at the computer and where to turn approving on (DM-059)
- **mobile:** The app's icon, Flint's logo full bleed (mobile milestone 18)

### Fixed

- **mobile:** Only iOS's Face ID prompt shows inside the app
- **mobile:** The touch notes wait for the safe area's top inset
- **mobile:** Device.sh says when the iPhone is not reachable
- **mobile:** Device.sh opens the iPhone's tunnel before cfire looks for it
- **mobile:** Server-image.sh takes cfire's pin from the Linux check's Dockerfile
- **mobile:** The Apple socket's header is flint_apple_ws.hpp; flow.sh says where a page that did not start was (mobile milestone 14)
- **mobile:** Pair-phone.py writes no __pycache__ beside the scripts it loads (mobile milestone 15)
- **mobile:** Envelope.py finds MSYS2's libsodium; the phone run's socket check no longer ends gui-e2e.sh on no match (mobile milestone 15)
- **mobile:** Hello's battery from IOKit's power sources on macOS, loaded at run time (mobile milestone 15)
- **mobile:** The pairing code read by its digits, as the core groups it; Flint's accent as a fifth machine colour (mobile milestone 16)
- **mobile:** Home follows a machine the computer unpaired, to the next one or the first run (mobile milestone 16)
- **mobile:** The phone's clock offset at receipt, and a host's user from its credential
- **mobile:** A ticket offers only the durations the desktop sent; the root ticket's direct
- **mobile:** The desktop's state message carries approve; roadmap: locked is not closed


## 0.42.0 — 2026-12-01

Many hosts in one tab, finished: save a tab's hosts and layout as a workspace that syncs with your vault, get your tabs back after a restart, and a window that opens at a size that fits your screen. On a Mac, Touch ID now unlocks after a lock too, and Flint comes as a disk image.

### Added

- **vault:** Touch ID after a lock, the master password not forgotten, vault lock with a key only Flint may remove (milestone 82)
- **release:** A macOS disk image with the Applications link, and the README's Downloads table (milestone 82)
- **vault:** Workspaces in the vault, migration 013, their merge and use cases (milestone 74)
- **gui:** Workspaces in the rail, Save as, Update, New, Rename and Delete (milestone 74); docs(site): the Workspaces guide, the vault format's migration 13, the landing; test: gui-e2e workspaces run, sync-e2e opens A's workspace on B
- **gui:** Restore open sessions at start, with Reopen tabs at start in Settings (milestone 75)
- **gui:** The window opens at a size from the screen and comes back filled or where it was (milestone 76)

### Fixed

- **gui:** A terminal under any e2e page no longer assumes gui-e2e's terms (milestone 74); test(sync-e2e): B opens A's workspace, checked by its tracks
- **gui:** The palette finds actions in either language, More scrolls, layout buttons fit (owner, on milestone 74)
- **gui:** The first window keeps the page's wide layout on a 1280 x 800 screen (v19 close)


## 0.41.0 — 2026-11-30

Flint now asks for Touch ID before it opens a vault this Mac remembers. On a Mac with Touch ID, remembering a vault no longer means it opens with no password: its key is kept behind Touch ID, or the Mac's password, and the vaults you already remember move there the first time this version starts. To have them open with no prompt, turn Touch ID off in Settings → Vault.

### Added

- **vault:** Touch ID to open a remembered vault on a signed Mac (milestone 81)
- **vault:** Touch ID on by default for a remembered vault, Unlock with Touch ID (milestone 81)
- **ui:** Remember on this computer says it opens with Touch ID where it does (milestone 81)

### Fixed

- **keychain:** File-keychain queries never reach a key behind presence (milestone 81)


## 0.40.0 — 2026-11-30

On macOS the app and the flint CLI share a remote vault's server token through the Keychain by their Developer ID signature, so neither asks for the other's token, across updates; other programs still ask.

### Added

- **keychain:** A server token opens to the app and the CLI by their signed identity on macOS (milestone 80)

### Fixed

- **server-image:** Build with cfire 0.13.3


## 0.39.2 — 2026-11-29

A maintenance release (0.39.1 was never published): Flint now builds on cfire 0.13.3, with less native code in file handling and a faster kept build cache. No change in how the app or the CLI behave.

### Fixed

- **release:** Sign-manifest finds the update key since it took pub (milestone 86)


## 0.39.1 — 2026-11-29

A maintenance release: Flint now builds on cfire 0.13.3, with less native code in file handling and a faster kept build cache. No change in how the app or the CLI behave.

### Fixed

- **build:** Keep the cfire runtime's mtimes on install, so a kept build cache is used (CF-218)
- **process:** LocalFs keeps an open flag, File.is_open() does not compile in the CLI (CF-231)


## 0.39.0 — 2026-11-27

Agents can now learn Flint from Flint itself: `flint agent-guide` prints every command, flag and exit code, and how to wait for your approval, and `flint --help` points agents to it.

### Added

- **cli:** Flint agent-guide, the CLI's guide for AI agents


## 0.38.1 — 2026-11-27

The first signed and notarized Flint for macOS (0.38.0's packages never shipped: the release could not find its signing identity). Everything in 0.38.0 applies: one *Open* on a download, **Always Allow** once more for the Keychain, the microphone asked once more, and updates kept to the same developer.

### Fixed

- **release:** The signing keychain joins the search list, so codesign finds the identity


## 0.38.0 — 2026-11-27

Flint for macOS is now signed with a Developer ID and notarized by Apple: a download opens after one *Open*, with no trip to Privacy & Security. Its id is now `engineer.samaniego.flint.desktop`, so this first signed version asks once more for the Keychain (choose **Always Allow**) and for the microphone in a remote desktop. Later updates keep those permissions, and an update is applied only if it is signed by the same developer.

### Added

- **update:** A macOS update keeps the developer's signature (D-158)
- **release:** MacOS packages signed with a Developer ID and notarized (D-158)


## 0.37.0 — 2026-11-27

The vault server now handles several machines at once: a slow or stalled connection no longer holds up anyone else's sync. Chunked uploads are accepted under the size cap, and a port already in use is reported again at start. The server's Docker image builds again.

### Added

- **vault-server:** Serve on cfire's HTTP server, requests at once

### Fixed

- **server-image:** Build with cfire 0.12.7


## 0.36.1 — 2026-11-27

Flint is now built with cfire 0.12.7, the language it is written in. Nothing changes in how Flint works, in your vaults or in its files: this release moves the build to a newer toolchain that fixes several of its bugs, checked on macOS, Linux and Windows.

### Fixed

- Built with cfire 0.12.7
- **windows:** Builds again on cfire 0.12.7


## 0.36.0 — 2026-11-26

Type into several panes of a tab at once. Each pane's header has a toggle that adds it to the broadcast, and the Split menu and the palette can add every pane in one go. A bar above the panes says how many receive your keys and stops it in one click, and broadcast is never on by itself in a new tab. Also fixed: when Flint was started from a terminal, bash servers didn't show what you typed.

### Added

- **ui:** Broadcast input to the panes of a tab

### Fixed

- **ui:** Choose panes never looks like a chosen pane, and one pane asks for the rest
- **gui:** Sessions start with echo when Flint was launched from a terminal


## 0.35.0 — 2026-11-26

Split a tab into panes on different hosts. ⌘D and ⇧⌘D now open an empty pane that asks which host it connects to. The host you were on is offered first, so ⌘D then ↵ still repeats it. A layout such as Grid 2 × 2 fills its new places the same way. What doesn't take your keys is dimmed: panes without the focus, and every pane while Flint is in the background. Settings → Terminal can turn the dimming off.

### Added

- **ui:** Splits open empty panes that ask for their host, and what does not take the keys is dimmed

### Fixed

- **ui:** The title bar's search button reads "Search…" and stays on one line


## 0.34.0 — 2026-11-24

Flint no longer keeps sending a token the server refused. After a 401 the app stops syncing that vault on its own and the status bar reads Token refused, with Sync now and Replace token at hand, so a few machines with an old token can't lock every machine behind the same router out. A 429 now says how long the server asks to wait. The vault server gains flint-vault-server delete, logs the cause of a 500, and keeps serving when one vault's record is damaged; the self-host guide explains how the server counts clients behind NAT, Docker Swarm and proxies. On the Mac, opening an RDP session can no longer hang on reading the keyboard layout.

### Added

- **sync:** A refused token pauses the app's sync until the person acts
- **vault-server:** Delete a vault, a 500's cause in the log, a damaged head skipped

### Fixed

- **rdp:** Reading the Mac keyboard layout never blocks an open


## 0.33.1 — 2026-11-24

A tunnel now says listening only while its port really answers: Flint checks with the system when it starts the tunnel and every few seconds after, and a port that went away reads "not listening" with the reason instead. A tunnel's error or warning is no longer cut off: it wraps to as many lines as it needs, and hovering it shows the whole text.

### Fixed

- **tunnels:** A tunnel reads listening only while the system lists its port
- **tunnels:** A tunnel's error wraps and reads whole; "not listening" in the app


## 0.33.0 — 2026-11-24

Flint now speaks Spanish. Choose System, English or Español in Settings → Appearance or from the command palette, and the window follows at once: its text, dates and numbers, the extra monitors' windows, and Touch ID's reason, with the tray and the Mac's menu bar from the next start. The reasons for a failed connection, a refused unlock or a remote desktop that did not open are translated too. The `flint` command stays in English, and its `--json` errors now name each message with a stable `id` and its `params`.

### Added

- **i18n:** The app in Spanish, and the Language row in Settings → Appearance
- **i18n:** Dates, numbers and the extra monitors' windows in the chosen language
- **i18n:** The tray and the OS presence dialog in the chosen language
- **i18n:** The core's messages carry an id, and the app shows them in Spanish
- **gui:** The language and the theme from the palette, and the macOS menu bar in the chosen language

### Fixed

- **gui:** The unlock screen reaches a remote vault and keeps its menu inside the window
- **i18n:** Sentences with an element stay one line of text, and the keychain sentence in Spanish
- **gui:** The palette's theme and language rows are found by their value in either language
- **release:** The Windows package accepts the Restart Manager's DLL


## 0.32.0 — 2026-11-23

Closing Flint's window on a Linux desktop with no tray now asks once whether to keep Flint running in the background or quit, and remembers the answer (Settings → Access). Settings → Notifications has an iPhone / Android choice: on Android the QR subscribes the ntfy app in one scan. On Windows, an update that cannot replace Flint's folder names the programs holding it.

### Added

- Close with no tray, the QR's phone, and who holds an update's folder

### Fixed

- **update:** Ask the Restart Manager with Windows' own paths


## 0.31.0 — 2026-11-23

Flint's window no longer acts like a browser. A right-click in a text field opens Flint's own Cut, Copy, Paste and Select all, and Paste will not hand back a password Flint copied for you. The web view stops remembering what you type into Flint's fields, and on Windows what it had already stored is removed at the first start. F5 and the browser's reload, print and save keys no longer restart the window over your sessions. To diagnose a release, FLINT_DEVTOOLS=1 brings the web inspector back.

### Added

- **gui:** No autofill in the webview, FLINT_DEVTOOLS for a release's inspector
- **gui:** A text field's own menu, the browser's keys cancelled


## 0.30.1 — 2026-11-23

On Windows, Relaunch now installs an update when Flint was opened from its Start menu shortcut: the updater no longer holds Flint's own folder, which made every update fail with "a program has a file in Flint open". Flint 0.29.0 and 0.30.0 update to this version with no extra step.

### Fixed

- **update:** Update-apply leaves the installed folder it inherits as its current directory


## 0.30.0 — 2026-11-23

Flint can tell your phone when an agent is waiting for you. Turn on Phone alerts in the new Settings → Notifications, subscribe to this computer's topic in the ntfy app, and an alert arrives when a program waits for your approval or finds the vault locked. An alert only ever says one of two fixed sentences, never a host, command or program, and it cannot approve anything: you still answer at the computer. The approval wait moved to the same section, and the activity log marks approvals you missed after an alert.

### Added

- **alerts:** The Notifier port, its ntfy adapter and the alert use case
- **alerts:** Send the phone alerts from the app, and mark missed approvals
- **settings:** Settings → Notifications, with the approval wait and phone alerts

### Fixed

- **alerts:** The window gaining the focus is not someone at it
- **settings:** Subscribe in the ntfy app with +, the QR opens the web page


## 0.29.0 — 2026-11-23

The command palette finds what you typed, word by word: every word whole, from a host's alias, label, hostname, tags or folder, in any order, accents ignored, with the matching field named in the row. Text fields no longer autocorrect or check spelling. The macOS release build no longer meets the warning from FreeRDP's headers that hung it since 0.27.0.

### Added

- **palette:** Search by whole words from any field, and no spelling correction in any text field (milestone 62)

### Fixed

- **rdp:** Keep clang quiet on FreeRDP's headers, which hung cfire's AST read (CF-184)


## 0.28.0 — 2026-11-23

Flint now waits for you. Settings → Access → Approval wait sets how long every approval window waits (2, 5, 10 or 30 minutes). A command that finds the vault locked no longer fails at once: it waits for you to unlock it in Flint, then runs. And `flint vault status` says why a vault is locked, including a Keychain Deny.

### Added

- **access:** One approval wait for every window, a locked vault that waits for its unlock, and why it is locked (milestone 61)
- **access:** The approval wait in Settings → Access, and end-to-end runs of a command waiting through an unlock (milestone 61)


## 0.27.0 — 2026-11-22

Remote desktops now carry sound and the microphone: per RDP host, the remote's audio plays on this computer, stays on the remote machine or is off, and the microphone can be passed through for calls, on macOS, Linux and Windows. Spanning two monitors no longer drops back to one when the window is still settling, and the card for a server that closes during setup says where Compatible was chosen and which mode Retry uses. This closes spec v14.

### Added

- **rdp:** Remote audio played here, on the remote or off, and the microphone, per host (milestone 60)

### Fixed

- **rdp:** A layout or a size asked while a tab spans or reconnects is kept, not lost (milestone 60)
- **rdp:** The closed-during-setup card names the toolbar and Settings, and Retry says the mode it connects in (milestone 60)


## 0.26.0 — 2026-11-22

Remote desktops that take only the graphics pipeline, such as GNOME Remote Desktop on Linux, now connect with Automatic: when a server closes the connection during setup, Flint tries once more with the pipeline and remembers that host. Such a close has its own message instead of saying there is no route to the server.

### Added

- **rdp:** A server that closes during setup has its own card, and Automatic falls back to the pipeline once (milestone 59)


## 0.25.0 — 2026-11-22

A remote desktop that types like the machine in front of you. The pointer takes Windows' shapes, Caps Lock and Num Lock follow your keyboard, one click on a field is enough, and a Stream Deck's Text action reaches the remote. The new Type menu sends the clipboard, or the host's saved password after Touch ID or your system or master password, as keystrokes, for the places a paste doesn't reach such as the Windows administrator prompt. On Linux, the app no longer freezes when the clipboard changes with a remote desktop open.

### Added

- **rdp:** Remote pointer shapes, lock-key sync and Type in the core (milestone 58)
- **ui:** The remote pointer's shape, lock keys in step, one click and the Type menu (milestone 58)
- **rdp:** Type password asks for presence every time (milestone 58)

### Fixed

- **linux:** Clipboard calls from an RDP tab's worker run on GTK's thread (milestone 58)


## 0.24.0 — 2026-11-22

Root for a while: with Allow sudo for a while turned on in Settings → Access, the root approval window can give a program 2, 5 or 15 minutes of sudo on one host, confirmed once, with every command shown in a notice that counts down. Off by default; turning it off ends every period.

### Added

- **access:** Root for a while on one host (milestone 57)

### Fixed

- **ui:** View of a root period says Root and its time left to the second (milestone 57)


## 0.23.0 — 2026-11-22

See what an agent runs while it runs: a notice per grant counts its commands on screen, View lists them live with how each ended, and Stop revokes the grant from the notice. The activity log now records each command's exit status, duration and sudo refusals.

### Added

- **access:** The live notice of what a grant runs (milestone 56)

### Fixed

- **test:** The resources tests build on Windows (near is a Windows macro, CF-181)


## 0.22.0 — 2026-11-21

The status bar now shows the CPU, memory, network, disk and uptime of the Linux server a terminal tab is on, read over the tab's own connection, with a detail on hover or click and a switch in Settings → Terminal. Shortcuts no longer run while the window is locked.

### Added

- **stats:** The server resources loop's parsers and watch use case (milestone 55)
- **ui:** Live server resources in the status bar (milestone 55)

### Fixed

- **ui:** No shortcut runs under the window lock


## 0.21.0 — 2026-11-21

A Flint installed from a .deb or .rpm now updates itself: Download, then Relaunch asks for the system password and apt or dnf installs it.

### Added

- **update:** The Linux package update's use cases (milestone 54)
- **update:** A Linux package updates itself through apt or dnf (milestone 54)


## 0.20.0 — 2026-11-21

Flint for Windows: a portable zip for 64-bit Windows 10 and 11 holding one Flint folder, the desktop app and the flint command together. Unzip it anywhere you can write, and Flint offers to put flint on your PATH, no admin needed, and again if you move the folder. It updates itself like the Mac app: it downloads the new version, checks its signature and relaunches into it when you say so. Quitting Flint, or relaunching to update, no longer waits behind a long flint exec: running commands get five seconds, then stop.

### Added

- **windows:** The portable zip finished, Add flint to PATH and the self-update's swap

### Fixed

- **app:** Quitting stops the CLI's running commands, so Relaunch never hangs behind a flint exec
- **windows:** Setup installs the clang toolchain, which a clean MSYS2 does not have


## 0.19.0 — 2026-11-20

Flint for Linux: a .deb for Ubuntu 24.04 and later, Debian 13 and Zorin OS 18, and an .rpm for Fedora 43 and later, each installing the desktop app and the flint command together, with its menu entry, icon and polkit policy. Your package manager updates them; Flint tells you when a new version is out.

### Added

- **release:** Linux .deb and .rpm packages


## 0.18.2 — 2026-11-20

A small fix release. When you check for updates from the version's panel or from Settings → About, the news of a new version shows there with its button, and no notification comes up on top of it.

### Fixed

- **ui:** No update toast over the popover or About that already says it


## 0.18.1 — 2026-11-20

A small fix release. What's new and the confirmation before Relaunch now use Flint's own font instead of a serif one, and the tools that build the app and the website are updated to versions with no known security advisories.

### Fixed

- **deps:** Vite 6.4.6, vitest 4.1.12 and astro 7.4.13 for Dependabot's alerts
- **ui:** What's new and the Relaunch confirmation in the app's font


## 0.18.0 — 2026-11-20

Flint now updates itself. When a new version is out, Download fetches it inside the app with its progress, checks it against the signed release before anything else, and offers Relaunch: Flint swaps itself for the new version and opens it, or puts the old one back if the new one does not start. Nothing changes until you choose Relaunch.

### Added

- **update:** The self-update's use cases: download, verify, stage, swap and roll back
- **update:** The self-update's adapters: the package download, its SHA-256, unzip, the processes
- **update:** Download, verify and relaunch into a new version inside Flint

### Fixed

- **ui:** The download's progress and a quick failure reach the page


## 0.17.0 — 2026-11-20

Flint now tells you when a new version is out. It checks a small file signed with Flint's own key at launch and every hour (Settings → About turns it off; nothing about you is sent), shows a notification once per version with Download, and keeps Update beside the version in the status bar until you update. Clicking the version shows the state with Check now, What's new and About; the command palette has Check for updates, What's new in Flint and About Flint; and after an update, What's new shows every version since the one you had. Releases now carry the signed update manifest.

### Added

- **update:** Check a signed manifest of the latest release
- **release:** Sign the update manifest in the draft step
- **ui:** Tell when a newer Flint is out

### Fixed

- **build:** A build from source never carries a package's leftovers
- **ui:** The update toast reaches a page that loads after the check


## 0.16.0 — 2026-11-20

Flint's macOS package is now built on GitHub: a release workflow builds Flint.app on a hosted Mac from a tag on main and leaves a draft release with the zip, its SHA256SUMS and the version's notes, to be checked and published by hand. The Releases page on the site offers the package for your system once a release is published, and keeps Build from source until then. Also fixed: a macOS package built from a tagged checkout no longer loses FreeRDP.

### Added

- **release:** A workflow that builds the macOS package into a draft release

### Fixed

- **release:** The macOS package script names a library pkg-config cannot find
- **macos:** FreeRDP keeps its own version when Flint's checkout sits on a tag


## 0.15.0 — 2026-11-20

Flint for macOS now comes as one portable app. Flint.app carries its own copies of the libraries it needs, so it opens on any Mac with Apple silicon and macOS 13.3 or later, with nothing else installed, and the flint command is inside it: the app offers once to put it on your PATH, and Settings > About > Command line installs, repoints or removes it. Packages are built with scripts/package.sh macos and are not code-signed yet.

### Added

- **macos:** A portable Flint.app with the flint command inside


## 0.14.0 — 2026-11-19

Every message the app gives now comes through one toast that waits for you: up to three stack in the corner you choose (Settings → Appearance → Notifications, bottom right by default), each with a ✕, pausing while you point at them; errors stay 30 seconds and a toast with a button 15, and a message that comes again replaces its toast instead of piling up. Test connection's result shows in a toast too, pasting an image says when it is done, and F6 reaches the toasts from the keyboard. Also fixed: a short sudo password could keep `flint exec --sudo` from recognising its own prompt.

### Added

- **ui:** Toasts as one component, in a corner of your choosing
- **ui:** Every toast on the component, with Test connection's result in one

### Fixed

- **ui:** F6 reaches the toasts, and Escape gives the focus back
- **ui:** Error toasts leave after 30 s (D-109)
- **core:** A sudo password inside the prompt's nonce no longer hides the prompt


## 0.13.0 — 2026-11-19

Flint builds and runs on Windows from the main line, natively, on cfire's own release, with no patched compiler: a portable zip that runs without anything else installed, and a per-user install with a Start menu entry and `flint` on the PATH. The whole codebase moved to cfire 0.12.2: warm builds take under a second and a dozen workarounds for cfire are gone. Fixes include an RDP tab that showed "Connection lost" when disconnected while it reconnected, a vault's sync state after Disconnect or a reconnect, and Windows paths, the tray icon and the password fields.

### Added

- **windows:** Build, package and install Flint on Windows

### Fixed

- **sync:** A vault disconnected while its sync is on the network stays disconnected
- **sync:** A token replaced or a sync ended after Disconnect or a reconnect leaves the new state alone
- **sync:** A sync that finds nothing new hashes the same bytes it decided on
- Keep replace-all where cfire fix turned str.replace into .replace
- Json.parse takes a labeled argument, so it compiles on Linux (CF-164)
- **ui:** Focus the unlock field in its mount effect, not with autoFocus
- **test:** Serve-e2e types the master password once the field has the focus
- **windows:** The Credential Manager shim takes u8 bytes, as on macOS and Linux
- **windows:** The monitor windows on cfire 0.12's own WebView2 backend (W-17)
- **windows:** Session lock notifications looked up at run time
- **windows:** The server's store does not flush a folder on Windows (CF-168)
- **windows:** A socket read that times out says timeout, not io
- **windows:** An activity backup to C:/... is an absolute path
- **windows:** Local paths take / at every separator, not only the first
- **windows:** One eye in the password fields
- **windows:** The tray shows the app icon in colour
- **windows:** Setup.sh knows an installed cfire and says what pacman installed
- **windows:** Package.sh counts the UCRT API sets (api-ms-win-crt-*) as Windows' own DLLs
- **windows:** Package.sh accepts WINSPOOL.DRV, Windows' print spooler, as a system import
- **test:** Serve-e2e green on Windows: one caller for the whole run, scope.py, a junction
- **rdp:** A tab closed while it reconnects ends as disconnected, not as a lost connection

### Faster

- Build the password estimator's word lists once per process


## 0.12.1 — 2026-11-17

The desktop app's Settings now says exactly what a vault server keeps: the encrypted file, its version and id, and the label you gave it, if any. Never the key.

### Fixed

- **gui:** Settings says what the vault server keeps, the label included


## 0.12.0 — 2026-11-17

One flint-vault-server now keeps all your vaults, Personal and Work alike, behind one token. Connect any vault to it, give it an optional label (stored in clear), and on a new machine pick the one you want from the server's list, in the app or with flint vault connect --list and --id. A server updated from 0.11 moves its vault into place on its own; machines still on 0.11 keep syncing until a second vault is connected.

### Added

- **sync:** Several vaults on one server, each under its id, with an optional label in clear


## 0.11.0 — 2026-11-17

The desktop app connects to your vault server: download a vault from Welcome, connect one from Settings, see its sync in the status bar, and replace a rotated token with `flint vault token`.

### Added

- **files:** Type or paste a path in the path bar
- **sync:** Probe a server, replace a vault's token, list the connected vaults, remember a downloaded vault's key
- **cli:** Flint vault token replaces a connected vault's server token, checked against the server first
- **gui:** Bindings to probe, connect, download, sync now, replace the token and disconnect a remote vault
- **gui:** Connect a remote vault from Welcome or Settings, the sync's state in the status bar, merge details and the new-password prompt

### Fixed

- **gui:** A shortcut closes the sync popover, so the palette never opens over it


## 0.10.0 — 2026-11-13

Your vault now stays in step across machines from the command line. `flint vault connect <url>` sends a vault to your own flint-vault-server (or downloads it to a new machine with `--to`), and every connected machine keeps working offline: changes are merged record by record when it reconnects, a master password changed on one machine is taken by the others, and the desktop app syncs on its own while the vault is unlocked. The server now answers a check for changes with 304, so a quiet vault costs almost nothing. Connecting from the app's own screen comes next.

### Added

- **sync:** The remote vault's port, its libcurl adapter and the sync use case (milestone 43)
- **sync:** Flint vault connect, sync and disconnect, and the app's sync loop (milestone 43)

### Fixed

- **cli:** Vault merge refuses the vault itself however it is named
- **sync:** A server that answers the version already merged with 200 has no change for this machine (milestone 43)


## 0.9.0 — 2026-11-13

flint-vault-server is here: a small server you run yourself, in Docker or as a bare binary, that keeps one encrypted copy of your vault for all your machines. It stores the file exactly as Flint uploads it, with a version number, and never sees your master password or any key; it checks a bearer token in constant time, limits each client's rate, locks out repeated wrong tokens, and keeps the last 10 versions, any of which can be restored. The new docs page Self-host a remote vault covers Docker, Dokploy, a reverse proxy for TLS, backups and restores. Connecting Flint to it comes in the next release.

### Added

- **server:** The remote vault server's rules and use cases, with the core:net/http spike's gaps (milestone 42)
- **server:** Flint-vault-server, its file store and its own deadlined accept loop (milestone 42)
- **server:** The Docker image, a compose file and Self-host a remote vault (milestone 42)
- **server:** Restore --json (milestone 42)


## 0.8.0 — 2026-11-13

When a cloud folder keeps two versions of your vault, flint vault merge puts the conflict copy back into it record by record: both machines' changes are kept, the later edit wins, deletions carry over, and an alias added on both sides is renamed and reported. The copy is only read. Every record now remembers when it was written and deleted records leave a marker, which is what the remote vault will merge with. Also fixed: a vault reached through a linked folder (macOS's /tmp, a linked Dropbox) is now recognised as the one Flint holds, so vault passwd and vault merge are refused while it is unlocked there.

### Added

- **vault:** Stamps and tombstones on every synced record, and the per-record merge (milestone 41)
- **cli:** Flint vault merge, a cloud folder's conflict copy merged into the vault (milestone 41)

### Fixed

- **serve:** The vault the app holds, named through a symbolic link, is the vault it holds (milestone 41)


## 0.7.0 — 2026-11-13

Change your vault's master password, from the CLI (flint vault passwd) or Settings → Vault, with a strength estimate shown as you type. The vault is re-encrypted under a new key in one rename, so a crash never leaves it unreadable, and it keeps its place in the list, its layout and its activity log.

### Added

- **domain:** A strength estimate for master passwords, a reduced zxcvbn in pure cfire (milestone 40)
- **vault:** Change the master password, re-keying the vault and its activity file by copy and rename (milestone 40)
- **vault:** Flint vault passwd and Change master password in Settings → Vault, with the strength shown (milestone 40)


## 0.6.0 — 2026-11-13

The activity log now lives on each computer, in an encrypted file of its own beside Flint's settings, never inside the vault, so a vault that syncs no longer carries it or changes on every command. Existing entries move over at the first unlock, and Settings → Access can back the log up, still encrypted. The first step towards a vault shared between machines.

### Added

- **activity:** The activity log leaves the vault for a file of this machine's (milestone 39)


## 0.5.0 — 2026-11-13

A remote desktop can now span two monitors: Full screen on all monitors opens the desktop on the main monitor, with the taskbar, and on a second one, and the Monitors button picks which and rearranges them live, keeping your Windows session. Windows sees each monitor, so windows maximise per monitor and move from one to the other. Automatic switches to the graphics pipeline while the desktop spans monitors, where it keeps drawing as a window crosses. Available on macOS and on Linux with X11; Windows comes once it has been checked there. Also fixed: Compatible now really uses bitmaps on Linux.

### Added

- **rdp:** Monitor layouts in the core: the desktop across monitors, kept by a reconnect (milestone 38)
- **rdp:** The frame channel serves one view per monitor, and the layout reaches FreeRDP (milestone 38)
- **rdp:** Full screen on all monitors: a window per extra monitor drawing its part (milestone 38)
- **rdp:** Automatic takes the graphics pipeline across monitors (milestone 38, D-091)

### Fixed

- **rdp:** A drag across monitors goes on into the next one instead of sticking at the edge (milestone 38)
- **rdp:** A drag that leaves the window keeps its moves and its release (milestone 38)
- **rdp:** Compatible draws bitmaps on Linux too: the connection type goes before the graphics settings (milestone 38)
- **rdp:** Going back to one monitor during a reconnect is kept, at the area's size (milestone 38)


## 0.4.0 — 2026-11-12

A remote desktop can take the whole screen. Full screen, from the RDP toolbar, the tab's menu, the palette or ⌃⌘F (Ctrl+Alt+Enter on Linux and Windows), hides Flint's chrome and gives Windows the screen's size; on macOS it is the system's own full screen in a Space of its own. A bar drops from the top edge to leave or disconnect, and can be pinned. The toolbar now shows the desktop's real size after a resize.

### Added

- **rdp:** An immersive full-screen RDP tab

### Fixed

- **rdp:** The toolbar shows the desktop's size after a resize, not the size it connected at
- **rdp:** Full screen survives leaving and entering again during macOS's animation


## 0.3.1 — 2026-11-12

A security pass over the remote desktop. Flint now refuses the old Standard RDP Security, which let a machine on the network skip the certificate check and read the password that signs you in. Passwords, keys and passphrases opened from the vault are wiped from memory as soon as SSH or RDP has them, and so are the keys derived from the master password. The channel that carries the desktop to the window is tighter, and a server that only offers the old security says so plainly.

### Fixed

- **rdp:** Refuse standard RDP security, wipe FreeRDP's backup of the password, harden the frame channel
- **security:** Wipe vault keys and opened secrets once used
- **rdp:** Name a server that offers only Standard RDP Security, and document the RDP security review


## 0.3.0 — 2026-11-12

### Added

- **rdp:** Re-read the desktop after a quiet second, auto-detect the link, switch graphics per tab
- **rdp:** Automatic, Pipeline and Compatible graphics; Automatic picks by the link's round trip


## 0.2.0 — 2026-11-12

A faster remote desktop. RDP tabs now use the graphics pipeline (progressive, and H.264 where FreeRDP decodes it) and draw through WebGL: about ten times the frames under a whole-screen animation at half the bandwidth, measured against a real Windows 11 host. Settings → Remote desktop → Graphics keeps the old bitmap path as Compatible, and Stats in the tab's toolbar shows frames, bandwidth and codecs. The status bar now shows the version.

### Added

- **gui:** The version at the right of the status bar, opening Settings → About
- **rdp:** The graphics pipeline, drawing through WebGL, and desktop statistics

### Fixed

- **ui:** Draw a terminal again a second time after a lost WebGL context


## 0.1.0 — 2026-11-11

The first numbered release of Flint, gathering everything built so far: one encrypted vault (SQLCipher, Argon2id) behind a desktop app and a CLI; SSH sessions in tabs and split panes, with OSC 52 copy and image paste; the Files view and `flint cp` between this machine and servers, or between two servers; saved tunnels; approvals and scoped grants for programs and AI agents that use the CLI; and Windows remote desktops (RDP) in a tab through FreeRDP, with the clipboard both ways and reconnect. From now on every build says which version it is.

### Added

- Scaffold hexagonal layout with libsodium, SQLCipher and libssh adapters
- Prove an SSH PTY streams to xterm.js in a webui window
- Verify the Linux build and the webui spike under Xvfb
- Add the vault core with format v1, SQLCipher store, keychain and use cases
- Add the flint vault, group, host, key and cred commands
- Add known hosts (migration 002) and the connect, exec and auth use cases
- Add the libssh transport with jump-host tunnels, password, agent and exec
- Add flint connect, flint exec and flint known-host
- **core:** GUI session adapters, a thread-safe vault store and per-machine settings
- **gui:** The Flint desktop app
- **gui:** The macOS menu bar, with Quit and the Edit shortcuts
- **gui:** The app icon
- **gui:** ⌘T opens a new session even for a host that already has a tab
- **core:** Initial command per host, host test and password reveal/copy use cases
- **cli:** Host test, --command with --keep-shell, connect --no-command
- **gui:** Test connection, reveal and copy a password, initial command in the host editor
- **vault:** Vault ids, rename a vault, moved vaults replace their recent entry
- **gui:** Remembered layout, collapse/expand all, vault rename, terminal colour themes
- **terminal:** OSC 52 copy, in-order input, dead-key rules under test
- **import:** Flint import tether copies a Tether vault into the open vault
- **gui:** Import from Tether in Settings → Vault
- **ssh:** Send keepalives on idle interactive sessions
- **gui:** Connect without the initial command from the palette
- **ipc:** Local Unix socket with peer credentials
- **gui:** Unlock and create off the UI thread
- The CLI runs vault commands through the running app
- Sessions through the app, unlock asked by the CLI, auto-lock
- **access:** Caller chains and grants in the domain
- **access:** The socket asks the owner before a caller runs anything
- **gui:** The approval window and Settings → Access
- **access:** Unlock and allow the waiting command in one step
- **access:** Tokens and the activity log in the vault (migration 004)
- **sudo:** Exec --sudo runs one command as root through Flint (migration 005)
- **sudo:** The approval window's sudo mode, the host's sudo password, end-to-end checks
- **ui:** The access views as designed (16*, 17*)
- Tray with two locks and Remember on this computer (milestone 14)
- Scripts/install.sh installs the app and the CLI as an everyday copy
- Whole commands and activity retention by days in the core (milestone 15)
- **ui:** Show full command, activity detail and retention choice (milestone 15)
- **ui:** Apply the Claude Design screens for milestone 15 (16e*)
- **ssh:** SFTP adapter over libssh, sharing the session with a PTY (M16 spike)
- **files:** Copy use cases over SFTP and the local file system
- **cli:** Flint cp between this machine and a host, served by the app over the socket
- **ui:** The approval window says copy files, with direction, host and paths
- **ui:** Design 16f* for the copy files approval: direction strip, whole paths, -r and --force notes
- **files:** The Files view's backend over the tab's own session
- **files:** Stage files dropped from the OS for upload
- **ui:** The Files view (design 14a-c) beside the session's terminal
- **cp:** Copy from one host to another through Flint
- **ui:** Design 16g for the copy between two hosts approval
- **core:** A Files session with no terminal, and a copy between two lent sessions
- **ui:** Copy between servers in the Files view (design 14d, D-059)
- Split panes in a tab
- Tunnel spike: one forwarder thread per host session over a handed-over link
- Tunnels saved in hosts (migration 007) and their use cases
- Flint tunnel add|edit|rm|ls|up|down|status
- The approval window names a tunnel's two ends; a stopped tunnel frees its port at once
- Tunnels in the app: host editor section, Tunnels view, toolbar menu, palette, approval 16h
- The approval window names the program that holds a tunnel's port
- Remove the Tether importer and libargon2
- Paste an image into the terminal, written on the server (milestone 25)
- **e2e:** Run gui-e2e in the real window on macOS, and repeat one run N times (milestone 27)
- **e2e:** Gui-e2e runs in the real window on macOS by default (milestone 27)
- **rdp:** Libfreerdp 3 adapter for the RDP spike (milestone 28)
- **rdp:** Spike app measuring the frame transport (milestone 28)
- **rdp:** RDP hosts in the vault and the CLI (milestone 29)
- **ui:** RDP hosts in the app: type step, RDP editor, type glyphs, RDP menu (milestone 29)
- **rdp:** RemoteDesktop port, open/watch use cases and the FreeRDP tab adapter (milestone 30)
- **ui:** The RDP tab, and flint connect opens it through the app (milestone 30)
- **rdp:** Clipboard both ways, a reconnect card and Mac modifier-key presets
- **version:** The version from git at build time, Settings → About, and a release script

### Fixed

- Build and pass the keychain and CLI checks on Linux
- Build the SSH link on Linux and check password logins there
- Negotiate a known host's recorded key type first and re-check migrations under the lock
- **build:** Build the desktop app into build/gui
- **gui:** Vim froze the terminal, and the last row was cut off
- **gui:** Unlock and status bar follow the design
- **gui:** Default terminal line height 1.0
- **gui:** The accent setting had no effect in the dark theme
- **gui:** Terminals lost their scrollback when another view was opened
- **gui:** Coming back from another view resized the shell twice
- **gui:** Esc did not close a dialog whose focus went back to the terminal
- **gui:** The host label placeholder read like a real value
- **gui:** The palette offered ⌘I and ⌘↵ on actions, where they do nothing
- **gui:** Settings → Vault unlocked the open vault again through the keychain
- **gui:** The host key card got no focus, so ↵ and esc did nothing
- **gui:** Clicks on a session card went to the terminal behind it
- **gui:** Known hosts did not show keys trusted in a session
- **ssh:** Do not read OpenSSH's known_hosts files
- **gui:** Owner review of milestones 07 and 08
- **gui:** An import with nothing to add says so in its report too
- **ssh:** Build against libssh 0.10 (Ubuntu 24.04, Zorin OS 18)
- **ssh:** Keep the preferred host key type on libssh 0.10
- **gui:** Open and save file dialogs on Linux
- **ssh:** Try every address a hostname resolves to
- **gui:** Redraw terminal glyphs once the font is ready
- **gui:** Larger logo on the no-sessions screen
- **gui:** Serve the CLI on a first launch
- **cli:** No-terminal master password error no longer points at vault unlock
- **gui:** Coming back to Hosts keeps the sidebar as it was left
- **gui:** The Hosts shortcut keeps the sidebar as it was left
- **gui:** Approval window fixes from the owner's walkthrough
- **access:** Name a revoked or expired token in the activity log; clearer token copy
- **ui:** Activity caller shows the program's name, with how it was let in below
- **ui:** Esc leaves the create screen wherever the focus is
- **ui:** Full command over the lock screen; Allow label as wide as its text
- **ui:** Activity rows reachable with Tab in WebKit
- **ui:** Sudo activity entry names the login user from the credential
- **ui:** The Files breadcrumb keeps the current folder in a narrow panel
- **ssh:** Split SFTP writes to 32 KB on libssh 0.10
- **ssh:** Drain the jump-host tunnel instead of one read per poll
- **ui:** The approval card scrolls its body in a short window
- **ui:** One copy per ⌘→/⌘← press, Skip reads Skipped, dates on one line
- Clean glyphs and one resize per split in split panes
- Draw the sidebar whole over the terminal in a narrow window
- Gui-e2e.sh no longer aborts on an empty failure list under bash 3.2
- **ui:** Palette finds tunnels by their action and has no autocorrect
- **ui:** A palette search by a tunnel's action ranks that tunnel first
- **paste:** Paste an image into the terminal on Linux (milestone 25b)
- **ui:** Host editor header aligns when the host has no colour; Domain placeholder without the repeated 'optional'
- **rdp:** Keep FreeRDP's log off (it names server addresses, Principle 5); FreeRDP's sample server in the Linux image
- **ui:** The certificate prompt's PowerShell line wraps inside the card; ROADMAP: the Windows key from a Mac
- **test:** FreeRDP 3.15's sample server in the Linux image gets its test icon
- **rdp:** Announce a new copy on this machine without waiting for the focus
- **terminal:** Draw the whole terminal again after a lost WebGL context
- **terminal:** Never fit a hidden terminal
- **release:** Keep the blank line between the changelog's header and its first version



