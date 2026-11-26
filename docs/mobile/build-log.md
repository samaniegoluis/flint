# Flint mobile — build log

One line per finished milestone of the branch, in the format of `docs/build-log.md`. The
next milestone to build is the first one in [`spec.md`](spec.md) not listed here.

| Date | Milestone | Model | Duration | Owner stops | Commits | Notes |
|---|---|---|---|---|---|---|
| 2026-11-26 | 1 The branch's files | opus | ~1 session (with the cfire 0.12.2 iOS research) | 3 (the plan; waiting for cfire 0.12.7 and the spec shape; the go) | 2 | **Built:** `docs/mobile/` README, spec 1 (Foundations, before cfire: M1–M4, branch Principles 1–7), roadmap (spec 2 on 0.12.7, later items), decisions DM-001–DM-004, build-log, cfire-upstream-ios (no entries: nothing built on iOS before 0.12.7); the Signal design copied as-is into `design/` (its own commit). **Found:** cfire 0.12.2 writes a fixed iOS Info.plist (no Face ID usage string) and signs iOS ad hoc only; 0.12.7 adds InfoPlist, Entitlements, ProvisioningProfile, SignIdentity and devicectl, hence DM-002. A throwaway `--webui` scaffold built for ios-sim and ios on 0.12.2 (outside the repo). **Verified:** internal links resolve; main's state files unchanged against `main`; no account identifiers in `docs/mobile/` |
