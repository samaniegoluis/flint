# Fast, trusted checks: measurements and proposals (2026-11-30)

The owner's brief after milestone 82: a milestone verified in under 10 minutes of wall clock,
the whole set only at a spec's close, unattended.

**Status (2026-11-30, owner's yes to the first five, *applied*):** D-173 to D-176, rules 10
and 11; Docker no check; `checks-for-diff.sh`'s two tiers (`--whole`) with the guards;
`scripts/check-lock.sh` (the lock, a disk line per run); the one-off disk cleanup (17 → 86
GB free) and `scripts/disk-clean.sh`; CF-237 and CF-238 with repros. **`mobile` is not
merged** (D-176: the lock covers it). **Waiting, in ROADMAP §5:** 3a (the three renames),
serve-e2e's sections, `whole-set.sh`, the e2e by section in parallel, the low-priority
pool, GitHub's runners (owner's call), the cleanup on a schedule. Nothing was compiled to write this: the times come from
`docs/check-times.md` (milestones 84, 87 and 89) and the build-log. The cold analysis comes
from reading the C++ already generated in `.cfire/` and `src/*/.cfire/gen/`.

**Precondition not met:** `mobile` (5386b91a) is not merged into `main` (75b7911b). The
inventory does not depend on it. Proposals 2c, 4e and 5 do, and should land after the merge.

## The owner's decisions, as D-NNN rows (to confirm)

| D | Decision | Replaces |
|---|---|---|
| D-173 | A release only at a spec's close, not at every milestone | CLAUDE.md rule 10, D-077 |
| D-174 | Two tiers. **Quick**, every milestone, trusted on its own (also before a release when the owner says so). **Whole set**, at a spec's close and before a release or a cfire upgrade: everywhere, unattended, the owner reads the verdict after | Rule 11's per-system lists, D-159/D-163's whole-set triggers inside a milestone |
| D-175 | Docker is no longer a check. Zorin is the Linux check, in the whole set only. Docker stays where it builds things: `.deb`/`.rpm` and the vault server image, in the release workflow (CI) | D-107/D-147's local Docker runs, `scripts/linux-check.sh` as a milestone check |
| D-176 | Never two sessions running checks at once: a lock (4e). `mobile` stays its own branch until a natural point (as decided) | — |

## 1. Inventory

### Times (Mac, 11 cores, idle, cfire 0.13.3)

| Check | Warm | Cold (`.cfire` removed) | Source |
|---|--:|--:|---|
| `scripts/test.sh` (19 suites, `-j 10`) | **19 s** | **61 s** | check-times, M84 |
| the same, serial | 53 s | 228 s | M87 |
| `cfire build` (every binary) | 5.5 s | **193.5 s** | M87 |
| `scripts/build-gui.sh` | 8 s | 8 s | M87 |
| cli-e2e (527 checks, 29 sections) | 93 s | 96 s | M87 / M89 |
| serve-e2e (251, 19 sections, **no selector**) | 96 s | 97 s | M87 |
| server-e2e (84) | 15 s | 15 s | M87 |
| sync-e2e (110, 12 sections; `app-connects` 75 s of it) | 98 s | 99 s | M87 / M89 |
| gui-e2e, 12 runs | ~210 s | ~210 s | M87 (vault 38, selfupdate 42, terminal 25, rdp 27 …) |
| site tests | 18 s | | owner, M82 |
| vitest, tsc, release-test, i18n-missing | not in the tables | | to time once (cheap) |
| Zorin, whole | 1391 s | 5050 s | M87 |
| Windows VM, whole | 1407 s | 5746 s | M87 |
| Docker, whole | 708 s | 1675 s | M87 |

On an idle Mac the whole Mac set is ~10 min warm and ~16 min cold. **The 4 h of milestone 82
was not the checks' own cost.** It was the whole set run on four systems one after the
other, plus waiting behind flint-mobile's Docker run (load 70). M82's 922 s cold `test.sh` is
15× its idle cold time (61 s). That is my inference: the run was not timed alone. The
measured cold cost and the build-log's "~2 h behind flint-mobile's Docker" both point to
contention.

### What failed in the last 20 milestones (66–89, 77–82), and what it caught

| Milestone | Where | What | Kind |
|---|---|---|---|
| 71 | Mac gui-e2e `rdp` | `dispatch_sync` on the main queue hung RDP | **Flint bug** |
| 79 | Mac gui-e2e `selfupdate`, signed | the hardened runtime refused Homebrew dylibs | **Packaging bug** |
| 80 | Mac sync-e2e (signed copy) | the page relinked the owner's `/usr/local/bin/flint` | test harness, real damage |
| 81 | Mac keychain probes | a data-protection query deleted a moved key | **Flint bug** (a Mac probe) |
| 82 | site `test:releases` | a zip-only release lost *Download for macOS* | **Flint bug** |
| 88 | Mac `cfire build` | CLI failed to build (CF-231); the suite alone passed | **cfire bug** |
| 86 | Zorin serve-e2e, selfupdate-test | the page stopped after an RDP tab; CF-227 | cfire upgrade |
| 69, 72, 73, 84, 89 | Mac e2e | hooks order, focus, CR→LF, a bare `wait`, section couplings | test harness |
| 83, 87, 80 | VM | firewall prompt; server-e2e `000` once; cli-e2e exit code once | test / intermittent |
| 66, 68, 86, 87 | Zorin, VM | Xvfb clipboard/GPU, `rootupdate` off Linux, rdp loopback | known environment |

- **Every Flint or packaging bug** in those 20 milestones was caught **on the Mac**: a gui-e2e
  run, the build, a Mac probe or the site's tests.
- **Docker caught nothing** in the 20 milestones. Its only use was compiling the non-macOS
  stubs, and Zorin covers that in the whole set.
- **Zorin and the VM caught things only at cfire upgrades** (86, 87). The rest of their
  failures are known environment rows or one-off intermittents. That fits the whole set at
  a spec's close and before a cfire upgrade.

## 2. The quick tier (< 5 min on the Mac)

What it runs, in this order. The first failure stops the run:

1. `checks-for-diff.sh` (0.5 s) prints the quick-tier plan.
2. `cfire build` of the **binaries the diff reaches** (5 s warm). The build caught CF-231
   when the suite passed, so it always runs.
3. `scripts/test.sh <touched suites>` (1–19 s warm).
4. `build-gui.sh`, vitest and tsc, if `ui/` or a GUI driver is reached.
5. The site's build and tests, if `site/` or docs are reached (18 s; they caught M82's bug).
6. **E2e sections the diff maps to**, plus the **guards**, always:
   - cli-e2e `vault,keys,lock,vaults,tokens,keychain-off` (~10 s + 5 s setup);
   - a new serve-e2e `approvals` section (see 2b);
   - gui-e2e `vault` only when the page or a GUI driver is reached (38 s, or half of it
     after the split, ROADMAP §5 item 4).

**Estimate:** a usual change (one adapter or command, the page) is **60–120 s**. The worst
case is a new declaration in `domain`, which recompiles everything (see 3): ~61 s of
suites plus up to ~190 s of build. That is ~5 min before 3a, ~2–3 min after it. To be
measured on M90's first change, not by a fresh cold run.

**2a. Rule 11 rewritten** (proposed text):
> Each milestone runs the **quick tier** that `scripts/checks-for-diff.sh` prints, on the
> Mac, and names what it skipped. A spec's close, a release and a cfire upgrade run the
> **whole set** (`scripts/whole-set.sh`): every suite and e2e run on the Mac, Zorin and the
> VM, started together, unattended, one verdict file. A failure there that the quick tier
> did not ask for is a miss of the script: a *Misses* line and a `--self-test` case.

**2b. checks-for-diff to two tiers.**
- It prints `Quick (Mac)` and nothing else unless the owner asks for `--whole`.
- The `WHOLE` list stops sending a milestone to the three systems. It becomes "the quick
  tier's guards". Example: M82's `keychain.cf` and both `serve.cf` asked for Docker,
  Zorin and the VM.
- Code under `#if __APPLE__`, `_macos.cf`, stubs and optional fields mark the other systems
  *at the whole set*, never mid-milestone.
- `mobile/` (after the merge) maps to the mobile checks only, and never to desktop ones.
  Today an unknown path means the whole set.
- serve-e2e gets `FLINT_SERVE_E2E_ONLY` and named sections, as cli-e2e did in M89, so its
  approvals and tokens sections (the socket) fit the guards. It is the one e2e with no
  selector: 96 s today, all or nothing.

**Saves:** in M82's terms, Docker (~20 min), Zorin and the VM (~1 h each) leave the
milestone. The Mac's whole set (~10–16 min) becomes 1–5 min.

## 3. Why cold is slow

Read from the generated C++ (`src/*/.cfire/gen/shards/*/`), not run:

- **One header per package, included by every unit.** `pkg_domain.hpp` is 308 KB and holds
  every type, constant, declaration and generic body of `domain`. Each unit's object is
  keyed on the headers it includes. So **any new declaration or constant in `domain`, or a
  line moved inside a generic** (`merge.cf`'s generics carry source lines in `index_at`),
  recompiles every unit of every suite and binary. M82 added `install_place` and
  `UPDATE_HOW_MOVE` to `domain/update.cf`, so that was a full recompile. `.cfire/obj` holds
  11 objects of `domain/bytes.cf` from one day's work.
- **`domain` is still compiled 3–4 times per change** (CF-215's reuse is only partial). An
  importer that has a private function named like one of `domain`'s gets a different
  `pkg_domain.hpp`, in which cfire renames `domain`'s symbol (`cfire_pkg_domain__…`):
  - `application/hosts.cf`: `host_alias_of` and `group_within`;
  - `application/vaultserver`: `is_lower_hex`.

  The result is three header variants among the 21 suites and binaries:
  - adapters;
  - everything that imports `application`, and every binary;
  - the vault server.

  Every variant compiles all of `domain`'s ~32 units again, and the binaries reuse none of
  the adapter suites' `domain` objects.
- **`[auto]` round-trips (CF-232):** 1194 of 2029 tests, but ~0.3 s in total on the Mac
  (M84). A count, not a time.

**3a. Flint now (cheap, reversible):** rename those three private helpers. That leaves one
header variant, so `domain` compiles once per change and `cfire build` after `test.sh`
reuses the suites' objects. This is my estimate, to be confirmed on one real change, not a
cold run.

**3b. Two new CF entries** (drafts; rule 4 says to add them now, and this brief says to ask
first):
- **CF-237** · improvement: a package's single header makes any new declaration in it
  recompile every importer's every unit. The ideal: key a unit on the declarations it uses,
  or one header per file, and keep source lines out of a generic's header body. Repro: a
  package of two files and an importer; add a `pub` constant; count the recompiled units.
- **CF-238** · bug: an importer's own private name changes the imported package's header
  (the import's symbol is renamed), so the same package compiles once per importer that
  collides. Repro: `a` has `fn f`, `b` imports `a` and has its own `fn f`. `a`'s units
  compile twice.

## 4. The whole set, shorter and off the owner's hands

| Item | Proposal | Saves |
|---|---|---|
| 4a | `scripts/whole-set.sh`: starts Zorin (`battery.sh` over SSH) and the VM (`windows/remote.sh`) **in the background first**, then runs the Mac's set, polls both and writes one verdict (`build/whole-set/<date>.md`) | ~2 h → ~1.5 h (the slowest system, the VM cold) |
| 4b | e2e by section in parallel on the Mac (ROADMAP §5). The sections have their own sshds and vaults since M89. serve-e2e and gui-e2e share one app window | ~5 min of the Mac's 10, measured when built |
| 4c | The compile pool at low priority: `nice -n 10` / `taskpolicy -b` in `test.sh` and `cfire build` (ROADMAP §5) | Keeps the Mac usable; no time saved |
| 4d | **GitHub Actions on a branch push** (owner's call against D-107/D-147). Flint is a public repository, so the standard macOS, Linux and Windows runners cost no money (to confirm on the account's billing page). Measured cost: Linux deb/rpm warm ~3.5 min, cold ~19 min (check-times). The gaps: no real keychain, no GUI on Linux without Xvfb (Zorin's known failures), and the Windows build needs the `--no-shard` shim | Could replace Zorin and the VM in the whole set. The trust it costs is the owner's decision |
| 4e | A lock: `scripts/check-lock.sh` with `mkdir ~/.flint-checks.lock` and an owner pid file, taken by `test.sh`, every e2e script and `whole-set.sh`. A second session waits and prints who holds it | Removes M82's two hours behind the other worktree |

## 5. Disk (17 GB free of 460 today)

| What | Size | Proposal (automatic, in `whole-set.sh` and a weekly `scripts/disk-clean.sh`) |
|---|--:|---|
| iOS simulators (`CoreSimulator/Devices`, 31 devices, 13 over 1 GB) | **37 GB** | `xcrun simctl delete unavailable`, then keep only the device the mobile checks name |
| Docker build cache | 15.4 GB | `docker builder prune --keep-storage 4GB` |
| Docker volumes (`flint-linux-cache`, package caches) | 10.6 GB | Once Docker is no check (D-175), remove `flint-linux-cache`. The package caches go when packaging is CI-only |
| Docker images | 6.8 GB | Drop `flint-linux-check` (2.4 GB) with D-175. Keep the newest suffixed `flint-vault-server` only |
| `iOS DeviceSupport` | 12 GB | Keep the iPhone's current iOS (27.2.1); 26.5 is 5.7 GB |
| `flint-mobile/.cfire` | 10.9 GB | Gone with the merge (D-176); until then, a prune of objects older than 7 days |
| `cfire-version-review/work/flint-v012{6,7,8}`, `flint-shard127` | ~7.6 GB | Old reviews' worktrees: remove their `.cfire/` (or the worktrees, owner's yes) |
| `~/Library/Caches/cfire` | 4 GB | Kept (it is what makes "cold" 61 s) |
| `flint/.cfire` | 1.4 GB | A cap: objects not used in 14 days |
| Xcode DerivedData | 0.2 GB | `rm` older than 14 days |

Each check run ends with one line: `disk: <free> free (<Docker> Docker, <cfire> .cfire)`.
About **70 GB** comes back now, and the weekly prune keeps it there.

## What to say yes to, in order

1. D-173 to D-176 into `docs/decisions.md`; CLAUDE.md rules 10 and 11 rewritten (2a).
2. Merge `mobile` into `main` (D-176). It is the precondition.
3. 3a (three renames) and CF-237/238 in `cfire-upstream.md`.
4. checks-for-diff's two tiers and serve-e2e's sections (2b), with `--self-test` cases.
5. The lock (4e) and low priority (4c).
6. `whole-set.sh` (4a), then sections in parallel (4b).
7. Disk: the one-off cleanup and `disk-clean.sh` (5).
8. 4d, GitHub runners: the owner's call.
