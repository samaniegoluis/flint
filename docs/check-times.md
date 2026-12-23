# Check times

How long Flint's checks take, per system, measured by `scripts/check-times.sh`
(milestone 83, D-161). Every change to the checks (milestones 84 and 85, a cfire upgrade)
is measured warm against these numbers, on what it touches, and adds a section below.

- **Cold:** the workspace's `.cfire/` folders and `build/` removed first, as a fresh
  checkout has them (cfire's user cache kept). **Warm:** the run right after, nothing
  changed.
- **Suite:** `cfire test --release --no-cache --json <folder>`, against the servers
  `scripts/test.sh` starts. *Own tests* include doc-tests; `[auto]` are cfire's generated
  json round-trips. *Objects* are the `.o` files the suite leaves in its `.cfire/obj`.
- **Build:** `cfire build` (every binary) and `scripts/build-gui.sh` (the page and the app).
- **e2e:** each script alone; gui-e2e one run at a time (`FLINT_E2E_ONLY`).

```sh
scripts/check-times.sh --cold --label mac     # then without --cold for the warm pass
```

The script prints a section and keeps it in `build/check-times/<label>-<cold|warm>.md`;
it is pasted here by hand.

## Baseline (cfire `v0.12.7`, 2026-11-27)

How to read it: `cfire test <folder>` walks sub-folders, so `src/application`'s row
includes `application/vaultserver`'s suite (and its tests), which then runs warm in its own
row. `drivers/cli` and `drivers/vault-server` compile again warm because the branch moved
between the two passes: their `version.cf` (the version from git) changed. A gui-e2e
section follows.

### Mac, cold (2026-11-28, 45861984, cfire 0.12.7)

Darwin arm64, 11 cores. Total 1858.9 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 32.4 | pass | 6 | 47 | 34 |
| suite | `src/adapters/config` | 35.0 | pass | 8 | 53 | 39 |
| suite | `src/adapters/crypto` | 32.3 | pass | 15 | 47 | 34 |
| suite | `src/adapters/fonts` | 32.7 | pass | 4 | 47 | 34 |
| suite | `src/adapters/ipc` | 38.6 | pass | 12 | 52 | 37 |
| suite | `src/adapters/keychain` | 33.3 | pass | 6 | 47 | 34 |
| suite | `src/adapters/process` | 40.0 | pass | 20 | 47 | 39 |
| suite | `src/adapters/rdp` | 58.3 | pass | 33 | 47 | 34 |
| suite | `src/adapters/rootupdate` | 31.8 | pass | 7 | 47 | 34 |
| suite | `src/adapters/serverfs` | 35.2 | pass | 17 | 48 | 35 |
| suite | `src/adapters/ssh` | 63.8 | pass | 48 | 47 | 46 |
| suite | `src/adapters/uievents` | 55.5 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 49.1 | pass | 58 | 47 | 44 |
| suite | `src/adapters/vaultremote` | 42.7 | pass | 10 | 50 | 38 |
| suite | `src/application` | 287.9 | pass | 271 | 132 | 75 |
| suite | `src/application/vaultserver` | 1.0 | pass | 22 | 51 | 34 |
| suite | `src/domain` | 130.0 | pass | 229 | 47 | 44 |
| suite | `src/drivers/cli` | 122.0 | pass | 4 | 115 | 100 |
| suite | `src/drivers/clicmd` | 124.4 | pass | 32 | 114 | 100 |
| suite | `src/drivers/vault-server` | 46.9 | pass | 16 | 53 | 39 |
| build | `cfire build` | 242.0 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 8.0 | pass |  |  |  |
| e2e | `cli-e2e` | 102.0 | pass |  |  |  |
| e2e | `serve-e2e` | 97.5 | pass |  |  |  |
| e2e | `server-e2e` | 15.1 | pass |  |  |  |
| e2e | `sync-e2e` | 100.9 | pass |  |  |  |
| suites | **all 20** | 1292.9 | | 837 | 1194 | 874 |

### Mac, warm (2026-11-28, 45861984, cfire 0.12.7)

Darwin arm64, 11 cores. Total 432.1 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 1.1 | pass | 6 | 47 | 34 |
| suite | `src/adapters/config` | 1.1 | pass | 8 | 53 | 39 |
| suite | `src/adapters/crypto` | 1.3 | pass | 15 | 47 | 34 |
| suite | `src/adapters/fonts` | 1.1 | pass | 4 | 47 | 34 |
| suite | `src/adapters/ipc` | 1.3 | pass | 12 | 52 | 37 |
| suite | `src/adapters/keychain` | 1.1 | pass | 6 | 47 | 34 |
| suite | `src/adapters/process` | 1.3 | pass | 20 | 47 | 39 |
| suite | `src/adapters/rdp` | 11.4 | pass | 33 | 47 | 34 |
| suite | `src/adapters/rootupdate` | 1.2 | pass | 7 | 47 | 34 |
| suite | `src/adapters/serverfs` | 1.6 | pass | 17 | 48 | 35 |
| suite | `src/adapters/ssh` | 10.9 | pass | 48 | 47 | 46 |
| suite | `src/adapters/uievents` | 22.9 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 1.7 | pass | 58 | 47 | 44 |
| suite | `src/adapters/vaultremote` | 4.4 | pass | 10 | 50 | 38 |
| suite | `src/application` | 2.8 | pass | 271 | 132 | 75 |
| suite | `src/application/vaultserver` | 1.1 | pass | 22 | 51 | 34 |
| suite | `src/domain` | 1.2 | pass | 229 | 47 | 44 |
| suite | `src/drivers/cli` | 28.0 | pass | 4 | 115 | 202 |
| suite | `src/drivers/clicmd` | 1.8 | pass | 32 | 114 | 100 |
| suite | `src/drivers/vault-server` | 9.1 | pass | 16 | 53 | 77 |
| build | `cfire build` | 4.0 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 7.4 | pass |  |  |  |
| e2e | `cli-e2e` | 101.5 | pass |  |  |  |
| e2e | `serve-e2e` | 96.5 | pass |  |  |  |
| e2e | `server-e2e` | 15.1 | pass |  |  |  |
| e2e | `sync-e2e` | 100.6 | pass |  |  |  |
| suites | **all 20** | 106.4 | | 837 | 1194 | 1014 |

### Mac, gui-e2e (warm) (2026-11-28, 35cde907, cfire 0.12.7)

Darwin arm64, 11 cores. Total 262.9 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| e2e | `gui-e2e terminal` | 26.8 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 13.1 | pass |  |  |  |
| e2e | `gui-e2e vault` | 39.0 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 9.5 | pass |  |  |  |
| e2e | `gui-e2e paste` | 8.9 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 27.7 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 17.1 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 11.1 | pass |  |  |  |
| e2e | `gui-e2e vim` | 7.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 3.5 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.5 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 41.3 | pass |  |  |  |

### Docker (OrbStack), cold (2026-11-28, cbed95cf, cfire 0.12.7)

Linux aarch64, 11 cores. Total 3214.0 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 50.3 | pass | 6 | 47 | 34 |
| suite | `src/adapters/config` | 54.5 | pass | 8 | 53 | 39 |
| suite | `src/adapters/crypto` | 49.3 | pass | 15 | 47 | 34 |
| suite | `src/adapters/fonts` | 46.8 | pass | 4 | 47 | 34 |
| suite | `src/adapters/ipc` | 58.5 | pass | 12 | 52 | 37 |
| suite | `src/adapters/keychain` | 50.8 | pass | 6 | 47 | 34 |
| suite | `src/adapters/process` | 55.4 | pass | 20 | 47 | 39 |
| suite | `src/adapters/rdp` | 82.5 | pass | 33 | 47 | 34 |
| suite | `src/adapters/rootupdate` | 47.2 | pass | 7 | 47 | 34 |
| suite | `src/adapters/serverfs` | 52.3 | pass | 17 | 48 | 35 |
| suite | `src/adapters/ssh` | 86.1 | pass | 48 | 47 | 46 |
| suite | `src/adapters/uievents` | 133.2 | pass | 19 | 56 | 48 |
| suite | `src/adapters/vault` | 73.4 | pass | 58 | 47 | 44 |
| suite | `src/adapters/vaultremote` | 61.1 | pass | 10 | 50 | 38 |
| suite | `src/application` | 440.2 | pass | 271 | 132 | 75 |
| suite | `src/application/vaultserver` | 0.9 | pass | 22 | 51 | 34 |
| suite | `src/domain` | 184.0 | pass | 229 | 47 | 44 |
| suite | `src/drivers/cli` | 178.6 | pass | 4 | 115 | 100 |
| suite | `src/drivers/clicmd` | 180.9 | pass | 32 | 114 | 100 |
| suite | `src/drivers/vault-server` | 65.6 | pass | 16 | 53 | 39 |
| build | `cfire build` | 623.1 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 14.6 | pass |  |  |  |
| e2e | `cli-e2e` | 127.2 | pass |  |  |  |
| e2e | `serve-e2e` | 118.0 | pass |  |  |  |
| e2e | `server-e2e` | 13.3 | pass |  |  |  |
| e2e | `sync-e2e` | 195.1 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 25.3 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.9 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 6.8 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 25.0 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 16.8 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 10.7 | pass |  |  |  |
| e2e | `gui-e2e vim` | 5.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 3.0 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 0.6 | pass |  |  |  |
| suites | **all 20** | 1951.6 | | 837 | 1194 | 922 |

### Docker (OrbStack), warm (2026-11-28, cbed95cf, cfire 0.12.7)

Linux aarch64, 11 cores. Total 731.3 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 0.9 | pass | 6 | 47 | 34 |
| suite | `src/adapters/config` | 1.0 | pass | 8 | 53 | 39 |
| suite | `src/adapters/crypto` | 1.3 | pass | 15 | 47 | 34 |
| suite | `src/adapters/fonts` | 1.0 | pass | 4 | 47 | 34 |
| suite | `src/adapters/ipc` | 1.2 | pass | 12 | 52 | 37 |
| suite | `src/adapters/keychain` | 1.0 | pass | 6 | 47 | 34 |
| suite | `src/adapters/process` | 1.2 | pass | 20 | 47 | 39 |
| suite | `src/adapters/rdp` | 16.7 | pass | 33 | 47 | 34 |
| suite | `src/adapters/rootupdate` | 1.0 | pass | 7 | 47 | 34 |
| suite | `src/adapters/serverfs` | 1.2 | pass | 17 | 48 | 35 |
| suite | `src/adapters/ssh` | 9.8 | pass | 48 | 47 | 46 |
| suite | `src/adapters/uievents` | 15.1 | pass | 19 | 56 | 48 |
| suite | `src/adapters/vault` | 4.0 | pass | 58 | 47 | 44 |
| suite | `src/adapters/vaultremote` | 4.3 | pass | 10 | 50 | 38 |
| suite | `src/application` | 3.1 | pass | 271 | 132 | 75 |
| suite | `src/application/vaultserver` | 0.9 | pass | 22 | 51 | 34 |
| suite | `src/domain` | 1.3 | pass | 229 | 47 | 44 |
| suite | `src/drivers/cli` | 2.3 | pass | 4 | 115 | 200 |
| suite | `src/drivers/clicmd` | 2.3 | pass | 32 | 114 | 100 |
| suite | `src/drivers/vault-server` | 9.0 | pass | 16 | 53 | 39 |
| build | `cfire build` | 16.0 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 14.2 | pass |  |  |  |
| e2e | `cli-e2e` | 126.3 | pass |  |  |  |
| e2e | `serve-e2e` | 117.3 | pass |  |  |  |
| e2e | `server-e2e` | 13.3 | pass |  |  |  |
| e2e | `sync-e2e` | 195.0 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 24.4 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.9 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 6.8 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 25.0 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 16.8 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e vim` | 5.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 3.0 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 0.6 | pass |  |  |  |
| suites | **all 20** | 78.6 | | 837 | 1194 | 1022 |

In the container `gui-e2e selfupdate` skips itself (no package for Linux on arm64; cli-e2e
runs the update's apply step), so its 0.6 s is a skip.

### Zorin, cold (2026-11-28, 320a835f, cfire 0.12.7)

Linux x86_64, 4 cores. Total 8099.4 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 129.6 | pass | 6 | 47 | 34 |
| suite | `src/adapters/config` | 154.6 | pass | 8 | 53 | 39 |
| suite | `src/adapters/crypto` | 135.9 | pass | 15 | 47 | 34 |
| suite | `src/adapters/fonts` | 136.4 | pass | 4 | 47 | 34 |
| suite | `src/adapters/ipc` | 163.5 | pass | 12 | 52 | 37 |
| suite | `src/adapters/keychain` | 142.6 | pass | 6 | 47 | 34 |
| suite | `src/adapters/process` | 169.7 | pass | 20 | 47 | 39 |
| suite | `src/adapters/rdp` | 195.9 | pass | 33 | 47 | 34 |
| suite | `src/adapters/rootupdate` | 135.1 | pass | 7 | 47 | 34 |
| suite | `src/adapters/serverfs` | 151.3 | pass | 17 | 48 | 35 |
| suite | `src/adapters/ssh` | 229.0 | pass | 48 | 47 | 46 |
| suite | `src/adapters/uievents` | 339.2 | pass | 19 | 56 | 48 |
| suite | `src/adapters/vault` | 205.0 | pass | 58 | 47 | 44 |
| suite | `src/adapters/vaultremote` | 170.4 | pass | 10 | 50 | 38 |
| suite | `src/application` | 1194.3 | pass | 271 | 132 | 75 |
| suite | `src/application/vaultserver` | 2.4 | pass | 22 | 51 | 34 |
| suite | `src/domain` | 528.4 | pass | 229 | 47 | 44 |
| suite | `src/drivers/cli` | 522.0 | pass | 4 | 115 | 100 |
| suite | `src/drivers/clicmd` | 551.2 | pass | 32 | 114 | 100 |
| suite | `src/drivers/vault-server` | 179.1 | pass | 16 | 53 | 39 |
| build | `cfire build` | 1605.8 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 55.4 | pass |  |  |  |
| e2e | `cli-e2e` | 227.4 | pass |  |  |  |
| e2e | `serve-e2e` | 202.1 | pass |  |  |  |
| e2e | `server-e2e` | 15.2 | pass |  |  |  |
| e2e | `sync-e2e` | 311.5 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 33.0 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 13.9 | pass |  |  |  |
| e2e | `gui-e2e vault` | 32.8 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 10.9 | pass |  |  |  |
| e2e | `gui-e2e paste` | 28.8 | fail |  |  |  |
| e2e | `gui-e2e rdp` | 0.6 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.8 | fail |  |  |  |
| e2e | `gui-e2e fullscreen` | 38.8 | fail |  |  |  |
| e2e | `gui-e2e vim` | 8.9 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 4.8 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.6 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 43.1 | pass |  |  |  |
| suites | **all 20** | 5435.6 | | 837 | 1194 | 922 |

### Zorin, warm (2026-11-28, 320a835f, cfire 0.12.7)

Linux x86_64, 4 cores. Total 1276.8 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 2.9 | pass | 6 | 47 | 34 |
| suite | `src/adapters/config` | 3.2 | pass | 8 | 53 | 39 |
| suite | `src/adapters/crypto` | 3.4 | pass | 15 | 47 | 34 |
| suite | `src/adapters/fonts` | 2.7 | pass | 4 | 47 | 34 |
| suite | `src/adapters/ipc` | 3.2 | pass | 12 | 52 | 37 |
| suite | `src/adapters/keychain` | 3.0 | pass | 6 | 47 | 34 |
| suite | `src/adapters/process` | 3.4 | pass | 20 | 47 | 39 |
| suite | `src/adapters/rdp` | 14.3 | pass | 33 | 47 | 34 |
| suite | `src/adapters/rootupdate` | 2.8 | pass | 7 | 47 | 34 |
| suite | `src/adapters/serverfs` | 3.3 | pass | 17 | 48 | 35 |
| suite | `src/adapters/ssh` | 17.4 | pass | 48 | 47 | 46 |
| suite | `src/adapters/uievents` | 46.2 | pass | 19 | 56 | 48 |
| suite | `src/adapters/vault` | 10.1 | pass | 58 | 47 | 44 |
| suite | `src/adapters/vaultremote` | 6.5 | pass | 10 | 50 | 38 |
| suite | `src/application` | 9.4 | pass | 271 | 132 | 75 |
| suite | `src/application/vaultserver` | 2.9 | pass | 22 | 51 | 34 |
| suite | `src/domain` | 3.8 | pass | 229 | 47 | 44 |
| suite | `src/drivers/cli` | 7.0 | pass | 4 | 115 | 200 |
| suite | `src/drivers/clicmd` | 7.1 | pass | 32 | 114 | 100 |
| suite | `src/drivers/vault-server` | 11.8 | pass | 16 | 53 | 39 |
| build | `cfire build` | 52.6 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 57.8 | pass |  |  |  |
| e2e | `cli-e2e` | 235.1 | pass |  |  |  |
| e2e | `serve-e2e` | 202.3 | pass |  |  |  |
| e2e | `server-e2e` | 15.3 | pass |  |  |  |
| e2e | `sync-e2e` | 305.6 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 32.9 | fail |  |  |  |
| e2e | `gui-e2e broadcast` | 13.9 | pass |  |  |  |
| e2e | `gui-e2e vault` | 31.5 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 28.8 | fail |  |  |  |
| e2e | `gui-e2e rdp` | 0.5 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.8 | fail |  |  |  |
| e2e | `gui-e2e fullscreen` | 38.8 | fail |  |  |  |
| e2e | `gui-e2e vim` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 4.8 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.3 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 42.5 | pass |  |  |  |
| suites | **all 20** | 164.4 | | 837 | 1194 | 1022 |

On Zorin (Xvfb, no desktop session) `gui-e2e terminal`, `vault`, `paste`, `webgl` and
`fullscreen` fail on the box's clipboard and GPU, as in every run there (ROADMAP §7), and
`gui-e2e rdp` skips itself (no `sfreerdp-server` on the box), so its 0.6 s is a skip.
`terminal` passed cold and failed warm: the same environment's failure (read, not rerun).

### Windows VM, cold (2026-11-28, 320a835, cfire 0.12.7)

MINGW64_NT-10.0-22621 x86_64, 6 cores. Total 5888.9 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 61.8 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 79.5 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 84.9 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 67.4 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 100.4 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 73.1 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 105.3 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 148.4 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 87.2 | fail | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 67.4 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 204.5 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 319.0 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 138.6 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 109.8 | pass | 10 | 50 | 0 |
| suite | `src/application` | 327.4 | pass | 271 | 132 | 0 |
| suite | `src/application/vaultserver` | 56.1 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 194.8 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 333.8 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 323.3 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 78.8 | pass | 16 | 53 | 0 |
| build | `cfire build` | 989.8 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 26.4 | pass |  |  |  |
| e2e | `cli-e2e` | 327.3 | fail |  |  |  |
| e2e | `serve-e2e` | 910.5 | pass |  |  |  |
| e2e | `server-e2e` | 39.2 | pass |  |  |  |
| e2e | `sync-e2e` | 290.6 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 52.1 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 20.6 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.5 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 15.3 | pass |  |  |  |
| e2e | `gui-e2e paste` | 13.6 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 43.2 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 23.1 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 17.1 | pass |  |  |  |
| e2e | `gui-e2e vim` | 11.5 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 8.0 | pass |  |  |  |
| e2e | `gui-e2e update` | 12.6 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 79.9 | pass |  |  |  |
| suites | **all 20** | 2961.5 | | 837 | 1194 | 0 |

### Windows VM, warm (2026-11-28, 320a835, cfire 0.12.7)

MINGW64_NT-10.0-22621 x86_64, 6 cores. Total 3414.6 s, of it 502.5 s the gui-e2e runs that failed at their start (below), so ~2912 s without them.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 82.3 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 52.6 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 56.4 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 49.3 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 52.4 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 56.7 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 91.3 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 141.7 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 88.5 | fail | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 84.3 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 144.1 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 90.9 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 119.4 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 94.0 | pass | 10 | 50 | 0 |
| suite | `src/application` | 327.1 | pass | 271 | 132 | 0 |
| suite | `src/application/vaultserver` | 54.9 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 154.9 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 91.9 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 106.5 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 72.1 | pass | 16 | 53 | 0 |
| build | `cfire build` | 25.6 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 26.7 | pass |  |  |  |
| e2e | `cli-e2e` | 306.5 | fail |  |  |  |
| e2e | `serve-e2e` | 246.9 | pass |  |  |  |
| e2e | `server-e2e` | 30.2 | pass |  |  |  |
| e2e | `sync-e2e` | 255.0 | pass |  |  |  |
| suites | **all 20** | 2011.3 | | 837 | 1194 | 0 |

### Windows VM, gui-e2e (warm) (2026-11-28, a7a7105, cfire 0.12.7)

MINGW64_NT-10.0-22621 x86_64, 6 cores. Total 439.6 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| e2e | `gui-e2e terminal` | 54.5 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 20.1 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.4 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 12.7 | pass |  |  |  |
| e2e | `gui-e2e paste` | 12.4 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 40.5 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 20.9 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 14.7 | pass |  |  |  |
| e2e | `gui-e2e vim` | 10.3 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 6.9 | pass |  |  |  |
| e2e | `gui-e2e update` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 65.5 | pass |  |  |  |

On the VM (Windows 11 in MSYS2 CLANG64, the desktop session, cfire's `--no-shard` shim,
CF-207) the suites keep no objects, so *Objects* is 0. **Its warm suite rows are each a whole
compile** (CF-221: `--no-cache` turns off the binary cache, and `--no-shard` with
`--release` keeps nothing else): what a suite a change reaches costs there, not an unchanged
one. `src/adapters/rootupdate` fails 3 tests off Linux (ROADMAP §7). `cli-e2e` fails 3 of
525 checks on Windows (the agent guide's comparison, a symbolic link the desktop session may
not make; ROADMAP §7). `gui-e2e vault` fails at *browser keys* (ROADMAP §7). In the first
warm pass every gui-e2e run failed at its start: a Windows Firewall prompt for a test binary
listening on 0.0.0.0 (`serverfs`) stayed on top and took the windows' focus; that case no
longer runs on Windows (`a7a7105`), and the gui-e2e table is the run after it.

## cfire `v0.13.1` (milestone 86, 2026-11-28)

The same checks on `a42204e7`, cfire `v0.13.1` (D-164), against the baseline above.
*Objects* is now 0 everywhere: since `v0.13.1` a suite's objects go to the workspace's
`.cfire/obj`, shared by every suite (CF-215 resolved), not to its own folder.

| System | Cold, all | Cold, 20 suites | Warm, all | Warm, 20 suites |
|---|--:|--:|--:|--:|
| Mac | 1858.9 → **1554.8** (−16 %) | 1292.9 → **751.1** (−42 %) | 432.1 → 778.0 | 106.4 → 443.6 |
| Zorin | 8099.4 → **5798.7** (−28 %) | 5435.6 → **3054.8** (−44 %) | 1276.8 → 3353.2 | 164.4 → 1857.9 |
| Windows VM | 5888.9 → 6128.9 (+4 %) | 2961.5 → 3130.4 | ~2912 → 3158.9 | 2011.3 → 1953.6 |
| Docker (OrbStack) | 3214.0 → **1829.3** (−43 %) | 1951.6 → **847.1** (−57 %) | 731.3 → 1128.3 | 78.6 → 498.9 |

How to read it:

- **Cold is faster where suites share objects** (Mac, Linux): `domain` and the other
  shared packages compile once for every suite instead of once per suite (~20 times).
  `cfire build` moves less (Mac 242.0 → 235.4 s, Zorin 1605.8 → 1405.9 s, Docker 623.1 →
  367.9 s). Docker ran clean, cold and warm: every suite, e2e and gui-e2e run passed.
- **Warm is slower: CF-226.** Every suite's test runner is the same unit (`__test_main`),
  and after a build the prune keeps the 8 newest objects of a unit, so with 20 suites the
  runners evict each other and a warm `--no-cache` run compiles most of them again (Zorin's
  `src/domain` 3.8 → 377.3 s, `src/drivers/clicmd` 7.1 → 560.4 s). In daily use an
  unchanged suite is still a cached pass (`scripts/test.sh` passes no `--no-cache`); what
  costs more is a suite a change reaches. Handed to cfire's author with its repro; it comes
  back to the baseline's numbers once each runner has an id of its own.
- **The VM gains nothing**: cfire's `--no-shard` shim (CF-207, still open) compiles each
  suite as one unit and keeps no objects, so neither the sharing nor CF-226 applies; its
  warm rows are still whole compiles (CF-221).
- **Failures, all known**: Zorin's gui-e2e terminal, vault, paste, webgl and fullscreen
  (Xvfb; rdp skips there); the VM's `rootupdate` (3 tests off Linux), `cli-e2e` 522/525 and
  gui-e2e vault at *browser keys* (ROADMAP §7); the Mac's cold gui-e2e vault and
  fullscreen failed because the owner moved the mouse during the run, and passed alone.
  One new: Zorin's warm `serve-e2e` 114/230 (the page stopped answering after an RDP tab
  opened; alone right after, 230/230; ROADMAP §7, the serve-e2e row, with a diagnosis added).


### Mac, cold (2026-11-28, a42204e7, cfire 0.13.1)

Darwin arm64, 11 cores. Total 1554.8 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 29.2 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 9.0 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 7.0 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 7.8 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 11.7 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 8.3 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 12.8 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 25.6 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 7.3 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 8.5 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 32.9 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 63.4 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 16.5 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 12.8 | pass | 10 | 50 | 0 |
| suite | `src/application` | 108.5 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 1.2 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 41.7 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 95.7 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 187.2 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 64.0 | pass | 16 | 53 | 0 |
| build | `cfire build` | 235.4 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 9.2 | pass |  |  |  |
| e2e | `cli-e2e` | 105.0 | pass |  |  |  |
| e2e | `serve-e2e` | 100.2 | pass |  |  |  |
| e2e | `server-e2e` | 15.2 | pass |  |  |  |
| e2e | `sync-e2e` | 103.8 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 28.2 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 13.5 | pass |  |  |  |
| e2e | `gui-e2e vault` | 28.9 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 10.9 | pass |  |  |  |
| e2e | `gui-e2e paste` | 9.0 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 29.0 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 18.9 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 27.5 | fail |  |  |  |
| e2e | `gui-e2e vim` | 7.7 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 3.5 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.5 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 41.8 | pass |  |  |  |
| suites | **all 20** | 751.1 | | 835 | 1194 | 0 |

### Mac, warm (2026-11-28, a42204e7, cfire 0.13.1)

Darwin arm64, 11 cores. Total 778.0 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 8.2 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 6.8 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 6.6 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 6.3 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 7.0 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 6.4 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 6.5 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 17.3 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 6.3 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 7.0 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 16.8 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 22.6 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 7.8 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 9.9 | pass | 10 | 50 | 0 |
| suite | `src/application` | 117.7 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 1.1 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 17.6 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 16.5 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 107.3 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 47.9 | pass | 16 | 53 | 0 |
| build | `cfire build` | 4.4 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 7.5 | pass |  |  |  |
| e2e | `cli-e2e` | 100.9 | pass |  |  |  |
| e2e | `serve-e2e` | 98.7 | pass |  |  |  |
| e2e | `server-e2e` | 15.0 | pass |  |  |  |
| e2e | `sync-e2e` | 107.3 | pass |  |  |  |
| suites | **all 20** | 443.6 | | 835 | 1194 | 0 |

The Mac's warm pass ran with `--no-gui`.

### Zorin, cold (2026-11-28, a42204e7, cfire 0.13.1)

Linux x86_64, 4 cores. Total 5798.7 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 122.0 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 51.4 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 53.6 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 35.0 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 75.0 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 32.7 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 52.6 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 63.5 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 21.7 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 28.4 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 95.6 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 321.8 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 68.3 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 43.4 | pass | 10 | 50 | 0 |
| suite | `src/application` | 401.1 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 2.5 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 181.0 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 404.3 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 763.6 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 237.3 | pass | 16 | 53 | 0 |
| build | `cfire build` | 1405.9 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 53.6 | pass |  |  |  |
| e2e | `cli-e2e` | 325.2 | pass |  |  |  |
| e2e | `serve-e2e` | 242.5 | pass |  |  |  |
| e2e | `server-e2e` | 16.3 | pass |  |  |  |
| e2e | `sync-e2e` | 368.6 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 37.0 | fail |  |  |  |
| e2e | `gui-e2e broadcast` | 22.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 32.8 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 28.8 | fail |  |  |  |
| e2e | `gui-e2e rdp` | 0.6 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.8 | fail |  |  |  |
| e2e | `gui-e2e fullscreen` | 38.8 | fail |  |  |  |
| e2e | `gui-e2e vim` | 8.9 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 4.9 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.7 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 44.6 | pass |  |  |  |
| suites | **all 20** | 3054.8 | | 835 | 1194 | 0 |

### Zorin, warm (2026-11-28, a42204e7, cfire 0.13.1)

Linux x86_64, 4 cores. Total 3353.2 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 83.3 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 22.2 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 22.0 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 20.5 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 22.2 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 21.3 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 22.6 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 35.4 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 17.9 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 19.4 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 35.9 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 132.8 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 35.4 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 27.2 | pass | 10 | 50 | 0 |
| suite | `src/application` | 126.4 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 2.5 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 377.3 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 71.7 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 560.4 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 201.5 | pass | 16 | 53 | 0 |
| build | `cfire build` | 53.4 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 63.6 | pass |  |  |  |
| e2e | `cli-e2e` | 233.9 | pass |  |  |  |
| e2e | `serve-e2e` | 511.1 | fail |  |  |  |
| e2e | `server-e2e` | 15.5 | pass |  |  |  |
| e2e | `sync-e2e` | 312.1 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 33.4 | fail |  |  |  |
| e2e | `gui-e2e broadcast` | 14.8 | pass |  |  |  |
| e2e | `gui-e2e vault` | 32.8 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 10.9 | pass |  |  |  |
| e2e | `gui-e2e paste` | 30.8 | fail |  |  |  |
| e2e | `gui-e2e rdp` | 0.6 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.9 | fail |  |  |  |
| e2e | `gui-e2e fullscreen` | 38.8 | fail |  |  |  |
| e2e | `gui-e2e vim` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 4.8 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.4 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 44.0 | pass |  |  |  |
| suites | **all 20** | 1857.9 | | 835 | 1194 | 0 |

### Docker (OrbStack), cold (2026-11-28, 7f961d33, cfire 0.13.1)

Linux aarch64, 11 cores. Total 1829.3 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 31.7 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 12.5 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 10.9 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 7.5 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 15.8 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 11.6 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 14.6 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 32.6 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 9.0 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 9.4 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 35.1 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 102.3 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 20.0 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 13.9 | pass | 10 | 50 | 0 |
| suite | `src/application` | 100.3 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 0.8 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 45.3 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 108.8 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 201.2 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 63.8 | pass | 16 | 53 | 0 |
| build | `cfire build` | 367.9 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 13.1 | pass |  |  |  |
| e2e | `cli-e2e` | 116.3 | pass |  |  |  |
| e2e | `serve-e2e` | 113.1 | pass |  |  |  |
| e2e | `server-e2e` | 13.2 | pass |  |  |  |
| e2e | `sync-e2e` | 189.8 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 25.1 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 35.6 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 6.8 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 25.0 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 16.8 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e vim` | 5.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 2.9 | pass |  |  |  |
| e2e | `gui-e2e update` | 6.9 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 0.6 | pass |  |  |  |
| suites | **all 20** | 847.1 | | 835 | 1194 | 0 |

### Docker (OrbStack), warm (2026-11-28, 7f961d33, cfire 0.13.1)

Linux aarch64, 11 cores. Total 1128.3 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 18.5 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 7.6 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 7.3 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 6.5 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 7.6 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 6.9 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 7.1 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 23.5 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 6.6 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 7.2 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 16.6 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 33.0 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 11.7 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 10.6 | pass | 10 | 50 | 0 |
| suite | `src/application` | 32.9 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 0.8 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 87.9 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 19.7 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 133.3 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 53.6 | pass | 16 | 53 | 0 |
| build | `cfire build` | 15.1 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 13.3 | pass |  |  |  |
| e2e | `cli-e2e` | 116.4 | pass |  |  |  |
| e2e | `serve-e2e` | 113.5 | pass |  |  |  |
| e2e | `server-e2e` | 13.2 | pass |  |  |  |
| e2e | `sync-e2e` | 189.6 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 24.2 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 35.6 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 6.8 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 25.1 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 16.8 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e vim` | 5.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 3.0 | pass |  |  |  |
| e2e | `gui-e2e update` | 6.9 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 0.6 | pass |  |  |  |
| suites | **all 20** | 498.9 | | 835 | 1194 | 0 |

Docker's runs are on `7f961d33` (milestone 86's serve-e2e diagnosis on top of `a42204e7`; no
change to the code timed).

### Windows VM, cold (2026-11-28, a42204e7, cfire 0.13.1)

MINGW64_NT-10.0-22621 x86_64, 6 cores. Total 6128.9 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 69.6 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 62.1 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 76.5 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 67.0 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 88.5 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 103.2 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 111.6 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 164.7 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 93.0 | fail | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 81.9 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 227.8 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 338.9 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 131.5 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 84.9 | pass | 10 | 50 | 0 |
| suite | `src/application` | 433.8 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 88.1 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 196.3 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 301.1 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 333.7 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 76.2 | pass | 16 | 53 | 0 |
| build | `cfire build` | 1011.5 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 31.5 | pass |  |  |  |
| e2e | `cli-e2e` | 385.0 | fail |  |  |  |
| e2e | `serve-e2e` | 906.8 | pass |  |  |  |
| e2e | `server-e2e` | 30.3 | pass |  |  |  |
| e2e | `sync-e2e` | 269.3 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 51.9 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 20.6 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.5 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 15.2 | pass |  |  |  |
| e2e | `gui-e2e paste` | 12.8 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 40.9 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.8 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 16.5 | pass |  |  |  |
| e2e | `gui-e2e vim` | 11.3 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 7.7 | pass |  |  |  |
| e2e | `gui-e2e update` | 12.6 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 73.8 | pass |  |  |  |
| suites | **all 20** | 3130.4 | | 835 | 1194 | 0 |

### Windows VM, warm (2026-11-28, a42204e7, cfire 0.13.1)

MINGW64_NT-10.0-22621 x86_64, 6 cores. Total 3158.9 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 87.1 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 82.6 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 77.1 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 63.3 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 67.2 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 57.5 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 84.0 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 131.7 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 88.0 | fail | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 70.8 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 116.2 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 95.2 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 100.9 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 76.4 | pass | 10 | 50 | 0 |
| suite | `src/application` | 296.3 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 57.6 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 151.9 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 87.3 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 96.3 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 66.2 | pass | 16 | 53 | 0 |
| build | `cfire build` | 21.4 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 23.5 | pass |  |  |  |
| e2e | `cli-e2e` | 307.7 | fail |  |  |  |
| e2e | `serve-e2e` | 243.5 | pass |  |  |  |
| e2e | `server-e2e` | 31.1 | pass |  |  |  |
| e2e | `sync-e2e` | 243.4 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 51.3 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 20.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.3 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 12.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 12.4 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 40.5 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 21.0 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 14.7 | pass |  |  |  |
| e2e | `gui-e2e vim` | 10.3 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 6.9 | pass |  |  |  |
| e2e | `gui-e2e update` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 67.9 | pass |  |  |  |
| suites | **all 20** | 1953.6 | | 835 | 1194 | 0 |

## cfire `v0.13.3` (milestone 87, 2026-11-29)

The same checks on cfire `v0.13.3` (D-165), against milestone 86's numbers. Since
`v0.13.3`, `--no-cache` skips only the result cache and keeps the compiled binary (CF-221
fixed; `--no-bin-cache` drops it too), so a warm row no longer pays a link where nothing
changed: warm rows are comparable with milestone 86's in what they run, not in what cfire
redoes. Docker ran on `flint-linux-check` with the `v0.13.3` archive laid over (the same
packages; the image's own rebuild was a 40+ minute apt run on a slow network). The VM still
builds through the `--no-shard` shim (CF-207's link is fixed, CF-228 is not).

| System | Cold, all | Cold, 20 suites | Warm, all | Warm, 20 suites |
|---|--:|--:|--:|--:|
| Mac | 1554.8 → **952.3** (−39 %) | 751.1 → **227.6** (−70 %) | 778.0 → **586.4** (−25 %) | 443.6 → **52.7** (−88 %) |
| Zorin | 5798.7 → **5049.6** (−13 %) | 3054.8 → **2383.6** (−22 %) | 3353.2 → **1391.4** (−59 %) | 1857.9 → **147.0** (−92 %) |
| Windows VM | 6128.9 → **5745.7** (−6 %) | 3130.4 → 3070.2 (−2 %) | 3158.9 → **1407.4** (−55 %) | 1953.6 → **184.4** (−91 %) |
| Docker (OrbStack) | 1829.3 → **1674.5** (−8 %) | 847.1 → **671.4** (−21 %) | 1128.3 → **707.9** (−37 %) | 498.9 → **72.3** (−86 %) |

How to read it:

- **Warm is warm again** (CF-226 fixed: every suite's runner keeps its own object), below
  even the `v0.12.7` baseline on the Mac (106.4 → 52.7 s) and Docker (78.6 → 72.3 s); what
  is left warm is the e2e runs (the Mac's cli, serve and sync ~290 s, gui-e2e ~210 s), which
  cfire does not reach (milestone 84, the e2e sections).
- **The VM gains warm, not cold**: under the shim nothing is shared, so its cold rows
  stay; its warm suites now find their binaries (CF-221: 1953.6 → 184.4 s).
- **Cold** gains most on the Mac (`cfire build` 235.4 → 193.5 s); Linux's build moved less
  (Docker 367.9 → 379.8 s, Zorin 1405.9 → 1471.2 s).
- **Failures**: Zorin's gui-e2e terminal, vault, paste, webgl and fullscreen, as before
  (Xvfb); the VM's `rootupdate` (3 tests off Linux), cli-e2e 522/525 and gui-e2e vault, as
  before. New on the VM, warm only: server-e2e's "a chunked upload over the cap is 413" got
  no answer (`000`; 3 of 3 passed alone right after: ROADMAP §7), and gui-e2e rdp's
  "Automatic picks bitmaps" (the Windows loopback probe, ROADMAP §7's existing row). Zorin's
  warm serve-e2e, which failed at milestone 86, passed.

### Mac, cold (2026-11-29, 44701456, cfire 0.13.3)

Darwin arm64, 11 cores. Total 952.3 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 1.9 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 0.7 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 1.0 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 2.1 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 4.4 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 2.2 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 5.0 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 17.2 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 1.5 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 1.9 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 18.7 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 30.8 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 3.8 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 5.4 | pass | 10 | 50 | 0 |
| suite | `src/application` | 2.4 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 0.6 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 0.8 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 76.7 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 22.3 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 28.2 | pass | 16 | 53 | 0 |
| build | `cfire build` | 193.5 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 8.1 | pass |  |  |  |
| e2e | `cli-e2e` | 96.3 | pass |  |  |  |
| e2e | `serve-e2e` | 97.4 | pass |  |  |  |
| e2e | `server-e2e` | 15.1 | pass |  |  |  |
| e2e | `sync-e2e` | 99.1 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 25.2 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 12.4 | pass |  |  |  |
| e2e | `gui-e2e vault` | 37.9 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 9.0 | pass |  |  |  |
| e2e | `gui-e2e paste` | 7.4 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 27.1 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 17.4 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 11.3 | pass |  |  |  |
| e2e | `gui-e2e vim` | 6.9 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 3.4 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.4 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 41.6 | pass |  |  |  |
| suites | **all 20** | 227.6 | | 835 | 1194 | 0 |

### Mac, warm (2026-11-29, 44701456, cfire 0.13.3)

Darwin arm64, 11 cores. Total 586.4 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 0.8 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 0.8 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 1.4 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 0.7 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 0.9 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 0.7 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 0.9 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 11.4 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 0.9 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 1.3 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 10.2 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 0.8 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 1.3 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 4.1 | pass | 10 | 50 | 0 |
| suite | `src/application` | 2.1 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 0.7 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 0.8 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 2.0 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 2.1 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 8.8 | pass | 16 | 53 | 0 |
| build | `cfire build` | 5.5 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 7.9 | pass |  |  |  |
| e2e | `cli-e2e` | 93.5 | pass |  |  |  |
| e2e | `serve-e2e` | 96.2 | pass |  |  |  |
| e2e | `server-e2e` | 15.0 | pass |  |  |  |
| e2e | `sync-e2e` | 98.4 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 25.1 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 12.4 | pass |  |  |  |
| e2e | `gui-e2e vault` | 37.8 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 9.1 | pass |  |  |  |
| e2e | `gui-e2e paste` | 9.0 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 27.1 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 17.3 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e vim` | 7.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 3.3 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.3 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 42.2 | pass |  |  |  |
| suites | **all 20** | 52.7 | | 835 | 1194 | 0 |

### Zorin, cold (2026-11-29, c9350b18, cfire 0.13.3)

Linux x86_64, 4 cores. Total 5049.6 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 121.1 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 45.0 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 33.7 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 22.2 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 81.0 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 58.1 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 62.7 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 55.3 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 18.5 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 25.2 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 90.6 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 315.1 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 66.2 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 41.6 | pass | 10 | 50 | 0 |
| suite | `src/application` | 392.5 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 1.1 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 182.9 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 395.2 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 318.1 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 57.5 | pass | 16 | 53 | 0 |
| build | `cfire build` | 1471.2 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 62.1 | pass |  |  |  |
| e2e | `cli-e2e` | 251.0 | pass |  |  |  |
| e2e | `serve-e2e` | 228.5 | pass |  |  |  |
| e2e | `server-e2e` | 16.0 | pass |  |  |  |
| e2e | `sync-e2e` | 331.8 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 33.6 | fail |  |  |  |
| e2e | `gui-e2e broadcast` | 13.9 | pass |  |  |  |
| e2e | `gui-e2e vault` | 32.9 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 28.8 | fail |  |  |  |
| e2e | `gui-e2e rdp` | 0.6 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.8 | fail |  |  |  |
| e2e | `gui-e2e fullscreen` | 38.8 | fail |  |  |  |
| e2e | `gui-e2e vim` | 8.9 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 4.8 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.5 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 43.5 | pass |  |  |  |
| suites | **all 20** | 2383.6 | | 835 | 1194 | 0 |

### Zorin, warm (2026-11-29, c9350b18, cfire 0.13.3)

Linux x86_64, 4 cores. Total 1391.4 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 2.4 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 2.0 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 2.3 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 1.7 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 2.1 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 1.8 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 2.4 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 13.2 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 1.9 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 2.2 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 16.0 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 43.5 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 9.8 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 5.4 | pass | 10 | 50 | 0 |
| suite | `src/application` | 9.3 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 1.3 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 3.5 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 8.2 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 7.2 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 10.8 | pass | 16 | 53 | 0 |
| build | `cfire build` | 60.8 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 63.7 | pass |  |  |  |
| e2e | `cli-e2e` | 256.0 | pass |  |  |  |
| e2e | `serve-e2e` | 216.7 | pass |  |  |  |
| e2e | `server-e2e` | 15.9 | pass |  |  |  |
| e2e | `sync-e2e` | 321.9 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 33.7 | fail |  |  |  |
| e2e | `gui-e2e broadcast` | 14.9 | pass |  |  |  |
| e2e | `gui-e2e vault` | 32.8 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 30.9 | fail |  |  |  |
| e2e | `gui-e2e rdp` | 0.6 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.8 | fail |  |  |  |
| e2e | `gui-e2e fullscreen` | 38.9 | fail |  |  |  |
| e2e | `gui-e2e vim` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 4.8 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.5 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 44.0 | pass |  |  |  |
| suites | **all 20** | 147.0 | | 835 | 1194 | 0 |

### Docker (OrbStack), cold (2026-11-29, f654ec04, cfire 0.13.3)

Linux aarch64, 11 cores. Total 1674.5 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 31.6 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 12.0 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 10.9 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 7.3 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 15.6 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 11.4 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 14.6 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 32.6 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 7.6 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 8.5 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 33.6 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 99.4 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 19.0 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 14.0 | pass | 10 | 50 | 0 |
| suite | `src/application` | 97.3 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 0.4 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 43.9 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 107.0 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 83.2 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 21.5 | pass | 16 | 53 | 0 |
| build | `cfire build` | 379.8 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 14.2 | pass |  |  |  |
| e2e | `cli-e2e` | 118.0 | pass |  |  |  |
| e2e | `serve-e2e` | 115.3 | pass |  |  |  |
| e2e | `server-e2e` | 13.3 | pass |  |  |  |
| e2e | `sync-e2e` | 192.8 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 25.2 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 35.5 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 6.8 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 25.0 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 16.8 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e vim` | 5.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 2.9 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 0.6 | pass |  |  |  |
| suites | **all 20** | 671.4 | | 835 | 1194 | 0 |

### Docker (OrbStack), warm (2026-11-29, f654ec04, cfire 0.13.3)

Linux aarch64, 11 cores. Total 707.9 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 0.8 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 0.7 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 1.0 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 0.7 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 1.0 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 0.7 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 0.9 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 16.4 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 0.7 | pass | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 0.8 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 9.3 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 13.7 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 3.6 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 4.2 | pass | 10 | 50 | 0 |
| suite | `src/application` | 2.7 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 0.4 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 1.1 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 2.3 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 2.3 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 9.0 | pass | 16 | 53 | 0 |
| build | `cfire build` | 18.7 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 14.5 | pass |  |  |  |
| e2e | `cli-e2e` | 114.9 | pass |  |  |  |
| e2e | `serve-e2e` | 114.8 | pass |  |  |  |
| e2e | `server-e2e` | 13.2 | pass |  |  |  |
| e2e | `sync-e2e` | 191.2 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 24.2 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 35.5 | pass |  |  |  |
| e2e | `gui-e2e tunnels` | 8.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 6.8 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 25.0 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 16.8 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 10.8 | pass |  |  |  |
| e2e | `gui-e2e vim` | 5.0 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 2.9 | pass |  |  |  |
| e2e | `gui-e2e update` | 7.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 0.6 | pass |  |  |  |
| suites | **all 20** | 72.3 | | 835 | 1194 | 0 |

### Windows VM, cold (2026-11-29, b17df909, cfire 0.13.3)

MINGW64_NT-10.0-22621 x86_64, 6 cores. Total 5745.7 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 109.4 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 72.7 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 72.8 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 104.6 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 124.4 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 74.7 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 105.5 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 160.8 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 50.9 | fail | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 71.3 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 234.4 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 321.1 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 119.8 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 89.1 | pass | 10 | 50 | 0 |
| suite | `src/application` | 362.6 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 53.0 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 147.9 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 353.3 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 336.9 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 105.0 | pass | 16 | 53 | 0 |
| build | `cfire build` | 851.7 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 38.0 | pass |  |  |  |
| e2e | `cli-e2e` | 317.2 | fail |  |  |  |
| e2e | `serve-e2e` | 791.0 | pass |  |  |  |
| e2e | `server-e2e` | 31.0 | pass |  |  |  |
| e2e | `sync-e2e` | 293.0 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 54.5 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 21.0 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.7 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 13.1 | pass |  |  |  |
| e2e | `gui-e2e paste` | 12.9 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 42.0 | pass |  |  |  |
| e2e | `gui-e2e webgl` | 22.5 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 15.0 | pass |  |  |  |
| e2e | `gui-e2e vim` | 10.5 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 6.9 | pass |  |  |  |
| e2e | `gui-e2e update` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 67.6 | pass |  |  |  |
| suites | **all 20** | 3070.2 | | 835 | 1194 | 0 |

### Windows VM, warm (2026-11-29, b17df909, cfire 0.13.3)

MINGW64_NT-10.0-22621 x86_64, 6 cores. Total 1407.4 s.

| Kind | Check | Seconds | Result | Own tests | `[auto]` | Objects |
|---|---|--:|---|--:|--:|--:|
| suite | `src/adapters/clilink` | 3.8 | pass | 6 | 47 | 0 |
| suite | `src/adapters/config` | 3.5 | pass | 8 | 53 | 0 |
| suite | `src/adapters/crypto` | 3.7 | pass | 15 | 47 | 0 |
| suite | `src/adapters/fonts` | 3.2 | pass | 4 | 47 | 0 |
| suite | `src/adapters/ipc` | 4.3 | pass | 12 | 52 | 0 |
| suite | `src/adapters/keychain` | 4.6 | pass | 6 | 47 | 0 |
| suite | `src/adapters/process` | 4.6 | pass | 20 | 47 | 0 |
| suite | `src/adapters/rdp` | 23.9 | pass | 33 | 47 | 0 |
| suite | `src/adapters/rootupdate` | 3.6 | fail | 7 | 47 | 0 |
| suite | `src/adapters/serverfs` | 4.1 | pass | 17 | 48 | 0 |
| suite | `src/adapters/ssh` | 38.0 | pass | 48 | 47 | 0 |
| suite | `src/adapters/uievents` | 5.9 | pass | 19 | 56 | 0 |
| suite | `src/adapters/vault` | 15.7 | pass | 58 | 47 | 0 |
| suite | `src/adapters/vaultremote` | 8.8 | pass | 10 | 50 | 0 |
| suite | `src/application` | 14.2 | pass | 269 | 132 | 0 |
| suite | `src/application/vaultserver` | 3.4 | pass | 22 | 51 | 0 |
| suite | `src/domain` | 5.9 | pass | 229 | 47 | 0 |
| suite | `src/drivers/cli` | 10.3 | pass | 4 | 115 | 0 |
| suite | `src/drivers/clicmd` | 10.3 | pass | 32 | 114 | 0 |
| suite | `src/drivers/vault-server` | 12.6 | pass | 16 | 53 | 0 |
| build | `cfire build` | 19.0 | pass |  |  |  |
| build | `scripts/build-gui.sh` | 28.6 | pass |  |  |  |
| e2e | `cli-e2e` | 295.8 | fail |  |  |  |
| e2e | `serve-e2e` | 270.8 | pass |  |  |  |
| e2e | `server-e2e` | 30.2 | fail |  |  |  |
| e2e | `sync-e2e` | 268.6 | pass |  |  |  |
| e2e | `gui-e2e terminal` | 51.8 | pass |  |  |  |
| e2e | `gui-e2e broadcast` | 20.2 | pass |  |  |  |
| e2e | `gui-e2e vault` | 36.2 | fail |  |  |  |
| e2e | `gui-e2e tunnels` | 12.8 | pass |  |  |  |
| e2e | `gui-e2e paste` | 12.4 | pass |  |  |  |
| e2e | `gui-e2e rdp` | 12.0 | fail |  |  |  |
| e2e | `gui-e2e webgl` | 22.5 | pass |  |  |  |
| e2e | `gui-e2e fullscreen` | 14.8 | pass |  |  |  |
| e2e | `gui-e2e vim` | 10.4 | pass |  |  |  |
| e2e | `gui-e2e clilink` | 6.6 | pass |  |  |  |
| e2e | `gui-e2e update` | 11.0 | pass |  |  |  |
| e2e | `gui-e2e selfupdate` | 66.9 | pass |  |  |  |
| suites | **all 20** | 184.4 | | 835 | 1194 | 0 |

## cfire `v0.14.1` (milestone 112, 2026-12-12)

The move to cfire `v0.14.1` (D-211), on the Mac only, cold: `scripts/check-times.sh --cold
--no-gui --only suites,build`. Milestone 87's numbers are no fair base any more (20 suites
and 835 own tests then, 22 and 1451 now), so the base is `main` before the move
(`6892add3`) on cfire `v0.13.3` from mise, in a worktree of its own, timed the same night.

| Mac, cold | `v0.13.3` (`6892add3`) | `v0.14.1` (`87965801`) | Change |
|---|--:|--:|--:|
| 22 suites | 875.1 | 953.4 | +9 % |
| `cfire build` (every binary) | 275.8 | **103.6** | −62 % |
| `scripts/build-gui.sh` | 16.0 | 12.5 | −22 % |
| Together | 1166.9 | **1069.5** | −8 % |

How to read it:

- **The build is where `v0.14.1` gains**: 275.8 → 103.6 s for every binary, cold.
  *Wrong, found in milestone 113: the 103.6 s compiled nothing (cfire's cache of finished
  binaries); from scratch it is about 300 s. See the next section.*
- **The suites cost a little more cold**, most of it one suite: `src/adapters/relay` 15.0 →
  46.1 s (the others within ±10 %, `src/domain` 80.3 → 70.8 s). Not chased: a time, not a
  failure; warm it is 2.3 s.
- **Warm, the branch** (`build/check-times/m112-mac-warm.md`): 22 suites 98.2 s, `cfire
  build` 12.7 s, total 516.3 s with the e2e runs (cli 141.4, serve 117.2, sync 114.9,
  server 16.7 s), which cfire does not reach. No warm base was timed on `v0.13.3`.
- **Zorin and the VM** ran the whole set on the branch (the build log's line), not timed.

## cfire `v0.15.5` (milestone 113, 2026-12-23)

The move to cfire `v0.15.5` (D-216), on the Mac only. **`cfire build` from scratch is no
slower than on `v0.14.1`.** The first comparison said 103.6 → 284.0 s, and was wrong: cfire
keeps finished binaries in its user cache, by content, and milestone 112's 103.6 s was a
build that compiled nothing. Both versions timed the same way, every compiler call traced
(`CFIRE_CXX`), each with a user cache of its own, the workspace's `.cfire/` and `build/`
removed before each build:

| `cfire build` (every binary), Mac | `v0.14.1` (`main`) | `v0.15.5` (the branch) |
|---|--:|--:|
| Compiled from scratch | 337 | 306 |
| The binaries already in cfire's user cache | 111 | 105 |

The first row is approximate: `v0.14.1` also built cfire's own libraries in it.

`check-times.sh`, on a quiet Mac (two simulators open, nothing else compiling):

| Mac | `v0.15.5` cold | `v0.15.5` warm |
|---|--:|--:|
| `cfire build` (every binary) | 266.2 | 9.3 |
| `scripts/build-gui.sh`, after it | 219.5 | 13.6 |
| Suites (23) | 760.0, the Mac busy | 100.1 |

- **`build-gui.sh` from scratch did get slower: 12.5 → 219.5 s.** On `v0.14.1` it found the
  app `cfire build` had just made. Now it needs an Objective-C++ app (CF-264) and compiles
  all of it again, with no precompiled header.
- **Where a from-scratch `cfire build` goes** (249 s traced): the CLI 0-85 s, the app
  85-238 s, the rest 11 s. The app compiles 196 files, **141 of them compiled for the CLI
  a minute before** (CF-271), and before that spends 67 s reading C headers one at a time
  (CF-272).
- **A cold run times cfire's caches unless told not to.** `check-times.sh --cold` passes
  `--no-bin-cache` to the suites since this milestone; `cfire build` is still timed with
  the user cache in place, so compare two versions only on trees neither has built.

## cli-e2e and sync-e2e by section (milestone 89)

Each section's seconds as the run prints them (`-- <name>: <s> s`, and the last line with
all of them), warm, on the Mac (2026-11-29, `m89-e2e-sections`, cfire 0.13.3). A section
chosen alone (`FLINT_CLI_E2E_ONLY`, `FLINT_SYNC_E2E_ONLY`) also runs what it needs and
`leaks`, after the build and the sshds (~5 s).

**cli-e2e** (527 checks, 155 s with the build; the sections ~98 s):

| Section | s | Section | s | Section | s |
|---|--:|---|--:|---|--:|
| `guide` | 0.5 | `no-import` | 0.1 | `files` | 6.2 |
| `vault` | 0.6 | `ssh` | 6.2 | `files-relay` | 3.8 |
| `hosts` | 5.9 | `ssh-auth` | 3.0 | `tokens` | 1.1 |
| `keys` | 5.0 | `ssh-test` | 2.0 | `tunnels` | 6.2 |
| `lock` | 1.2 | `ssh-names` | 2.5 | `rdp` | 6.7 |
| `vaults` | 1.6 | `ssh-command` | 1.6 | `rdp-audio` | 4.0 |
| `rename` | 2.8 | `sudo` | 5.6 | `update-apply` | 1.7 |
| `passwd` | 6.5 | `ssh-changed-key` | 3.2 | `json` | 0.1 |
| `merge` | 7.9 | `ssh-tty` | 3.3 | `leaks` | 0.5 |
| `keychain-off` | 0.8 | `ssh-password` | 0.0 (Linux's root sshds only) | | |

No section dominates: the time is ~5 s per command family. Chosen alone, a section's run
is 1-25 s (`rdp-audio` brings `ssh`, `files` and `rdp`). On the Windows VM, `update-apply`
alone took 35 s of a 202 s run (the build).

**sync-e2e** (110 checks on the Mac, whose app sync loop is skipped, D-099):

| Section | s | Section | s | Section | s |
|---|--:|---|--:|---|--:|
| `vault-a` | 1.2 | `back` | 2.7 | `token` | 0.9 |
| `refusals` | 2.9 | `passwd` | 4.6 | `disconnect` | 0.4 |
| `connect` | 3.0 | `second-vault` | 5.0 | `app-connects` | 75.0 |
| `offline` | 2.2 | `app-loop` | 0.1 (skipped) | `leaks` | 0.0 |

`app-connects` is three quarters of the run: its 40 s of a paused loop are the check
itself (milestone 71). In Docker (OrbStack, the same day, `scripts/linux-check.sh`), where the
app's loop runs: sync-e2e 115 checks, `app-loop` 86.5 s and `app-connects` 83.8 s of ~205 s,
the CLI's sections 1-6 s each; cli-e2e 538 checks, its sections within 1.5 s of the Mac's
(`ssh-password` 3.0 s, the root sshds). A change to the CLI's sync commands still runs the whole script;
one to the app's sync code runs the app sections, which need the CLI's story first (~25 s).

## Suites in parallel (milestone 84, 2026-11-29)

`scripts/test.sh -j N` (default: the cores less one) against `-j 1` (one `cfire test` over
every suite, as before), warm, cfire `v0.13.3`, branch `m84-parallel-suites`. The pool runs
13 suites; then the six timed ones (ssh, rdp, vaultremote, drivers/vault-server, keychain,
uievents) run beside each other, never beside the pool's compile (D-168). Each suite's
result (`PASS (N …)` / `FAIL (…)`) was compared with the serial run's: the same on all four.

| System | What was timed | `-j 1` | Default | Gain |
|---|---|--:|--:|--:|
| Mac (11 cores) | `scripts/test.sh` whole (sshds, the vault server's build, release-test, i18n) | 53-55 s | **19.4 s** (`-j 10`) | −64 % |
| Mac, `.cfire/` removed | the same, cfire's user cache kept (as *cold* above) | 128 s | **61 s** | −52 % |
| Docker (OrbStack) | `FLINT_LINUX_STEPS=tests scripts/linux-check.sh` (the page, the image, rsync, the build) | 96 s | **57 s** (`-j 10`) | −41 % |
| Zorin (4 cores) | `scripts/test.sh src` (`scripts/linux/battery.sh tests`) | 130 s | **54 s** (`-j 3`) | −58 % |
| Windows VM (6 cores) | `scripts/test.sh` on battery.sh's 18 folders (no keychain over SSH), `--no-shard` shim | 133 s | **72 s** (`-j 5`) | −46 % |

How to read it:

- **The timed suites are the floor.** Warm, the pool's 13 suites take 1-2 s each on the
  Mac; what is left is the timed suites' own sleeps and deadlines (vault-server 8-15 s,
  ssh 10-19 s, rdp 11-16 s, uievents up to 38 s when it compiles). One at a time after the
  pool (the spec's first reading) kept almost all of it: Mac cold 129-140 s, warm 50 s.
  Everything at once was faster still (Mac cold 45 s) but puts deadline tests beside a
  compile; not the default (D-168). `FLINT_TEST_SERIAL_JOBS=1` brings back one at a time.
- **N:** on the Mac `-j 1`, `4` and `10` gave the same cold time (128, 140, 129 s) with the
  six one at a time; the default stays the cores less one.
- **Windows: one target per suite.** Under the shim cfire keeps one binary per target, and a
  suite's file and its folder are two targets: a `-j 1` run after a `-j` that passed files
  compiled again (144 → 250 s). `test.sh -j` now passes the folder unless it holds another
  suite (only `src/application`, which holds `application/vaultserver`): after it, `-j 1`
  then `-j 5` stayed warm (133 s, 72 s).
- **Folders (D-169):** Zorin's clone and the VM's `C:\flint-work\flint` are one folder for
  every branch, and Docker keeps its volume's `/cache/work`: cfire's objects are keyed by
  content and path, so a branch's unchanged units are reused at the same path.
- **`[auto]` round-trips** (CF-232): 1194 of the 2029 tests the 19 suites report, but run
  they cost 14-23 ms a suite on the Mac (~0.3 s over all): a count to read, not a time.
- **Failures:** none new. The VM's `rootupdate` (3 tests off Linux) as before.

## The release's Linux packages

The workflow's Linux job, timed on GitHub's 4-core `ubuntu-24.04` runners. From milestone
83 each format is its own job (`linux-deb`, `linux-rpm`) and keeps cfire's build in
`actions/cache` between runs; `run=linux-packages` builds and tests the run's own commit and
releases nothing. *Wall* is the slower of the two jobs.

| Run | What | `linux-deb` | `linux-rpm` | Wall |
|---|---|--:|--:|--:|
| [46079226194](https://github.com/samaniegoluis/flint/actions/runs/46079226194) | v0.39.0, one job: both formats in a row, no cache (its Package step 51m44s) | | | 54m17s |
| [46088076878](https://github.com/samaniegoluis/flint/actions/runs/46088076878) | the two jobs in parallel, no cache yet | 31m30s | 18m18s | ~31 min |
| [46097077185](https://github.com/samaniegoluis/flint/actions/runs/46097077185) | a cold cache (the first run with CF-218 worked around) | 18m48s | 15m28s | ~19 min |
| [46108668891](https://github.com/samaniegoluis/flint/actions/runs/46108668891) | warm, the first with CF-220 worked around: deb compiled 19 of 284 units (9 inputs changed); rpm's cache came from before the fix, so it compiled 283 with no input changed (CF-220 itself) | 5m44s | 19m28s | ~19 min |
| [46108677037](https://github.com/samaniegoluis/flint/actions/runs/46108677037) | warm, nothing changed: every unit reused in both (`compiled:` empty, 0 inputs changed) | 3m16s | 3m09s | ~3.5 min |

Warm, a job's Package step is 1.5-2 min and the install, run and removal in clean
containers about 1 min; the rest is the image and the cache's restore and save. Between
the cold and the warm runs, three cfire bugs each made one job compile everything again
with the code unchanged, found from the job's own `package: compiled / reused / inputs
changed` lines: CF-218 (the runtime's and headers' mtimes), CF-219 (a prune deleting a
live object) and CF-220 (a package's header in the folder's listing order). Each has a
workaround in `scripts/package.sh` until cfire fixes it. **At cfire `v0.13.1`** (milestone
86, Docker on the Mac, two `scripts/package.sh linux` in a row): the first compiled all 148
units of each format (the cache was `v0.12.7`'s), 2120 s; the second compiled none and reused
all 148 in both, 0 inputs changed, 96 s. The workarounds still hold with the shared
`.cfire/obj`. **At cfire `v0.13.3`** (2026-11-29, after milestone 88, the
same Docker on the Mac, on images made from the 11-28 ones with only cfire and nfpm
replaced, CF-218/219/220's workarounds gone since 87): the first run compiled 314 units of
each format and reused 128 (the cache was `v0.13.1`'s), 24m47s for both; the second
compiled none and reused all 442, 0 inputs changed, 1m17s. The packages' SHA-256 still
differ between the two runs with nothing compiled (not looked into: likely the times nfpm writes).

## Notes for milestones 84 and 85

Found while building 83 (2026-11-27), to start from:

- **cfire's object cache is by content, not by time** (`src/buildsys.hpp` at `v0.12.7`:
  each unit's object is named by a SHA-256 of the compiler, flags, runtime, headers, the
  unit's C++ and the unit's own path). A fresh checkout's new mtimes do not rebuild
  anything; a different folder does (the path is hashed), so a cache only helps at the same
  path (Docker's `/cache/work`, a fixed folder per branch on Zorin and the VM).
- **Why domain is compiled ~20 times** (CF-215): the object folder is the suite's own
  `.cfire/obj`, and the generated C++ embeds source paths relative to the suite
  (`src/adapters/fonts/./../../domain/access.cf`). Between the fonts and keychain suites,
  all 32 shared units are byte-identical once those paths are normalised.
- **A suite already compiles in parallel:** its shards go to `hardware_concurrency()`
  workers. What runs on one core is the rest (parsing, Sema, code generation, the link, the
  tests). Suites in parallel (84) mostly gain those phases; N suites × all cores
  oversubscribes, so `-j` should be small and measured. **On Windows** the
  `--no-shard` shim (CF-207) compiles each suite as one unit on one core: there `-j`
  gains the most.
- **Suites that share something and stay serial at first** (84): `ssh` (the test sshds,
  sleeps), `rdp` (FreeRDP's sample server, sleeps), `vaultremote` (the one test vault
  server and its data folder), `drivers/vault-server` (real listeners and deadlines),
  `keychain` (the OS keychain), `uievents` (sleeps). The others found no shared port, fixed
  folder or real clock in their tests (the `/tmp/…` and `127.0.0.1:…` strings in
  `ipc`, `domain` and `application` are data, not listeners); each still has to pass
  in parallel before it leaves the serial list.
- **`--no-cache` costs a build, not only the cached pass** (CF-221, found at 83's close):
  it also turns off cfire's binary cache. On the Mac, Docker and Zorin the per-unit objects
  are kept anyway, so a warm row pays only the link. On Windows (`--no-shard`, `--release`)
  nothing else is kept, so the VM's warm suite rows are each a whole compile: what a suite
  that a change reaches costs there, not what an unchanged one does (`scripts/test.sh`
  passes no `--no-cache`, so an unchanged suite is a cached pass). 84 times a run without
  its cached pass by removing the test cache's entry, and measures the VM's warm rows again.
- **The release build** compiles the app (18 min), the CLI (7 min) and the update helper
  (3 min) one after another in each format's container on a 4-core runner (the v0.39.0
  run); the image itself takes about a minute, so it is not cached.
- **What each package imports** (85's `checks-for-diff.sh` starts here; relative imports in
  `src/`, 2026-11-27). `domain` and `drivers/version` import nothing; `ports` ← domain;
  every adapter ← domain, and most ← ports too (crypto ← ports only); `application` and
  `application/vaultserver` ← domain, ports. Drivers:
  `drivers/cli` ← crypto, process, ssh, vault, application, clicmd, version;
  `drivers/clicmd` ← config, crypto, ipc, keychain, process, ssh, vault, vaultremote,
  application, ports; `drivers/gui` ← every adapter but rootupdate and serverfs, application,
  clicmd, version; `drivers/update-root` ← crypto, rootupdate, application, version;
  `drivers/vault-server` ← crypto, serverfs, application/vaultserver, ports, version. So a
  change in one adapter reaches its suite, the drivers that import it and their e2e runs;
  a change in `domain` or `ports` reaches everything.
