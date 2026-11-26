# Flint mobile — decisions

The branch's decisions, in the format of `docs/decisions.md`: one line per decision that
is expensive to reverse. Append only; a reversal is a new line that names the one it
supersedes. Numbered `DM-NNN` so they never collide with main's `D-NNN`.

| # | Date | Decision | Why | Rejected |
|---|---|---|---|---|
| DM-001 | 2026-11-26 | **Nothing is published from the branch:** no `site/` pages, no landing changes, no releases or tags. The app's docs live in `docs/mobile/` until the owner integrates it | The site deploys from `main` and the branch is never pushed; the app may never ship | Main's rules 5, 6 and 10 applied as they are |
| DM-002 | 2026-11-26 | **Small specs, numbered milestones across them.** Spec 1 needs no cfire (the page, the flow, the protocol); spec 2 starts on cfire 0.12.7 after `main` migrates and is merged here | 0.12.7 brings iOS Info.plist keys, entitlements, provisioning and device install that 0.12.2 lacks: work on 0.12.2 would be patched around and thrown away. Small specs keep visible progress | One large spec; starting the iOS build on 0.12.2 |
| DM-003 | 2026-11-26 | **One copy of the design's assets**, in `docs/mobile/design/assets/`: the page links them in place, the app's build copies them into the bundle | The design copy is the app's reference (tokens, fonts, icons reused, never redrawn); a second copy would drift | Copying them into `src/drivers/mobile/ui/` |
| DM-004 | 2026-11-26 | **Apple signing details live outside the repo**, in `~/.config/flint-mobile/signing.env` (team id, identity, profile), read by the device build | No account, team id or certificate name may enter code, docs or commits | A gitignored file inside the worktree (one `git add -f` away from a commit) |
