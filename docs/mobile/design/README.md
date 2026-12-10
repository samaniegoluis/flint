# Flint iOS companion — direction B · Signal

The chosen direction: machine-first. A machine rail at the top (like Flint's tab bar), big state type, terminal-style tails and log, full-screen approval tickets, a hazard band for root.

- `index.html` — open it from disk; it links every screen in dark and light.
- `screens/b/<flow>-<step>-<name>.<dark|light>.html` — the codes match the canvas (B3.2 → `screens/b/3-2-ticket.dark.html`).

Each screen is plain HTML: no JavaScript, no network requests. One 390 × 844 iPhone frame per file. Copy is English, kept short enough to fit Spanish (about 30% longer).

## What the product does now
- **Alerts travel only through ntfy**, and ntfy is set up on each computer (Flint › Settings › Alerts), not on the phone. The phone shows each machine's alert state read-only (B8.2, B8.4). There is no Apple push.
- **No Live Activity and no Dynamic Island** for now. B7 (`7-*`) is kept for history and marked parked in `index.html`. B3.6's note still says the Live Activity keeps counting.
- **Language** is chosen in the app (B8.5): System (with the iPhone's language), English, Español. Flint's screens and the Face ID prompt follow it.

## Rules the screens follow
- **Pairing** is by pasted link (B1.0, B1.1p, B1.2a, B1.2, B1.2x, B1.3). The older scan screens (`1-1-scan`, `1-2-paired`, `1-3-second-machine`) are kept for history; the link versions of B1.2 and B1.3 carry a `-link` suffix.
- **A link for a computer already paired** (B1.1r) is not an error: Continue stays on, a neutral line says pairing again replaces it, and after the code is confirmed the new pairing takes the old one's place in the rail (B1.2r).
- **Grant durations (normal command):** Once · 15 min · 1 h · 4 h · Until locked (until the vault on this machine locks). Under the options, one line states the scope: “Once: only this command. 15 min, 1 h, 4 h or until locked: any command on <host>, no more asking.” The same wording is used wherever a grant appears.
- **Allow button label** follows the choice (B3.2a–e): Allow once · Allow for 15 min · Allow for 1 hour · Allow for 4 hours · Allow until locked.
- **Normal command:** a plain tap on Allow goes straight to Face ID (B3.3).
- **Root:** Once · 2 m · 5 m · 15 m — never Until locked. Root is the only request with a hold: “Hold 2 s to run as root”, then Face ID (B4.1b). The result keeps the root band; a minutes grant counts down in m:ss with Stop beside it (B4.1c). Live lines show Flint's `sudo --`.
- **Live view:** a grant's screen (B6.1) and every Allowed result (B3.4, B3.4b, B4.1c) show what already ran, then stream new commands in as they start and end. A dashed line separates the two: “14 earlier · new since you opened” (“Nothing earlier · …” on a fresh result). Past 50 earlier lines, “Show earlier” loads more (B6.1b).
- **The log lives on each machine**, never on the server or the phone. When that machine's Flint isn't running, its log can't be read (B5.6, with its last seen). When it's online but doesn't answer within 10 s, B5.6b offers Try again.
- **What the phone knows about an event** (B5.3): the host's alias and the agent's name — never the host's address or the caller's process chain. The Grant row says who approved it (“Root · once · this iPhone”, “1 h · another phone”, “1 h · at forge”); once a timed grant has ended, the row shows only its duration (“4 h”) and doesn't open anything (B5.3b).
- **A stopped grant** leaves one line in the log that is not a command: “■ grant stopped”, with the agent, the grant's hosts and where it was stopped (B5.1). Its detail (B5.3s) shows when, the agent, the hosts, how long the grant ran and who stopped it — never an exit code or a duration of its own.
- **One grant's log** (B5.1g): “log ›” on B6.1 opens the log filtered to that grant. The query line shows a `grant:` chip with an × that clears it back to B5.1; the list holds only that grant's commands (and its stop line, if it was stopped), with “● live” while it runs.
- **Approved on this iPhone:** a small phone glyph after the outcome marks the log lines this phone approved (B5.1).
- **Leaving a ticket unanswered** (B3.5–B3.6): “Later” at the top, or swipe down. Leaving never answers; at 0:00 Flint denies it on the computer.
- **Unpair** (B8.4) removes one machine; Settings then lists the rest. Unpairing the last one goes back to first run (B1.0).
- **Notifications** carry no content: only “Flint needs your approval”.

## Shared assets
- `assets/css/flint-ios.css` — tokens (dark/light, from Flint desktop tokens.css v1.0), device frame, shared parts.
- `assets/css/direction-b.css` — the Signal parts (rail, hero, panes and tails, live separator, ticket, duration options, hold, query line, log).
- `assets/css/fonts.css` + `assets/fonts/` — Geist and JetBrains Mono, local.
- `assets/icons.svg` — the full icon sprite. Each screen also inlines the icons it uses, so it works opened straight from disk (external `<use>` is blocked on `file://`).

Theme = `data-theme="dark|light"` on `<body>`. Machine colour = class `mac | forge | win | tp` on any ancestor (sets `--m`).
Text meets WCAG AA in both themes. Icons stand in for SF Symbols; the status bar uses the system font.

## In this repository
- Screens from the Claude Design chat land here as-is, with one change: the sync server in examples is `sync.example.com`, never a real domain.
- The pairing words in English and Spanish: `strings-b1-pairing.md` and `.json` (from 2026-12-02, DM-034; written before B1.1r and B1.2r).
- The 2026-12-09 drop renamed six pairing screens (`1-1e-not-flint` → `1-1e-not-a-flint-link`, `1-1e-used-by-another` → `1-1e-used-first`, `1-2a-code-waiting` → `1-2a-code`, `1-2x-ended-no-match` → `1-2x-ended`, `1-2x-ended-timed-out` → `1-2x-ended-the-pairing-ran-out`, `1-3b-paste-2-of-2` → `1-1p-paste-2-of-2`) and dropped `8-3-ntfy` (ntfy is set up on each computer). `scripts/mobile/shots.sh` follows the new names.
