# Flint iOS companion — direction B · Signal

The chosen direction: machine-first. A machine rail at the top (like Flint's tab bar), big state type, terminal-style tails and log, full-screen approval tickets, a hazard band for root.

- `index.html` — open it from disk; it links every screen in dark and light.
- `screens/b/<flow>-<step>-<name>.<dark|light>.html` — the codes match the canvas (B3.2 → `screens/b/3-2-ticket.dark.html`).

Each screen is plain HTML: no JavaScript, no network requests. One 390 × 844 iPhone frame per file.

## Rules the screens follow
- **Grant durations (normal command):** Once · 15 min · 1 h · 4 h · Until locked (until the vault on this machine locks). Under the options, one line states the scope: “Once: only this command. 15 min, 1 h, 4 h or until locked: any command on <host>, no more asking.” The same wording is used wherever a grant appears (ticket, home, active grant, Live Activity).
- **Allow button label** follows the choice (B3.2a–e): Allow once · Allow for 15 min · Allow for 1 hour · Allow for 4 hours · Allow until locked.
- **Normal command:** a plain tap on Allow goes straight to Face ID (B3.3).
- **Root:** Once · 2 m · 5 m · 15 m — never Until locked. Root is the only request with a hold: “Hold 2 s to run as root”, then Face ID (B4.1b). The result keeps the root band; a minutes grant counts down in m:ss with Stop beside it (B4.1c). Live lines show Flint's `sudo --`.
- **Allowed results** (B3.4, B3.4b): Once has no end time; timed grants show the end time and time left; Until locked shows “until locked” where the clock would be.
- **Leaving a ticket unanswered** (B3.5–B3.6): “Later” at the top, or swipe down. Leaving never answers: the request stays on Home and in the dock, the Live Activity keeps counting, and at 0:00 Flint denies it on the computer.
- **Until locked grants** have no countdown: “until locked” shows where the clock would be.
- **Notifications** carry no content: only “Flint needs your approval”.
- **Pairing by a pasted link** (B1.0–B1.3b, from the Claude Design chat on 2026-12-02, DM-034): the person copies the `flint-pair:1:…` link on the computer (Settings › Phone › Pair a phone › Copy link) and pastes it on the phone. Paste → the phone sends its sealed offer → both show the same 12-digit code (B1.2a, “via <server>” where the name will be) → the person confirms on the computer → only then does the phone learn the computer's name (B1.2). An error is one line under the field (B1.1e): *newer Flint* offers the App Store, *unreachable* offers Try again, the others keep Continue disabled. Ended (B1.2x): nothing was paired, Pair again. A “+” at the end of the rail starts the next pairing (B1.3, B1.3b). B1.1 (Scan) stays for the camera, in the roadmap. Their words in English and Spanish: `strings-b1-pairing.md` and `.json`; `sync.example.com`, `MacBook Pro · macOS 15` and “the Mac” there are examples of the server, the name and the OS.
- The pairing screens came with their own copies of the stylesheets and Google Fonts links; they were copied here with those three `<link>` lines pointed at `assets/css/` (the same files, but the standalone-page rule each file now inlines) and nothing else changed.

## Shared assets
- `assets/css/flint-ios.css` — tokens (dark/light, from Flint desktop tokens.css v1.0), device frame, shared parts.
- `assets/css/direction-b.css` — the Signal parts (rail, hero, panes and tails, ticket, duration options, hold, query line, log).
- `assets/css/fonts.css` + `assets/fonts/` — Geist and JetBrains Mono, local.
- `assets/icons.svg` — the full icon sprite. Each screen also inlines the icons it uses, so it works opened straight from disk (external `<use>` is blocked on `file://`).

Theme = `data-theme="dark|light"` on `<body>`. Machine colour = class `mac | forge | win | tp` on any ancestor (sets `--m`).
Text meets WCAG AA in both themes, including the inactive filter tokens in the log's query line.
Icons stand in for SF Symbols; the status bar uses the system font.
