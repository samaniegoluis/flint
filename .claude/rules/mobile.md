---
paths:
  - "docs/mobile/**"
  - "src/drivers/mobile/**"
  - "scripts/mobile/**"
  - "src/adapters/**/*_ios.cf"
  - "src/adapters/pkgconfig/ios*/**"
---

# Flint mobile, the iOS companion app

The phone that approves an agent's `exec`, `exec --sudo` or `read` with Face ID. Part of
Flint since milestone 97 (D-184): it shares Flint's code (`domain/`, `application/`,
`ports/`, the adapters, the vault server) and follows main's one Lean flow, spec, roadmap,
decisions and `CLAUDE.md` rules like any other change. Work on it starts from `main`.

- **Its rules, paths and how to run it:** [`docs/mobile/README.md`](../../docs/mobile/README.md).
- **Its Principles** are main's (`docs/spec.md`), the app's own included.
- **Its history:** `docs/mobile/spec-1.md` to `spec-3.md`, `build-log.md` and
  `decisions.md` (`DM-001` to `DM-061`, closed at the adoption). New decisions go into
  main's `docs/decisions.md` (`D-NNN`); new ideas into `ROADMAP.md`, its *Flint mobile*
  section.
- **cfire gaps:** one only the iOS build meets goes to `docs/mobile/cfire-upstream-ios.md`
  (`CFI-NNN`, shims tagged `// CFIRE-UPSTREAM: CFI-NNN`); one in shared code goes to
  `docs/cfire-upstream.md` (`CF-NNN`), as rule 4 says.
- **No Apple account in the repo:** signing details live in
  `~/.config/flint-mobile/signing.env` (DM-004, main's Principle 26).
- **iOS-only code** lives in `_ios.cf` files or under `src/drivers/mobile/`: the root
  `build.cf` knows nothing of the app (DM-015, DM-017).
- **Checks:** `scripts/checks-for-diff.sh` knows the app's paths and prints its checks
  (`sim.sh` and its `--check` modes, `flow.sh`, `i18n-check.mjs`, the relay's e2e runs).
