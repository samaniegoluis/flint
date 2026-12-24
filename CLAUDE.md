# CLAUDE.md

Flint is an open-source SSH client (GUI + CLI over one encrypted vault) written in
[cfire](https://github.com/gsandoval/cfire), a Go-flavoured language that lowers to C++23,
pinned to its release `v0.15.8` (D-220) on macOS, Linux and Windows.
It is the rewrite of the author's Go/Wails client Tether
(`~/Personal/Proyectos/go/tether`), which is the reference for existing behaviour.

**This project uses the Lean flow (`lean-spec`, `lean-build`).**

## Workflow

| To… | Use |
|---|---|
| Build the next milestone | `lean-build` (no argument = the first milestone in `docs/spec.md` not in `docs/build-log.md`) |
| Build it and chain into the next when nothing needs the owner | `lean-build --continue` |
| Check or fix the spec | `lean-spec` (check mode) |
| Plan the next version once the current spec ships | `lean-spec` (next-spec mode, drawn from `ROADMAP.md`) |

There are no phase files, `progress.md`, `active-context.md` or `manual-tests.md`. State
is `docs/build-log.md` plus `git log`.

## Read first

| File | What it holds |
|---|---|
| [`docs/spec.md`](docs/spec.md) | The current spec (v23, The desktop, polished): scope, stack, architecture, **Principles**, milestones. Earlier: [`spec-v1.md`](docs/spec-v1.md) (MVP), [`spec-v2.md`](docs/spec-v2.md), [`spec-v3.md`](docs/spec-v3.md) (Flint holds the vault), [`spec-v4.md`](docs/spec-v4.md) (Files), [`spec-v5.md`](docs/spec-v5.md) (Between servers), [`spec-v6.md`](docs/spec-v6.md) (Tunnels), [`spec-v7.md`](docs/spec-v7.md) (Paste into the terminal), [`spec-v8.md`](docs/spec-v8.md) (Embedded RDP), [`spec-v9.md`](docs/spec-v9.md) (Versions and a faster desktop), [`spec-v10.md`](docs/spec-v10.md) (The desktop, finished), [`spec-v11.md`](docs/spec-v11.md) (Your vault on every machine), [`spec-v12.md`](docs/spec-v12.md) (Toasts), [`spec-v13.md`](docs/spec-v13.md) (Releases), [`spec-v14.md`](docs/spec-v14.md) (RDP for daily work, root for a while, server resources), [`spec-v15.md`](docs/spec-v15.md) (Flint waits for you), [`spec-v16.md`](docs/spec-v16.md) (Hardening and polish), [`spec-v17.md`](docs/spec-v17.md) (The app in English and Spanish), [`spec-v18.md`](docs/spec-v18.md) (Tunnels and the remote vault, in daily use), [`spec-v19.md`](docs/spec-v19.md) (Many hosts in one tab), [`spec-v20.md`](docs/spec-v20.md) (Daily use polish), [`spec-v21.md`](docs/spec-v21.md) (The vault holder on its own, and files in RDP), [`spec-v22.md`](docs/spec-v22.md) (The phone, beyond approving) |
| [`ROADMAP.md`](ROADMAP.md) | Everything beyond the current spec. The backlog |
| [`docs/build-log.md`](docs/build-log.md) | One line per finished milestone. The only state |
| [`docs/decisions.md`](docs/decisions.md) | One-line decision log |
| [`docs/checks.md`](docs/checks.md) | Every check, its cost and overlaps; how `scripts/checks-for-diff.sh` picks them; its misses |
| [`docs/cfire-upstream.md`](docs/cfire-upstream.md) | Gaps in cfire: what is open and what stays so. [`cfire-upstream-brief.md`](docs/cfire-upstream-brief.md) is the short version its author gets, [`cfire-upstream-resolved.md`](docs/cfire-upstream-resolved.md) the entries that need nothing more |
| [`docs/windows-port-guide.md`](docs/windows-port-guide.md) | Building, checking and packaging on Windows (stock cfire, MSYS2 CLANG64) |
| [`docs/design-prompt.md`](docs/design-prompt.md) | Brief used to generate the UI in Claude Design |
| [`docs/mobile/README.md`](docs/mobile/README.md) | Flint mobile, the iOS app (since milestone 97): its rules, paths, how to run it and its history |

## Rules

1. **Principles in `docs/spec.md` are hard rules.** Those marked `(owner review)` stop
   `lean-build` for the owner whenever a diff touches them.
2. **Build with `lean-build`, one whole milestone at a time:** one plan approval, then
   build, verify, report.
3. **Verify, don't delegate.** Use `cfire test` blocks, the webui headless runner, CLI
   end-to-end runs and the docs build (`site/`). Ask the owner only for what a person must
   do: a real OS keychain dialog, macOS signing, a visual judgement call.
4. **cfire gaps go to `docs/cfire-upstream.md` immediately.** Add an entry with a repro the
   moment cfire is missing something, is wrong, or forces native C++. Put the shim in
   `adapters/`, tag it `// CFIRE-UPSTREAM: CF-NNN`, and keep the core in pure cfire. These
   are project-specific capture entries for `lean-build`. An entry that is fixed moves to
   `docs/cfire-upstream-resolved.md` with its ID, and leaves or enters the brief in the
   same commit; `tools/cfire-repros/check-list.sh` holds the files together (D-218).
5. **Docs ship with the code.** Any user-visible change (CLI command, flag, screen,
   behaviour) updates `site/` (Astro + Starlight) in the same commit. A rework updates or
   deletes the pages it made stale.
   **The landing's CLI demo ships with the CLI too:** any change to a CLI command, flag,
   output or error updates the demo (`site/src/demo/`) in the same commit: the command, its
   data and its tour step (D-026).
   **The agent guide ships with the CLI too** (D-160): a change to a command's behaviour,
   its approval or grant flow, or its exit codes also checks the hand-written part of
   `flint agent-guide` (`src/drivers/clicmd/agent_guide.cf`), then reruns
   `scripts/agent-guide-docs.sh` for the site's copies. The generated part follows the
   command table (`commands_table.cf`), held to the CLI by its `cfire test`.
6. **The landing grows with the product** (`site/src/content/docs/index.mdx`, D-027). When
   a change adds something a visitor would care about (a surface, a headline feature, a
   screen worth showing, a security or scripting property), update the landing in the
   same commit if its place is clear: an existing section it belongs to, a "What's next"
   item that shipped and must leave the list. If it is not clear (a new section, replacing
   something, whether it earns a place at all), ask the owner at plan time. A change to a
   screen in the landing's app screenshots re-runs `npm run shots:gui` in `site/`, and a
   change to what the landing's app video shows (the palette, a terminal tab, split panes,
   the lock screen) re-runs `npm run shots:video` (D-086).
7. **Nothing lives only in chat.** A new feature idea goes into `ROADMAP.md`. A decision that
   is expensive to reverse goes into `docs/decisions.md`.
8. **Stay in scope.** Work outside the current milestone goes into the roadmap, not into the
   diff.
9. **Understand an unexplained failure; never accept it by repetition** (owner,
   2026-11-10, sharpened 2026-11-12). A test that fails or freezes with no known cause:
   1. **Read before rerunning.** The failure's own log first: the last step, the last
      call to the backend, the app's stderr, the timings. Never rerun a whole suite to see
      whether it happens again, and never take "passed k of N" as a verdict.
   2. **One diagnosis pass.** If the log does not explain it, make the next failure
      explain itself: a timeline of the step (`diag:` lines, as the `webgl` run of M35b),
      in a run small enough to take seconds (`FLINT_E2E_ONLY=<run>`, a name filter
      for `cfire test`, or the step split into its own run).
   3. **Then decide with the owner.** Fix it if it is Flint's bug; if it is the test's
      (focus, a covered window, timing left by the step before), rewrite it: at a lower
      layer that is deterministic (an adapter or use-case test) with a light check of
      the wiring left in the e2e; or remove it with a ROADMAP note saying why it failed.
      A check that sometimes fails stays only with the owner's yes and a note of why.
   `scripts/repeat.sh <run> <N>` is a tool for two questions only, with a small N: whether
   a failure is deterministic (likely the change at hand) or intermittent, and whether a
   fix whose cause is known holds. What was found goes into the failure's ROADMAP entry.
10. **A release only at a spec's close** (D-173; was each milestone's, D-077). A milestone
    closes with `docs: close milestone NN` and no tag. At a spec's close, after the whole
    set passes, run `scripts/release.sh` (a dry run: the next version and its changelog
    section), write a short summary of the version for a person, and run it again with
    `--apply --summary`. It commits `CHANGELOG.md` and tags `vX.Y.Z`; it never pushes, so
    the tag goes up with the branch (`git push origin main vX.Y.Z`) and the merge stays a
    fast-forward. A release mid-spec only when the owner asks for one.
11. **Two tiers of checks: the quick tier each milestone, the whole set at a spec's close**
    (owner, 2026-11-30, D-174, D-175; how the script decides is in [`docs/checks.md`](docs/checks.md)).
    - **Each milestone:** before closing, run `scripts/checks-for-diff.sh` (against `main`:
      the branch and the working tree) and run what it prints. That is the Mac only: the
      suites and e2e sections the diff reaches, and the guards for keys, the vault, the
      socket and the window. It is trusted on its own. Linux and Windows lines it prints
      as *owed* wait for the whole set. Docker is no check.
    - More than it asks is fine; less needs a reason in the build-log line (rule 3 still
      holds).
    - A check it did not ask for that then fails, or a failure the whole set finds that
      the quick tier would have reached, is a miss of the script: a line in
      `docs/checks.md` (*Misses*) and a case in its `--self-test`, in the same milestone.
    - **The whole set** (`scripts/checks-for-diff.sh --whole`: every suite, e2e and
      gui-e2e run on the Mac, Zorin's battery and the VM's battery and desktop runs) runs
      at each spec's close (`lean-spec`'s next-spec run), before a release and before a
      cfire upgrade, whatever the diff. It runs unattended: Zorin and the VM started
      first, the Mac's runs meanwhile; the owner reads the verdict after.
    - **One check run at a time** (D-176): the check scripts take `scripts/check-lock.sh`'s
      lock; a second session waits. Never pass `FLINT_CHECK_LOCK=0` to get past a run
      that is live.

## Language

Code, comments, docs, commits: English. UI copy: English unless decided otherwise.
