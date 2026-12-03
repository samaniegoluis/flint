# cfire — Upstream Requests from Flint on iOS

What Flint's iOS app needed from [cfire](https://github.com/gsandoval/cfire) and did not
find, found broken, or had to write in native code. Kept apart from
`docs/cfire-upstream.md` so the iOS target's gaps read as one list; at integration the
owner decides whether they stay apart or fold into it.

## Conventions

The same as `docs/cfire-upstream.md` (kinds, statuses, **At** lines with **[ran]**,
**[compiled]** or **[read]**), except:

- IDs are `CFI-NNN`, never reused, and shims are tagged `// CFIRE-UPSTREAM: CFI-NNN`.
- Every entry is written against the cfire version Flint pins at the time, with a repro.
  The branch builds nothing on iOS before cfire 0.12.7 (DM-002), so gaps that 0.12.2 had
  and 0.12.7 answers are not recorded.

## Entries

### CFI-001 · missing · `confirmed`: no key the hardware holds and that asks for the owner on each use
- **Seen (milestone 6) [ran, `v0.12.7`, iOS 27 simulator; compiled for `ios`]:** the
  phone's signing key (DM-005, DM-012) is a P-256 key made in the Secure Enclave with an
  access control of `.privateKeyUsage | .userPresence`: the hardware signs and asks for
  Face ID, Touch ID or the passcode itself. `core:keychain` has `set`, `get` and
  `delete_password` (generic passwords) and `authenticate_biometric(reason,
  allow_passcode)` (a yes/no LocalAuthentication prompt); nothing makes a key, signs
  with it, or returns its public half, so a yes/no prompt before a software key (what
  DM-005 rejected) is all it offers.
- **Repro:** make a P-256 key bound to biometrics and sign with it from pure `.cf`: no
  call exists (`cfire inspect core:keychain`).
- **Workaround:** `src/adapters/signer/native/flint_signer.hpp` calls Security.framework
  (`SecKeyCreateRandomKey` with `kSecAttrTokenIDSecureEnclave` and a
  `SecAccessControl`, `SecItemCopyMatching` for the reference only,
  `SecKeyCreateSignature` with `kSecKeyAlgorithmECDSASignatureMessageX962SHA256`,
  `SecKeyCopyExternalRepresentation` for the public key), behind
  `src/adapters/signer/signer_ios.cf`, tagged `CFIRE-UPSTREAM: CFI-001`. The prompt's
  text goes through `kSecUseOperationPrompt`, deprecated for `LAContext.localizedReason`
  (an Objective-C object a C++ header cannot make without the runtime) but honoured.
- **At `v0.13.3` (the branch's move, 2026-11-29) [read]:** unchanged: nothing between
  `v0.12.7` and `v0.13.3` touches `core:keychain` or a key the hardware holds.
- **Ideal:** a `core:keychain` (or `core:crypto/secure_enclave`) key handle:
  `create_key(tag, { algorithm: "p256", secure_enclave: true, access: ["user_presence"] })`,
  `key.public_key() -> []byte` (X9.63), `key.sign(msg, reason) -> []byte!` with a typed
  error for a cancelled prompt, `delete_key(tag)`; a software fallback in the simulator,
  named as such.

### CFI-002 · bug · `confirmed`: `import cpp` on an iOS target finds no SDK header: the sysroot reaches clang in quotes
- **Seen (milestone 6) [ran, `v0.12.7`]:** `cfire build --target ios-sim` of the app, once
  `signer_ios.cf` imports a header that includes `<TargetConditionals.h>`, fails with
  `clang AST ingestion failed for flint_signer.hpp: … no such sysroot directory:
  '"/Applications/Xcode.app/…/iPhoneSimulator27.2.sdk"'` and `'TargetConditionals.h'
  file not found`. `src/buildsys.hpp:281-284` pushes the sysroot into `plan.cflags` as
  `"\"" + sysroot + "\""`, ready for a shell; `src/clang_bridge.hpp`'s
  `build_ast_cmd` then `shell_quote`s every flag, so clang gets the quotes as part of the
  path. The compile and link steps, which paste the flags unquoted into a shell command,
  are not affected. A header-free `ext:webui` app (milestone 5) never hit it.
- **Repro:** an `ios-sim` executable with `import cpp "x.hpp"`, where `x.hpp` includes
  `<TargetConditionals.h>` (or any SDK header). A `-isysroot<sdk>` from `PkgConfig` does
  not help: a nested `build.cf`'s `PkgConfig` does not reach the header's flags.
- **Workaround:** `scripts/mobile/cxx.sh`, set as `CFIRE_CXX` by `sim.sh` and `device.sh`,
  strips quotes that wrap a whole argument before calling `clang++`. Tagged
  `CFIRE-UPSTREAM: CFI-002`.
- **At `v0.13.3` (the branch's move, 2026-11-29) [ran]:** unchanged. `cfire build
  --target ios-sim` of the app without `cxx.sh` fails with `'TargetConditionals.h' file
  not found` from `flint_signer.hpp`; `cxx.sh` stays.
- **Ideal:** keep flags unquoted in the plan and quote them once where a shell command is
  built (as `clang_bridge` already does).

### CFI-003 · bug · `confirmed`: an `ios-sim` app signed with `--entitlements` does not launch
- **Seen (milestone 6) [ran, `v0.12.7`, iOS 27 simulator]:** the simulator's keychain
  answers `errSecMissingEntitlement` (-34018) to an app without a keychain group. Built
  with `--entitlements sim.entitlements` (`keychain-access-groups` only, or with
  `application-identifier` too), cfire signs them in (`codesign --force --sign -
  --entitlements …`) and `xcrun simctl launch` fails: `FBSOpenApplicationServiceErrorDomain
  code=3, Process failed to launch`. The same app without them launches. Xcode puts a
  simulator app's entitlements in the binary's `__TEXT,__entitlements` section at link
  time instead, and signs ad hoc without them; built that way the app launches and the
  keychain works.
- **Repro:** an `ios-sim` webui app with an `Entitlements` plist holding
  `keychain-access-groups`, installed and launched with `simctl`.
- **Workaround:** `scripts/mobile/cxx.sh` adds `-Wl,-sectcreate,__TEXT,__entitlements,<file>`
  to the link when `FLINT_MOBILE_ENTITLEMENTS` is set (sim.sh sets it to
  `src/drivers/mobile/sim.entitlements`); `sim.sh` checks the section is there. Tagged
  `CFIRE-UPSTREAM: CFI-003`.
- **At `v0.13.3` (the branch's move, 2026-11-29) [read]:** unchanged: nothing between
  `v0.12.7` and `v0.13.3` touches how an `ios-sim` bundle is signed or its entitlements.
- **Ideal:** for `ios-sim`, link `Entitlements` into `__TEXT,__entitlements` and sign ad
  hoc without them, as Xcode does; keep `codesign --entitlements` for `ios`.

### CFI-004 · bug · `confirmed`: `PkgConfig` gives an iOS target no flags at all
- **Seen (milestone 7) [ran, `v0.12.7`]:** the app's `build.cf` lists
  `PkgConfig: ["libsodium"]` and `PKG_CONFIG_LIBDIR` points at a folder whose
  `libsodium.pc` resolves (`pkg-config --cflags --libs libsodium` prints its `-I` and
  archive). `cfire build --target ios-sim` then fails reading `sodium.h` for
  `import cpp` (`clang AST ingestion failed for sodium.h: … 'sodium.h' file not found`);
  with the include added by hand it compiles and fails to link (`_sodium_init`,
  `_crypto_kx_client_session_keys`… undefined). `cfire build -v` shows no flag from
  pkg-config on the compile and link command, only `-isysroot`, `--target` and the
  frameworks. Milestone 6 had seen the header half of it (CFI-002's note) and reached its
  own header through `Includes` instead; a library needs the link too.
- **Repro:** an `ios-sim` executable whose `build.cf` has `PkgConfig: ["libsodium"]` and
  an `import cpp "sodium.h"` calling `sodium_init()`, with a working `libsodium.pc` on
  `PKG_CONFIG_PATH` or `PKG_CONFIG_LIBDIR`; the same project for the host target builds.
- **Workaround:** `scripts/mobile/cxx.sh` (already `CFIRE_CXX` for CFI-002) runs
  `pkg-config --cflags` for every call and `--libs` for the link when
  `FLINT_MOBILE_PKGS` is set; `sim.sh` and `device.sh` set it to `libsodium`, with
  `PKG_CONFIG_LIBDIR` at `src/adapters/pkgconfig/ios-sim` or `ios`. Tagged
  `CFIRE-UPSTREAM: CFI-004` in `cxx.sh` and both `libsodium.pc` files.
- **At `v0.13.3` (the branch's move, 2026-11-29) [read]:** unchanged: nothing between
  `v0.12.7` and `v0.13.3` touches `PkgConfig`'s flags for an iOS target.
- **Ideal:** resolve `PkgConfig` for `ios` and `ios-sim` as for the host, into the header
  reader, the compile and the link; per target, a `PkgConfigPath` (or the target name in
  the lookup) so a simulator build cannot pick up the iPhone's archive.

### CFI-005 · missing · `open`: `ext:webui` has no call to set the iOS status bar's style
- **Seen (milestone 8) [read, `v0.12.7`]:** root's screens draw a red hatch under the
  status bar, whose ink should be white there. `runtime/core/webui/bridge.hpp` holds a
  `StatusBarStyle` (`Auto`, `Light`, `Dark`, `Hidden`) in `AppState` and
  `platform_set_status_bar_style`, and `macos_ios.hpp`'s view controller answers
  `preferredStatusBarStyle` from it, but `ext:webui` exposes no `set_status_bar_style`
  (`cfire_stdlib_lookup ext:webui`; the backlog's CF-252 lists it as TODO). Not needed on
  iOS 27, whose status bar inks itself from the content under it; iOS 17–25 would need it.
- **Repro:** call `app.set_status_bar_style(...)` on an `ext:webui` app: no such method.
- **Workaround:** none (nothing needs it yet; roadmap: the status bar on iOS 17–25).
- **At `v0.13.3` (the branch's move, 2026-11-29) [read]:** unchanged: nothing between
  `v0.12.7` and `v0.13.3` touches `ext:webui`'s iOS status bar (one line in `macos_ios.hpp`, the reload's guard).
- **Ideal:** `fn (mut app: App) set_status_bar_style(style: StatusBarStyle)` as CF-252
  plans, callable from a bound handler so the page can ask for it per screen.

### CFI-006 · missing · `confirmed`: no ECDSA P-256 verification in the standard library
- **Seen (milestone 9) [ran, `v0.12.7`, iOS 27 simulator; compiled for `ios`]:** the app's
  fake relay checks a phone's approval signature as the desktop will (protocol §6 step 5:
  ECDSA P-256 with SHA-256 over the approval bytes, raw `r ‖ s`, low `s`, against a
  65-byte X9.63 public key). `core:crypto/sha256` has SHA-256 and random bytes;
  `cfire_stdlib_list` has no ECDSA, no P-256 and no public-key verification of any kind.
- **Repro:** verify protocol §5.3's signature (its test public key, `r`, `s`, the 248
  bytes) from pure `.cf`: no call exists.
- **Workaround:** `src/adapters/signer/native/flint_verifier.hpp` (`SecKeyCreateWithData`,
  `SecKeyVerifySignature` with `kSecKeyAlgorithmECDSASignatureMessageX962SHA256`) behind
  `src/adapters/signer/verifier_ios.cf`, tagged `CFIRE-UPSTREAM: CFI-006`; `r ‖ s` → DER in
  pure cfire (`signature.cf`). The desktop will need the same on macOS, Linux and Windows
  through OpenSSL (DM-005).
- **At `v0.13.3` (the branch's move, 2026-11-29) [read]:** unchanged: nothing between
  `v0.12.7` and `v0.13.3` touches ECDSA or P-256 in the standard library.
- **Ideal:** `core:crypto/ecdsa` (or `core:crypto/p256`): `verify_p256_sha256(public_key:
  []byte, message: []byte, sig: []byte, encoding: "raw" | "der") -> bool` on every target,
  and `normalize_low_s(sig) -> []byte`; signing stays the platform key store's (CFI-001).

### CFI-007 · bug · `confirmed`: `cfire run --ios-device` finds no iPhone paired over Wi-Fi until its tunnel is up
- **Seen (2026-11-27) [ran, `v0.12.7`, iOS 27 on an iPhone over Wi-Fi]:** the iPhone,
  paired and unlocked on the same network, is listed by `xcrun devicectl list devices` as
  `available (paired)`, its `connectionProperties.tunnelState` `disconnected` (transport
  `localNetwork`). cfire takes only a device whose tunnel is `connected`, so it stops with
  "no connected physical iOS devices found via `xcrun devicectl` (15 disconnected/paired
  device(s))". Any devicectl request to the device opens the tunnel; then cfire finds it.
- **Repro:** pair an iPhone over Wi-Fi, leave it a while (the tunnel closes), unlock it,
  `cfire run --ios-device --sign … --provisioning-profile …`: no device; `xcrun devicectl
  device info details --device <udid>`, then the same `cfire run`: it builds and launches.
- **Workaround:** `scripts/mobile/device.sh` asks the paired iPhone for its details first,
  then checks `tunnelState` is `connected` before it builds.
- **At `v0.13.3` (the branch's move, 2026-11-29) [read]:** unchanged: nothing between
  `v0.12.7` and `v0.13.3` touches `cfire run --ios-device`'s device lookup.
- **Ideal:** with no connected device, `--ios-device` takes a paired one (or the one
  `--device` names) and opens its tunnel itself, as Xcode does, failing only if that
  does not come up.

### CFI-008 · missing · `confirmed`: no TLS on iOS, so no `wss://` (nor `https://`) from the app
- **Seen (milestone 11) [ran, `v0.12.7`, iOS 27 simulator; compiled and signed for
  `ios`]:** cfire's TLS (`core/net/tls.hpp`) loads OpenSSL at run time with `dlopen`,
  from Homebrew's paths and then `libssl.3.dylib`/`libssl.dylib`. iOS has none of them,
  and an app may load no dylib outside its bundle. `websocket.connect("wss://…",
  verify_peer: false)` from the app fails at once with "OpenSSL library (libssl/libcrypto)
  not available on system". `ws://` from the same app connects to the Mac's loopback and
  holds. The device build links `_dlopen` and no OpenSSL, so it fails the same way. The
  relay is reached only as `wss://` behind the proxy (protocol §7.1), so the app cannot
  reach it through `core:net`. The same goes for `http.get("https://…")`.
- **Repro:** `scripts/mobile/sim.sh --check ws` (`src/drivers/mobile/check_ws.cf`): its
  `tls` probe against a local self-signed `wss://` echo server logs `ws tls connect:
  failed after …ms: OpenSSL library (libssl/libcrypto) not available on system`.
- **Workaround (milestone 14, DM-043):** `src/adapters/relaysocket/`, the `RelaySocket`
  port over `URLSessionWebSocketTask` in `native/flint_apple_ws.hpp`: the system's TLS
  and trust store, `Authorization` at the upgrade (CF-213), a refused upgrade's status from
  the task's response. Objective-C++ (cfire builds a program that imports `ext:webui` that
  way on iOS and macOS), a stub in plain C++. Checked by `sim.sh --check relay`: `wss://`
  to a loopback server whose CA is in the simulator's trust store carries a frame, an
  untrusted certificate fails as `-1200`, and the real server behind its proxy answers
  401. Network.framework was tried first (a spike): it sends the header, but any refused
  upgrade comes back as the same POSIX error 53 with no status.
- **At `v0.13.3` (the branch's move, 2026-11-29) [ran]:** unchanged: `sim.sh --check
  ws` logs the same `OpenSSL library (libssl/libcrypto) not available on system` for
  `wss://`, and `ws://` connects and holds.
- **Ideal:** on Apple targets, TLS through the system (Network.framework or
  `URLSession`'s, with the system trust store) in place of `dlopen`ing OpenSSL, or
  OpenSSL linked statically when a target asks for it, so `core:net`'s `https://` and
  `wss://` work on iOS as on the desktop.
- **At milestone 16 [ran, `v0.13.3`, iOS 27 simulator]:** the phone's own HTTP calls to
  the relay (the offer, `GET /v1/relay/device`) take the same way:
  `src/adapters/relayhttp/` over an `NSURLSession` data task
  (`native/flint_apple_http.hpp`), checked by `sim.sh --check pair`.

### CFI-009 · missing · `confirmed`: `core:keychain` cannot keep an item to this device only, nor list a service's items
- **Seen (milestone 16) [read, `v0.13.3`]:** the phone keeps each pairing (its box key
  `P`, the device token, the counters) in the Keychain, readable without Face ID but
  never leaving the phone (protocol §1: `ThisDeviceOnly`). `core:keychain.set` adds a
  generic password with `kSecClass`, `kSecAttrService`, `kSecAttrAccount` and
  `kSecValueData` only (`runtime/core/keychain.hpp`, `git show v0.13.3:runtime/core/keychain.hpp`,
  its `add_keys`): the system's default accessibility, `kSecAttrAccessibleWhenUnlocked`,
  which goes into an encrypted backup and comes back on another phone. There is no
  parameter for it, none for `kSecAttrSynchronizable`, and no call that lists the
  accounts of a service, so the app could not find its pairings without an index item
  of its own.
- **Repro:** read `runtime/core/keychain.hpp` at `v0.13.3`: `set`'s `add_keys` and
  `upd_keys` hold no `kSecAttrAccessible`; the module's functions are `set`, `get`,
  `delete_password`, `remove` and `authenticate_biometric` (`cfire_stdlib_lookup
  core:keychain`), none that lists.
- **Workaround:** `src/adapters/phonestore/` (`keychain_ios.cf`, the `PhonePairStore`
  port) over `native/flint_phone_store.hpp`: one generic password per pairing id under
  the service `engineer.samaniego.flint.mobile.pairing`,
  `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, not synchronizable, listed with
  `kSecMatchLimitAll`. Checked by `sim.sh --check pair` (two pairings kept and read back,
  a third dropped).
- **Ideal:** `keychain.set(service, account, secret, accessible: .after_first_unlock_this_device,
  synchronizable: false)` and `keychain.accounts(service) -> []str`.

### CFI-010 · missing · `confirmed`: an App Store build's Info.plist has a fixed version, no `DTCompiler` and no `UIRequiredDeviceCapabilities`
- **Seen (main's milestone 98) [ran, `v0.13.3`, Xcode 27.2, iPhoneOS SDK 27.2]:**
  `cfire build --target ios --sign … --provisioning-profile …` writes every `DT*` key App
  Store validation reads (`DTPlatformName`, `DTPlatformVersion`, `DTPlatformBuild`,
  `DTSDKName`, `DTSDKBuild`, `DTXcode`, `DTXcodeBuild`), `MinimumOSVersion`,
  `UIDeviceFamily`, an `Assets.car` with the 1024-pixel marketing icon and a
  `PrivacyInfo.xcprivacy`; `--ipa` packs it. Three things are missing for an upload:
  1. **The version and build number are fixed per checkout.** `build.cf`'s `Version` and
     `BuildNumber` take literals only and no flag sets them (`cfire build --help`), so
     every build is `1.0` (`1`) unless `build.cf` is edited; App Store Connect refuses a
     second upload with the same build number.
  2. **No `DTCompiler`**, which Xcode writes (`com.apple.compilers.llvm.clang.1_0`).
  3. **No `UIRequiredDeviceCapabilities`:** `InfoPlist` takes strings and booleans only
     (`src/build/manifest.hpp`, `info_plist_bool_keys`), so `["arm64"]` cannot be given.
- **Repro:** build the app as above, then `plutil -p build/mobile/FlintMobile.app/Info.plist`:
  `CFBundleShortVersionString` `1.0`, `CFBundleVersion` `1`, neither `DTCompiler` nor
  `UIRequiredDeviceCapabilities`. `git show v0.13.3:src/build/apple_bundle.hpp`,
  `generate_ios_info_plist` (`effective_build = plan.build_number.empty() ? "1" : …`) and
  `emit_plist_extras` (a `<string>` or a bool, nothing else).
- **Workaround:** `scripts/mobile/testflight.sh` sets the three with `plutil` after the
  build (the version from `scripts/version.sh`, the build number from its
  `--build-number`), signs the app again with the profile's entitlements and packs the
  `.ipa` itself. `xcrun altool --validate-app` accepts it.
- **Ideal:** `cfire build --version <x.y.z> --build-number <n>` (or an environment
  variable `build.cf` can read), `DTCompiler` written with the other `DT*` keys, and
  arrays and dictionaries in `InfoPlist`.

### CFI-011 · bug · `confirmed`: an iOS device build signs in the profile's wildcard keychain group, so the app reads the whole team's keychain
- **Seen (main's milestone 98) [ran, `v0.13.3`, iOS 27 on the owner's iPhone]:** the
  TestFlight app (`engineer.samaniego.flint.mobile`), installed beside the development
  app (`….mobile.dev`), listed the development app's pairings as its own. A development
  or App Store profile grants `keychain-access-groups` = `<team>.*`, and cfire, given
  `--provisioning-profile` and no `--entitlements`, signs the profile's entitlements in
  as they are; a keychain query with no access group then matches the items of every
  group that wildcard covers, so two apps of one team see each other's items. Xcode
  signs an app with `$(AppIdentifierPrefix)<bundle id>` only.
- **Repro:** `cfire build --target ios --sign … --provisioning-profile <a profile with
  <team>.*>`, then `codesign -d --entitlements - <app>`: `keychain-access-groups` is
  `<team>.*` and `com.apple.token`. Two such apps of one team, the same keychain
  service: each reads the other's items.
- **Workaround:** `scripts/mobile/testflight.sh` and `device.sh` take the profile's
  entitlements and narrow `keychain-access-groups` to the app's own
  `application-identifier` (testflight.sh signs again with them, device.sh passes them as
  `--entitlements`); testflight.sh refuses an app still signed with a wildcard.
- **Ideal:** cfire narrows a profile's wildcard keychain group to the app's own when it
  takes its entitlements, as Xcode does (and keeps an explicit `--entitlements` as given).
