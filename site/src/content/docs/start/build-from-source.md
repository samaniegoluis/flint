---
title: Build from source
description: Install the toolchain and native libraries, then build and test Flint.
---

Flint is written in [cfire](https://github.com/gsandoval/cfire) and links these native
libraries: **libssh** (SSH), **libsodium** (key derivation and encryption),
**SQLCipher** (the encrypted vault file) and, on Linux, **libsecret** (the keychain). They
are found through `pkg-config` and linked dynamically. On macOS the keychain is
Security.framework.

## 1. Install cfire

Flint is built against cfire's release `v0.13.3`. cfire's installer downloads that
release's archive for your system and checks it against the release's `SHA256SUMS.txt`:

```sh
curl -fsSL https://raw.githubusercontent.com/gsandoval/cfire/v0.13.3/docs/install.sh \
  | sh -s -- --version v0.13.3
cfire --version     # cfire 0.13.3 (5339f19, …)
```

`scripts/install-cfire.sh` in Flint's repository does the same with the checksums kept in
the repository, which is how the release builds get it.

It installs `cfire` into `~/.local/bin` and its runtime beside it, in
`~/.local/share/cfire/runtime`, then runs `cfire doctor`. Do not run `cfire setup`: Flint
needs nothing it adds.

**Coming from cfire 0.10 (`c5b1d4b`)?** The new `cfire` replaces the old one in
`~/.local/bin`, and finds its runtime next to itself. The old runtime in `~/.cfire/runtime`
is no longer read and can be deleted. A `CFIRE_RUNTIME_DIR` left in your environment still
wins over both: unset it.

On Windows, cfire comes from the same release through Flint's own setup script: see
[Build on Windows](#build-on-windows).

## 2. Install the native libraries

### macOS (Homebrew)

```sh
brew install libssh libsodium sqlcipher pkg-config
```

### Debian and Ubuntu

```sh
sudo apt install libssh-dev libcurl4-openssl-dev libsodium-dev libsqlcipher-dev libsecret-1-dev \
  pkg-config openssh-server
```

If a build fails for want of one of them, install it and build again: cfire probes
pkg-config again for a package it did not find.

#### Ubuntu 24.04 and Zorin OS 18

Flint builds there with libssh 0.10. The `clang-19` package installs `clang++-19` only,
and cfire runs `clang++`, so link it by name:

```sh
ln -sf /usr/bin/clang++-19 ~/.local/bin/clang++
```

With libssh 0.10, a command killed by a signal still exits 255, but `flint exec --json`
reports an empty `signal`: 0.10 does not give its name.

## 3. Build

Get the source from [GitHub](https://github.com/samaniegoluis/flint) and build from the
repository root:

```sh
git clone https://github.com/samaniegoluis/flint.git
cd flint
. scripts/env.sh
cfire build
./build/flint --version
```

`cfire build` makes all three programs: the `flint` CLI, the desktop app in `build/gui/`,
and [`flint-vault-server`](/guides/vault-server/) in `build/`. `cfire build flint-vault-server`
makes the server alone; it needs libsodium and nothing else.

`scripts/env.sh` adds Flint's own pkg-config folder (`src/adapters/pkgconfig/<os>/`) to
`PKG_CONFIG_PATH`. The adapters reach their native headers, per-OS link flags and libsecret
through it. Without it, `cfire build` fails to find `flint-native`.

The output names the version and lists the library versions that were linked:

```text
flint 0.1.0-4-g83f876b
  libssh     0.12.2/openssl/zlib
  libsodium  1.0.22
  sqlite     3.54.1 (SQLCipher 4.20.0 community)
```

### The version

Every build reads its version from git: `cfire build` runs `scripts/version.sh` first,
which writes it into `src/drivers/version/version.cf` (generated, not committed).

| You build | The version reads |
|---|---|
| A release tag, such as `v0.1.0` | `0.1.0` |
| Four commits after it | `0.1.0-4-g83f876b` (the last part is the commit) |
| With uncommitted changes | the same, ending in `-dirty` |
| Outside git (a source archive) | `0.0.0-dev` |

`FLINT_VERSION=0.1.0 cfire build` sets it by hand, for an archive or a shell with no git.
The script runs under `sh`: on Windows, build from Git Bash or set `FLINT_VERSION`.

### The desktop app

The app's page is a React project in `ui/`, so it also needs **Node.js** (20 or later).

```sh
scripts/build-gui.sh
open build/gui/Flint.app                     # macOS
./build/gui/Flint                            # Linux (the page is in build/gui/ui)
```

The script builds the page with Vite, builds the `Flint` executable, and puts the page
where the executable looks for it: `Flint.app/Contents/Resources/ui` on macOS, `build/gui/ui`
on Linux. On macOS it signs the bundle again ad hoc, because adding the page invalidates
cfire's signature. The app also needs FreeRDP 3 (`brew install freerdp` on macOS), and on
Linux WebKitGTK: `sudo apt install libwebkit2gtk-4.1-dev freerdp3-dev`.

On Linux, approving a program in Flint's window asks for your login password through
polkit once Flint's action is installed; without it, Flint asks for the vault's master
password instead. A `.deb` or `.rpm` installs it; for a build from source:

```sh
sudo cp packaging/linux/dev.flint.policy /usr/share/polkit-1/actions/
```

#### The web inspector

`cfire build` makes a release build: its window has no web inspector and no browser
right-click menu (a text field gets Flint's own *Cut*, *Copy*, *Paste* and *Select all*).
To diagnose the page in a build, start it with `FLINT_DEVTOOLS=1`:

```sh
FLINT_DEVTOOLS=1 build/gui/Flint.app/Contents/MacOS/Flint   # macOS: right-click → Inspect Element
FLINT_DEVTOOLS=1 ./build/gui/Flint                          # Linux, and Flint.exe on Windows
```

Only for diagnosis: with a vault unlocked, the inspector can read whatever the page
shows. Form autofill stays off either way.

## 4. Run the tests

```sh
scripts/test.sh
```

The script runs the suites in `src/`. It starts a throwaway `sshd` on `127.0.0.1:2222`,
with its own host key, user key and config in a temporary directory, so the SSH tests can
open a real PTY. It does not touch your system `sshd` or `~/.ssh`. To use another port, set `FLINT_TEST_SSH_PORT`.

The suites run several at a time, as many as your cores less one. The ones that time
sockets and deadlines (SSH, RDP, the vault server) run after the rest, so they never share
the machine with a compile. `-j N` (or `FLINT_TEST_JOBS`) sets how many run at once, and
`scripts/test.sh -j 1` runs them one after another in a single `cfire test`. Each suite's
output is printed whole, in order, followed by cfire's summary line.

To run only the tests that need no network, call `cfire test --release src` (after
`. scripts/env.sh`; without `--release` the tests build unoptimized and run far slower). The SSH tests then print `SKIP`. One test stores, reads and deletes a
throwaway entry in your real OS keychain; set `FLINT_TEST_KEYCHAIN=off` to skip it.

### The CLI end to end

```sh
scripts/cli-e2e.sh
```

It builds `flint` and drives it against throwaway vaults in a temporary folder: every
command, every exit code, `--json` output, and that the CLI never caches a vault key. It
also checks that no password, key or passphrase appears in any output, and that no
hostname, user, label or note appears in clear text in the vault files. It sets
`FLINT_APP=off`, so a locked vault never starts your installed Flint.

It runs in named sections, each timed in its output. To run only some of them (with
whatever they need run first, and the leak checks always):

```sh
FLINT_CLI_E2E_ONLY=__list__ scripts/cli-e2e.sh      # the section names
FLINT_CLI_E2E_ONLY=tunnels,files scripts/cli-e2e.sh
```

`scripts/sync-e2e.sh` (two machines and a vault server on loopback) takes
`FLINT_SYNC_E2E_ONLY` the same way. On macOS its desktop app part reads a token the CLI
saved, which the Keychain asks about for an ad-hoc build, so it is skipped unless
`FLINT_SYNC_E2E_APP=1` (with you there to answer) or `FLINT_SYNC_E2E_SIGN=1` with
`FLINT_MACOS_SIGN_IDENTITY` set: the run then signs a copy of the app, with the CLI inside
it, by that identity, and nothing asks.

`scripts/macos/keychain-acl-probe.sh` (with `FLINT_MACOS_SIGN_IDENTITY`) checks the
server token's access list on a temporary keychain, never your login keychain: the app and
the CLI read each other's token with no question, also after both are rebuilt and signed
again, and every other program is refused.

`scripts/macos/keychain-presence-probe.sh` (with `FLINT_MACOS_SIGN_IDENTITY` and the
profile) checks Touch ID to open a vault without showing a dialog: the signed app with its
profile moves a key behind presence, reading it without you is refused, and a copy without
the profile, an ad-hoc copy and the CLI cannot reach it.

The page's own unit tests (keyboard map, host tree, the palette's search) run with Vitest:

```sh
cd ui && npm test
```

### The desktop app end to end

```sh
scripts/gui-e2e.sh
```

It builds the app and drives its real UI in its window against the throwaway
`sshd`s: creates a vault, adds a key and hosts, trusts a host key, types in the terminal,
checks the PTY size, reconnects, connects through a jump host, meets a changed host key
behind a TCP forwarder and replaces it, uses the palette and settings, saves and starts tunnels, then locks
(with a session that keeps running behind the lock screen, and on a simulated screen lock
and sleep) and unlocks. It also checks that no password reaches the page and that nothing from the vault
is readable in its file. It uses its own config folder and `FLINT_KEYCHAIN=off`, so your
keychain is not touched.

It runs as five short runs, each a fresh launch of the app on its own vault: `terminal`
(the shell, files, a jump host, tabs, split panes, a changed host key), `vault` (the
palette, settings, groups, locking), `tunnels`, `paste` (an image pasted into the
terminal) and `vim`. To repeat only some of them:

```sh
FLINT_E2E_ONLY=tunnels,vim scripts/gui-e2e.sh
```

On macOS each run opens the app's real window, on screen, and you can watch it click and
type. Leave it alone until the run ends: covered, or on another Space, the window is
hidden again. `FLINT_E2E_VISIBLE=0` uses an offscreen WebView instead, with nothing on
screen; WebKit suspends that page about a second after nothing happens in it, so a check
that times out there stops the run until its cap instead of failing.

To measure a run that fails now and then, repeat it alone and read its failure rate:

```sh
scripts/repeat.sh vim 10
```

It builds the app and starts the `sshd`s once, then launches the run N times and lists
each failure with the last step its page logged.

### The CLI through the app

```sh
scripts/serve-e2e.sh
```

It opens the app headless on a throwaway vault, unlocks it, and drives `flint` with no
terminal and no master password: commands, `exec`, `host test` and `connect` (on a
pseudo-terminal, with the host key question and a resize relayed) run in the app, with
the same output and exit codes as the CLI on its own; a long `exec` does not hold up other
commands; `flint vault lock` locks the window and the next command makes it ask, naming
the command; and with the app closed, `flint` starts it on its unlock screen. The page
plays the owner in the approval window, with the master password as presence
(`FLINT_PRESENCE=password`): it denies one request, leaves one unanswered, allows one host
only, and checks that a lock ends every grant.

### The checks a change needs

```sh
scripts/checks-for-diff.sh          # against main: your branch's commits and the working tree
scripts/checks-for-diff.sh --json   # the same, for a script
```

It reads your diff and prints, per system, the suites, builds, end-to-end runs and site
checks the changed lines can reach, each with the file that asked for it, ready to paste.
A changed function runs the suites of the packages that call it, directly or through
others, and the end-to-end runs of the commands and screens that reach it; a line under
`#if defined(_WIN32)` asks for the Windows checks, portable code for the Mac's. Keys, the
vault format, the socket, the window, migrations, `build.cf`, cfire's version, and any path
the script does not know ask for everything on all three systems.
`scripts/checks-for-diff.sh --self-test` runs its own fixed cases.

## Install your build

To use the build you just made every day, install the app and the CLI together, so they
speak the same socket protocol:

```sh
scripts/install.sh
```

It builds both, quits a running Flint (its vault locks and its grants end), and installs:

| | macOS | Linux |
|---|---|---|
| App | `/Applications/Flint.app` | `~/.local/share/flint/`, started by `~/.local/bin/flint-app` and a menu entry |
| CLI | `~/.local/bin/flint` | `~/.local/bin/flint` |

`flint` starts the installed app when it needs one (`open -a Flint` on macOS, `flint-app`
beside it on Linux), so run the script again after each update. `FLINT_PREFIX` puts the
CLI in another folder.

- A build is signed ad hoc, so each install is a new program to the macOS Keychain: a
  vault opened with **Remember on this computer** asks for Keychain access again, and a
  remote vault's server token is asked for by whichever of the app and the CLI did not
  save it. A build signed with a Developer ID keeps both: the token is then saved with an
  access list naming the app and its CLI by that signature
  ([Build a release package](#build-a-release-package)).
- A build with a new migration updates the vault the first time it opens it, and an older
  Flint then refuses that vault. Try a new build on a copy of the vault first.
- One Flint runs per config folder. With the installed app open, starting a build from
  `build/gui` only shows the installed app's window: quit it first.

## Build a release package

A release package is the app and the CLI together, linked against libraries of its own
rather than the ones your package manager installed, so it runs on a machine with none
of them. The release workflow runs the same script.

```sh
scripts/package.sh macos      # → dist/Flint-<version>-macos-arm64.zip and .dmg
scripts/package.sh linux      # → dist/flint_<version>_amd64.deb, dist/flint-<version>.x86_64.rpm
scripts/package.sh windows    # → dist/Flint-<version>-windows-x86_64.zip (in MSYS2 CLANG64)
```

On Windows it is `windows/package.sh`, described in [Build on Windows](#build-on-windows).

On macOS (Apple silicon) it first runs `scripts/deps-macos.sh`, which downloads pinned
sources of OpenSSL, libsodium, libssh, SQLCipher and FreeRDP 3, checks their SHA-256 and
builds them as static libraries for macOS 13.3 into `build/deps/macos-arm64` (a few
minutes the first time; kept while the versions stay). It needs `cmake`, `ninja` and
`pkg-config` (`brew install cmake ninja pkg-config`) and never reads Homebrew's libraries.
Then it links the app and the CLI against them (`cfire build --portable --macos-min
13.3`), checks that neither links anything outside macOS nor asks for a newer one, puts
the CLI in `Contents/Helpers`, writes the version into `Info.plist`, adds every library's
licence, signs the bundle and zips it. It prints the zip's SHA-256. Then
`scripts/macos/dmg.sh` makes the disk image from the zip: `Flint.app` and a link to
`/Applications`, compressed, signed when the app is (below), and checked with `hdiutil
verify`; it prints the image's SHA-256. The self-update never downloads the image.

It signs ad hoc, which runs on your own Mac but which Gatekeeper refuses on another, unless
`FLINT_MACOS_SIGN_IDENTITY` names a *Developer ID Application* identity in your keychain,
exactly, with its Team ID in parentheses as `security find-identity -v -p codesigning`
prints it. Then `scripts/macos/sign.sh` signs the CLI and the app inside out under the
hardened runtime with a secure timestamp and `packaging/macos/flint.entitlements` (the
microphone), and fails unless both carry that Team ID. With
`packaging/macos/flint.provisionprofile`, a Developer ID provisioning profile for the app's
bundle id, it also embeds the profile and gives the app (never the CLI) its application
identifier and keychain access group, which [Touch ID to open a
vault](/guides/vaults/#touch-id-to-open-a-vault-macos) needs; the profile must be your
team's and name `engineer.samaniego.flint.desktop`, so with another team's identity remove
it (the app then offers no Touch ID). Notarizing is a second step, on the zip:

```sh
FLINT_MACOS_SIGN_IDENTITY="Developer ID Application: Your Name (TEAMID)" scripts/package.sh macos
APPLE_NOTARY_KEY_ID=… APPLE_NOTARY_ISSUER_ID=… APPLE_NOTARY_KEY_P8="$(cat AuthKey_….p8)" \
  scripts/macos/notarize.sh dist/Flint-<version>-macos-arm64.zip
FLINT_MACOS_SIGN_IDENTITY="…" scripts/macos/dmg.sh dist/Flint-<version>-macos-arm64.zip
APPLE_NOTARY_KEY_ID=… … scripts/macos/notarize.sh dist/Flint-<version>-macos-arm64.dmg
```

`notarize.sh` submits the zip with an App Store Connect API key, waits for Apple's answer
(printing Apple's log when it is not *Accepted*), staples the ticket to the app and zips
it again, printing the new SHA-256. The disk image is made again from that zip, so the
app inside carries its ticket and opens offline once dragged out, and is notarized in
turn: its own ticket is stapled to the image. The release workflow runs these steps in
this order. The packaging script itself reads no secret: the
identity is a name your keychain resolves.

### The secrets of a release

The release workflow signs in GitHub's `release` environment, from a temporary keychain
`scripts/macos/keychain.sh` makes and removes; the maintainer keeps the same values in
Infisical (`/flint`).

| Name | Kind | Use |
|---|---|---|
| `FLINT_MACOS_SIGN_IDENTITY` | variable | The Developer ID identity's name, as above |
| `APPLE_DEVELOPER_ID_P12_BASE64` | secret | The Developer ID certificate and its key, a `.p12` in base64 |
| `APPLE_DEVELOPER_ID_P12_PASSWORD` | secret | The `.p12`'s password |
| `APPLE_NOTARY_KEY_ID`, `APPLE_NOTARY_ISSUER_ID` | secret | The App Store Connect API key's id and its issuer |
| `APPLE_NOTARY_KEY_P8` | secret | That key's `.p8`, as text |
| `FLINT_UPDATE_SIGNING_KEY` | secret | The update manifest's Ed25519 key ([Updates](/guides/updates/)) |

The script leaves `build/flint` and `build/gui/Flint.app` as the release build, so the
end-to-end suites can run on exactly what ships:

```sh
FLINT_E2E_NOBUILD=1 scripts/cli-e2e.sh
FLINT_E2E_NOBUILD=1 scripts/gui-e2e.sh
```

On a packaged app the desktop suite skips its `update` and `selfupdate` runs: a package
checks only Flint's own update feed with Flint's key, and those runs need a feed and a key
of their own, which only a build from source accepts.

On Linux (or a Mac with Docker), `scripts/package.sh linux` builds each package in a
container of its own, x86_64: the `.deb` on Ubuntu 24.04 and the `.rpm` on Fedora 43,
the oldest releases with FreeRDP 3 and WebKitGTK 4.1 in their own repositories. The app
and the CLI link that system's libraries, and the package depends on them by name, so
`apt` or `dnf` installs them. It needs Docker and `npm` (the page is built first, on
your machine); the images install cfire's and nfpm's pinned releases, checked against
their SHA-256 (`scripts/linux/package.Dockerfile`). `scripts/package.sh linux deb` builds
one of the two. On a Mac the containers run under emulation: the first build takes a
while. Each format keeps its build in a Docker volume of its own, so the next build
compiles only what changed; with `FLINT_PACKAGE_CACHE=<folder>` it keeps it in
`<folder>/deb` and `<folder>/rpm` instead, which is how the release workflow carries it
from one release to the next.

```sh
scripts/linux/package-test.sh     # install, run and remove them in clean containers
```

installs the `.deb` on Ubuntu 24.04 and Debian 13 and the `.rpm` on Fedora 43, each
with only what its package manager pulls in, checks every file and library, opens the
app's window under Xvfb, removes the package and checks nothing is left.

Installing a package is described in [Install](/start/install/).

### The release workflow

A release on GitHub is built by the **Release** workflow
(`.github/workflows/release.yml`) on GitHub's hosted runners. It is started by hand, with
a tag that is already pushed:

```sh
gh workflow run release.yml -f tag=v0.16.0       # or Actions → Release → Run workflow
gh workflow run release.yml --ref <branch> -f tag=v0.16.0 -f run=linux-packages
```

`run=linux-packages` builds and tests the two Linux packages of the branch's own commit
and releases nothing: a way to time a change to their build, and its cache, before a tag.

The workflow holds no logic of its own: each step is a script you can run the same way.

| Step | Runs | Does |
|---|---|---|
| guard | `scripts/release-draft.sh guard <tag>` | Fails unless the tag is `vX.Y.Z` or `vX.Y.Z-rc.N` and its commit is on `main` |
| macos | `scripts/install-cfire.sh`, `scripts/package.sh macos` | Installs cfire's pinned release (its SHA-256 is kept in the script) and builds the macOS zip on an Apple silicon runner. The built libraries are cached while `scripts/deps-macos.sh` stays the same |
| linux-deb, linux-rpm | `scripts/package.sh linux <format>`, `scripts/linux/package-test.sh` | Two jobs at once, one per format, each with its own log and retried alone: builds the `.deb` or the `.rpm` in its container on an x86_64 runner, then installs, runs and removes it in clean ones. Each restores its build from the last run with the same image (`FLINT_PACKAGE_CACHE`), so only what changed is compiled |
| draft | `scripts/release-draft.sh draft <tag> <dir>` | Waits for the four package jobs. Writes `SHA256SUMS` and the signed update manifest, and makes a **draft** release with every package; a `-rc` tag makes a pre-release |
| publish | `scripts/release-draft.sh publish <tag>` | Downloads the draft from GitHub, checks every file against `SHA256SUMS`, and for a release the manifest's signature against the public key in the repository and each package's size and SHA-256; then publishes it as the latest release. Any failure leaves it a draft and fails the run |

The notes are the version's section of `CHANGELOG.md` (`scripts/release-draft.sh notes
<tag>` prints them); an `-rc` tag, which has none, gets its tag's message, and is
published as a pre-release, never the latest. A release is published only once its files
check, and from then the site's [Releases](/releases/) page offers it, since it asks
GitHub for the latest published release, and Flint offers it as an update. A draft that
already exists is updated, never a published release; a draft left by a failed check can
be published by running `publish` again once its files are fixed.

When a runner fails, run the same script on your machine, then upload the file by hand:

```sh
gh release upload v0.16.0 dist/Flint-0.16.0-macos-arm64.zip dist/Flint-0.16.0-macos-arm64.dmg --clobber
```

and write `SHA256SUMS` again (`scripts/release-draft.sh draft v0.16.0 <folder>` with
every package in the folder). Trial tags (`v0.16.0-rc.1`) are deleted with their
release afterwards: `gh release delete v0.16.0-rc.1 --cleanup-tag`.

## Check the Linux build from macOS

With Docker running:

```sh
scripts/linux-check.sh
```

It builds the page on the host (the image has no Node), then builds a Debian image with
cfire's same release and the apt packages above. Inside, it builds `flint` and
the desktop app, and runs the tests and the CLI end-to-end run against gnome-keyring on
a private D-Bus session (the keychain adapter's tests use it; a screensaver signal sent
on that bus must lock the vault). Then it runs the desktop app's end-to-end check and the
CLI-through-the-app check in the real GTK window under Xvfb.

To run only some of it, name the steps after the build (`tests`, `cli`, `gui`, `serve`)
and, for `tests`, the suites:

```sh
FLINT_LINUX_STEPS=serve scripts/linux-check.sh
FLINT_LINUX_STEPS=tests FLINT_LINUX_SUITES=src/adapters/ssh scripts/linux-check.sh
```

## Build on Windows

Flint builds natively on Windows 11 (x64) in [MSYS2](https://www.msys2.org)'s CLANG64
environment, the toolchain cfire's Windows release uses. No administrator rights are
needed beyond installing MSYS2. The app needs the Microsoft Edge WebView2 Runtime, which
Windows 11 ships with.

**In one command**, with MSYS2 installed in `C:\msys64` (`-Msys <folder>` for another
place), from PowerShell in a checkout of Flint (cloned with `core.autocrlf=false`, so the
scripts keep Unix line endings):

```powershell
powershell -ExecutionPolicy Bypass -File windows\build.ps1 -Install
```

It does steps 3 to 5 below. Leave out `-Install` for the zip only. The steps it runs,
by hand:

1. Install MSYS2 into `C:\msys64` and open **MSYS2 CLANG64** from the Start menu.
2. Get the code, keeping Unix line endings:

   ```sh
   pacman -S --needed git
   git clone -c core.autocrlf=false https://github.com/samaniegoluis/flint.git
   cd flint
   ```

3. Fetch everything else the build needs:

   ```sh
   windows/bin/setup.sh
   ```

   It installs the native libraries from pacman (libsodium, libssh, SQLCipher, libcurl,
   and FreeRDP's build tools), then puts cfire's Windows release, a static FreeRDP built
   from source, Microsoft's `WebView2Loader.dll` and Node into
   `%LOCALAPPDATA%\flint-build` (`FLINT_WIN_HOME` for another folder). Every download is pinned to a version and
   checked against its SHA-256. Run it again after pulling a change to its versions:
   each piece already in place says `ready` and nothing is fetched again. The first run
   takes a while: FreeRDP builds from source.

4. Build the portable zip:

   ```sh
   . windows/bin/env.sh
   windows/package.sh
   ```

   It builds the CLI and the desktop app and writes
   `dist\Flint-<version>-windows-x86_64.zip`, the same package a release carries: one
   `Flint` folder with `Flint.exe`, `bin\flint.exe`, the app's `ui\` folder,
   `WebView2Loader.dll`, the licences and `install.ps1`. Every program links statically
   and needs only Windows' own DLLs, so the unpacked folder runs where it is
   ([Install](/start/install/#windows)). `scripts/package.sh windows` runs the same.

5. Install it for your user (optional): unpack the zip, then in PowerShell:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\Flint\install.ps1
   ```

   | | Windows |
   |---|---|
   | App | `%LOCALAPPDATA%\Programs\Flint\Flint.exe`, with a Start menu entry |
   | CLI | `bin\flint.exe` in that folder; `bin` is added to your user's `PATH` |

   `flint` starts the `Flint.exe` one folder up when it needs the app. A running Flint is
   quit first. `-Uninstall` removes the program, the Start menu entry and the `PATH`
   entry; your vaults and settings in `%APPDATA%\Flint` stay. Without installing, the
   unpacked folder runs as it is, and the app offers to put its `bin` on the `PATH`
   itself.

The programs are not signed yet, so Windows SmartScreen may warn about them the first
time.
