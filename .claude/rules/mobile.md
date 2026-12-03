# Flint mobile, the iOS companion app

A sibling project inside Flint's repository (DM-015). It shares Flint's code (`domain/`,
`application/`, `ports/`, the adapters, the vault server), with additive changes only, but
keeps its own spec, roadmap, decisions, findings and Lean flow in `docs/mobile/`. Its rules
and paths: [`docs/mobile/README.md`](../../docs/mobile/README.md). Main's Principles still
apply to its code; `docs/mobile/spec.md` adds its own.

## While it is a spike (now)

The app lives on the local branch `mobile`, in the worktree `../flint-mobile`, until the
owner decides whether Flint gets an app. In that worktree the project is the app, and
`mobile` is its `main`:

- **Its state, not main's.** The Lean flow reads and writes `docs/mobile/spec.md`,
  `build-log.md`, `roadmap.md`, `decisions.md` (`DM-NNN`) and `cfire-upstream-ios.md`
  (`CFI-NNN`). `lean-build` with no argument builds the first milestone in
  `docs/mobile/spec.md` not in `docs/mobile/build-log.md`; `lean-spec` draws the next spec
  from `docs/mobile/roadmap.md`. Main's `docs/spec.md`, `docs/build-log.md`, `ROADMAP.md`,
  `docs/decisions.md`, `docs/cfire-upstream.md`, `CHANGELOG.md` and `CLAUDE.md` are never
  edited here (DM-033's gap entries are committed on `main`, not here).
- **Main's `CLAUDE.md` rules, read for the app:** an idea goes to `docs/mobile/roadmap.md`
  and a decision to `docs/mobile/decisions.md` (rule 7); a cfire gap only the iOS build meets goes to
  `docs/mobile/cfire-upstream-ios.md`; one in shared code (the server, the desktop) goes
  into main's `docs/cfire-upstream.md` by a small docs-only commit on `main` (rule 4,
  DM-033); no
  `site/` or landing change and no release (rules 5, 6 and 10; DM-001).
- **Branches.** Each spec's planning and each milestone gets its own branch from `mobile`:
  `mobile-spec-N`, `mobile-mNN` (never `mobile/…`: git cannot hold a branch `mobile` and
  a folder of refs with that name). It merges back into `mobile` with `--no-ff` when done, and is then deleted
  (`git branch -d`; the merge commit keeps its history).
- **Main comes in only between them.** "Integrate main" (`git merge main` into `mobile`,
  never rebase) runs when no `mobile-*` branch is open; the owner sees to it. Bringing main
  into an open one is the owner's call, case by case.
- **Never pushed, never committed to `main`**, but for DM-033's docs-only gap entries. A
  fix main needs is made on `main` and arrives with the next merge. The relay's server
  image goes to GHCR under its own `mobile-<version>` tag for Dokploy, never `latest` or
  a release tag (DM-032); the branch itself is not pushed.

## When the app is adopted or dropped

Dropped: the branch and this file go. Adopted: rewrite this file before it reaches `main`.
Give it a `paths:` frontmatter (`docs/mobile/**`, `src/drivers/mobile/**`,
`scripts/mobile/**`, `src/adapters/**/*_ios.cf`, `src/adapters/pkgconfig/ios*/**`) so it
loads only when the app is touched, drop this spike section and its branch rules, and add
one line to main's `CLAUDE.md` *Read first* pointing at `docs/mobile/README.md`. From then
on, work on the app starts from `main` like any other change, and its docs stay in
`docs/mobile/`.
