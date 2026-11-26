# Flint iOS companion — direction B · Signal

The chosen direction: machine-first. A machine rail at the top (like Flint's tab bar), big state type, terminal-style tails and log, full-screen approval tickets, a hazard band for root.

- `index.html` — open it from disk; it links every screen in dark and light.
- `screens/b/<flow>-<step>-<name>.<dark|light>.html` — the codes match the canvas (B3.2 → `screens/b/3-2-ticket.dark.html`).

Each screen is plain HTML: no JavaScript, no network requests. One 390 × 844 iPhone frame per file.

## Rules the screens follow
- **Grant durations (normal command):** Once · 15 min · 1 h · 4 h · Until locked (until the vault on this machine locks). Under the options, one line states the scope: “Once: only this command. 15 min, 1 h, 4 h or until locked: any command on <host>, no more asking.” The same wording is used wherever a grant appears (ticket, home, active grant, Live Activity).
- **Root:** Once · 2 m · 5 m · 15 m — never Until locked. Root is the only request with a hold: “Hold 2 s to run as root”, then Face ID.
- **Normal command:** a plain tap on Allow goes straight to Face ID.
- **Until locked grants** have no countdown: “until locked” shows where the clock would be.
- **Notifications** carry no content: only “Flint needs your approval”.

## Shared assets
- `assets/css/flint-ios.css` — tokens (dark/light, from Flint desktop tokens.css v1.0), device frame, shared parts.
- `assets/css/direction-b.css` — the Signal parts (rail, hero, panes and tails, ticket, duration options, hold, query line, log).
- `assets/css/fonts.css` + `assets/fonts/` — Geist and JetBrains Mono, local.
- `assets/icons.svg` — the full icon sprite. Each screen also inlines the icons it uses, so it works opened straight from disk (external `<use>` is blocked on `file://`).

Theme = `data-theme="dark|light"` on `<body>`. Machine colour = class `mac | forge | win | tp` on any ancestor (sets `--m`).
Text meets WCAG AA in both themes, including the inactive filter tokens in the log's query line.
Icons stand in for SF Symbols; the status bar uses the system font.
