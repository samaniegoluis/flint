# cfire — Upstream Requests from Flint

Everything Flint needed from [cfire](https://github.com/gsandoval/cfire) and did not find,
found broken, or had to write in native C++. It is written to be handed to the cfire author
as is.

## Conventions

- One entry per gap, with an ID of the form `CF-NNN`. IDs are never reused.
- Every native C++ workaround lives in `adapters/` and is tagged `// CFIRE-UPSTREAM: CF-NNN`.
  Run `grep -rn CFIRE-UPSTREAM` to list everything to rewrite once an entry lands.
- **Kind:** `missing` (no support), `bug` (wrong behaviour), `improvement` (works, could be
  better), `workaround` (we patched around it natively).
- **Status:**
  - `suspected`: found by reading the source, not yet hit in practice.
  - `confirmed`: hit while building Flint, with a repro. Open.
  - `resolved ✓`: fixed upstream, checked against Flint's repro, and Flint uses the fix
    (its workaround is gone) or needed nothing more.
  - `partly resolved`: part of the entry works; the **At** line says what is left.
  - `not adopted`: cfire answered with an API Flint cannot use; the **At** line says why
    and what it would need. Flint's own solution stays, so nothing is blocked.
  - `answered, untested`: cfire added it, but Flint has no use for it yet.
  - `declined upstream`: cfire chose not to do it (or the part that is left), and said why.
    A decision, not a bug: the **At** line quotes the reason. Flint's own solution stays.
  - `deferred upstream`: cfire accepted it and put it in its long-term backlog.
  - `open`: still reproduces.
- An entry answered by a cfire build carries an **At `<commit>`** line under its heading.
- From `43431f2` on, an **At** line says how it was checked: **[ran]** (a repro was run against
  that build), **[compiled]** (built or cross-compiled, not run) or **[read]** (the source was
  read, nothing was run).
- Each entry gives: what Flint needed, a minimal repro or source pointer, the workaround and
  where it lives, and what an ideal API would look like.

## Status at cfire `v0.15.5` (`e4f10f5`, 2026-12-23): milestone 113's move

Every repro in `tools/cfire-repros/` run on `v0.15.5` on macOS, Zorin and the Windows VM,
brought to `v0.15`'s spelling where it needed it (`str.join` in 154, 156 and 233, 228's
inline block). **Which backend matters now:** since `v0.15` cfire compiles a file with no
C++ in reach through its new Flat-C11 backend and everything else through the C++ one. All
four of Flint's binaries take the C++ backend, so `run.sh` judges with `--backend=cpp`
(`REPRO_BACKEND=c` for the other), and so do Flint's suites (D-217).

**Resolved, workaround gone:** 134, 196, 249. **Resolved, nothing to remove or the form
kept:** 197, 203, 210, 231, 236, 237, 257 (what the milestone waited for). **Partly:** 208
(fixed on macOS and Linux; on Windows a busy port still "listens", so the server's own
check stays), 209 (408 and 413 have words now, 413's the old "Payload Too Large"; 411, 412
and 428 go out as "OK"), 212 and 214 (fixed in the Flat-C11 backend, still open in the C++
one). **Still open:** 112, 113, 211, 215, 216, 229, 230 (Windows), 232-235, 238, 240, 243,
248, 250-256, 258; 220 is Linux's. 137's and 141's own faults stay fixed, but their repros
fail on something new: 137's on CF-261, 141's on a socket cfire leaks when it refuses an
address (macOS and the Flat-C11 backend).
**New:** CF-259 (a left-out struct field loses its type's defaults) and CF-262 (asking a
file in a field whether it is open closes it), both **silent** and only in the Flat-C11
backend; CF-260 (`--no-shard` with `core:net`), which ends the Windows shim; CF-261
(`Atomic.add` in a closure); CF-263 (stdout's line ends, Windows, Flat-C11); CF-264 (the
macOS app no longer built as Objective-C++, **silent**: Touch ID, the phone and the monitor
windows gone from a build that passes every suite) and CF-265 (static defines dropped from
sharded units); CF-266 (a page's refused call loses its message) and CF-268 (`base64.decode_str`
corrupts a pasted or dropped file, **silent**). CF-269 (Linux: a write to a closed
connection ends the process, **silent**: the vault server among them). CF-264 to 269 are
worked around, CF-267 being WebView2's declarations on Windows. CF-270 (Windows: a refused
upload's `413` is lost to a reset) is older than this move and has no workaround.

## Status at cfire `v0.14.1` (`0287323`, 2026-12-11): milestone 112's move

Every repro in `tools/cfire-repros/` rerun on `v0.14.1` (macOS first; Docker Linux and the
Windows VM at the whole set), after their `.len()` became `.length()` and CF-142's and
CF-146's repros took `v0.14`'s spelling (`collections.Map`, a loop over `headers`).
**Resolved:** 227 (no workaround to remove). **Fixed upstream, Flint unchanged:** 142 and
146's repro (Flint's libcurl shim stays for TLS and the connect deadline, ROADMAP).
**Still open:** 112, 113, 134, 196 (worse: CF-249), 197, 203, 208-212, 214, 216, 229,
231, 233-238, 240, 243; 220 is Linux's. **On the Windows VM** (2026-12-12): 230 still open; 228 passes (the shim's removal is a ROADMAP item); 203 and 231 pass there while macOS's backend still rejects them, and 215 is the other way round.
**New:** CF-248 (an empty `collections.Map` literal), CF-249 (another package's globals in
the typed HIR), CF-250 (a negation in an interpolation), CF-251 (methods the runtime has and
Sema's catalog does not). What the move took in Flint: `.len()` to `.length()` (2,243
sites by `cfire fix --only`), sizes and indices to `i64`, `map[K]V` to `collections.Map`,
and every `str` site that means bytes moved to `.bytes()` (`str` counts code points since
`v0.13.6`; D-211).

## Status at cfire `v0.13.3` (`5339f19`, 2026-11-29): milestone 88's native shims

What milestone 87 left for 88, each with a repro run first (`tools/cfire-repros/`).
**Resolved, workaround gone:** 158 (the update's rename), 187 (`os.chdir`). **Partly:** 099
(`fs.stat`, `create_new`, `fs.File` and the codes adopted in the local files, the drops,
the re-key, the activity file and the server's lock, D-166; folders with a mode, `chmod`,
a folder's fsync and a non-recursive remove still native), 024 (`os.stdin()` and
`os.stderr().is_tty()`; the capture, the prompts and the executable's folder still
native), 124 (`Crypto.wipe` takes `mut`, owner; `wipe_text` keeps its borrow). **Checked,
unchanged:** 136, 171, 175, 180, 190, 194. **New:** CF-229 (an optional `fs.File` field
does not compile), CF-230 (`fs.remove` stops at a read-only file on Windows), CF-231
(`File.is_open()` beside a user method `is_open` in another package). Still kept:
the Windows `--no-shard` shim (CF-228), CF-227.

## Status at cfire `v0.13.3` (`5339f19`, 2026-11-28): milestone 87's move and sweep

Every entry with a repro in `tools/cfire-repros/` rerun on `v0.13.3` (macOS, Docker Linux,
the Windows VM), and 19 language entries given a repro of their own for the sweep of every
`CFIRE-UPSTREAM` tag (milestone 87; the review in `../cfire-version-review/`).
**Resolved, workaround gone:** 147, 153, 154, 156, 157, 162, 164, 165, 172 (by recipe),
173, 174, 182, 191, 206, and the build entries 217-226 (219 by reading). **Partly:** 158
(the update path keeps its native calls for milestone 88), 207 (the link is fixed; Flint's
sharded build stops on CF-228, so the Windows shim stays). **Fixed upstream, Flint's
workaround waits for milestone 88:** 124 (Principle 4). **Still open:** 113, 134, 196, 197,
203, 227, and 112, 142, 208-212, 214, 216 as before. **New:** CF-228 (a Windows sharded unit
includes `<shlobj.h>` after cfire's macro cleanup undefined `NEAR`). What the move took in
Flint: one `pub` (`domain.GATE_BAD_MAX`), two dropped (CF-224), `scripts/package.sh`'s three
workarounds removed, and ~100 tags with their workarounds (`docs/build-log.md`, milestone 87).
Left for milestone 88 (ROADMAP): CF-024, CF-099, CF-124, the rest of CF-158, CF-187, and a
stdlib check of 136, 171, 175, 180, 190 and 194.

## Status at cfire `v0.13.1` (`17d0b33`, 2026-11-28): milestone 86's move

Every entry with a repro in `tools/cfire-repros/` rerun on `v0.13.1` (`run.sh`, macOS; Docker
Linux and the Windows VM below each entry when they differ). **Resolved:** CF-215 (one
object per unit for the whole workspace, in its `.cfire/obj`, so every suite and binary
shares `domain`'s objects). **Still open:** 098 and 137-141, 146 as before (fixed), 112, 142,
208-212, 214, 216, 217 (its repro now uses `struct Point {`: `pub` is cfire from `v0.13.0`),
218, 220, 221 (CF-218, CF-219 and CF-220's workarounds in `scripts/package.sh` re-checked: two
package runs in a row, the second compiled nothing in both formats); CF-219 by reading the source (`src/buildsys.hpp`, the prune still matches
`u_{id}_` as a prefix, now keeping 8). **New:** CF-222 (another package's names used bare
pass `pub` and count as unused), CF-223 (an `import cpp` called a duplicate unused import
that the package needs), CF-224 (`pub` required on a `main` type, then called redundant), CF-225 (`cfire fix` renames
a write-only variable's declaration and not its writes), CF-226 (every suite's test runner
is the same unit, `__test_main`, so with more than 8 suites a warm run compiles them again).
What the move took in Flint: `pub` on 1,095 declarations (`cfire fix --only
cfire/PRIVATE-SYMBOL`, read line by line), 1,573 bare globals and 2,428 bare calls of other
packages qualified (CF-222), and every unused-symbol warning answered (milestone 86 in
`docs/build-log.md`).

## Status at cfire `v0.12.7`: milestone 78's audit (threads, sockets, HTTP)

Every `confirmed` entry about threads, sockets, HTTP or WebSocket, rerun with a repro kept
in `tools/cfire-repros/<cf-nnn>/` (`tools/cfire-repros/run.sh`; in Docker
`FLINT_LINUX_STEPS=repros scripts/linux-check.sh`) on macOS, Docker Linux and the Windows
VM, the same result on all three. **Can user code start a thread?** Yes, scoped:
`async.scope` + `scope.spawn` run at once and join at the scope's end; no `spawn` outlives
its scope (CF-138).

| On `v0.12.7` [ran] | Entries |
|---|---|
| **Fixed**; the vault server moves onto `http.Server` (milestone 78) | 137, 140, 141 |
| Fixed, a diagnostic now; nothing to remove | 098 |
| In part | 138 (no unscoped `spawn`), 146 (headers still blocked by 142) |
| Still open | 142 |
| Declined upstream | 112 |
| **New**, found by the audit | 208 (a busy port listens on a virtual port), 209 ("408 Error"), 210 (the header cap is loose), 211 (refused requests are invisible), 212 (a closure the server keeps captures by reference) |

## Status at cfire `v0.12.7` (`ad846a3`, 2026-11-26): the move to `v0.12.7`

Flint moves from `v0.12.2` to `v0.12.7` (D-154), from the version review kept outside the
repo (`../cfire-version-review/`: `README.md`, `migration-guide.md`, `diff-audit.md`).
`v0.12.6` brought most fixes; `v0.12.7` (one commit, `core:json` only) fixed CF-204, the
JSON data loss that blocked `v0.12.6`. Every tagged entry was rechecked: its **At
`v0.12.7`** line says how. [ran] lines ran a repro on macOS (and Linux where it says so),
on both versions; the `tools/…` and `r…` repros named in them live in that review folder.
Headings change only when Flint drops the workaround (the cleanup by tag, after the move).

| On `v0.12.7` | Entries |
|---|---|
| **Fixed**; the workaround goes in the cleanup [ran] | 123, 153, 154, 157, 158, 162, 164 (Linux), 165, 167, 172 (now a diagnostic: `.ignore_error()`), 173, 174, 182, 187, 191; 161 [read] |
| Fixed, nothing tagged | 100, 128, 152, 159, 166, 193 [ran] |
| By recipe | 155 [ran] (`s.bytes()[a..b]`), 160 [read] |
| Fixed in part; the covered part goes, the rest keeps Flint's shim | 031, 156 (globals regressed: CF-196), 180 [ran]; 042, 045, 053, 077, 093, 125, 146, 168, 179 [read] |
| Unchanged; adopting cfire's answer is a redesign (ROADMAP §5) | 006, 007, 008, 024, 081, 099, 124, 136, 137 [read] |
| **Claimed resolved upstream, still fail** (to send, with the repro) | 113, 134 (narrower), 142 [ran] |
| Still open or to run | 119 [read]; 184 (with the sweep repro), 189 (Zorin), 181, 186, 188 (Windows VM) |
| Declined upstream | 005, 018, 026, 043, 073, 084, 092, 112, 114, 126, 171, 175, 178, 190 [read] |
| **Regressed** | 147, the `shared[T]` half (since `v0.12.3`) |
| **New**, found by the move | 195 (bare imported types), 196 (another package's global loses its type), 197 (a package named like a stdlib module), 198 (`cfire fix` puts `try` at the `(`), 199 (an interface method's result loses its package; seen once), 200 (non-empty map literal), 201 (`{cpp.f()}` interpolated), 202 (`return try g()` in `void!`), 203 (a method named like a stdlib method, one C++ file per `.cf` file), 205 (`json.Value` field), 206 (`[]bool` field with `core:json`), 207 (Windows: the sharded link command is over `cmd.exe`'s limit; `--no-shard` there) |
| **New and fixed** | 204 (JSON across packages, `{}`: fixed by `v0.12.7`, never shipped) |

**Most urgent:** CF-206 and CF-147's regression (both broke a test build; simple
workarounds), then CF-195's rule (it decides whether 2,214 qualified names are the
permanent form), CF-203 (a latent build break for every method named like a stdlib one).

## Status at cfire `v0.12.2` (`5be0987`, 2026-11-18): every tagged entry rechecked

Migration step 5's triage (`docs/cfire-migration.md`, "Step 5, the triage", with the
evidence per entry): the 56 entries that have a `CFIRE-UPSTREAM` tag in the code, each
with an **At `v0.12.2`** line. Statuses in the headings change only when Flint drops the
workaround (`resolved ✓`) or the entry is re-filed; the At line says which way it goes.

| On `v0.12.2` | Entries |
|---|---|
| **Fixed**; the workaround goes in step 5 [ran] | 086 and 087 [read], 091, 124, 129, 130, 131, 132, 133, 135, 139, 143 |
| Fixed in part; the covered part goes in step 5 | 024 [read], 136 [ran] |
| Fixed differently; adopting it is a redesign, the owner's call | 006, 026, 081, 137 [read]; 099 [ran] |
| In part; what is left keeps Flint's shim | 031 [ran], 045, 053, 077, 125, 146 [read]; 113 [ran], open in a new form |
| Fixed upstream, Windows only (kept until Windows moves) | 127 [read] |
| **Still open** | 005, 007, 008, 018, 042, 043, 073, 084, 092, 093, 112, 114, 126 [read]; 119, 123, 128, 134, 147, 153, 154, 155, 156, 157, 158, 160, 161, 162 [ran]; 164, 165 (found on `v0.12.2`) |
| **New** | 166 (`build.cf` drops an unknown `PkgConfig` name and any computed value, silently); 167 (a crashed test leaves no core and no backtrace) |

**Step 5 closed (2026-11-18):** every **Fixed** entry is `resolved ✓` but CF-124 (a redesign, ROADMAP §5); of the fixed in part, CF-136 is used where it covers and CF-024 had nothing to take. The redesigns (006, 026, 081, 099, 124, 137) are ROADMAP §5 items.

**Most urgent, unchanged:** CF-157 (data lost, no error), then CF-156, CF-158/164 (one
lookup by last name, now breaking Linux builds) and CF-153.

## Status at cfire `v0.12.0` (`7b68799`, 2026-11-18): the move, in progress

Flint is moving onto `v0.12.0` (`docs/cfire-migration.md`, branch `cfire-0.12`). This
section is the one to hand over: **new** entries found on 0.12 apart from the **old** ones
rechecked on it. An old entry is rechecked when the move reaches it (step 5 walks every
`CFIRE-UPSTREAM` tag); until then it keeps its status.

From step 3 on, Flint runs the published `v0.12.1` (`71adeb7`): against `v0.12.0` only CI,
one test, docs and the version change, so every entry seen on `v0.12.0` stands for it.
From step 4 on, `v0.12.2` (`5be0987`): against `v0.12.1` only two cfire CI tests and the
version change, the prelude only in its version line, so the same holds.

| Status | Entries |
|---|---|
| **New on 0.12** [ran] | 151 (`cfire fix` turns `str.replace` into a first-match `.replace`), 152 (`DANGLING-RETURN` on an owned copy), 153 (two `for i, x` loops in one block), 154 (`join` on a `[]str` parameter), 155 (no byte-wise cut of a `str`), 156 (types inferred from a parameter's field lost in an imported package), **157 (`json.stringify` of a `[]T` parameter gives `{}`: silent data loss)**, 158 (a stdlib call coerced like a C function of the same last name), 159 (a literal brace is `{{` or `\{` depending on whether the string interpolates), 160 (no `.cf` type for a copyable C handle), 161 (`str` is a view in `cpp` blocks; `c_str` copies a secret unwiped), 162 (`try f[T](…)` keeps the type `T`), 163 (`cfire test` at `-O0` by default, undocumented: the suites ten times slower on CPU-bound tests), **164 (on Linux, `json.parse` does not compile next to libstdc++'s `<chrono>`: CF-158's lookup; Flint does not build on Linux)**, 165 (`sync.MutexGuard` has no `.value`, as the GUIDE says; `with_lock` returns an unresolved `R`) |
| Old, partly resolved on 0.12 [ran] | 031 (`@pkg` retired; `build.cf` `PkgConfig` per executable works; still no per-OS fields), 147 (field access through `shared[T]` works, except on a local copy: CF-156) |
| Old, fixed on 0.12 [ran] | 150 (a variable named like a module); its workaround goes in step 5 |
| Old, not rechecked yet | everything else |

**Most urgent:** CF-157 (no error, data lost), then CF-156 and CF-153 (common code that
does not compile) and CF-151 (`cfire fix` changes behaviour silently).

## Status at cfire `d182f32` (2026-11-10): checked, not adopted

cfire `d182f32` is seven commits on `c5b1d4b`: the checker split into modules over an
interned type lattice, one diagnostics pipeline for the CLI, LSP and MCP, `match` guards and
or-patterns, generic structs, `sync.Mutex[T]`, `async.Task[T]`, and the WebView2 host and toolchain
work for Windows. It still reports `0.10.0`. Its commits cite "CF-115..CF-133", which are cfire's own
backlog items, not Flint's entries of those numbers (CF-108).

**Flint does not build on it and stays on `c5b1d4b` (D-060).** Checked [ran] on a copy of
Flint at `5156a86`, with `d182f32` built from source in a scratch folder:

- Two syntax changes are now errors and are mechanical: `_ := expr` → `_ = expr`
  (`cfire/DEPRECATED-DISCARD`, about 205 places) and `cpp::Name` → `cpp.Name`
  (`cfire/DEPRECATED-SEPARATOR`, 26). Until the first is done, the parser fails on
  `_ := try f(mut x)` and cascades into about 10,000 false `UNDECLARED-IDENT` errors
  (CF-118).
- With both done, checking the two entry points still gives about 50 errors, all from cfire:
  CF-115 (48), CF-116 (7) and CF-106 (6 in the CLI).
- `cfire fix` would delete about 600 real `try`s and add imports Flint keeps out (CF-117).
  Flint still does not run it.

| Status | Entries |
|---|---|
| Fixed upstream, rechecked [ran]; Flint moves when it can build | 088 (`==` on an enum), 101 (`{x:.1f}`) |
| Unchanged, rechecked [ran] | 091, 094, 104, 110 |
| Unchanged [read] | 109 (`make install` and `install.sh` still write `runtime/VERSION`) |
| Changed, still failing [ran] | 105 (generic structs parse; codegen fails in clang) |
| Worse [ran] | 106 (now an error in `cfire check` of a package, exit 1) |
| **New** | CF-115..CF-118, below |

**Most urgent:** CF-115 and CF-116 block the build; CF-106 and CF-117 make `cfire fix`
destructive on Flint.

## Status at cfire `c5b1d4b` (2026-11-09)

cfire `c5b1d4b` (0.10.0) is six commits on `43431f2`: a stricter checker, a new I/O layer
(`fs.File` over a descriptor, `_bytes`/`_text` pairs, RAII stdio), `json`, `net`, `keychain`
and `audio` moved from `ext:` to `core:`, Winsock2 for Windows, and `ext:ai` agents. It
answers none of Flint's open entries; its commits cite "CF-086..CF-089", which are cfire's
own backlog items and not Flint's entries of those numbers (CF-108). Flint moved to it in
milestone 19b (D-060). Every open entry it could touch has an **At `c5b1d4b`** line.

**What the move took:** `ext:json` → `core:json` (one line per file); about 380 places where
a fallible result was stored, inspected with `has_value()` or passed as an argument, now an
error (`cfire/UNHANDLED-RESULT`), rewritten with `or err { … }`, `or { … }`, `try` or `defer`;
the vault header read with `read_exact` (CF-107). No workaround could be dropped.

| Status | Entries |
|---|---|
| Unchanged, rechecked [ran] | 088, 091, 094, 098, 100, 101, 104, 105 |
| Unchanged [read] | 086, 087, 089, 090, 092, 093, 095, 096, 097, 099, 102, 103 |
| Changed upstream, not used by Flint | 010 (Winsock2) |
| **New** | CF-106..CF-110, below |

**Most urgent of the new ones:**

- **CF-109:** on macOS the installer's `runtime/VERSION` shadows the standard `<version>`
  header and every build fails until the file is removed.
- **CF-107:** `File.read_bytes(n)` changed meaning with no diagnostic; code that read a
  header with it now fails at run time.
- **CF-106:** `cfire check` reports a false `REDUNDANT-TRY` on every call through a generic
  interface parameter (137 in Flint), and `cfire fix` would delete those `try`s.

## Status at cfire `43431f2` (2026-11-07)

cfire `43431f2` answers CF-001..CF-085, on top of `5c805e5` (a refactor that splits the
compiler, the LSP and the runtime into smaller headers). Its triage is in cfire's
`docs/planning/backlog.md`: each entry is done, deferred, or declined with a reason.
Flint moved to it in milestone 11c (D-044) and checked every answered entry: by running its
repro against the installed build where it could (**[ran]**), by building or
cross-compiling (**[compiled]**), or by reading the source (**[read]**). Every entry it
touched has an **At `43431f2`** line saying which.

Flint built and passed its suites on `43431f2` before any change. The workarounds it no
longer needs are gone (CF-057, 060, 063, 064, 066, 067, 078).

| Status | Entries |
|---|---|
| `resolved ✓` (newly) | 011, 057, 058, 059, 060, 062, 063, 064, 066, 067, 068, 069, 070 [read], 071, 075 [read], 076, 078, 080, 083 |
| `partly resolved` | 010, 017, 034, 042, 072, 074, 077, 082, 085: what is left is on each **At** line |
| `declined upstream` | 003, 005, 018, 026, 031, 043, 051, 054, 065, 073, 079, 084: cfire's decision, not a bug. Flint's own solution stays |
| `deferred upstream` | 001 (a real WebView2), 081 (Unix sockets); 010's networking and sysroot items |
| `not adopted` | 006, 007, 008, 053: cfire's modules now fail closed, but Flint's adapters do more |
| `answered, untested` | 004, 029, 045, 046, 050 |
| **New** | CF-086..CF-091, below; CF-092, CF-093 (milestone 12) |

**Most urgent of the new ones:**

- **CF-089:** the test runner's descriptor-leak check is now off for every package that has
  an `import cpp`, so a real leak there passes. That is every package where a C library
  opens files and sockets.
- **CF-090:** `sodium.argon2id`'s default memory cost is 4 MiB, while the reference says
  64 MiB: 16 times weaker than documented, and silent.
- **CF-087:** the new simdjson check refuses Debian's simdjson 3.12, which builds, so
  `cfire build` fails on Debian trixie with clang 19 until simdjson 4 is installed by hand.
- **CF-086:** `make install` fails on every machine.

## Status at cfire `2d8613d` (2026-11-06)

cfire `2d8613d` answered Flint's follow-up review of `466751b` (CF-027 and the review's
E1–E7). It changes the compiler, the LSP, the MCP server and the docs; the runtime headers
are byte-identical to `466751b`, so every runtime entry (and the Windows findings below)
stands as it was. Flint moved to it the same day (D-037) and re-ran its repros:

| Entry or item | At `2d8613d` |
|---|---|
| CF-027 | `resolved ✓`. The real trigger (`or err { return error(…) }` in a closure) failed at `466751b`; it builds now |
| CF-056 | `resolved ✓`, now including the message for a local named `out` |
| E1 (MCP `cfire_check` passed code clang rejects) | the MCP check now runs the C++ step (read in the diff, not re-run) |
| E2 (`cfire run` hid the exit code) | `os.exit(3)` → `cfire run` exits 3 |
| E4, E5, E6 (docs: `Channel.close` receiver, `core:build`, `exit`) | documented. The `core:build` page names `build.Link`, `build.PkgConfig`, `build.os()` and `AppName`; the build system did not change in this commit, so Flint has not relied on them |
| E7 (LSP for Claude Code) | not working: see **CF-074** |

Everything else in the table below is unchanged.

## Status at cfire `466751b` (2026-11-06)

cfire `466751b` answered CF-001..CF-053. Flint moved to it in milestone 09 and checked
every entry against its repro:

| Status | Entries |
|---|---|
| `resolved ✓` | 002, 009, 012–016, 019–025, 027, 028, 030, 032, 033, 035–041, 044, 047–049, 052, 055, 056, 061 |
| `partly resolved` | 011, 017, 018, 026, 031, 034, 042, 043, 051 |
| `not adopted` | 003, 005, 006, 007, 008, 045, 053 |
| `answered, untested` | 004, 029, 046, 050 |
| `open` | 001 and 010 (Windows, checked by cross-compiling: see the entries), 054, 057, 058, 059, 060 (not in that batch), and the new CF-062..CF-073 |

**Most urgent of the new ones:** CF-069 (`sqlite.open_encrypted` writes plaintext),
CF-070 (`ext:crypto/sodium` silently swaps algorithms) and CF-071 (`ext:keychain` on
Linux). Flint does not use these modules, but anyone who does is exposed.

## Windows at `466751b` (checked 2026-11-06)

cfire `466751b` announces Windows support (a Win32 runtime, a WebView2 backend for
`ext:webui`, Credential Manager for `ext:keychain`). Flint checked it the day it moved to
that build. **Short answer: it is not usable yet.** A hello world does not compile for
Windows, and the "WebView2" backend opens an empty Win32 window with no WebView2 in it.
Most of the Win32 code that exists is close, and the defects are small and listed with
file and line below, so this is a punch list, not a redesign.

**Still true at `2d8613d`** (the next cfire commit, 2026-11-06): it changes nothing under
`runtime/`, and the hello world below fails with the same three errors against it. File
and line references below hold for both commits.

**At `43431f2`** (2026-11-07), with the same llvm-mingw image: a hello world compiles and
links, `core/cli.hpp` compiles, and a `webui.App` links with cfire's Windows flags
(CF-001.f). `core/net.hpp` still fails, and the window still holds no WebView2: cfire
deferred the COM integration, Winsock and the sysroot. File and line references below are
from `466751b`; `5c805e5` split several of those files.

Details live in two entries, each with lettered sub-items so they can be fixed and
ticked off one by one:

- **CF-001** · `ext:webui` on Windows: items CF-001.a–j.
- **CF-010** · the core runtime and the toolchain on Windows: items CF-010.a–m.

### How it was checked

No Windows machine was involved. Everything was cross-compiled on macOS (arm64) inside
Docker with **llvm-mingw** (image `mstorsjo/llvm-mingw:latest`, clang 23.1.5, target
`x86_64-w64-mingw32`, libc++ and the mingw-w64 Windows headers), against the runtime
headers installed by cfire `0.9.5 (466751b)` in `~/.cfire/runtime`. Nothing was run: there
is no Wine in that setup. Every finding is tagged with how it was established:

- **[compiled]**: reproduced with the compiler or linker. Exact error text is quoted.
- **[read]**: found by reading the source against the Win32 documentation. Not executed.
  The behaviour described is what the documented API does, but no binary showed it.

To reproduce (the repro of each item says what goes into `t.cpp`):

```sh
docker run --rm -v "$PWD":/w -v ~/.cfire/runtime:/rt:ro mstorsjo/llvm-mingw:latest \
  sh -c 'cd /w && x86_64-w64-mingw32-clang++ -std=c++23 -I/rt t.cpp -o t.exe -mwindows -lole32 -ladvapi32'
```

`cfire emit-cpp file.cf > t.cpp` turns any `.cf` file into that input. MSVC was not tried.
The two compile errors in CF-010.a and CF-010.b are not specific to mingw: both come from
`<windows.h>` and the standard library, so MSVC hits them too.

### Results

| Check | Result |
|---|---|
| Hello world (`fn main() { println("hello") }`) | **Fails**: 3 errors in `cfire_prelude.hpp` (CF-010.a, CF-010.b) |
| Hello world with those 3 lines patched locally | Compiles and links to a 387 KB `.exe` |
| `#include` each of `core/encoding`, `fs`, `json`, `os`, `str`, `time`, `crypto`, `keychain`, `ssh`, `sqlite`, `webui` (patched prelude, `-fsyntax-only`) | Pass |
| `#include "core/cli.hpp"` | **Fails**: `'termios.h' file not found` (CF-010.c) |
| `#include "core/net.hpp"` | **Fails**: `'arpa/inet.h' file not found`, from `core/net/tcp.hpp` (CF-010.c) |
| A `webui.App` that calls `app.run()`, linked with the flags cfire uses for Windows | **Fails to link**: `undefined symbol: __declspec(dllimport) DwmSetWindowAttribute` (CF-001.f) |
| Same, adding `-ldwmapi` | Links (305 KB `.exe`); the window would hold no web content (CF-001.a) |
| `cfire build --target x86_64-w64-mingw32` on macOS | **Fails**: clang is fed the host's headers (CF-010.k) |
| Flint's generated CLI and GUI translation units | Stop at the same prelude errors, then at Flint's own native headers, which have no Windows side yet (Flint's work, not cfire's) |

### Suggested order

1. **CF-010.a, CF-010.b**: three lines in the prelude. Until they land, nothing compiles.
2. **CF-001.a–f**: a real WebView2 in the window. The JS side of the bridge already
   handles `window.chrome.webview` (`bridge.hpp:168`), so the work is the native side.
   The Linux backend is the closest model: it fits in one function of ~80 lines.
   CF-001.g (the offscreen runner) goes with it, so the backend can be tested.
3. **CF-010.d–i, CF-010.l**: process, pipe, console and signal primitives that compile
   but misbehave. CF-010.d is a security issue (argument injection).
4. **CF-010.c**: Winsock, for `core:net` and `core:cli`.
5. The rest: CF-001.h–j, CF-010.j, CF-010.k, CF-010.m. Until then, `cfire doc --llm`
   should not list WebView2 and Credential Manager as supported (it does today, under
   `ext:webui` and `ext:keychain`), because agents and users read it as a promise.

### Done when

- A hello world built from `cfire build` on Windows (or with a documented cross target)
  runs and prints.
- `cfire new demo --webui && cd demo && cfire run` on Windows shows the template's page,
  a `bind`-ed call returns a value, and an `emit` reaches the page.
- `cfire test` on a webui project runs the offscreen runner on Windows and passes for a
  correct page (CF-001.g).
- A CI job builds and runs those two on `windows-latest` (GitHub Actions has both MSVC
  and the WebView2 runtime preinstalled). Without one, Windows will regress silently,
  since no maintainer machine runs it.

The first entries below came from reading cfire at commit `feat(webui): add ext:webui …`
(2026-11-04). They are `suspected` until milestone 01 confirms or discards them.

---

### CF-001 · missing · `deferred upstream`: Windows backend for `ext:webui` (WebView2)
- **At `43431f2`:** [compiled] CF-001.f is fixed: cfire's Windows link flags now carry `-ldwmapi`, and a `webui.App` that calls `run()` links (746 KB `.exe`, llvm-mingw). CF-001.j: the Win32 clipboard owner is fixed in the source [read]. The rest (a–e: a real `ICoreWebView2` with its bridge; g: the offscreen runner; h, i: icons and menus) is **deferred by cfire** ("Full Windows `ICoreWebView2` COM Integration", P3). The window still holds no web content: without `<WebView2.h>` at compile time it prints that the SDK is missing.
- **At `466751b`:** a Win32 window, but **no WebView2 in it** (see "Windows at `466751b`"
  above for how this was checked). Paths are under `~/.cfire/runtime/core/`.
- **Needed:** Flint (and Tether before it) targets Windows.
- **Workaround:** none. Windows is out of Flint's current spec (D-007).

**What a backend has to do.** `webui/bridge.hpp` is platform-neutral, and every backend
plugs into it the same way. The Linux one (`webui/linux_gtk.hpp`, `run_linux_webkitgtk()`,
lines 63–143) is the shortest complete example. The steps and their WebView2 equivalents:

| Step | Linux (`linux_gtk.hpp`) | WebView2 equivalent | Windows at `466751b` |
|---|---|---|---|
| Create the web view in the window | `webkit_web_view_new_with_user_content_manager` (97) | `CreateCoreWebView2EnvironmentWithOptions` → `CreateCoreWebView2Controller(hwnd)` → `get_CoreWebView2` | missing |
| Serve `app://localhost/*` from `AppState::resolve_asset()` (`bridge.hpp:384`) | `register_uri_scheme("app", linux_scheme_cb)` (82, handler at 9) | `AddWebResourceRequestedFilter` + `add_WebResourceRequested` → `CreateWebResourceResponse` with an `IStream` (`SHCreateMemStream`). Or `SetVirtualHostNameToFolderMapping` for `serve_dirs`, though that skips embedded assets | missing |
| Inject `kPreloadBridgeJs` (`bridge.hpp`) at document start | `webkit_user_script_new(…INJECT_AT_DOCUMENT_START)` (85) | `AddScriptToExecuteOnDocumentCreated` | missing |
| Page → native messages into `AppState::handle_ipc_message()` (`bridge.hpp:431`) | `script-message-received::external` (94–95) | `add_WebMessageReceived` → `TryGetWebMessageAsString`. The JS side already posts through `window.chrome.webview.postMessage` (`bridge.hpp:168–169`) | missing |
| Native → page: set `platform_eval` | `g_idle_add` + `evaluate_javascript` (103) | `ExecuteScript`, marshalled to the UI thread (CF-001.c) | missing (only reset to `nullptr` at 280) |
| Load the start page | `load_uri("app://localhost/index.html")` (129) | `Navigate(L"app://localhost/index.html")` | missing |
| Resize the view with the window | GTK container | `ICoreWebView2Controller::put_Bounds` on `WM_SIZE` | `WM_SIZE` calls `ctx->on_resize`, which is never set (185) |
| Clean up | `platform_*` reset (134–140) | same, plus `Close()` the controller | partial |

**Items**

- **CF-001.a · [read] No WebView2 is created.** `webui/windows_webview2.hpp`,
  `run_win32_webview2()` (169–289) registers a window class, creates an `HWND` and runs a
  message loop. Lines 162–167 include `<WebView2.h>` when it exists and define
  `CFIRE_HAS_WEBVIEW2_HEADER`, but nothing reads that macro and nothing calls a WebView2
  API anywhere in the runtime (`grep -rn "ICoreWebView2\|CreateCoreWebView2" runtime/`
  finds nothing). Every row marked "missing" above follows from this. Effect: an app
  opens a dark empty window (`hbrBackground`, 181); `app.bind`, `app.on`, `app.emit`,
  `set_state` and `eval_js` reach nothing; `serve_dir`/embedded assets are never read.
- **CF-001.b · [read] The rest of the `platform_*` hooks.** `bridge.hpp:362–371` has 10
  hooks. Windows sets 6 (`set_title`, `set_size`, `minimize`, `maximize`, `drag`, `quit`,
  lines 226–246) and not `eval`, `fullscreen`, `center` or `screenshot`. `app.fullscreen()`
  and `app.center()` are silent no-ops. Screenshots exist on macOS only, so that one
  matches Linux; `ICoreWebView2::CapturePreview` would give it to Windows.
- **CF-001.c · [read] Threading for `platform_eval`.** `AppState::eval_js()`
  (`bridge.hpp:419`) is called from any thread (Flint emits from a reader thread for
  every terminal chunk). WebView2 objects are single-threaded apartment objects: calling
  `ExecuteScript` off the UI thread fails with `RPC_E_WRONG_THREAD`. The Windows
  `platform_eval` must queue the script and `PostMessageW` the window (a private
  `WM_APP + n`), then run it in `wndproc`; the Linux backend does the same with
  `g_idle_add` (103–106). The same goes for `platform_set_title`/`set_size`/… if they can
  be called from another thread: today they call Win32 directly, which works for
  `SetWindowTextW` across threads but blocks on the UI thread's message loop.
- **CF-001.d · [read] Creation is asynchronous.** Environment and controller creation
  complete in COM callbacks on the UI thread, while the message loop is already running.
  Scripts, `Navigate` and `eval_js` calls that arrive before the controller exists have
  to be queued and flushed in the controller-created callback. Without the runtime
  installed, `CreateCoreWebView2EnvironmentWithOptions` returns
  `HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND)`: `app.run()` should report that (the
  Evergreen runtime ships with Windows 11 and current Windows 10, but not with Server or
  older LTSC builds) instead of showing an empty window.
- **CF-001.e · [read] `app://` needs registering.** WebView2 only lets a page use a
  custom scheme as a secure origin (needed for `fetch`, `crypto.subtle`, clipboard) when it
  is registered up front with `ICoreWebView2CustomSchemeRegistration` in the environment
  options (`ICoreWebView2EnvironmentOptions4::SetCustomSchemeRegistrations`), with
  `TreatAsSecure` and an allowed origin list. The alternative most WebView2 hosts use is
  `https://app.localhost/` (or `http://…`) served through `WebResourceRequested`; then
  `bridge.hpp`'s URL handling and any test that checks `app://localhost` need to accept it.
- **CF-001.f · [compiled] It does not link with cfire's Windows flags.** cfire's binary
  carries `-mwindows -lole32 -ladvapi32` for Windows GUI builds. `DwmSetWindowAttribute`
  (`windows_webview2.hpp:212`, dark title bar) lives in `dwmapi`:
  `ld.lld: error: undefined symbol: __declspec(dllimport) DwmSetWindowAttribute`. Adding
  `-ldwmapi` links. Once the WebView2 calls exist they also need `WebView2Loader`
  (`WebView2LoaderStatic.lib` for MSVC, or ship `WebView2Loader.dll`) plus the
  `WebView2.h` header from the `Microsoft.Web.WebView2` NuGet package, which is not in
  the Windows SDK or in mingw-w64. Today's `__has_include(<WebView2.h>)` guard means a
  machine without the header builds an app without a web view and says nothing: it
  should be a build error.
- **CF-001.g · [read] The offscreen test runner always reports failure.**
  `webui.hpp:765–767`: `run_webview_test()` calls `run_win32_webview2(state_, true, …)`
  and returns `state_->quit_requested`. That flag is only set when the window closes, and
  the offscreen loop (`windows_webview2.hpp:256–270`) exits on the timeout without
  setting it, so a correct page returns `false`. macOS and Linux return whether the page
  loaded and the bridge answered; Windows should do the same (`NavigationCompleted` with
  `IsSuccess`, then one round trip through the bridge). Note also that the window is
  created at `(-2000, -2000)` but never shown (249–252): WebView2 does not paint, and may
  not finish navigation, in a window that was never shown; `ShowWindow(SW_SHOWNOACTIVATE)`
  off-screen is the usual trick.
- **CF-001.h · [read] Icons.** `set_icon` is documented as taking `.png`, `.icns` or
  `.ico` (`cfire doc --llm`, `ext:webui`). Windows loads it with
  `LoadImageW(…, IMAGE_ICON, …, LR_LOADFROMFILE)` (217), which only reads `.ico`; a
  `.png` gives no icon and no error. The `.exe`'s own icon (Explorer, taskbar pin) needs
  an `.ico` in a resource script compiled with `windres`/`rc.exe`; nothing in cfire's
  binary mentions either, so `build.Executable({ Icon: … })` (used for the macOS
  `.icns`) has no Windows counterpart. The `HICON` from `LoadImageW` is also never
  destroyed, and the background brush from `CreateSolidBrush` (181) leaks per `run()`.
- **CF-001.i · [read] Menus and keyboard.** `add_menu_item` builds the menu bar on macOS
  only (`custom_menus` is read in `macos_ios.hpp:423` and nowhere else). On Windows, as on
  Linux, the menu items and their shortcuts are ignored. WebView2 also needs
  `AcceleratorKeyPressed` handled if the host wants to see Ctrl/Alt shortcuts before the
  page does.
- **CF-001.j · [read] Clipboard writes likely always fail.** `windows_webview2.hpp:27–64`,
  `win32_clipboard_set()` calls `OpenClipboard(nullptr)` then `EmptyClipboard()` (28–29).
  The Win32 documentation for `EmptyClipboard`: if the clipboard was opened with a `NULL`
  window, it sets the clipboard owner to `NULL`, "this causes `SetClipboardData` to fail".
  So `app.clipboard_set` and `clipboard_set_secret` most likely put nothing on the
  clipboard. Fix: open it with the app's `HWND` (or a message-only window when there is
  none). When `SetClipboardData` fails the `HGLOBAL` stays the caller's and leaks (38,
  49, 58: the result is not checked). The concealed formats themselves are the right
  ones (`ExcludeClipboardContentFromMonitorProcessing`, `CanIncludeInClipboardHistory` =
  0). `win32_monospace_fonts()` (95–105) looks right; it lists GDI families, which
  include `@`-prefixed vertical variants that it already skips.

- **Repro (CF-001.a, CF-001.f):** `t.cpp` = `#include "cfire_prelude.hpp"`,
  `#include "core/webui.hpp"`, `int main(){ cfire::webui::App app; app.run(); }`. Build
  with the command above (after the CF-010.a/b prelude fix): link error. Add `-ldwmapi`:
  it links, and the source shows the window it creates holds no web view.
- **Ideal:** a WebView2 backend that satisfies the table above with the same
  `webui.App` API, failing the build when the WebView2 SDK is missing and failing
  `app.run()` with a clear error when the runtime is.

### CF-002 · bug · `resolved ✓`: `App.emit()` retains every payload forever
- **At `466751b`:** history is a ring buffer (256 entries per event, `app.set_max_history`). Flint's periodic trim and its private-member access are deleted.
- **Needed:** a terminal emits thousands of events per minute for hours.
- **Source:** `runtime/core/webui.hpp`, `emit()` (~line 817). Every payload is pushed into
  `state_->emitted_history[event]` with no bound, and `set_state()` does the same. This is
  useful for `emitted_events_count` in tests, but it is unbounded memory growth in a running
  app.
- **Confirmed (M01):** at `3963814`, `emit()` pushes every payload into
  `emitted_history`, and `eval_js()` pushes every script into `eval_history`. Neither is
  bounded. The spike streams a terminal through `emit`, so a long session grows both
  forever.
- **Workaround (M04):** the GUI clears both histories once every 512 terminal events
  (`trim_webui_history` in `src/adapters/uievents/webui_sink.cf`). `App` keeps its
  state private and has no API for it, so `native/flint_gui.hpp` reaches the member
  through the explicit-instantiation access rule. Tests that count events still work
  because they emit fewer than 512.
- **Ideal:** record history only in test mode, or keep a bounded ring buffer.

### CF-003 · improvement · `declined upstream`: high-throughput / binary event channel
- **At `43431f2`:** **cfire's decision:** `app.emit` and `app.emit_bytes` are enough; a streaming channel inside `ext:webui` is out of scope. Flint's events stay as they are.
- **At `466751b`:** `app.emit_bytes` base64-encodes the bytes and runs one `eval_js` per event, which is what Flint already does through `emit`. No throughput gain, so Flint keeps `emit`. Still wanted: a real binary path (custom scheme, `postMessage` with an `ArrayBuffer`, or a local socket) and batching.
- **Needed:** terminal output is raw bytes at high rates.
- **Source:** `emit()` JSON-stringifies the payload and calls `eval_js(...)` once per event.
  Bytes must be base64 or escaped strings, and each event is a separate JS evaluation.
- **Confirmed (M01):** the PTY spike (`spike/pty-webui`) has to base64-encode each chunk
  (`src/adapters/uievents/webui_sink.cf`), because PTY output is not guaranteed to be
  valid UTF-8 inside a JSON string. Each chunk is one `evaluateJavaScript` call.
  Throughput has not been measured yet.
- **Ideal:** a binary streaming channel to the page (custom scheme, `postMessage` with
  `ArrayBuffer`, or a local websocket), plus optional batching.

### CF-004 · missing · `answered, wrong`: OS file drag & drop into the webview
- **At `466751b`:** `files:dropped` event added. Flint has no drop target yet (SFTP upload is on its roadmap).
- **Tried at `43431f2` (milestone 17):** the event carries names, not paths. The bridge's drop listener
  (`core/webui/bridge.hpp`) sends `f.path || f.name`; `File.path` is an Electron extension that neither
  WKWebView nor WebKitGTK has, and there is no native drop handler, so a dropped `report.pdf` arrives as
  `"report.pdf"`. **Workaround:** the page reads the dropped files' bytes and stages them on this machine
  through an RPC (`files_stage`, `src/adapters/process/drop_stage.cf`, D-055); no native code. **Ideal:**
  a native drop handler (`NSDraggingDestination` / GTK `drag-data-received`) that reports absolute paths.
- **At `c5b1d4b` on a real Linux desktop (milestone 25's spike, 2026-11-10):** the
  workaround does not work there. On Zorin OS 18.1 (GNOME on Wayland, WebKitGTK 2.52.6,
  through Proxmox's noVNC console) a file dragged from Nautilus or a desktop icon reaches
  the page as `text/uri-list` (empty value) and `text/html`, with `dataTransfer.files`
  empty, in a plain WebKit2GTK 4.1 window and in Epiphany; Flint's Files view does not
  light up and ignores the drop. So on Linux the page gets neither paths nor bytes, and a
  native GTK drop handler is the only way (ROADMAP §1, "Image paste and file drops do not
  work on Linux"). The same on GNOME X11 with a real XDND drag from a GTK 3 source
  that offers only `text/uri-list` (`scripts/paste-probe-x11.sh`), so it is neither
  Wayland nor the console.
- **Needed:** SFTP upload by dropping files from Finder or the file manager (roadmap `next`).
- **Source:** no drop handler in `webui.hpp`. The page cannot get real paths for dropped
  files.
- **Ideal:** an event such as `files:dropped` with absolute paths and the drop coordinates.

### CF-005 · missing · `declined upstream`: SSH client module
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (Section 3 of cfire's plan). Keep (49 tags).
- **At `v0.12.2` (migration step 5):** [read] `ext:net/ssh` unchanged: no session over a channel, no keyboard-interactive, no `userauth_list`, known hosts in `~/.ssh`. **still missing (declined upstream)** (46 tags).
- **At `43431f2`:** **cfire's decision:** `ext:net/ssh` stays a high-level module; a specialised SSH client binds libssh directly. That is what Flint does, so nothing changes.
- **At `466751b`:** `ext:net/ssh` covers dial, fingerprint, key/password/agent auth, PTY, exec, SFTP and forwarding, but not what Flint relies on: `SSH_OPTIONS_FD` (a session over another session's channel, for jump hosts), a host key algorithm preference, keyboard-interactive auth, `userauth_list`, private key inspection, an exec's exit status and signal. Known hosts go to `~/.ssh/known_hosts`, where Flint keeps them in its vault. `CFIRE_HEADLESS_TEST=1` swaps in a mock server (CF-071). Flint keeps its libssh adapter.
- **Needed:** the core of Flint: PTY, exec, SFTP, agent, port forwarding, known_hosts.
- **Confirmed (M01):** cfire has no SSH support.
- **Workaround:** `src/adapters/ssh/libssh.cf` over the system libssh
  (`import cpp "libssh/libssh.h" @pkg("libssh")`): dial with timeout, host-key
  fingerprint, key-by-content auth, PTY shell, read with timeout, resize. No
  `build.CMake` needed; `@pkg` resolves it through pkg-config (D-012).
- **Ideal:** `ext:net/ssh`, so a 15-line SSH client is possible in cfire.

### CF-006 · missing · `not adopted`: vetted crypto: Argon2id, XChaCha20-Poly1305
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] not adopted; unchanged (13 tags).
- **At `v0.12.2` (migration step 5):** [read] `ext:crypto/sodium` now has all Flint calls but one: Argon2id with memory in bytes (CF-090 fixed, upstream CF-215), BLAKE2b, `derive_subkey`, XChaCha20-Poly1305 in Flint's layout (nonce ‖ ciphertext ‖ tag), `random_bytes`, `memzero(mut)`. Missing: a constant-time compare (`sodium_memcmp`). **fixed differently: Principle 4 is owner review** (11 tags).
- **At `43431f2`:** [ran, read] libsodium is now required: without it `ext:crypto/sodium` stops at `#error` (no PBKDF2 or hand-written fallback, CF-070), and it adds `blake2b` and `derive_subkey`. Parallelism is still 1 (Tether's 4 lanes still need libargon2), and the default cost is far below what the reference says (**CF-090**). Flint keeps its adapter.
- **At `466751b`:** `ext:crypto/sodium` has Argon2id (parallelism 1), XChaCha20-Poly1305, random bytes and memzero, but no `crypto_kdf` subkeys or BLAKE2b digest, and it falls back to PBKDF2 and a hand-written cipher without libsodium (CF-070). Tether's 4-lane Argon2id still needs libargon2. Flint keeps its libsodium adapter.
- **Needed:** master-password key derivation and secret AEAD.
- **Source:** `core:crypto/aes` is a header-only AES-GCM implementation. Its constant-time
  properties are unaudited, and there is no password KDF.
- **Confirmed (M01):** nothing in cfire provides a password KDF or an XChaCha20 AEAD.
- **Workaround:** `src/adapters/crypto/sodium.cf` over the system libsodium
  (`@pkg("libsodium")`).
- **Again in M08:** importing a Tether vault needs Argon2id with 4 lanes, which
  libsodium's `crypto_pwhash` cannot compute (it fixes parallelism at 1).
  `src/adapters/vault/tether.cf` calls the reference libargon2 (`@pkg("libargon2")`,
  D-034) for that one derivation.
- **M24:** the Tether importer and libargon2 are gone (D-065); Flint needs only
  libsodium's single-lane Argon2id again, so the 4-lane gap no longer affects it.
- **Ideal:** `ext:crypto/sodium` (or a libsodium-backed `core:crypto/*`).

### CF-007 · missing · `not adopted`: encrypted SQLite in `ext:db/sqlite`
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] not adopted; unchanged (11 tags).
- **At `v0.12.2` (migration step 5):** [read] `sqlite.open_encrypted(path, key: str)`, `rekey`; still no cipher settings and no raw salt. **still missing (not adopted)** (11 tags).
- **At `43431f2`:** [ran] With SQLCipher installed the build links it and `open_encrypted` writes an encrypted file (no `SQLite format 3` header, the inserted value is not in it). [read] Without SQLCipher, `apply_key` checks `PRAGMA cipher_version` and returns an error instead of writing plaintext (CF-069). A raw key (`x'…'`) is accepted; the cipher settings are not exposed. Flint keeps its adapter, which pins them.
- **At `466751b`:** `sqlite.open_encrypted` writes a plaintext file when SQLCipher is not linked, and it is not linked by default (CF-069). Flint keeps its SQLCipher adapter, which also pins the cipher settings and keys with a raw key and salt.
- **Needed:** the vault file must be encrypted in full.
- **Source:** `ext:db/sqlite` links the system `sqlite3`.
- **Confirmed (M01):** no key parameter or cipher build in `ext:db/sqlite`.
- **Workaround:** `src/adapters/vault/sqlcipher.cf` over the system SQLCipher
  (`import cpp "sqlite3.h" @pkg("sqlcipher")`), keyed with a raw 32-byte key (D-013,
  D-014). Flint does not import `ext:db/sqlite` anywhere, so the two `sqlite3` builds never
  meet in one binary. Untried: what happens if they did.
- **Ideal:** `sqlite.open(path, key: bytes)` backed by a cipher build.

### CF-008 · missing · `not adopted`: OS keychain module
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] not adopted; unchanged (5 tags).
- **At `v0.12.2` (migration step 5):** [read] `core:keychain` keeps `str` secrets and runs `secret-tool` on Linux. **still missing (not adopted)** (5 tags).
- **At `43431f2`:** [ran, macOS] `set`, `get` and `delete_password` round-trip, a secret with quotes and `$(id)` included, and `get` after delete reports not found. [read, Linux] `secret-tool` now gets the secret on stdin with shell-quoted arguments, `lookup` reads the Secret Service, the exit status is checked, and the in-memory store exists only in `CFIRE_TEST_MODE` builds (CF-071). Secrets are still `str`, not `[]byte`. Flint keeps its adapter (libsecret's C API, byte buffers).
- **At `466751b`:** `ext:keychain` does not read the Secret Service on Linux, passes the secret through a shell, ignores errors and keeps secrets in memory (CF-071). Flint keeps its Security.framework / libsecret adapter, now on `std::byte` buffers.
- **Needed:** cache the derived vault key per machine (macOS Keychain, Linux Secret Service,
  later Windows Credential Manager).
- **Workaround (M02):** `src/adapters/keychain/` over Security.framework (macOS) and
  libsecret (Linux), in one native header (`native/flint_keychain.hpp`) because cfire
  cannot select per-platform sources or link a framework (CF-031).
  Since milestone 80 the macOS branch also builds a `SecAccess` naming the app and the CLI
  by their signed identity for the server token (D-170): an `ext:keychain` would need an
  access option (trusted applications by path) to replace it.
  Since milestone 81 it also keeps a vault key in the data-protection keychain behind a
  `.userPresence` access control, read through Flint's own `LAContext` (D-171): that half
  needs Objective-C (LocalAuthentication), so it exists only in the app's Objective-C++
  build and the CLI and tests compile stubs (`__OBJC__`, CF-093). An `ext:keychain` would
  need a presence option and a way to pass an evaluated authentication context.
- **Ideal:** `ext:keychain` with `set`, `get` and `delete(service, account)`.

### CF-009 · missing · `resolved ✓`: repository licence
- **At `466751b`:** MIT `LICENSE` at the repository root.
- **Needed:** Flint is to be released as open source on top of cfire and its runtime headers.
- **Source:** the GitHub API reports no licence for `gsandoval/cfire`.
- **Ideal:** an OSI licence (MIT or Apache-2.0) covering the compiler and `runtime/`.

### CF-010 · missing · `partly resolved`: Windows support in the core runtime
- **At `c5b1d4b`:** [read] cfire ported `core/net/tcp.hpp`, `tls.hpp` and `os.socketpair` to Winsock2 (CF-010.c-net, g) with a mock-header test and a Windows CI job. Flint builds nothing for Windows yet, so nothing was run; k (a cross sysroot) is still deferred.
- **At `43431f2`:** [compiled] CF-010.a and CF-010.b are fixed: a hello world compiles and links for Windows (403 KB `.exe`, llvm-mingw, the runtime installed by `43431f2`). CF-010.c: `core/cli.hpp` compiles now; `core/net.hpp` still fails (`'arpa/inet.h' file not found`). [read] CF-010.d, e, f, h, j, l, m are changed in the source (`CommandLineToArgvW`-style quoting, concurrent pipe draining, `PeekNamedPipe`, VT input, `CredWriteW` status, `CP_UTF8`, `_fileno`); nothing was run on Windows. **Deferred by cfire:** CF-010.c (net, Winsock), g (`socketpair`) and k (a cross-compiling sysroot).
- **At `466751b`:** `_WIN32` paths added across the runtime, but **a hello world does not
  compile for Windows** (see "Windows at `466751b`" above for how this was checked).
  Paths are under `~/.cfire/runtime/`. Items a–c stop the build; d–m compile but
  misbehave.
- **Repro (a, b):** `hello.cf` = `fn main() { println("hello") }`;
  `cfire emit-cpp hello.cf > t.cpp`; build with the command above. Output:
  ```
  cfire_prelude.hpp:943:12: error: cannot initialize return object of type 'const char *' with an rvalue of type 'const value_type *' (aka 'const wchar_t *')
  cfire_prelude.hpp:955:12: error: cannot initialize return object of type 'const char *' with an rvalue of type 'const value_type *' (aka 'const wchar_t *')
  cfire_prelude.hpp:1536:14: error: target of using declaration conflicts with declaration already in scope
  /opt/llvm-mingw/x86_64-w64-mingw32/include/rpcndr.h:93:25: note: conflicting declaration
     93 |   typedef unsigned char byte;
  ```

**Items**

- **CF-010.a · [compiled] `c_str`/`c_arg` of a path.** `cfire_prelude.hpp:942–944` and
  `954–956` return `p.c_str()` as `const char*`. On Windows `std::filesystem::path`
  stores `wchar_t`, so `c_str()` is `const wchar_t*`. A `const char*` cannot be borrowed
  from the path there: these two overloads need to return an owning holder on Windows
  (the prelude already has `CStrViewHolder`, line 917, for `string_view`), built from
  `p.u8string()` or `p.string()`. Prefer UTF-8 (`u8string`): `path::string()` converts
  through the ANSI code page and throws on characters it cannot represent, and every
  other string in cfire is UTF-8. The same UTF-8 rule applies wherever the runtime passes
  a path to a C API (`fopen` needs `_wfopen`, see CF-010.l).
- **CF-010.b · [compiled] `byte` clashes with `<windows.h>`.** `cfire_prelude.hpp:1536`
  puts `cfire::byte` (a conversion function, 1410) in the global namespace with
  `using cfire::byte;`. `rpcndr.h`, pulled in by `<windows.h>`, declares
  `typedef unsigned char byte;` there too. Every program fails, because the prelude itself
  includes `<windows.h>`. MSVC has the same typedef. Options: do not export `byte` globally
  on Windows and have the code generator emit `cfire::byte(...)`; or define
  `WIN32_LEAN_AND_MEAN` *and* stop `rpcndr.h` being reached (fragile: `objbase.h` from
  webui and `wincred.h` from keychain bring it back). The first is the robust one. To
  get past it for this check, the `using` was simply removed under `_WIN32`: enough for a
  hello world, not for code that calls `byte(x)`.
- **CF-010.c · [compiled] Modules with no Windows side.** `core/cli.hpp:9` includes
  `<termios.h>` and `unistd.h` unconditionally (so `cli.prompt_password` and friends do not
  exist on Windows), and `core/net/tcp.hpp:19` includes `<arpa/inet.h>`. Networking on
  Windows needs Winsock: `<winsock2.h>`/`<ws2tcpip.h>` before `<windows.h>`, `WSAStartup`
  once, link `ws2_32`, `SOCKET` instead of `int` (sockets are not CRT file descriptors, so
  `fd_read`/`fd_write`/`poll_fd` cannot take them), `closesocket`, `WSAPoll`.
  `grep -rn WSAStartup runtime/` finds nothing today.
- **CF-010.d · [read] `os.command` quoting.** `core/os.hpp:255–258` builds the command
  line as `"binary" "arg1" "arg2"` with no escaping. Windows programs split their command
  line with the `CommandLineToArgvW` rules, so an argument that contains `"` ends the
  quoted span early and the rest becomes new arguments, and one that ends in `\` escapes
  the closing quote. Both are argument injection when an argument comes from data (a host
  name, a file name). The standard fix is the quoting algorithm from Microsoft's
  "Everyone quotes command line arguments the wrong way" (double the backslashes that
  precede a `"`, escape the `"`, double trailing backslashes). Also: `CreateProcessA`
  (268) takes the ANSI code page, so a UTF-8 path or argument with non-ASCII characters is
  garbled; convert to UTF-16 and call `CreateProcessW`. `.bat`/`.cmd` files need
  `cmd.exe /c` and its own escaping rules; `CreateProcess` does not run them directly.
- **CF-010.e · [read] `os.command` can deadlock.** `core/os.hpp:300–301` reads the child's
  stdout until EOF and only then reads stderr. A child that writes more than the pipe
  buffer (`CreatePipe(…, 0)` takes the system default, 4 KB in practice) to stderr before closing stdout blocks
  on that write forever, and so does the parent. Read both pipes concurrently (a thread
  for stderr, or overlapped I/O on named pipes).
- **CF-010.f · [read] `os.poll_fd` on Windows.** `core/os.hpp:502–517` waits on the CRT
  descriptor's handle with `WaitForSingleObject`. Anonymous pipe handles are not
  documented as waitable objects; in practice the wait returns immediately, so
  `poll_fd` says "readable" when nothing is there and the next read blocks. A console
  input handle is waitable but is signalled by *any* input record (key-up, focus, mouse,
  resize), so the same happens on a key release. Per handle type: `PeekNamedPipe` for
  pipes, `GetNumberOfConsoleInputEvents` + `PeekConsoleInputW` for consoles (keep only
  key-down records with a character), `WSAPoll` for sockets.
- **CF-010.g · [read] `os.socketpair` is a pipe.** `core/os.hpp:519–522` returns `pipe()`
  on Windows. A pipe is one-way: writing to end 0 fails, and code that uses the pair as a
  wake-up channel in both directions (or hands one end to a child as a socket) breaks.
  Real options: a loopback TCP pair (the usual emulation), or `AF_UNIX` sockets (Windows 10
  1803+). Either way the ends are `SOCKET`s, not CRT descriptors (see CF-010.c).
- **CF-010.h · [read] Raw console mode.** `core/os.hpp:475–499` clears echo, line and
  processed input, but does not set `ENABLE_VIRTUAL_TERMINAL_INPUT`. Without it, arrow,
  Home/End and function keys produce no bytes at all through `_read`/`ReadFile`, so a
  terminal program (an SSH client, a TUI) cannot see them. The output side needs
  `ENABLE_VIRTUAL_TERMINAL_PROCESSING` on the output handle for ANSI escapes to render
  instead of printing as text; nothing in the runtime sets it (`grep -rn
  VIRTUAL_TERMINAL runtime/` is empty). There is no window-resize signal on Windows: a
  resize arrives as a `WINDOW_BUFFER_SIZE_EVENT` input record, which the byte-oriented
  read path discards.
- **CF-010.i · [read] `os.on_signal`.** `core/os.hpp:546–549` uses `std::signal`. The
  Windows CRT supports only `SIGINT`, `SIGBREAK`, `SIGTERM` (never raised by the system),
  `SIGABRT`, `SIGFPE`, `SIGILL` and `SIGSEGV`; it resets the handler to `SIG_DFL` after each
  delivery (so a second Ctrl+C kills the process); and it runs the `SIGINT` handler on a
  new thread. Closing the console window, logoff and shutdown reach a process only through
  `SetConsoleCtrlHandler`. `SIGHUP`, `SIGWINCH` and `SIGPIPE` do not exist, so cfire code
  that names them needs a documented answer on Windows.
- **CF-010.j · [read] `ext:keychain` on Windows.** `core/keychain.hpp`:
  `CredWriteA`'s result is discarded (101), so `set` reports success when the write
  fails; it fails for secrets over `CRED_MAX_CREDENTIAL_BLOB_SIZE` (2560 bytes), among
  others. `CredDeleteA` (219) likewise. The secret is also copied into the in-process
  `memory_fallback_store` (42), and `get` falls back to it (164) when Credential Manager has
  nothing, so within one process a failed write still "reads back". This is the same
  pattern as CF-071 on Linux. The `A` variants take service and account in the ANSI code
  page; `CredWriteW` with UTF-16 conversions avoids that.
- **CF-010.k · [compiled] No cross-compiling to Windows.** On macOS,
  `cfire build --target x86_64-w64-mingw32` runs clang with the host's include paths
  (Homebrew's `sodium.h` → `'stdlib.h' file not found`). There is no option for a target
  sysroot or a cross compiler, so a Windows binary has to be built on Windows. Accepting
  `CFIRE_CXX`/a `--sysroot`, or documenting the llvm-mingw image as the cross toolchain,
  would let macOS and Linux CI build Windows. Separately: cfire's binary carries
  `-mwindows`, `-subsystem=`, `mingw` and `msvc`, so it seems to drive both toolchains on
  Windows; which one is the default, how `@pkg(...)` resolves there (pkg-config is not
  standard on Windows; vcpkg or MSYS2 provide it), and how `build.Executable({ Icon })`
  maps to a resource file, were not checked.
- **CF-010.l · [read] Console text and UTF-8.** Nothing in the runtime calls
  `SetConsoleOutputCP(CP_UTF8)`/`SetConsoleCP(CP_UTF8)` (`grep -rn SetConsoleOutputCP
  runtime/` is empty). cfire strings are UTF-8, so `println("café")` prints mojibake in a
  default Windows console, and `readln` returns input in the console's code page. Either
  set both code pages at startup, or write through `WriteConsoleW` when the handle is a
  console. The same UTF-8/UTF-16 boundary applies to file APIs that take `char*` paths
  (`fopen`, `std::ifstream(const char*)`); `std::filesystem::path` built from `u8string`
  is the safe route.
- **CF-010.m · [read] `File.fd()` returns -1.** `core/fs.hpp:256–262` (`File.fd()`)
  returns `-1` on Windows instead of `_fileno(fp_)`, so code that passes a file's
  descriptor on (to `poll_fd`, `fd_read`) gets an invalid one there.

- **Source (before `466751b`):** `core:os/exec` uses `posix_spawnp`, `core:os/signal` uses POSIX signals,
  `runtime/core/sqlite.hpp` has `#if !defined(_WIN32)`, and the guide documents Windows only
  via WSL2.
- **Ideal:** native Windows (MSVC or clang-cl) builds of `core:*`.

### CF-011 · improvement · `resolved ✓`: `cfire --version` does not identify the build
- **At `43431f2`:** [ran] `CFIRE_VERSION=43431f2 sh install.sh` installed that commit and `cfire --version` prints `cfire 0.9.5 (43431f2, …)`.
- **At `466751b`:** `cfire --version` prints the commit (`cfire 0.9.5 (466751b, …)`) when built from a git checkout. The installer builds a tarball, so it prints `dev`, and it cannot install a commit or tag (CF-072).
- **Needed:** every entry here must be reproducible against an exact cfire build.
- **Repro:** `curl -fsSL https://cfire.memo.engineer/install.sh | sh` compiles whatever
  `main` points to at that moment (`CFIRE_VERSION` defaults to `main`), and
  `cfire --version` then prints only `cfire 0.9.4 (ISO C++23 systems toolchain)`. Two
  installs a day apart report the same string with different code. Observed on 2026-11-05;
  `main` was at `396381402699f8957bd9a304cb1092e3243be3bf` around the time of install.
- **Workaround:** run `git ls-remote https://github.com/gsandoval/cfire refs/heads/main`
  right before installing, then record that SHA.
- **Ideal:** embed the commit SHA and build date at compile time
  (`cfire 0.9.4 (3963814, 2026-11-05)`), print it in `cfire doctor`, and have the installer
  default to the latest tagged release rather than `main`.

---

The entries below were found while building milestone 01 against cfire `3963814`
(2026-11-05). Each repro is a whole file; run it with `cfire run <file>.cf`.

### CF-012 · bug · `resolved ✓`: `cfire new` templates write a `build.cf` that `cfire build` rejects
- **At `466751b`:** `cfire new --template webui` + `cfire build` works; both `build.cf` forms parse.
- **Repro:** `cfire new --template webui app && cd app && cfire build` →
  `error: no executables declared in …/build.cf`. Every template does the same.
- **Source:** the templates in `src/main.cpp` emit `app := Executable{ name: …, entry: … }`,
  but `parse_build_cf` (`src/buildsys.hpp`) only recognises
  `var X = build.Executable("name", { Entry: … })` after `import "core:build"`.
- **Workaround:** Flint's `build.cf` uses the `build.Executable` form from `docs/GUIDE.md`.
- **Ideal:** templates emit the form the parser accepts, and a `cfire test` covers
  `cfire new` + `cfire build` for every template.

### CF-013 · bug · `resolved ✓`: the `as` cast is documented but does not parse
- **At `466751b`:** `as` gets a clear diagnostic pointing to `T(x)`, the documented conversion.
- **Repro:** `package main` / `fn main() { x := 3; y := x as u8; println("{}", y) }` →
  `unexpected token 'as' in expression`. `docs/GUIDE.md` (Chapter 4) and `cfire doc --llm`
  both document `expr as T`. In the parser, `KwAs` is only used for import aliases.
- **Workaround:** function-style conversion, `u8(x)`, which works.
- **Ideal:** implement `as`, or document `T(x)` as the conversion syntax.

### CF-014 · bug · `resolved ✓`: top-level `const` is documented but does not parse
- **At `466751b`:** top-level `NAME: T = v` is an immutable binding. Flint's 73 `var` globals are now immutable.
- **Repro:** `package main` / `const K: i64 = 3` / `fn main() { println("{}", K) }` →
  `unexpected identifier 'const' at top-level`. Documented in GUIDE Chapter 4.
- **Workaround:** `var K: i64 = 3`. These globals are mutable.
- **Ideal:** `const` lowered to `constexpr`, as documented.

### CF-015 · bug · `resolved ✓`: the `panic()` builtin lowers to an undeclared identifier
- **At `466751b`:** `panic("…")` builds and reports file and line.
- **Repro:** `fn f(x: i64) -> i64 { if x < 0 { panic("neg") } return x }` plus a `main`
  that calls it → clang `use of undeclared identifier 'panic'`.
- **Workaround:** return an error instead. That also blocks `or err { panic(…) }`, which
  `cfire/NON-DIVERGING-OR-BLOCK` suggests.
- **Ideal:** lower `panic` to the prelude's panic routine.

### CF-016 · bug · `resolved ✓`: a sibling or test file that fails to parse is dropped silently
- **At `466751b`:** the parse error is reported first and `cfire test` fails. (A compile error in one file is still attributed to the test file, CF-068.)
- **Repro:** a package dir with `a.cf` (`package p` / `const K: i64 = 1` / `fn f() -> i64 { return K }`)
  and `a_test.cf` (`package p` / `test "t" { assert_eq(f(), 1) }`). `cfire test dir` reports
  `use of undeclared identifier 'f'` from clang, not the parse error in `a.cf`. If the
  parse error is in the test file itself, `cfire test dir` prints
  `✓ No test suites found` and exits 0.
- **Source:** `src/buildsys.hpp` (`if (item.is_auto_sibling) continue;`) and the directory
  walk in the `test` command (`if (!ast) continue;`).
- **Ideal:** report every parse error, and fail `cfire test` when any `.cf` file in the
  target cannot be parsed.

### CF-017 · bug · `partly resolved`: packages are not namespaced in the generated C++
- **At `43431f2`:** [ran] Types are mangled per package now (`cfire_pkg_p__Mode`): a `Mode` and a `helper` in both `main` and `p` build, `p.helper()` works inside an interpolation, and `p.Mode::B` lowers correctly. Still: a match arm cannot name the package: `p.Mode::A => …` fails to parse (`expected '=>', got '::'`); the bare variant (`A => …`) works.
- **At `466751b`:** functions are mangled per package and a user method no longer captures stdlib calls of the same name (Flint reads the vault header with `fs.open` again). Still open: **types** share one C++ namespace, so two packages that each declare `Mode` fail with `redefinition of 'Mode'`; and `"{p.helper()}"` (a call into an imported user package inside an interpolation) does not compile. Flint keeps its type names unique and its port method prefixes (by choice).
- **Repro:** `p/p.cf` (`package p` / `fn helper() -> i64 { return 7 }` /
  `type Mode enum { A, B }`), `m/main.cf` (`package main` / `import "../p"` /
  `fn helper() -> i64 { return 1 }` / `fn main() { println("{}", p.helper()) }`) → clang
  `redefinition of 'helper'`. And `p.Mode::B` lowers to `p.Mode::B` →
  `use of undeclared identifier 'p'`.
- **Cause:** every package is emitted into one translation unit with no C++ namespace, so
  `p.f` becomes `f`.
- **Workaround:** Flint keeps every top-level name unique across the whole program
  (`open_cipher_db`, `ssh_dial`, `new_sodium`), and refers to another package's enum
  variants unqualified (`KdfCost::Interactive`).
- **It also hits methods:** a user method `fn (mut self: SshConn) close()` lowers to a
  free function `cfire_method_close(SshConn&)`. Every other `.close()` call in the
  program then resolves to it, including `defer app.close()` on a `webui.App` and
  `ch.close()` on a `sync.Channel`, and fails with `no matching function for call to
  'cfire_method_close'`. Flint names these methods `disconnect` and `close_db`.
- **Also free functions and stdlib methods (M02):** a user method `open(key, sealed, aad)`
  captures the free function `fs.open(path)` (`call to 'open' expects 3 argument(s), got
  1`), and `SshConn.read(timeout_ms)` captures `fs.File.read(mut buf)`
  (`no matching function for call to 'cfire_method_read'`). Flint prefixes every port
  method (`vault_*`, `keychain_*`, `recents_*`), renamed `Crypto.open` to `unseal`, and
  reads the vault header with `std::ifstream` in `src/adapters/vault/store.cf`.
- **Still at `2d8613d` (M11b), free functions across packages:** `clicmd` declared
  `fn answer_prompt(prompter: TtyPrompter, payload: str)` while `uievents` already had an
  `answer_prompt` of other parameters. The CLI (which does not import `uievents`) built;
  the app failed with `no matching conversion for functional-style cast from
  'TtyPrompter' to 'std::string'` at a call site in `main.cf`. Renamed
  `answer_relayed_prompt`.
- **Ideal:** one C++ namespace per package, and stdlib method calls that never route to
  user methods. This matters a lot for a hexagonal layout, where two adapters naturally
  both have `open`, `close` and `new`.

### CF-018 · improvement · `declined upstream`: the `cfire test` fd-leak canary has no opt-out
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined again (cfire's CF-233, `Q67`) (1 tag).
- **At `v0.12.2` (migration step 5):** [read] the canary is still off for packages with `import cpp` (upstream CF-233 excluded), so the warm-up is harmless. **still open (declined upstream)** (1 tag).
- **At `43431f2`:** **cfire's decision:** no per-test opt-out attribute, "to keep the test grammar clean". Instead the canary is skipped for every test of a package that has an `import cpp`. That silences Flint's warm-up cases, and also every real leak in those packages: **CF-089**. Flint's warm-ups stay (harmless, and needed again if CF-089 lands).
- **At `466751b`:** the canary pre-warms SQLite's RNG for `ext:db/sqlite` and skips tests that import `ext:keychain` or reach `run_webview_test` through a helper. Flint's own libsodium and libsecret still open fds on first use, so its start-up warm-ups stay. Still wanted: a per-test opt-out.
- **Repro:** a test whose first call into libsodium runs `sodium_init()`. libsodium keeps
  the system RNG fd open for the life of the process, and the canary fails the test with
  `test leaked 1 open file descriptor(s)`.
- **Workaround:** `src/adapters/crypto/sodium.cf` initialises libsodium in a global
  (`var SODIUM_READY = init_sodium()`), before any test runs.
- **Also:** the canary is skipped only when the test body itself contains the identifier
  `run_webview_test` (`stmts_reference_ident` in `src/codegen.hpp`). A test that runs the
  WebView through a helper fails on WebKit's fds. `spike/pty-webui/spike_test.cf` adds a
  dead `if false { … run_webview_test … }` to get past it.
- **Also libsecret (M02, Linux):** glib keeps its D-Bus connection open, so the first test
  that talks to the Secret Service "leaks 5 open file descriptors".
  `src/adapters/keychain/keychain_test.cf` makes one lookup from a global initialiser on
  Linux only: on macOS, calling Security.framework from a global initialiser makes the
  test binary exit 1 with no output at all.
- **Ideal:** a per-test opt-out (`test "x" @allow_fd_growth { … }`) or a documented
  process-start hook.

### CF-019 · bug · `resolved ✓`: raw foreign pointers: `none` and parameters lower wrongly
- **At `466751b`:** `none` lowers to `nullptr` and pointer parameters pass by value. Flint's `cpp { … = nullptr; }` blocks are gone.
- **Works:** a struct field `h: *mut cpp::sqlite3`, and `cpp { sqlite3_open(p, &h); }` on
  a local `mut h: *mut cpp::sqlite3`.
- **Repro 1:** `self.h = none` lowers to an assignment from `std::nullopt` → clang
  `assigning to 'sqlite3 *' from incompatible type 'const nullopt_t'`.
- **Repro 2:** `fn msg(h: *mut cpp::sqlite3) -> str { … sqlite3_errmsg(h) … }` lowers the
  parameter to `const sqlite3*&`, so the C API rejects it (`no matching function`). `*T`
  struct fields also lower to `const T*`.
- **Workaround:** helpers that need the pointer are methods on the owning struct, and
  pointers are nulled inside `cpp { … = nullptr; }`
  (`src/adapters/vault/sqlcipher.cf`, `src/adapters/ssh/libssh.cf`).
- **Ideal:** `none` → `nullptr` for raw pointers; a `*mut T` parameter → `T*`.

### CF-020 · bug · `reopened`: identifiers that are C++ keywords break the build
- **At `466751b`:** C++ keywords are renamed in the generated code.
- **At `c5b1d4b` (milestone 28) [ran]:** `auto` is not: `auto := os.getenv("X") == "1"` checks
  cleanly in cfire and fails in clang with `cannot combine with previous 'auto' declaration
  specifier`. Flint renamed the local (`auto_run`, `src/drivers/rdpspike/main.cf`).
- **Also (milestone 29) [ran]:** a local named like a C++ namespace the generated code uses
  breaks the same way: `ssh := try add_host(…)` in `src/application/catalog_test.cf`
  checks cleanly and fails in clang with `'ssh' is not a class, namespace, or enumeration`
  on a later line that names `ssh::…`. Flint renamed the local (`sv`).
- **Repro:** `fn main() { short := 3; println("{}", short) }` → clang
  `expected unqualified-id`. The same happens for `short`, `long`, `class`, `template`,
  and so on.
- **Ideal:** mangle C++ reserved words in emitted identifiers, or reject them in `cfire check`.

### CF-021 · improvement · `resolved ✓`: `fs.read_all` infers `std::vector<std::byte>`, not `[]byte`
- **At `466751b`:** one byte type (`std::byte`) across the stdlib and user code. Flint's copy loops are gone (`[]byte(s)`, `str(b)`, `hex.decode`, `rand.bytes`). The switch itself broke code silently (CF-062).
- **Repro:** `raw := fs.read_all(p) or err { return }`, then pass `raw` to
  `fn f(b: []byte)` → clang `no matching function`. Annotating the binding
  (`raw: []byte = …`) converts it.
- **Wider than `fs` (M02):** user `[]byte` is `std::vector<std::uint8_t>`, while
  `hex.decode`, `sha256.random_bytes` and `rand.bytes` return `std::vector<std::byte>`.
  For those the annotation does *not* convert
  (`no viable conversion from 'vector<std::byte>' to 'vector<std::uint8_t>'`), and
  `a == b` between the two fails to compile. Flint's tests rebuild byte slices by hand
  (`random_key_bytes` in `src/adapters/keychain/keychain_test.cf`).
- **Ideal:** one byte type across the stdlib and user code.

### CF-022 · missing · `resolved ✓`: no string-to-integer parsing in the stdlib
- **At `466751b`:** `str.parse_i64` and friends. Flint's digit loops and `std::atoi` are gone.
- **Needed:** reading a port from an environment variable.
- **Source:** nothing in `core:str` or `cfire doc --llm`. `cfire::detail::parse_int<T>`
  exists in the prelude but is not exposed.
- **Workaround:** `std::atoi` in a `cpp {}` block (`src/adapters/ssh/libssh_test.cf`).
- **Ideal:** `str.parse_i64(s) -> i64!`, and the same for the other numeric types.

### CF-023 · bug · `resolved ✓`: `Error.message()` does not convert to `str`
- **At `466751b`:** `err.message()` is a `str`.
- **Repro:** `fn take(s: str) -> i64 { return i64(s.len()) }`, then
  `_ := f() or err { println("{}", take(err.message())); return }` → clang
  `no matching function for call to 'take'` (`message()` is a `std::string_view`).
- **Workaround:** interpolate: `"{err.message()}"` (`src/application/terminal.cf`).
- **Ideal:** `message()` returns `str`, or `std::string_view` converts implicitly to a
  `str` parameter.

### CF-024 · missing · `resolved ✓`: CLI building blocks: argv, positional args, stderr
- **At `v0.13.3` (milestone 88):** [ran, macOS] `os.stdin()` and `os.stderr().is_tty()` adopted: `read_stdin_text` and `stderr_is_terminal` are pure cfire (stdin is binary on Windows, as `std::cin` was under cfire's init). Left, none of it in `core:os`: the per-thread capture, `/dev/tty` and console prompts, a stderr writer that flushes stdout, the executable's folder, `spawn_detached` (13 tags).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] resolved part unchanged; nothing new (15 tags).
- **Step 5 (2026-11-18):** nothing removed: Flint already uses `os.args`, `os.exit` and `os.cwd`; every tag left marks something still missing (the executable's folder, the capture, a stderr writer that flushes stdout, `/dev/tty` prompts).
- **At `v0.12.2` (migration step 5):** [read] `os.args()`, `os.exit`, `os.cwd()` cover `process_args`, `exit_process`, `current_dir`; still none: a stderr writer that flushes stdout first, a `/dev/tty` prompt with echo off, the executable's folder. **fixed in part** (14 tags). Windows: `os.args()` is UTF-8 on Windows (W-11).
- **At `466751b`:** `os.args`, `eprint`/`eprintln`, `os.exit`, `cli.positional`/`subcommand`, and `cli.parse` no longer throws. Flint uses `os.args`, `print`, `os.exit` and `os.is_tty`; it keeps its own stderr writer (it flushes stdout first, `eprint` does not), its own flag parser, and its `/dev/tty` prompts (`cli.prompt_password` reads stdin, so it cannot ask while stdin carries data).
- **Needed:** `flint vault|host|key|cred <verb> [args] [--json]` with diagnostics on
  stderr and stable exit codes (Principle 7).
- **Found:**
  - `cli.parse[T]()` returns `T`, not `T!` as documented.
  - It has no positional arguments or subcommands, and it ignores unknown flags.
  - It calls `std::stoi`, which throws on bad input.
  - There is no `os.args()`: `argc`/`argv` exist only as locals of `main`.
  - There is no `eprintln` or other stderr writer, and no `os.exit(code)`.
- **Workaround (M02):** `src/adapters/process/` reads argv through `_NSGetArgv` (macOS)
  or `/proc/self/cmdline` (Linux), writes stderr, exits with a code and reads passwords
  from `/dev/tty` with echo off, in `native/flint_process.hpp`. The subcommand and flag
  parser is plain cfire in `src/drivers/clicmd/args.cf`.
- **Ideal:** `os.args() -> []str`, `eprintln`, `os.exit(code)`, and subcommand plus
  positional support in `core:cli`.

### CF-025 · bug · `resolved ✓`: comma-separated struct fields, as documented, do not parse
- **At `466751b`:** comma-separated fields parse.
- **Repro:** `type U struct { id: i64, name: str }` (the form in `cfire doc --llm`) →
  `expected 'IDENT', got ','`. The multi-line form with trailing commas fails the same way.
- **Workaround:** one field per line, no commas.
- **Ideal:** accept commas, or fix the reference sheet.

### CF-026 · missing · `declined upstream`: concurrency primitives beyond `async.scope` and channels
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (`Q2`, `Q20`): one long-lived scope, `sync.context`, `serve_in_background` (95 tags).
- **At `v0.12.2` (migration step 5):** [read] new: an owning `sync.Mutex[T]` (`lock`, `try_lock`, `with_lock`, `get`/`set`), `Atomic[T]`, `Channel.try_recv`/`recv_timeout`/`len`. Still none: a recursive lock, a wait on several channels. **fixed differently: a redesign of three adapters' threading** (81 tags).
- **At `43431f2`:** [ran] `ch.len()` compiles and returns the queued count. **cfire's decision:** no owning `sync.Mutex[T]` and no multi-channel `select`. Flint's session mailboxes and locks stay native.
- **At `466751b`:** `sync.Mutex`, `try_recv` and `recv_timeout` work, and the `with_timeout` hang is fixed. `Mutex` does not own its data and is not recursive, `ch.len()` is documented but does not compile (`no member named 'size'`), and there is no `select`. Captures in `scope.spawn` stay read-only, which is fine. Flint's session mailboxes and locks stay native for now (on its roadmap).
- **Needed:** the GUI reads a PTY on a worker thread while keystrokes arrive on the UI
  thread. libssh requires calls on one session to be serialised.
- **Found:**
  - There is no mutex type.
  - `Channel` has no `try_recv`, `len` or `select`. `recv()` returns `T?`, not `T!` as
    documented.
  - `context.with_timeout` starts one OS thread per call, and `recv_ctx` registers a
    callback on the context on every call, so neither works inside a polling loop.
  - `scope.spawn || { … }` captures by `[=]`, so every captured value is `const` inside the
    task. You have to write `mut copy := captured`.
- **Workaround:** `SshConn` holds a `shared[cpp::std::mutex]` that every method locks
  (`src/adapters/ssh/libssh.cf`). In M04 the GUI adds two more: `LockedVaultStore`
  (`src/adapters/vault/locked.cf`, a recursive mutex over the shared SQLCipher
  handle) and the session mailboxes (`src/adapters/uievents/native/flint_gui.hpp`, a
  mutex and condition variable per session for keystrokes, resizes and prompt
  answers, waited on with a timeout).
- **Ideal:** `sync.Mutex[T]` (a lock that owns its data), `try_recv`, and a `select` over
  channels and contexts.

### CF-027 · bug · `resolved ✓`: a `bind` closure cannot return both `error(…)` and a value
- **At `2d8613d`:** resolved. At `466751b` only `return error(…)` worked; the case that matters, `v := check(params) or err { return error("bad") }` inside a `bind_raw` closure, still failed with the deduction error. It now builds. Flint keeps named handlers by choice.
- **Repro:** `app.bind[Req]("x") |req| { if req.n < 0 { return error("neg") } return "ok" }`
  → clang `'auto' in return type deduced as 'std::string' here but deduced as
  'unexpected<cfire::Error>' in earlier return statement`. `try` inside the closure fails
  the same way. Example `17-webui-studio` uses this pattern too.
- **Workaround:** handlers return a `{ ok, detail }` struct (the M01 spike). Since M04 the
  GUI binds with `bind_raw` and each closure is a single `return rpc_x(…)` call to a
  named function returning `str!` (`src/drivers/gui/rpc.cf`); `bind_raw` lambdas hit the
  same deduction error as soon as they mix `try` with a value.
- **Ideal:** infer `T!` for closures that return `error(…)`, so the JS promise rejects.

### CF-028 · bug · `resolved ✓`: a placeholder `/index.html` shadows `serve_dir`
- **At `466751b`:** `serve_dir` serves `/index.html`. Flint dropped its `set_html` workaround.
- **Repro:** the `webui` template (`app.serve_dir("./ui")` with a real `ui/index.html`)
  shows "cfire WebUI Ready" instead of the page.
  `app.resolve_asset_content("/index.html")` returns the 215-byte placeholder.
- **Source:** the `AppState()` constructor puts a default `/index.html` into
  `embedded_assets`, and `resolve_asset` checks `embedded_assets` before `serve_dirs`.
- **Workaround:** read the page and `set_html()` it; other assets still come from
  `serve_dir` (`src/drivers/gui/main.cf`).
- **Ideal:** fall back to the placeholder only when no served directory has the file.

### CF-029 · bug · `answered, untested`: `run_webview_test` is a no-op that returns `true` on Linux
- **At `466751b`:** `run_webview_test` drives WebKitGTK on Linux. Flint's Linux end-to-end run keeps the real window under Xvfb, which it already trusts.
- **Source:** `runtime/core/webui.hpp`, `run_webview_test`: the body is
  `#if defined(__APPLE__) …`, and every other platform runs `return true;`. A headless
  WebView test therefore passes on Linux without loading the page.
- **Workaround:** on Linux the GUI end-to-end run (`scripts/gui-e2e.sh`) opens the real
  GTK window with `app.run()` under `xvfb-run` and checks for `e2e: pass`
  (`scripts/linux/inside.sh`).
- **Ideal:** a WebKitGTK implementation (it can run under `xvfb-run`), or fail with "not
  supported on this platform" instead of passing.

### CF-030 · bug · `resolved ✓`: Linux webui builds fail on a PCH `-pthread` mismatch; `CFIRE_CXX` is ignored
- **At `466751b`:** `CFIRE_CXX` is read and the PCH is built with `-pthread` on Linux. Flint's Linux image dropped its `clang++` wrapper.
- **Repro (Debian trixie, clang 19):** `cfire build` of any program that imports
  `ext:webui` → `error: POSIX thread support was disabled in PCH file but is currently
  enabled`.
- **Cause:** `ensure_prelude_pch` (`src/buildsys.hpp`) always compiles the prelude PCH
  without `-pthread`, and the PCH cache key covers only the runtime dir and
  sanitize/opt. `pkg-config webkit2gtk-4.1` adds `-pthread`, so the compile no longer
  matches the PCH. Every `ext:webui` program on Linux is affected, including the template.
- **Also:** `docs/GUIDE.md` documents `CFIRE_CXX` to override the compiler, but nothing
  in `src/` reads it. Commands hardcode `clang++`.
- **Workaround:** `scripts/linux/Dockerfile` puts a `clang++` wrapper first on `PATH`
  that drops `-pthread`. glibc ≥ 2.34 has threads in libc.
- **Ideal:** build the PCH with the same flags as the translation unit, or include those
  flags in the cache key; honour `CFIRE_CXX`.

---

The entries below were found while building milestone 02 against the same cfire build.

### CF-031 · missing · `partly resolved`: no way to link a framework, pick per-platform sources, or write top-level C++
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] per-OS lists in `build.cf` work (`build.os()` conditionals, `rbuild`); top-level C++ and per-OS source files: `Sources` wired [read]. **In part**: the `pkgconfig/<os>` folders can become `build.cf` lists (27 tags).
- **At `v0.12.2` (migration step 5):** [ran] `build.cf` still takes literals only: `D := if build.os() == "darwin" { [...] } else { [] }` is accepted and dropped on both values (a literal `Defines` reaches the header, the same list through `if` does not). New, [ran]: a `PkgConfig` name pkg-config does not know is dropped with no message (CF-166). **in part (kept)** (48 tags).
- **At `v0.12.0`:** [ran] `@pkg` on `import cpp` is retired; each `build.Executable` takes `PkgConfig`, and Flint lists its packages there (`build.cf`). `cfire build <target>` uses that executable's list; `cfire test` the union of all. Left: `build.cf` takes literals only, with no per-OS fields, so Flint keeps its per-OS pkg-config files (`libsecret-1` and `gtk+-3.0` on Linux) and `scripts/env.sh`.
- **At `43431f2`:** [ran] `cfire test` now applies the nearest `build.cf`'s `Frameworks` (a test calling CoreFoundation links with `Frameworks: ["CoreFoundation"]` and fails to link without it). **cfire's decision:** no `@framework("…")` on `import cpp` and no top-level `cpp {}`; linkage belongs in `build.cf`. Flint keeps its pkg-config files: they also carry the adapters' `-I` paths and, on Linux, `libsecret-1`.
- **At `466751b`:** `*_darwin.cf`/`*_linux.cf` files are picked by platform, and `build.cf` takes `Frameworks`/`Libraries`. Those flags apply to `cfire build` of a declared executable only, not to `cfire test` of a package, so Flint's tests still need its pkg-config files. Still wanted: `@framework("…")` on `import cpp`.
- **Needed:** the keychain adapter calls Security.framework on macOS and libsecret on
  Linux; the CLI needs `_NSGetArgv` (macOS) or `/proc/self/cmdline` (Linux).
- **Repro:** `import cpp "Security/Security.h"` and call `SecItemCopyMatching` →
  `Undefined symbols for architecture arm64` (no `-framework Security`). There is no
  `@framework(...)`, no `_darwin.cf`/`_linux.cf` file selection, no build-target query, and
  a top-level `cpp { extern "C" { … } }` fails with `unexpected top-level token`.
- **Workaround:** a project `.pc` file per OS (`src/adapters/pkgconfig/<os>/flint-native.pc`)
  carries `-framework …` or `Requires: libsecret-1` plus `-I` to the adapters' native
  headers (`src/adapters/keychain/native/`, `src/adapters/process/native/`), which branch on
  `#if defined(__APPLE__)`. `scripts/env.sh` puts the folder on `PKG_CONFIG_PATH`, so a
  plain `cfire build` without it fails.
- **Ideal:** `@framework("Security")` on `import cpp`, platform-suffixed source files
  (`keychain_darwin.cf`), and a `build.os()`/`#if os(...)`-style query.

### CF-032 · bug · `resolved ✓`: `[][]T!` binds `!` to the element type
- **At `466751b`:** `[][]T!` is fallible as a whole. Flint's `SqlRows` wrapper is gone.
- **Repro:** `fn rows() -> [][]Cell! { mut r: [][]Cell = []; return r }` → clang
  `no viable conversion from 'vector<vector<Cell>>' to
  'vector<vector<std::expected<Cell, cfire::Error>>>'`.
- **Workaround:** wrap the matrix in a struct (`SqlRows` in
  `src/adapters/vault/sqlcipher.cf`). `[]T!` works.
- **Ideal:** `!` applies to the whole return type, as with `[]T!`; `([][]T)!` as an
  explicit form.

### CF-033 · bug · `resolved ✓`: structs are emitted in declaration order, not dependency order
- **At `466751b`:** structs are emitted in dependency order, within and across packages. Flint dropped its ordering rules and mirror types where they existed only for this.
- **Repro (one file):** `type Outer struct { one: Inner }` declared before
  `type Inner struct { id: i64 }` → clang `field has incomplete type 'Inner'`. With
  `items: []Inner` the error is `arithmetic on a pointer to an incomplete type 'Inner'`.
- **Across packages:** the importing package's structs are emitted before the imported
  package's, so a field typed with another package's struct never compiles
  (`RecentFile { vaults: []RecentVault }` in `adapters/config`, `Catalog { groups:
  []Group }` in `application`).
- **Across files of one package:** the file order is not stable either. `SshLink { hops:
  []SshConn }` in `adapters/ssh/link.cf` compiled in the package's own tests and on
  macOS, but in the full `flint` build on Linux `SshLink` came before `SshConn`
  (`adapters/ssh/libssh.cf`). libc++ tolerates the incomplete `std::vector` element in a
  default member initialiser; libstdc++ does not, so the bug can hide on macOS.
- **Workaround:** declare inner structs first; declare a struct in the same file as the
  struct types it holds (`SshLink` lives in `src/adapters/ssh/libssh.cf`); keep structs that hold another package's
  types in that package (`Catalog` lives in `src/domain/vault.cf`); hold a raw handle
  instead of a struct (`SqlVaultStore` in `src/adapters/vault/store.cf`); mirror types
  locally (`RecentEntry` in `src/adapters/config/recents.cf`).
- **Ideal:** emit struct definitions in topological order of their by-value and container
  fields, across packages.

### CF-034 · bug · `partly resolved`: a string literal inside an interpolation breaks the string
- **At `c5b1d4b`:** [ran] A related shape: a plain literal holding `{` (`"{not json"`) is read as an interpolation as soon as a `}` follows anywhere on the same line (`parse("{not json") or err { x = "{err.message()}" }` → "unexpected token '}' in expression"). Workaround: the literal on its own line (`src/drivers/clicmd/serve_test.cf`). There is still no escape for a literal `{`.
- **At `43431f2`:** [ran] `"{p.helper()}"` works. Still: an escaped quote in a nested literal, `"eq={v == "a\"b"}"`, passes `cfire check` and fails in clang (`call to consteval function 'std::basic_format_string<char>…' is not a constant expression`); the lowering is `std::println("eq={v == \"a\"b\"}")`, the expression kept as text.
- **At `466751b`:** nested quotes work (`"{f("x")}"`, `"{os.getenv("HOME")}"`). A call into an imported user package inside an interpolation (`"{p.helper()}"`) still fails in clang.
- **Repro:** `msg := "{f("x")}"` → `call to 'f' expects 1 argument(s), got 6`;
  `dir := "/tmp/" + "{os.getenv("USER")}"` → clang `use of undeclared identifier 'USER'`.
- **Workaround:** bind the inner call to a local first.
- **Ideal:** lex `{…}` as a nested expression, quotes included (as Swift, Kotlin and
  Python 3.12 do), or reject it in `cfire check` with a clear message.

### CF-035 · bug · `resolved ✓`: `match` arms that yield a string literal and a `str` do not compile
- **At `466751b`:** string-literal arms lower to `std::string`.
- **Repro:** `return match v { E::Text(s) => s, E::Int(n) => "{n}", _ => "" }` → clang
  `std::visit requires the visitor to have a single return type` (`const char*` vs
  `std::string`).
- **Workaround:** assign to a `mut` local inside block arms.
- **Ideal:** give every arm the match's declared or inferred type (`str`).

### CF-036 · bug · `resolved ✓`: `if x != none` does not narrow an optional
- **At `466751b`:** `if x != none` narrows `T?`. Flint's JSON views keep `""` for none by choice: their `--json` shape is a public contract.
- **Repro:** `f := find(items, 2)` (`-> Item?`), then `if f != none { println("{f.id}") }`
  → clang `no member named 'id' in 'std::optional<Item>'`.
- **Workaround:** `f.value()` inside the branch, or `find(...) or fallback`.
- **Ideal:** flow-narrow `T?` to `T` after a `!= none` check, as the null-safety rules for
  pointers already do.

### CF-037 · bug · `resolved ✓`: a `str?` field breaks `json.stringify`
- **At `466751b`:** `T?` fields serialise as `null` and parse back.
- **Repro:** ``type Item struct { note: str? `json:"note"` }``, then
  `json.stringify(Item{ note: none })` → clang `no viable conversion from
  'const std::optional<std::string>' to 'std::string_view'`.
- **Workaround:** Flint's JSON views use `str` with `""` for "none".
- **Ideal:** optional fields serialise as `null` (or are omitted) and parse back.

### CF-038 · improvement · `resolved ✓`: `os.ExecResult` fields are undocumented, and `.stdout` hits a libc macro
- **At `466751b`:** `r.stdout`/`r.stderr` work. The renaming does not reach `cpp {}` blocks (CF-065).
- **Repro:** `r := try os.command("ssh-keygen", [...])`, then `r.stdout` → clang
  `no member named '__stdoutp' in 'cfire::os::ExecResult'` on macOS (`stdout` is a macro).
  The real fields are `exit_code`, `stdout_str` and `stderr_str`, which `cfire doc --llm`
  does not list.
- **Ideal:** document the fields; mangle identifiers that collide with C macros.

### CF-039 · bug · `resolved ✓`: `cfire fmt` mis-indents everything after a multi-line raw string in a struct literal
- **At `466751b`:** the formatter treats raw strings as opaque.
- **Repro:** `cfire fmt src/adapters/vault/migrations.cf`. The file pushes
  `Migration{ version: 1, name: "…", sql: \`…multi-line SQL…\` }` into a list. After the
  closing `` ` })``, every following line (the rest of the function and the next function)
  is indented one or two extra levels. The SQL itself is untouched and the code still
  compiles, but the layout is wrong.
  Smaller (cfire 0.9.4): no struct is needed. Two calls `list.push(\`` +
  `CREATE TABLE a (` / `    id TEXT` / `);` + `` `)`` in one function are enough; from
  the second call on, every line gains one level, so the formatter appears to count the
  `(` inside the raw string.
- **Workaround:** Flint does not run `cfire fmt` on `migrations.cf`.
- **Ideal:** the formatter treats a raw string literal as opaque when it tracks nesting.

### CF-040 · bug · `resolved ✓`: `x or []` does not compile with libstdc++
- **At `466751b`:** `or []` lowers with the value type. Flint uses it again.
- **Repro (Debian trixie, clang 19, libstdc++ 14):** `fn f() -> []byte! { … }`, then
  `b := f() or []` → lowers to `f().value_or({})` → `no matching member function for call
  to 'value_or'` (`couldn't infer template argument '_Up'`). libc++ (macOS) accepts it, so
  the code builds on one platform only.
- **Workaround:** `r := f()` then `if r.has_value() { … r.value() … }`
  (`src/application/session.cf`).
- **Ideal:** lower the fallback with the expected's value type:
  `value_or(std::vector<std::uint8_t>{})`.

### CF-041 · bug · `resolved ✓`: `os.command` does not link on Linux
- **At `466751b`:** `environ` is the global one. Flint's key tests call `os.command` again.
- **Repro (Debian trixie, clang 19):** any test that calls
  `os.command("ssh-keygen", ["-l", "-f", p])` → `undefined reference to
  'cfire::os::environ'`. It links on macOS.
- **Cause:** `runtime/core/os.hpp` (`command`, ~line 109) declares
  `extern char** environ;` at block scope inside `namespace cfire::os`, so it names
  `cfire::os::environ`, not the global `::environ` that glibc defines. macOS takes the
  `_NSGetEnviron()` branch instead.
- **Workaround:** `os.exec_output` with fixed arguments in
  `src/adapters/ssh/keys_test.cf`.
- **Ideal:** declare `extern char** environ;` at global scope, or use `::environ`
  from `<unistd.h>`.

### CF-042 · missing · `partly resolved`: no terminal raw mode, window size or signal handlers
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `os.on_signal` now async-signal-safe, raw mode restored on SIGTERM/SIGHUP; no `size()` / `on_resize` API. In part; shim stays (8 tags).
- **At `v0.12.2` (migration step 5):** [read] `os.hpp` unchanged: the terminal is restored at `exit()` only, not on SIGTERM/SIGHUP; `on_signal` runs a `std::function` in the handler; `term_size` falls back to 80×24. **still missing** (9 tags).
- **At `43431f2`:** [read] `os.make_raw` registers an `atexit` hook, so `os.exit()` restores the terminal. Still: nothing restores it on SIGTERM or SIGHUP, and `on_signal` still runs a `std::function` inside the handler. Flint keeps its native raw mode.
- **At `466751b`:** `os.make_raw`, `os.term_size`, `os.on_signal` and `os.poll_fd` exist. Flint keeps its native raw mode: `RawTerminal` restores only at scope exit, not at `exit()` or on SIGTERM/SIGHUP; `on_signal` runs a `std::function` inside the signal handler (not async-signal-safe); `term_size` reports 80 columns when there is no terminal, where Flint needs "unknown".
- **Repro:** an interactive SSH client needs to put stdin in raw mode (`cfmakeraw`),
  restore it on exit or on SIGTERM/SIGHUP, read the window size (`TIOCGWINSZ`), learn
  about resizes (SIGWINCH), and poll stdin with a timeout. `core:os` and `core:cli` have
  none of these, and there is no way to install a signal handler.
- **Workaround:** `src/adapters/process/native/flint_process.hpp` (`raw_enter`,
  `raw_restore`, `window_size`, `take_winch`, `read_input`, `write_fd`), reached from
  `StdioTerminal` in `src/adapters/process/process.cf`.
- **Ideal:** a `core:term` module: `make_raw(fd) -> RawGuard` (restores on drop),
  `size(fd) -> (cols, rows)`, `on_resize(fn)`, and `os.on_signal(sig, fn)`; plus
  `poll(fds, timeout)` for byte streams.

### CF-043 · missing · `declined upstream`: no socketpair, poll or threads for a byte-stream bridge
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (2 tags).
- **At `v0.12.2` (migration step 5):** [read] `net.socketpair()` exists; still no joinable thread. **still missing (declined upstream)** (3 tags).
- **At `43431f2`:** **cfire's decision:** no joinable `Thread` value; concurrency stays structured (`async.scope`). Flint's tunnel stays native.
- **At `466751b`:** `os.socketpair`, `os.poll_fd` and fd reads/writes exist. There is still no joinable thread value to own a bridge's thread, so Flint's tunnel stays native.
- **Repro:** a jump host is a libssh channel that must look like a socket to the next
  libssh session (`SSH_OPTIONS_FD`). That takes a `socketpair`, a thread that `poll`s one
  end and copies bytes to and from the channel under the session's mutex, and a join on
  shutdown. cfire has no socketpair, no poll over raw fds, and its threads cannot be
  stored in a struct and joined later (see CF-026 for the mutex half).
- **Workaround:** `flint_ssh::open_tunnel` / `close_tunnel` in
  `src/adapters/ssh/native/flint_ssh.hpp`, owned by `SshLink.tunnels`.
- **Ideal:** `net.socketpair()`, `os.poll([]Fd, timeout_ms)`, and a joinable
  `Thread` value type.

### CF-044 · bug · `resolved ✓`: `assert_eq` against a slice literal does not compile
- **At `466751b`:** `assert_eq(xs, ["a"])` works. Flint's element-by-element checks are gone.
- **Repro:** in a test, `mut xs: []str = []`, `xs.push("a")`, `assert_eq(xs, ["a"])`.
  The literal lowers to a bare braced list (`{"a"}`), which cannot deduce the template
  parameter of `cfire::assert_binop_at`: `no matching function for call to
  'assert_binop_at'` (cfire 0.9.4).
- **Workaround:** compare the length and then each element
  (`src/application/connect_test.cf`, the host key preference checks).
- **Ideal:** lower a slice literal in `assert_eq`/`assert_ne` to the type of the other
  operand.

### CF-045 · missing · `answered, untested`: no way to list installed fonts
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `monospace_fonts()` returns empty instead of a fake list; non-webui fonts declined. Shim stays (1 tag).
- **At `v0.12.2` (migration step 5):** [read] `webui.monospace_fonts()` now returns family names on macOS, Linux and Windows, but returns a made-up list (`SF Mono`, `Consolas`, …) when it finds none, and needs `ext:webui` (AppKit/GTK) in the fonts adapter. **in part (kept)** (2 tags). Windows: WebView2 build has a list.
- **At `43431f2`:** [read] On macOS `monospace_fonts()` now returns family names (`[NSFont familyName]`, deduplicated), and a free `webui.monospace_fonts()` builds a temporary `App` for it. Flint keeps its adapter, which needs no `App`.
- **At `466751b`:** `app.monospace_fonts()` returns font names on macOS (`Menlo-Regular`, `Menlo-Bold`, …), not the family names CSS takes, and needs an `App`. Flint keeps its CoreText / fontconfig adapter.
- **Needed:** Settings → Terminal lists every installed monospaced font. A webview
  cannot enumerate fonts (WKWebView and WebKitGTK have no Local Font Access API).
- **Workaround:** `src/adapters/fonts/native/flint_fonts.hpp`: CoreText on macOS
  (families with `kCTFontTraitMonoSpace`), `fc-list :spacing=mono family` on Linux.
  CoreText is linked through `flint-native.pc` (CF-031).
- **Ideal:** `ext:webui` (or an `os:fonts` module) returning font families with a
  monospace flag.

### CF-046 · improvement · `answered, untested`: webui RPC handlers run on the UI thread
- **At `466751b`:** `bind_async` added. Flint keeps its workers and events: a session streams output and prompts for its whole life, which a single promise cannot carry.
- **Repro:** a `bind` handler that takes one second (Argon2id at 256 MiB, an SSH dial)
  freezes the window for that second: `handle_ipc_message` calls the handler inline
  from the WKWebView message callback.
- **Workaround:** the GUI driver spawns long work on an `async.scope` worker and
  answers through events (`src/drivers/gui/`). This works: `scope.spawn` from a
  handler and `app.emit` from the worker are both safe. Session workers then need
  their own mailbox for keystrokes and prompt answers (CF-026).
- **Ideal:** document the threading model, and offer `bind_async` that runs the
  handler on a pool and resolves the JS promise when it returns.

### CF-047 · bug · `resolved ✓`: `x or <value>` does not compile when `x` is `void!`
- **At `466751b`:** `void! or value` builds.
- **Repro:** `fn f() -> void! { }` then `_ := f() or false`. The lowering calls
  `value_or(false)` on `std::expected<void, cfire::Error>`, which has no `value_or`
  (cfire 0.9.4).
- **Workaround:** `r := f()` then branch on `r.has_value()`.
- **Ideal:** reject it with a cfire diagnostic, or lower `void! or _` to "ignore the
  error".

### CF-048 · bug · `resolved ✓`: `x = f() or err { … }` ignores the `or` block
- **At `466751b`:** `x = f() or err { … }` runs the block. Flint assigns in place again.
- **Repro:** `mut content := ""` then `content = fs.read_text(path) or err { return
  error("…") }`. The assignment lowers to `content = cfire::fs::read_text(path);` with
  no unwrap and no error branch, and clang rejects assigning a
  `std::expected<std::string, cfire::Error>` to a `std::string` (cfire 0.9.4). The
  declaration form `text := … or err { … }` works.
- **Workaround:** bind to a new name, then assign (`rpc_key_add` in
  `src/drivers/gui/rpc.cf`).
- **Ideal:** lower `or` the same way in assignments and declarations.

### CF-049 · bug · `resolved ✓`: `ext:json` skips struct fields without a `json` tag
- **At `466751b`:** untagged fields use their field name. Generating JSON code for every struct broke one that holds a `webui.App` (CF-066). Flint keeps its tags: they fix the wire names.
- **Repro:** `type P struct { alias: str }`, then `json.parse[P]("{\"alias\":\"web\"}")`
  gives `alias == ""`, and `json.stringify(P{ alias: "x" })` gives `{}` (cfire 0.9.4).
  No error either way, so a request decodes to zero values silently.
- **Workaround:** tag every field that crosses JSON (`HostPatch`, `CredPatch` in
  `src/application`, for the GUI's RPC requests).
- **Ideal:** default to the field name when there is no tag, as Go does, or reject the
  type at compile time.

### CF-050 · improvement · `reopened`: the headless WebView runner throttles timers
- **At `c5b1d4b` (Flint milestone 27, 2026-11-10):** `inactiveSchedulingPolicy` does not hold. `run_macos_webview_test` puts a borderless window at (-2000, -2000), orders it back and pumps `CFRunLoopRunInMode` by hand, so the page reports `document.hidden === true`. Its timers run normally for about a second; then, with no RPC or DOM event to wake it, WebKit suspends the page for good. **Repro:** in a `run_webview_test` page, `const t0 = Date.now(); while (Date.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 50));` never ends (a 1 s loop does); the same page under `app.run()` ends at 5.08 s with no gap over 69 ms. Measured in Flint: a wait that never comes true stopped the run until its cap in 10 runs of 10 offscreen, and failed at its own 20 s in 10 of 10 in the window. **Workaround:** on macOS Flint's e2e run uses `app.run()` (the real window, on screen) with its own cap (`run_e2e_cap`, `FLINT_GUI_E2E_VISIBLE`; D-068); the offscreen runner stays behind `FLINT_E2E_VISIBLE=0`. **Ideal:** `run_webview_test` keeps the page visible to WebKit: a window on screen (ordered front, perhaps fully transparent or minimal), the app's own `[NSApp run]` loop, or an option to pick that over offscreen; and a test in cfire that waits 5 s on timers alone.
- **At `466751b`:** `inactiveSchedulingPolicy` is set and App Nap is held off. Flint's e2e runner already waits on `MessageChannel` posts and was left as is.
- **Repro:** in `run_webview_test`, a page that waits with `setTimeout(…, 50)` in a
  loop slows to about one wake-up every several seconds after a while, because the
  window is never shown and WebKit throttles a hidden page's timers (and never runs
  `requestAnimationFrame`). A UI test that polls the DOM then looks hung.
- **Workaround:** `scripts/gui-e2e.js` waits on `MessageChannel` posts, which are not
  throttled.
- **Ideal:** `run_webview_test` sets `WKPreferences.inactiveSchedulingPolicy = .none`
  (macOS 14+) so the page runs as if visible.

### CF-051 · missing · `declined upstream`: a webui app on macOS has no menu bar
- **At `43431f2`:** **cfire's decision:** the standard macOS menu stays as is, with no opt-out (see CF-073). Flint sets its own menu after webui's.
- **At `466751b`:** webui installs a standard menu, but it puts Close Window on ⌘W, which Flint's page uses to close a tab, and replaces any menu set before `run()` (CF-073). Flint now sets its own menu after webui's.
- **Repro:** run any `ext:webui` app on macOS and press ⌘Q: nothing happens. ⌘C, ⌘V,
  ⌘X, ⌘A and ⌘Z do nothing in the page's text fields either. `App.run()` creates the
  `NSApplication` and the window but never sets `NSApp.mainMenu`, and AppKit delivers
  those keys to a `WKWebView` only through menu items (`terminate:`/`copy:`/`paste:`…).
- **Workaround:** `src/adapters/uievents/native/flint_gui.hpp` (`install_app_menu`)
  sets the standard app / Edit / Window menus before `app.run()`; Quit sends
  `performClose:` so webui's normal close path still runs.
- **Ideal:** webui installs the standard menus itself (app name from `new_app`), and
  takes an optional menu description so an app can add its own items and shortcuts.

### CF-052 · missing · `resolved ✓`: no app icon (or bundle id) for a GUI executable
- **At `466751b`:** `Icon` in `build.cf` puts the icon in the bundle. Flint dropped its `plutil` patch, and a rebuild keeps the icon. `BundleId` exists too; Flint keeps the current id for now.
- **Repro:** `build.Executable("Flint", { Subsystem: "gui", … })` on macOS writes
  `Flint.app/Contents/Info.plist` with no `CFBundleIconFile` and a fixed
  `CFBundleIdentifier` (`com.cfire.Flint`); `build.Executable` takes no icon or
  identifier. The Dock and ⌘Tab show a blank icon. On Linux webui's GTK window has no
  icon either.
- **Workaround:** `scripts/build-gui.sh` copies `assets/app-icon/Flint.icns` into
  `Resources/` and sets `CFBundleIconFile` with `plutil` before signing again.
- **Ideal:** `build.Executable` takes `Icon` (an SVG or PNG it renders per platform:
  `.icns` on macOS, the GTK window icon and a `.desktop` icon on Linux, an `.ico` on
  Windows) and `BundleId`.

### CF-053 · missing · `not adopted`: no clipboard API in `ext:webui` (or anywhere in cfire)
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] Linux `owner-change` guard; image paste declined. Shim stays (10 tags).
- **At `v0.12.2` (migration step 5):** [read] `clipboard_set(text, concealed, clear_after_ms)`; on Linux the clear still checks only webui's own counter, so it erases another app's copy; no image read. **in part (kept)** (9 tags).
- **Reading too (milestone 25 on Linux, 2026-11-10):** WebKitGTK hands the page's paste
  event neither text nor image, and `navigator.clipboard.read()` is refused
  (`NotAllowedError`) because cfire's webview leaves `javascript-can-access-clipboard`
  off (it returns the image when that setting is on). So the core reads it:
  `flint_clip::read_paste` (`gtk_clipboard_wait_for_targets` / `_wait_for_text` /
  `_wait_for_contents("image/png")`, or `_wait_for_image` converted to PNG; NSPasteboard's
  `public.png` on macOS), behind the `Clipboard` port's `clipboard_read`. **Ideal** gains
  `clipboard_get_image() -> (mime, bytes)?`, or a webui option to turn that WebKit setting on.
- **At `43431f2`:** [read] The secret is no longer kept in the app's state map, Linux sets `x-kde-passwordManagerHint`, and the delayed clear runs on the GTK main loop. Still on Linux: the clear (`gtk_clipboard_set_text(cb, "", 0)`) checks only webui's own copy counter, so it also erases whatever another app copied in between. Flint keeps its adapter.
- **At `466751b`:** `app.clipboard_set_secret` works on macOS, but on Linux it sets no password-manager hint, calls GTK from a background thread to clear, and clears without checking that the clipboard still holds the secret. It also keeps the secret in the app's state map. Flint keeps its adapter.
- **Repro:** a desktop app that must put text on the system clipboard from the core,
  not from the page (Flint copies a saved password without sending it to the page,
  D-029), finds no clipboard call in `ext:webui` or `core:*` (cfire 0.9.4). The page's
  `navigator.clipboard` would need the value in JavaScript, and has no way to mark it
  concealed or clear it later.
- **Workaround:** `src/adapters/uievents/native/flint_clipboard.hpp`: NSPasteboard
  through the Objective-C runtime on macOS (`org.nspasteboard.ConcealedType`, cleared
  with `dispatch_after` when `changeCount` is unchanged), GTK 3 `gtk_clipboard_set_with_data`
  on Linux (with the `x-kde-passwordManagerHint` target). Linked through a separate
  pkg-config file, `flint-native-gui`, so the CLI does not load AppKit or GTK (CF-031).
- **Ideal:** `webui.App.clipboard_set(text, { concealed: true, clear_after_ms })` and
  `clipboard_get()`, run on the UI thread, for macOS, GTK and WebView2.

### CF-054 · bug · `declined upstream`: `fs.write_all` is documented as atomic but is not; `fs.rename` is undocumented
- **At `43431f2`:** [ran] `cfire inspect core:fs` no longer calls `write_all` atomic and lists `fs.rename`. **cfire's decision:** no `fs.write_atomic`.
- **At `466751b`:** not in the 466751b batch. Still: `write_all` is not atomic and there is no `fs.write_atomic`.
- **Repro:** `cfire stdlib core:fs` (cfire 0.9.4, also `cfire_stdlib_lookup`) says
  `write_all` "writes a byte slice atomically to disk". `runtime/core/fs.hpp` lowers
  `write_all` and `write_text` to the same `write_bytes`, which truncates and writes in
  place: a crash or a full disk mid-write leaves a truncated file. `fs.rename` exists in
  `fs.hpp` (and type-checks) but is missing from the stdlib reference, so the documented
  API has no way to write a file atomically.
- **Workaround:** none native. `src/adapters/config/atomic.cf` writes `<path>.tmp` with
  `fs.write_text`, then `fs.rename`s it over the target (`ui-state.json`, D-030).
- **Ideal:** document `fs.rename`, fix the `write_all` text, and add
  `fs.write_atomic(path, data)` (temp file in the same folder, fsync, rename).

### CF-055 · bug · `resolved ✓`: `str.bytes()` and `[]byte` are different C++ types
- **At `466751b`:** `str.bytes()`, `base64.decode` and `[]byte` are one type. Flint's copies are gone.
- **Repro:** `mut data: []byte = []; for b in "abc".bytes() { data.push(b) }` passes
  `cfire check`, then clang fails: `no known conversion from 'const std::byte' to
  'unsigned char'`. `str.bytes()` lowers to `std::span<const std::byte>`, `[]byte` to
  `std::vector<std::uint8_t>`. The same split breaks `sha256.hash_bytes(data)` with a
  `[]byte` argument (`no viable conversion … to std::span<const std::byte>`).
- **Also (M08):** `base64.decode` returns `std::vector<std::byte>`, which no `[]byte`
  parameter takes; `tether_b64` in `src/domain/tether.cf` copies it with `u8(b)`.
- **Workaround:** push `u8(b)` (`vault_id` in `src/application/session.cf`); the test
  fake of `Crypto.digest` does not call `sha256` (`src/application/fakes_test.cf`).
- **Ideal:** one byte type, or an implicit view between the two, checked by cfire, not
  by clang.

### CF-056 · bug · `resolved ✓`: a parse error in one file of a package is reported as C++ errors in the others
- **At `466751b`:** the parse error comes first (see CF-016).
- **At `2d8613d`:** the message says why: `'out' is a reserved parameter-intent keyword and cannot be used as a variable name`.
- **Repro:** name a local `out` (a reserved word: the `out` parameter intent) in one
  file of a package, then `cfire test <dir>`. The file is silently left out, and the
  output is clang's `unknown type name 'FakeCrypto'` / `use of undeclared identifier
  'SALT_LEN'` in the *other* files. The real message (`expected 'IDENT', got 'out'`)
  appears only from `cfire check <file>` (or `cfire_check` over MCP), buried among
  the cascade. Hit three times in milestone 07.
- **Workaround:** run `cfire check` on the edited file when a package fails this way.
- **Ideal:** stop at the parse error and print it first; and a message that says `out`
  is reserved (`'out' is a parameter intent and cannot name a variable`).

### CF-057 · bug · `resolved ✓`: `ext:json` ignores the `default:"…"` struct tag
- **At `43431f2`:** [ran] `json.parse` fills a missing field from its `default:` tag (`y=[dflt]`). Flint's settings use it for the fields added after a release (`term_theme`, `lock_after`).
- **At `466751b`:** not in the 466751b batch. Still reproduces (`y` is `""`).
- **Repro:** `type A struct { x: str \`json:"x"\`; y: str \`json:"y" default:"dflt"\` }`,
  then `json.parse[A]("{\"x\":\"1\"}")` succeeds with `a.y == ""` (cfire 0.9.4). The
  language rules (`cfire/INVALID-STRUCT-TAG`) validate `default:` tags at compile
  time, so the tag reads as supported; it only seems to apply to `cli` parsing.
- **Workaround:** a field added to a stored file reads as its zero value in older files,
  and the application layer repairs it: `load_settings` falls back field by field
  (`term_theme`, `src/application/settings.cf`); an empty recent-vault `id` means
  "unknown" (`src/application/session.cf`).
- **Ideal:** `json.parse` fills a missing field from its `default:` tag, or the checker
  warns that `default:` has no effect outside `cli` structs.

### CF-058 · bug · `resolved ✓`: `cfire build <target>` builds every target
- **At `43431f2`:** [ran] In Flint, `cfire build Flint` builds the CLI only, `cfire build FlintGui` the app only, and `cfire build Nope` says `executable 'Nope' not found in …/build.cf`.
- **At `466751b`:** not in the 466751b batch. `cfire build Flint` still builds both targets. It no longer costs Flint the icon (CF-052).
- **Repro:** with two executables in `build.cf` (`Flint` → `build/flint`, `FlintGui` →
  `build/gui/Flint.app`), `cfire build Flint` prints both `✓ Built Native Binary` and
  `✓ Built Native App` (cfire 0.9.4). Rebuilding the app bundle rewrites its fixed
  `Info.plist`, so the icon key `scripts/build-gui.sh` adds (CF-052) is gone: the owner's
  install command (`build-gui.sh && cfire build Flint && ditto …`) installed an app with
  no icon.
- **Workaround:** build the CLI first, then `scripts/build-gui.sh` last
  (`cfire build && scripts/build-gui.sh`), so the bundle is patched after cfire writes it.
- **Ideal:** `cfire build <name>` builds only that target (and says so when the name
  matches none).

### CF-059 · bug · `resolved ✓`: `s.find(x)` on a `str` compiles to `std::string::find` and returns `npos`
- **At `43431f2`:** [ran] `s.find(";")` is a compile error: `unknown str method 'find'; use 'index_of' instead (returns i64 index or -1) (cfire/UNKNOWN-METHOD)`. **cfire's decision:** no `find` alias.
- **At `466751b`:** not in the 466751b batch. Still prints `found at 18446744073709551615`. The checker now treats `str.find` as optional (CF-063), but the runtime still returns `npos`.
- **Repro:** `s := "abc"; i := s.find(";"); if i < 0 { … } else { println("found at {i}") }`
  prints `found at 18446744073709551615` (cfire 0.9.4). `find` is not in the `str`
  method set the docs list (`str.index_of` is, returning `-1`), but the call passes
  through to C++ unchecked, and `i < 0` on the unsigned result is silently always
  false. Found writing the OSC 52 parser (milestone 08): a missing `;` read as found.
- **Workaround:** `str.index_of(s, x)` and `s.contains(x)` (`src/application/terminal.cf`).
- **Ideal:** an unknown method on `str` is a compile error, or `find` returns `i64`
  with `-1` like `index_of`. A comparison of an unsigned value with `< 0` warns.

### CF-060 · bug · `resolved ✓`: a `str` slice passes to no `str` parameter, and cannot be interpolated
- **At `43431f2`:** [ran] `println("{a[0..5]}")`, `"{addr[0..usize(colon)]}"` and `"x ({error_text_of("{e}")})"` all print what they should. Passing a slice to a `str` parameter is a cfire error with a fix-it (`change parameter type to '&str' or convert explicitly with 'str(...)'`). **cfire's decision:** the slice stays a view; no implicit copy. Flint writes `str(addr[0..usize(colon)])` (`src/domain/tether.cf`).
- **At `466751b`:** not in the 466751b batch. Both repros still fail in clang.
- **Repro (cfire 0.9.4):** `fn shout(s: str) -> str { … }` then `shout(a[0..5])` fails in
  clang (`no matching function for call to 'shout'`: the slice is a `std::string_view`,
  the parameter a `const std::string&`). `println("{a[0..5]}")` fails too
  (`basic_format_string … not a constant expression`); inside a `str` field built from
  it (`mut h := "{a[0..5]}"` assigned to a struct) the text is kept literally when the
  slice bounds hold a cast (`"{addr[0..usize(colon)]}"` came out as that literal).
  Default parameters are documented as read-only borrows, so a view reads as fine.
  An interpolation holding a call with a quoted, interpolated argument
  (`"x ({error_text_of(\"{e.message()}\")})"`) is also printed literally, braces and all.
- **Workaround:** bind the slice first, then copy it by interpolation:
  `head := addr[0..usize(colon)]; host := "{head}"` (`src/domain/tether.cf`).
- **Ideal:** a `str` slice converts to `str` where one is expected (or `str` borrows
  lower to `std::string_view`), and interpolation takes any expression.

### CF-061 · bug · `resolved ✓`: `x := f() or []` builds with libc++ but not libstdc++
- **At `466751b`:** same fix as CF-040.
- **Repro (cfire 0.9.4):** `sealed := crypto.seal(k, data, []) or []` where `seal`
  returns `[]byte!` lowers to `….value_or({})`. Apple clang with libc++ accepts it; on
  Linux (clang with libstdc++ 14) it fails: `no matching member function for call to
  'value_or'` (`couldn't infer template argument '_Up'`). `cfire check` passes on both,
  so the break only shows in the Linux run.
- **Workaround:** test `has_value()` and take `.value()` (`tseal` in
  `src/application/tether_test.cf`).
- **Ideal:** emit the default with its type (`value_or(std::vector<std::uint8_t>{})`).
---

The entries below were found moving Flint to cfire `466751b` (milestone 09, 2026-11-06).

### CF-062 · bug · `resolved ✓`: `[]byte` changed C++ type with no diagnostic from cfire
- **At `43431f2`:** [ran] `msg: []byte = [7, 7]` and `buf[0] = x` (a `u8`) are cfire errors: `cannot use integer/u8 value in '[]byte' literal without explicit 'byte(...)' conversion (cfire/TYPE-MISMATCH)`. The assignment's diagnostic points at column 1 of the line.
- **Repro (466751b):** `msg: []byte = [7, 7]` and `buf[i] = u8(x)` passed `cfire check` and
  built at `3963814`; now clang fails (`no matching constructor for initialization of
  'std::vector<std::byte>'`, `assigning to 'std::byte' from incompatible type
  'std::uint8_t'`). `cfire check` still passes, so the break shows only in clang.
- **Context:** the change itself is the fix for CF-021/CF-055 and is welcome. Flint migrated
  ~40 sites: `byte(n)` literals, `[]byte("text")`, `str(bytes)`, and `cfire::c_arg(v.data())`
  to hand a `[]byte` to a C API taking `unsigned char*`.
- **Ideal:** `cfire check` reports an integer literal or a `u8` stored into `[]byte` with a
  fix-it (`byte(...)`), and the changelog says `[]byte` now lowers to `std::byte`.

### CF-063 · bug · `resolved ✓`: the checker takes `os.getenv` for an optional (false `NULL-DEREF`)
- **At `43431f2`:** [ran] `override := os.getenv("X")` then `.len()` builds. Flint dropped its 8 type annotations.
- **Repro (466751b):** `override := os.getenv("X")` then `if override.len() > 0 { … }` →
  `member access on potentially null pointer 'override' without '!= none' guard
  (cfire/NULL-DEREF)`. `os.getenv` returns `str` (`runtime/core/os.hpp`), but
  `expr_returns_optional_sema` (`src/sema.hpp`) lists `getenv` by name as optional. The
  same list marks `str.find` optional, while it still returns `npos` at run time (CF-059).
- **Workaround:** annotate the binding: `override: str = os.getenv("X")` (5 files).
- **Ideal:** derive optionality from the declared signature, not from a list of names.

### CF-064 · bug · `resolved ✓`: `os.getpid()` no longer compiles
- **At `43431f2`:** [ran] `os.getpid()` returns the pid. Flint's tests use it for unique names again.
- **Repro (466751b):** `"{os.getpid()}"` → clang `no member named 'getpid' in namespace
  'cfire::os'`. At `3963814` the call passed through to `::getpid()`. `core:os` never
  documented it, but nothing in cfire rejects it either.
- **Workaround:** a random tag (`hex.encode(rand.bytes(4))`) for unique test names.
- **Ideal:** `os.getpid() -> i64`, or a cfire diagnostic for an unknown `os.` member.

### CF-065 · bug · `declined upstream`: a struct field named `stdout` is renamed, but not inside `cpp {}`
- **At `43431f2`:** **cfire's decision:** `cpp {}` blocks stay verbatim C++. Flint keeps filling locals in the block.
- **Repro (466751b):** `type ExecChunk struct { stdout: str }`, then
  `cpp { read(chunk.stdout); }` → clang `no member named '__stdoutp' in 'ExecChunk'`.
  The CF-038 fix emits the field as `stdout_cf_`; the text of a `cpp {}` block is left as
  written, so it names a field that no longer exists.
- **Workaround:** the block fills locals and the struct is built in cfire
  (`link_channel_read` in `src/adapters/ssh/link.cf`).
- **Ideal:** rename identifiers inside `cpp {}` too, or report the mismatch in `cfire check`.

### CF-066 · bug · `resolved ✓`: every struct gets JSON code, including ones that hold a `webui.App`
- **At `43431f2`:** [ran] A struct holding a `webui.App` builds with no tag. Flint dropped its three `json:"-"`.
- **Repro (466751b):** `type Sink struct { app: webui.App }` in a program that imports
  `ext:webui` → clang `the supplied type is not formattable` from the generated
  `stringify_struct<Sink>`. The CF-049 fix registers all structs for JSON, even those that
  are never serialised and hold non-serialisable types.
- **Workaround:** tag the field `` `json:"-"` `` (`src/adapters/uievents/`).
- **Ideal:** generate JSON code only for structs that reach `json.*` or an RPC, or skip
  fields whose type has no JSON form.

### CF-067 · bug · `resolved ✓`: `xs.push([a, b])` no longer compiles
- **At `43431f2`:** [ran] `rows.push(["a", "b"])` builds. Flint pushes row literals directly. A nested literal with no declared type is a separate gap: **CF-091**.
- **Repro (466751b):** `mut rows: [][]str = []` then `rows.push(["a", "b"])` → clang
  `no matching function for call to 'vec_push'`. `push` now lowers to the template
  `cfire::vec_push(vec, U&& val)`, which cannot deduce a braced list.
- **Workaround:** `row: []str = ["a", "b"]; rows.push(row)` (`src/drivers/clicmd/output.cf`).
- **Ideal:** lower the literal with the element type (`std::vector<std::string>{…}`), as
  the CF-040 fix does for `or []`.

### CF-068 · bug · `resolved ✓`: errors in one file of a package are reported against the test file
- **At `43431f2`:** [ran] A clang error in `a.cf` while running `cfire test` on its package is reported as `a.cf:4:16`, not against the test file.
- **Repro (466751b):** a compile error at `src/adapters/ssh/link.cf:188` while running
  `cfire test src/drivers/cli` is printed as `src/drivers/cli/import_test.cf:188:68`. The
  line is right, the file is the test file being run. Found throughout the migration.
- **Ideal:** keep each source file's name in the `#line` directives of the merged unit.

### CF-069 · bug · `resolved ✓`: **`sqlite.open_encrypted` writes a plaintext database**
- **At `43431f2`:** [ran] With SQLCipher present the file is encrypted (see CF-007). [read] Without it, `open_encrypted` returns `sqlite.open_encrypted requires SQLCipher …` instead of writing plaintext; not run, since this Mac has SQLCipher.
- **Repro (466751b):** `sqlite.open_encrypted("/tmp/x.db", "pw")`, create a table, insert
  `"TOP-SECRET-PAYLOAD"` → succeeds; the file starts with `SQLite format 3` and the value is
  readable with `grep`. `ext:db/sqlite` links the system `sqlite3`, which ignores
  `PRAGMA key` silently. The response to CF-007 says the build detects SQLCipher and sets
  `-DSQLITE_HAS_CODEC`; that code is not in `src/buildsys.hpp`.
- **Ideal:** link SQLCipher whenever `open_encrypted` is used, and fail (at build time, or
  at open with `PRAGMA cipher_version` empty) when it is not available. Never fall back to
  plaintext.
- **Flint:** unaffected (its own SQLCipher adapter, CF-007).

### CF-070 · bug · `resolved ✓`: `ext:crypto/sodium` falls back to other algorithms without libsodium
- **At `43431f2`:** [read] Without libsodium, `ext:crypto/sodium` stops at `#error "ext:crypto/sodium requires libsodium …"`; the fallback code is gone. Not run without libsodium. A new, smaller problem in the same module: **CF-090**.
- **Source (466751b):** `runtime/core/sodium.hpp`. Without `CFIRE_SODIUM_NATIVE`,
  `sodium.argon2id` returns PBKDF2-SHA256 of a modified salt (not Argon2id, not
  memory-hard, a different output), and `xchacha20poly1305_*` use a hand-written
  ChaCha20/Poly1305. The caller cannot tell which one ran.
- **Why it matters:** a vault sealed on a machine without libsodium cannot be opened on
  one with it, and is weaker than its code says.
- **Ideal:** no fallback: a build error when libsodium is missing.
- **Flint:** unaffected (its own libsodium adapter, CF-006; Principle 4 forbids
  hand-rolled cryptography).

### CF-071 · bug · `resolved ✓`: `ext:keychain` does not persist on Linux and leaks the secret
- **At `43431f2`:** [ran, macOS; read, Linux] See CF-008: errors are returned, `get` reads the Secret Service, the secret goes through stdin, and the in-memory store is compiled only into test builds.
- **Source (466751b):** `runtime/core/keychain.hpp`.
  - Linux `get` never asks the Secret Service: it reads only an in-process map, so after a
    restart every lookup is "not found".
  - Linux `set` runs `printf '%s' '<secret>' | secret-tool store …` through `std::system`:
    the secret is visible in the process list, and a `'` in it breaks the command (shell
    injection). The exit status is ignored, and nothing is stored without
    `DBUS_SESSION_BUS_ADDRESS`, still returning success.
  - macOS `set` ignores the `SecItemAdd` status, so a refused write reports success.
  - Every secret is also kept in a process-global plaintext map for the life of the process.
  - `CFIRE_HEADLESS_TEST=1` in the environment silently switches a production binary to the
    in-memory store (the same switch turns `ext:net/ssh` into its mock server).
- **Ideal:** libsecret's C API (`secret_password_store_sync`/`lookup_sync`), errors
  returned, `[]byte` secrets, no in-memory copy, and test mode chosen at build time.
- **Flint:** unaffected (its own adapter, CF-008).

### CF-072 · bug · `partly resolved`: reinstalling over an existing binary on macOS kills it; the installer cannot pin a build
- **At `43431f2`:** [ran] Reinstalling over the existing `~/.local/bin/cfire` on macOS works (temp file + `mv -f`), `CFIRE_VERSION` takes a commit, and the SHA reaches `--version`. Still: the installer copies the new runtime over `~/.cfire/runtime` without clearing it, so headers removed upstream stay behind (Flint's docs say to delete the folder first); and `make install` is broken: **CF-086**.
- **Repro:** `cp new/cfire ~/.local/bin/cfire` over the existing file (what `install.sh`
  does), then `cfire --version` → killed with SIGKILL (exit 137). macOS caches the code
  signature per file; `rm` before `cp` (a new file) works.
- **Also:** `install.sh` builds a GitHub tarball (no `.git`), so the CF-011 SHA is `dev`;
  and `CFIRE_VERSION` only takes a branch (`refs/heads/…`), so a commit or tag cannot be
  installed.
- **Ideal:** install to a temp name and `mv` it into place; accept a commit or tag; pass
  the SHA to `make` (`GIT_SHA=…`); publish tagged releases.

### CF-073 · bug · `declined upstream`: webui's built-in macOS menu takes ⌘W from the page, with no opt-out
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (1 tag).
- **At `v0.12.2` (migration step 5):** [read] webui still installs Window → Close Window on ⌘W, no opt-out. **still open (declined upstream)** (2 tags).
- **At `43431f2`:** **cfire's decision:** the standard macOS menu, ⌘W included, stays with no opt-out. Flint keeps installing its own menu after `run()`.
- **Repro (466751b):** `App.run()` now always sets `NSApp.mainMenu` (the CF-051 fix), with
  Window → Close Window on ⌘W and Quit on a handler of its own. An app whose page uses ⌘W
  (Flint closes a terminal tab with it) gets the window closed instead. A menu the app
  set before `run()`, as Flint did for CF-051, is replaced.
- **Workaround:** Flint queues its own menu on the main queue before `run()`, so it is set
  after webui's and replaces it (`install_app_menu` in
  `src/adapters/uievents/native/flint_gui.hpp`).
- **Ideal:** a way to turn the built-in menu off, or to declare which shortcuts the page
  owns; Quit through the same close path as the window's close button.

### CF-074 · bug · `partly resolved`: `cfire ide claude` writes LSP files Claude Code never loads
- **At `43431f2`:** [ran] The cfire repository ships a marketplace with one LSP-only plugin (`claude plugin validate` passes, one warning: the README has no install line), and every file now says `cfire`, not an absolute path; `.mcp.json` is unchanged in shape and MCP is no longer in `plugin.json`. Still: `cfire ide claude` writes `.lsp.json`, `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` into the project, where Claude Code does not read them; it does not run or print the marketplace install commands; and `cfire ide --status` reports Claude Code `[configured]` from the environment, without checking that the plugin is installed. [ran, 2026-11-07] Installed the way the plugin is meant to be (`/plugin marketplace add gsandoval/cfire`, `/plugin install cfire@cfire`), the LSP starts in Claude Code on Flint: go-to-definition on `host_target` in `src/drivers/clicmd/output.cf:165` lands on its declaration at line 127. So the marketplace is the working path; what is left is `cfire ide claude` itself.
- **At `2d8613d`:** the commit answers the review's E7 by writing `.lsp.json` and
  `.claude-plugin/plugin.json` into the project. `cfire lsp` itself works well on Flint:
  go-to-definition across files (`src/drivers/gui/main.cf` → `rpc.cf:240`), references
  and hover (with the signature and the lowered C++). Only the Claude Code wiring is wrong.
- **Repro:** in an empty git repo, `cfire ide claude`. It reports
  `Claude Code (.mcp.json + .lsp.json + .claude-plugin/plugin.json + .claude/rules/cfire.md)`.
  Then `claude plugin list` in that folder (Claude Code 2.1.319) lists only the LSP
  plugins installed at user scope (`clangd-lsp`, `gopls-lsp`, `swift-lsp`); `cfire` is
  not among them, and no `cfire` LSP starts. `claude plugin validate .` accepts the
  manifest (one warning: no `author`), so the files are well formed; they are just never
  read.
- **Why:** Claude Code reads `.lsp.json` and `lspServers` only from a **plugin's** root,
  and a plugin loads only when it is installed from a marketplace (`/plugin marketplace
  add …`, then `/plugin install <name>@<marketplace>`) or passed with
  `claude --plugin-dir <path>` for one session. A `.claude-plugin/plugin.json` at the root
  of the project being edited is not picked up
  ([plugins reference](https://code.claude.com/docs/en/plugins-reference)).
  This is how the official LSP plugins work: `gopls-lsp@claude-plugins-official` is a
  plugin with an `lspServers` entry and nothing else.
- **Side effects of the current output:**
  - `.mcp.json` now holds the absolute path of the binary
    (`/Users/<user>/.local/bin/cfire`) where it used to hold `cfire`. The file is usually
    committed, so it breaks for every other contributor and for CI. Same in
    `.lsp.json`, `plugin.json` and the rules file (`powered by /Users/<user>/… mcp`).
  - `plugin.json` declares the `cfire` MCP server again. If the plugin were loaded, the
    session would get two `cfire` MCP servers.
  - `cfire ide --status` counts Claude Code as configured once `.mcp.json` and `.lsp.json`
    exist, and the rules file tells agents to "prefer LSP semantic lookups over raw text
    `grep`", so an agent is sent to an LSP that is not there.
- **Workaround:** none in Flint, on purpose. Flint keeps its `.mcp.json` (bare `cfire`)
  and its rules file as they are, and waits for this entry rather than patching it
  locally.
- **Ideal:** ship cfire's LSP to Claude Code the way the official LSP plugins are shipped:
  1. A marketplace in the cfire repo (`.claude-plugin/marketplace.json`) with one plugin,
     e.g. `cfire-lsp`, whose `plugin.json` has only `lspServers`:
     `{"cfire": {"command": "cfire", "args": ["lsp"], "extensionToLanguage": {".cf": "cfire"}}}`.
     The bare `cfire` resolves through `PATH`, so nothing machine-specific is written.
  2. Install it once per machine: `/plugin marketplace add gsandoval/cfire` and
     `/plugin install cfire-lsp@cfire` (or `claude plugin install … --scope user`). One
     install covers every cfire project.
  3. `cfire ide claude` runs or prints those two commands instead of writing `.lsp.json`
     and `.claude-plugin/`; for a team repo it can add the marketplace to
     `.claude/settings.json` (`extraKnownMarketplaces` + `enabledPlugins`) so collaborators
     are offered it.
  4. Keep `.mcp.json` for MCP (with a bare `cfire`), and leave MCP out of the plugin.
  5. `cfire ide --status` checks `claude plugin list` for the plugin, not files on disk.

### CF-075 · bug · `resolved ✓`: the runtime's system simdjson does not compile on Ubuntu 24.04 with clang 19
- **At `43431f2`:** [read] `cfire build` and `cfire doctor` now name the problem (`system simdjson 3.x is incompatible with Clang 19 …`) and look in `~/.local` first. The check also refuses versions that build: **CF-087**.
- **At `2d8613d`:** every `cfire build` links `-lsimdjson` and includes the system
  `simdjson.h`. Ubuntu 24.04 (and Zorin OS 18, built on it) ships simdjson **3.6.4**; with
  its `clang-19` package, any program fails in the header:
  `/usr/include/simdjson.h:6226:13: error: no member named 'print_newline' in
  'base_formatter<formatter>'` (also `print_indents`, `print_space`). Homebrew (4.6.x) and
  Debian trixie are fine.
- **Repro:** Zorin OS 18.1, `apt install libsimdjson-dev clang-19`, cfire `2d8613d` built with
  `clang++-19`; `cfire build` in Flint (or any project that uses `json`).
- **Workaround (Flint's Zorin box):** simdjson 4.6.6's single-header release built as a
  static library in `~/.local` (`clang++-19 -O2 -std=c++17 -c simdjson.cpp`, `ar rcs
  libsimdjson.a`), found through `CPLUS_INCLUDE_PATH=~/.local/include` and
  `LIBRARY_PATH=~/.local/lib`. Documented in Flint's *Build from source*.
- **Ideal:** vendor simdjson in `runtime/vendor` (it is one header and one source file),
  or state and check a minimum version with a clear error.

### CF-076 · bug · `resolved ✓`: a failed clang AST ingestion prints the whole AST as JSON
- **At `43431f2`:** [ran] A header calling an undeclared function prints clang's diagnostic only (5 lines, 653 bytes).
- **At `2d8613d`:** when ingesting an `import cpp` header fails, the error message is
  followed by the AST dump: 11.7 million lines for `flint_ssh.hpp`, so the one useful line
  (`error: use of undeclared identifier 'ssh_channel_get_exit_state'`) is lost unless the
  log is searched for `error:`.
- **Repro:** a header that calls a function the installed library lacks (Flint against
  libssh 0.10), then `cfire build`.
- **Ideal:** print clang's diagnostics only; keep the dump behind a verbose flag.

### CF-077 · gap · `partly resolved`: `ext:webui` file dialogs are macOS-only and silently return "" on Linux
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] GTK chooser gets its parent window; dialogs still return `str` (not `str?!` as cfire's plan says). To run on Zorin (4 tags).
- **At `v0.12.2` (migration step 5):** [read] webui's GTK dialogs still have no parent window (`nullptr`); cancel and "no dialog" are both `""`. **in part (kept)** (4 tags).
- **At `43431f2`:** [read] `open_file_dialog`, `save_file_dialog` and `message_dialog` use `GtkFileChooserDialog` / `GtkMessageDialog` on Linux and Win32 dialogs on Windows. Still: the GTK dialogs have no parent window (`nullptr`), so they are not modal to the app's window and can open behind it; and every platform still returns `""` both for "cancelled" and for "no dialog here". Flint keeps its adapter, modal over the active window.
- **At `2d8613d`:** `open_file_dialog`, `save_file_dialog` and `message_dialog`
  (`runtime/core/webui.hpp`) have an `NSOpenPanel`/`NSSavePanel`/`NSAlert` body under
  `__APPLE__`; every other platform returns `""` (or nothing) without showing a window.
  The caller cannot tell "not supported" from "cancelled".
- **Repro:** on Zorin OS 18 (GTK 3, WebKitGTK 4.1), Flint's *Create a vault* → **Choose…**:
  nothing opens. Docker/Xvfb runs never hit it, since gui-e2e types the path.
- **Workaround:** `src/adapters/uievents/native/flint_dialog.hpp` runs a modal
  `GtkFileChooserDialog` over the active window on Linux; the GUI driver uses it there and
  keeps webui's panels on macOS.
- **Ideal:** GTK 3 file choosers and a `GtkMessageDialog` in webui on Linux (Windows:
  `IFileDialog`), and an error for "no dialog on this platform" instead of `""`.

### CF-078 · missing · `resolved ✓`: a struct field default cannot be a negative literal
- **At `43431f2`:** [ran] `a: i32 = -1` and `b: f64 = -2.5` are accepted as field defaults. `SshConn.sock` defaults to -1 and its `owns_sock` flag is gone.
- **At `2d8613d`:** `type C struct { a: i32 = 7 }` parses; `a: i32 = -1` fails with
  `unexpected token '-' in expression`.
- **Repro:** `cfire check` on `type C struct { a: i32 = -1 }`.
- **Workaround:** `SshConn` (`src/adapters/ssh/libssh.cf`) marks the socket it owns with
  a `bool` (zero-initialised to `false`) next to the descriptor, since a zero-initialised
  `i32` is fd 0, not "no socket".
- **Ideal:** any constant expression as a field default, `-1` included.

### CF-079 · missing · `declined upstream`: no `if` expression
- **At `43431f2`:** **cfire's decision:** `if` stays a statement; `match` is the expression form.
- **At `2d8613d`:** `x := if c { a } else { b }` fails with `unexpected token 'if' in
  expression`.
- **Repro:** `cfire check` on `fn f(c: bool) -> i32 { x := if c { 1 } else { 2 }; return x }`.
- **Workaround:** a `mut` local assigned in an `if` statement (`ssh_dial_over`).
- **Ideal:** `if` as an expression, or a ternary.

### CF-080 · bug · `resolved ✓`: the test runner's descriptor-leak check flags the system resolver
- **At `43431f2`:** [ran] A test that resolves `localhost` through `import cpp` passes. It passes because the canary no longer runs for any package with an `import cpp` (**CF-089**), not because of a warm-up.
- **At `2d8613d`:** every `test` block fails with `resource leak canary (test leaked 2
  open file descriptor(s))` when it is the first code in the process to resolve a name
  on macOS. `getaddrinfo("localhost")` opens two sockets to mDNSResponder and keeps them
  for the life of the process (a plain C++ program shows 3 → 5 descriptors after the
  first lookup, 5 after the second). They are not the test's to close.
- **Repro:** a `test` block that calls `getaddrinfo("localhost", …)` (through
  `import cpp`) and frees the result.
- **Workaround:** the SSH adapter's tests dial numeric addresses
  (`src/adapters/ssh/libssh_test.cf`); `scripts/cli-e2e.sh` dials `localhost` in a
  separate process.
- **Also GLib's D-Bus connections (M11b, Linux):** a test that subscribes to a
  screensaver signal on a private session bus passes its assertions and fails the canary
  with 4 leaked descriptors (`g_bus_get_sync` keeps the system and session connections
  and GLib's worker wakeups for the life of the process). The check moved to
  `scripts/serve-e2e.sh`, against the running app.
- **Ideal:** take the descriptor baseline after a warm-up of process-lifetime system
  handles (resolver, keychain), or let a test opt out of the check with a reason.

### CF-081 · missing · `deferred upstream`: no Unix domain socket listener and no peer credentials
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `core:net/ipc` exists since `v0.12.2` (redesign, ROADMAP §5); unchanged (19 tags).
- **At `v0.12.2` (migration step 5):** [read] new `core:net/ipc`: `0600` Unix sockets and Windows named pipes, `peer_credentials()`. The plan names it as a ROADMAP item, not part of the move (rule 4). **fixed differently** (14 tags). Windows: the Windows half (named pipes) is step 6's question.
- **At `43431f2`:** **Deferred by cfire** (P3): `net.listen_unix`, `net.connect_unix` and `conn.peer()`. Flint keeps `flint_ipc.hpp`.
- **At `2d8613d`:** `ext:net` offers TCP only (`listen_tcp`, `connect_tcp`); `AF_UNIX` appears
  only as a `socketpair` fallback inside sandboxes. Nothing binds or connects a path, sets
  its mode, or reports who is on the other end (`SO_PEERCRED` on Linux, `getpeereid` and
  `LOCAL_PEERPID` on macOS). `core:os` has `socketpair` and `poll_fd`, not `bind`/`accept`.
- **Repro:** `cfire_stdlib_lookup ext:net`; no `listen_unix`, no `peer_uid`.
- **Why Flint needs it:** the app serves the unlocked vault to the CLI over a socket that
  only the same user may use (D-038, Principle 11). A loopback TCP port is reachable by
  every user on the machine and tells the server nothing about the caller.
- **Workaround:** `src/adapters/ipc/native/flint_ipc.hpp` (listen with mode 0600, clear a
  stale socket, never remove a non-socket file, accept with a deadline, peer uid and pid
  from the kernel, 4-byte length-prefixed frames under a deadline, no `SIGPIPE`), wrapped
  by `src/adapters/ipc/ipc.cf`.
- **Ideal:** `net.listen_unix(path, mode = 0o600) -> UnixListener!`,
  `net.connect_unix(path, timeout_ms) -> UnixConn!`, and `conn.peer() -> Peer{uid, gid,
  pid}!` on both; a named pipe with the caller's SID on Windows under the same API.

### CF-082 · missing · `partly resolved`: no tray / menu bar icon in `ext:webui`
- **Used in milestone 14** [ran on macOS]: `set_tray`, `add_tray_item`, `set_hide_on_close`
  and `show_window` drive Flint's menu bar icon (`src/drivers/gui/window.cf`), with no
  native code; the close button sends `window:close_requested` to `app.on`. What is left:
  (1) Linux still gets a `GtkStatusIcon` (below), so Flint also shows its window when
  launched a second time; (2) tray items are fixed at start, with no way to change a title
  or disable an item (a "Lock Vault" with no vault unlocked); (3) a window hidden by the
  close button is not shown again by a Dock click (CF-097).
- **At `43431f2`:** [read] `set_tray`, `add_tray_item`, `hide_window`, `show_window` and `set_hide_on_close` exist. macOS uses `NSStatusItem`. Linux uses `GtkStatusIcon`, deprecated since GTK 3.14: it is an XEmbed tray icon, which Wayland sessions do not show and GNOME shows only with an extension (Zorin's desktop is GNOME). An AppIndicator / `StatusNotifierItem` is what Linux desktops show today. To settle at milestone 14's plan.
- **At `2d8613d`:** `ext:webui` has an app menu (`add_menu_item`) and a window icon
  (`set_icon`), but no status item: nothing like `NSStatusItem` on macOS or an
  AppIndicator / `StatusNotifierItem` on Linux, and no way to close the window while the
  app keeps running.
- **Repro:** `cfire_stdlib_lookup tray` → no match; `cfire_stdlib_lookup ext:webui` lists
  no status item or "hide window" call.
- **Why Flint needs it:** milestone 14 keeps Flint in the menu bar with the window closed
  and locked while it serves approved grants (D-038).
- **Workaround:** none yet; to be decided at milestone 14's plan (a native adapter, or a
  cfire change).
- **Ideal:** `app.tray(icon_path, tooltip)` with `tray.add_item(title, event)`,
  `app.hide_window()` / `app.show_window()`, and an option for the window's close button
  to hide instead of quit.

### CF-083 · missing · `resolved ✓`: a task cannot spawn into the scope it runs in
- **At `43431f2`:** [ran] A task that spawns into its own scope compiles and `with_scope` joins both (`sum=3`). Flint has not used it yet: the socket server's fixed acceptors (`SERVE_ACCEPTORS`) are for milestone 12's plan.
- **At `2d8613d`:** inside `async.scope(workers: N) |scope| { scope.spawn || { … } }`, a
  closure given to `scope.spawn` that calls `scope.spawn` again does not compile: the
  capture copies `cfire::async::Scope`, whose `std::vector<std::future<void>>` member has
  no copy constructor (`no matching function for call to '__construct_at'`, "in implicit
  copy constructor for 'cfire::async::Scope'").
- **Repro:** `async.scope(workers: 4) |scope| { scope.spawn || { scope.spawn || {} } }`.
- **Why Flint needs it:** the app's socket server accepts on one task and would answer
  each client on a task of its own.
- **Workaround:** the accept loop answers one client at a time on its own task
  (`src/drivers/gui/main.cf`, `serve.cf`); commands on one vault run one at a time
  anyway (the vault holder's lock), and the CLI asks every secret before it connects,
  so no client holds the loop while a person types. **From M11b** a `flint connect`
  holds its connection for hours, so the app starts several accept loops on the same
  listener (`SERVE_ACCEPTORS`), each answering one client at a time: that many clients
  at once, a fixed number of workers taken for good.
- **Ideal:** capture the scope by reference (it outlives every task it joins), or a
  `scope.handle()` that tasks can spawn through.

### CF-084 · missing · `declined upstream`: no way to hear screen lock, sleep or idle from the OS
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (7 tags).
- **At `v0.12.2` (migration step 5):** [read] nothing new. **still missing (declined upstream)** (7 tags).
- **At `43431f2`:** **cfire's decision:** screen lock, sleep and wake are application-specific native concerns. Flint keeps `flint_sysevents.hpp`.
- **At `2d8613d`:** neither `core:os` nor `ext:webui` reports that the screen locked, that
  the computer is going to sleep, or that the user is idle. `os.on_signal` covers POSIX
  signals only; the webview's run loop is not reachable from cfire.
- **Repro:** `cfire_stdlib_lookup ext:webui`, `core:os`: no `on_screen_lock`, `on_sleep`,
  `idle_seconds`.
- **Why Flint needs it:** the vault auto-locks on screen lock and on sleep (spec v3,
  milestone 11b, D-042).
- **Workaround:** `src/adapters/uievents/native/flint_sysevents.hpp`: on macOS the
  distributed notification `com.apple.screenIsLocked` and `IORegisterForSystemPower`
  (linked through `flint-native-gui.pc`, CF-031); on Linux logind's `Session.Lock` and
  `Manager.PrepareForSleep` and the screensavers' `ActiveChanged` over GIO. The callbacks
  only bump counters that a cfire timer reads, so no native callback calls into cfire.
  Idle time is Flint's own (page activity and socket requests), not the OS's.
- **Ideal:** `webui.App.on_system(fn(event: SystemEvent))` with `ScreenLocked`,
  `WillSleep`, `Woke`, delivered on the UI thread like other webui events.

### CF-085 · bug · `partly resolved`: `shared[T]` cannot be built or used from cfire
- **At `43431f2`:** [ran] Field reads and method calls through a `shared[T]` field (`self.link.bump()`, `t.link.n`) and on a `shared[T]` local (`s.bump()`, `s.n`) work. `shared(v)` is a cfire error with a fix-it to `make[shared[T]](v)` (**cfire's decision**: one constructor). Still: a local copied from a field loses the deref: `other := t.link` then `other.n` → clang `no member named 'n' in 'std::shared_ptr<L>'`.
- **At `2d8613d`:** `shared(L{ n: 1 })` → `use of undeclared identifier 'shared'`; a method
  call through a `shared[L]` field (`self.link.bump()`) → `no matching function for call
  to 'cfire_method_bump'` (`std::shared_ptr<L>` → `L&`); a field read (`self.link.n`) →
  `no member named 'n' in 'std::shared_ptr<L>'; did you mean to use '->'`.
- **Repro:** `type L struct { n: i64 }` / `fn (mut self: L) bump() { self.n = self.n + 1 }`
  / `type T struct { link: shared[L] }` / `fn (mut self: T) go() { self.link.bump() }`.
- **Why Flint needs it:** the socket relay's terminal, prompter and output ports would
  share one connection state (M11b).
- **Workaround:** each port holds its own copy of the state (`src/adapters/ipc/relay.cf`);
  the copies share only the descriptor, which is enough because prompts end before the
  shell starts.
- **Ideal:** a constructor (`shared(v)` or `make_shared[T](v)`) and auto-deref of a
  `shared[T]` for field access and method calls, as for `own[T]`.

---

The entries below were found moving Flint to cfire `43431f2` (milestone 11c, 2026-11-07).

### CF-086 · bug · `resolved ✓`: `make install` fails: its temp file name changes between recipe lines
- **Resolved at `v0.12.2` (migration step 5):** `packaging/vault-server/Dockerfile` installs cfire's published `v0.12.2` Linux archive (SHA-256 pinned per architecture), as `scripts/linux/Dockerfile` has since step 4: no source build, so no `make` at all and no install by hand. The image builds and serves (`401` without the token, upload, download, `304`, `409`, a label, a restart keeps the vault).
- **At `v0.12.2` (migration step 5):** [read] the recipe is one shell line now (`cp … && chmod … && mv …`, `Makefile:81`). **fixed** (1 tag).
- **At `c5b1d4b`:** [read] Unchanged: the `install` recipe still names its temp file `.cfire.tmp.$$$$` on three recipe lines, each its own shell. The Linux image still installs by hand.
- **Repro (43431f2):** `make install PREFIX=/usr/local CXX=clang++` (Debian trixie, in
  Flint's Linux image) →
  `cp cfire /usr/local/bin/.cfire.tmp.$$` then `chmod: cannot access
  '/usr/local/bin/.cfire.tmp.33': No such file or directory`,
  `make: *** [Makefile:30: install] Error 1`.
- **Cause:** the CF-072 fix names the temp file `.cfire.tmp.$$$$` on three recipe lines
  (`Makefile:29–31`). Make runs each line in its own shell, so `$$` is a different pid on
  each: `cp` writes one name and `chmod` and `mv` look for another. `install.sh` does the
  same in one shell, so it works.
- **Workaround:** Flint's image runs `make build` and installs the binary, `runtime/` and
  `pkg/` by hand (`scripts/linux/Dockerfile`).
- **Ideal:** one shell for the three commands (`cp … && chmod … && mv …` on one line, or
  `.ONESHELL`), or `install -m 755 cfire $(DESTDIR)$(PREFIX)/bin/.cfire.tmp && mv -f …`
  with a fixed name.

### CF-087 · bug · `resolved ✓`: the simdjson check refuses versions that build
- **Resolved at `v0.12.2` (migration step 5):** both images drop simdjson 4.6.6 in `~/.local` and its `CPLUS_INCLUDE_PATH`/`LIBRARY_PATH`, and `scripts/linux/Dockerfile` drops `libsimdjson-dev` too: the runtime's vendored copy is used. The server image builds and serves on it; the Linux image is checked by a cold `linux-check.sh`.
- **At `v0.12.2` (migration step 5):** [read] the runtime vendors simdjson (`runtime/vendor/simdjson`) and uses it unless `~/.local` or pkg-config overrides it; the version gate runs only for a system simdjson. **fixed** (2 tags).
- **At `c5b1d4b`:** [read] Unchanged in `src/build/deps.hpp`. The Linux image still builds simdjson 4.
- **Repro (43431f2):** Debian trixie (`libsimdjson-dev` 3.12.3, `clang` 19), `cfire build`
  in Flint → `error building target 'native' for executable 'flint': system simdjson 3.12.3
  is incompatible with Clang 19 (requires simdjson >= 4.0 …)`. At `2d8613d` the same image
  built and passed every Flint suite with that simdjson.
- **Cause:** the CF-075 check (`src/buildsys.hpp:659–680`) refuses every `1.x`, `2.x` and
  `3.x` when clang is 19 or newer. The breakage CF-075 reported is Ubuntu's 3.6.4
  (`no member named 'print_newline'`); 3.12 does not have it. The check is also skipped
  whenever `~/.local/include/simdjson.h` exists, whatever is on the include path.
- **Workaround:** Flint's image builds simdjson 4.6.6 into `~/.local`, as on Ubuntu
  (`scripts/linux/Dockerfile`, *Build from source*).
- **Ideal:** test the header, not the version string: compile a one-line probe that includes
  `simdjson.h` once (cached) and report its error; or vendor simdjson in `runtime/vendor`.
  If a version gate stays, put the floor where the break is (it is somewhere between 3.6
  and 3.12) and let an environment variable override it.

### CF-088 · bug · `confirmed`: `==` on an enum passes `cfire check` and fails in clang
- **At `d182f32`:** [ran] Fixed: `if w == Mode::Y` builds and runs. Flint compares no enums, so nothing to remove; the entry closes when Flint moves to a build that has it.
- **At `c5b1d4b`:** [ran] Still passes `cfire check` and fails in clang (`invalid operands to binary expression ('Mode' and 'Mode')`).
- **Repro (43431f2, also 2d8613d):** `type Mode enum { X, Y }` then
  `w := Mode::Y` / `if w == Mode::Y { … }` → `cfire check` passes; clang:
  `invalid operands to binary expression ('Mode' and 'Mode')`. Enums lower to a struct
  around a variant (`Mode{_Y{}}`) with no `operator==`. The same for an enum of another
  package (`p.Mode`).
- **Workaround:** `match`. Flint compares no enums.
- **Ideal:** generate `operator==` for enums whose variants carry no data (or all
  comparable data), or reject `==` in the checker with a hint to use `match`.

### CF-089 · bug · `confirmed`: the descriptor-leak check is off for any package with `import cpp`
- **At `c5b1d4b`:** [read] The test runner is unchanged; cfire's own "CF-089" in this build is a different item (CF-108).
- **Repro (43431f2):** three one-test packages.
  - `import cpp "fcntl.h"` and a test that calls `::open("/dev/null", O_RDONLY)` and never
    closes it → `PASS`.
  - `import cpp "netdb.h"` and a test that resolves `localhost` → `PASS` (CF-080's case).
  - No `import cpp`; a test that calls `os.socketpair()` and never closes the pair →
    `FAIL: resource leak canary (test leaked 2 open file descriptor(s))`. The check
    itself still works.
- **Cause:** the CF-018/CF-080 fix sets `check_fd_leak = !has_cpp_import && …`
  (`src/codegen/test_runner.hpp`): one `import cpp` anywhere in the package turns the check
  off for all of its tests.
- **Why it matters:** the packages with `import cpp` are the ones where a C library opens
  sockets and files (Flint's SSH, IPC, vault and keychain adapters). Those lost the check
  that would catch a socket left open, which is what it is for.
- **Workaround:** none needed to pass; Flint keeps its start-up warm-ups, so the check can be
  turned back on.
- **Ideal:** take the baseline after the process-lifetime handles exist (a warm-up the
  runner does once: resolver, libsodium, D-Bus), or compare the descriptor set by kind
  (ignore descriptors the C library opened before the test's first call); or the opt-out
  per test (CF-018) instead of per package. A blanket exemption only if a test names it.

### CF-090 · bug · `confirmed`: `sodium.argon2id` defaults to 4 MiB, and reorders its arguments by guessing
- **At `c5b1d4b`:** [read] `runtime/core/sodium.hpp` is unchanged.
- **Repro (43431f2):** `cfire inspect ext:crypto/sodium` documents
  `fn argon2id(password: str, salt: []byte, out_len: usize = 32, opslimit: u64 = 2,
  memlimit: usize = 67108864)`, a 64 MiB default. Then `sodium.argon2id("pw", salt)` returns
  the same key as `sodium.argon2id("pw", salt, 32, 2, 4194304)` (4 MiB) and a different
  one from `(…, 32, 2, 67108864)`; it takes 3 ms against 54 ms.
- **Cause:** `runtime/core/sodium.hpp`: the short overload calls the C++ function with
  `ops_limit = 2, mem_kib = 4096`. The C++ signature is
  `(password, salt, ops_limit, mem_kib, key_len)`, not the documented order. A call in the
  documented order works only because a heuristic swaps the values back
  (`if (key_len > 1024 && ops_limit >= 16 && ops_limit <= 1024) …`). Outside that window
  the values are taken in the other order: `argon2id(pw, salt, 2048, 32, 67108864)` reports
  `key_len must be between 16 and 1024 bytes` for a call whose `out_len` is 2048.
- **Why it matters:** a caller who trusts the reference derives a key 16 times cheaper to
  attack than documented, and two builds that disagree on the default derive different keys
  from the same password.
- **Flint:** unaffected (its own adapter, CF-006, with explicit costs).
- **Ideal:** one C++ signature in the documented order, named in the generated call, no
  heuristic; a default of libsodium's `crypto_pwhash_MEMLIMIT_MODERATE` (256 MiB) or
  `INTERACTIVE` (64 MiB) by name; an error, not a guess, for out-of-range values.

### CF-091 · bug · `resolved ✓`: a nested slice literal with no declared type passes `cfire check` and fails in clang
- **Resolved at `v0.12.2` (migration step 5):** `application/passwd_test.cf` declares its cases with `cases := [[…], …]`.
- **At `v0.12.2` (migration step 5):** [ran] `need := [["host", "list"], ["exec", "web"]]` builds and runs. **fixed** (1 tag).
- **At `d182f32`:** [ran] Still fails in clang (`auto need = {{"host", "list"}, {"exec", "web"}};`).
- **At `c5b1d4b`:** [ran] Still fails in clang (`cannot deduce actual type for variable 'need' with type 'auto' from initializer list`).
- **Repro (43431f2):** `need := [["host", "list"], ["exec", "web"]]` → `cfire check` passes;
  clang: `cannot deduce actual type for variable 'need' with type 'auto' from initializer
  list` (the lowering is `auto need = {{"host", "list"}, {"exec", "web"}};`).
- **Workaround:** declare the type (`need: [][]str = …`, `src/drivers/clicmd/serve_test.cf`).
- **Ideal:** infer `[][]str` from the elements, as for a flat literal, or ask for the type in
  the checker.

### CF-092 · missing · `open`: no way to read another process's parent, start time or executable
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (3 tags).
- **At `v0.12.2` (migration step 5):** [read] nothing in `core:os`. **still missing** (3 tags).
- **At `c5b1d4b`:** [read] Nothing new in `core:os`.
- **Repro (43431f2):** `cfire inspect core:os` has `getpid`-style calls for the running
  process only; nothing returns a pid's parent, start time, executable path or argv. Flint
  needs them for the caller of its socket (milestone 12): the peer pid comes from the
  kernel (CF-081), then its chain of parents up to pid 1 names who asked ("`flint`, started
  by Claude Code") and pins a grant to that process by pid and start time.
- **Workaround:** `src/adapters/ipc/native/flint_peer.hpp`: macOS `proc_pidinfo`
  (`PROC_PIDTBSDINFO`), `proc_pidpath`, `sysctl(KERN_PROCARGS2)`; Linux `/proc/<pid>/stat`,
  `/proc/<pid>/exe`, `/proc/<pid>/cmdline`.
- **Ideal:** `os.process_info(pid) -> ProcessInfo?` with `ppid`, `start_time`, `exe` and
  `argv`, on macOS, Linux and Windows (`NtQueryInformationProcess`,
  `QueryFullProcessImageName`).

### CF-093 · missing · `open`: no presence check (Touch ID, polkit, Windows Hello)
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `keychain.authenticate_biometric` on Apple only; Linux/Windows declined (4 tags).
- **At `v0.12.2` (migration step 5):** [read] nothing. **still missing** (4 tags).
- **At `c5b1d4b`:** [read] Nothing new.
- **Repro (43431f2):** nothing in `core:` or `ext:` asks the OS to confirm the person at the
  machine is there. Flint needs it before the owner's **Allow** in the caller approval
  window takes effect (milestone 12), so a program that clicks the window cannot approve
  itself.
- **Workaround:** `src/adapters/uievents/native/flint_presence.hpp`: macOS
  `LAContext evaluatePolicy:LAPolicyDeviceOwnerAuthentication` (Touch ID or the Mac's
  password; linked with `-framework LocalAuthentication`, CF-031); Linux polkit
  `CheckAuthorization` over GIO for an action Flint ships (`dev.flint.approve`). Where
  neither works, Flint asks for the vault's master password itself.
- **Ideal:** `ext:auth.confirm_presence(reason) -> bool!` and `ext:auth.presence_kinds()`,
  on macOS (`LAContext`), Linux (polkit) and Windows (Windows Hello,
  `UserConsentVerifier`), blocking a worker, never the main thread.

### CF-094 · bug · `confirmed`: a method call on a string literal passes `cfire check` and fails in clang
- **At `d182f32`:** [ran] Still fails in clang (`"0123456789abcdef".contains(ch)` lowers as a C string).
- **At `c5b1d4b`:** [ran] Still fails in clang (`member reference base type 'const char[17]' is not a structure or union`).
- **Repro (43431f2):** `if "0123456789abcdef".contains(ch) { … }` → `cfire check` passes;
  clang: `member reference base type 'const char[17]' is not a structure or union` (the
  literal is lowered as a C string, not a `cfire::str`).
- **Same family:** `for part in s.split(",")` on a `str` also passes `cfire check` and
  fails in clang (`no member named 'split' in 'std::string'`); only the free function
  `str.split(s, ",")` lowers.
- **Workaround:** bind the literal to a typed constant first (`digits: str = "…"`,
  `src/domain/token.cf`); call `str.split` as a function (`src/adapters/vault/store.cf`).
- **Ideal:** lower a literal that receives a method call as a `str` value, or reject it in
  the checker.

### CF-095 · missing · `open`: `core:time` has no way to format a wall-clock time
- **At `c5b1d4b`:** [read] `runtime/core/time.hpp` is unchanged.
- **Repro (43431f2):** `cfire inspect core:time` describes "RFC 3339 / ISO 8601 formatting"
  but lists only `now`, `unix`, `unix_seconds` and `parse_rfc3339`: nothing turns a `Time`
  or Unix seconds into text. Flint prints when a token expires (milestone 12b).
- **Workaround:** `utc_text` in `src/drivers/clicmd/tokens.cf` (days to a civil date by
  arithmetic, UTC only).
- **Ideal:** `t.format_rfc3339()` and a `t.format(layout)` with local time, as Go's
  `time.Time.Format`.

### CF-096 · bug · `confirmed`: a runtime left in `~/.local/share/cfire` shadows the one the installer writes
- **At `c5b1d4b`:** [read] Still open: for `~/.local/bin/cfire` the runtime search tries `<prefix>/share/cfire/runtime` (`~/.local/share/cfire`) before `~/.cfire/runtime`.
- **Repro (43431f2, Zorin OS 18):** a box that once installed cfire `2d8613d` from a checkout
  has its runtime in `~/.local/share/cfire/runtime`. Running the `43431f2` installer
  (`CFIRE_VERSION=43431f2`) writes `~/.cfire/runtime` and prints "Core compiler & runtime
  ready", but `cfire` keeps using the old FHS-prefix runtime (`cfire doctor`: "[System FHS
  Prefix]"). Flint then fails in clang with 20 errors such as `too many arguments to
  function call, expected 2, have 3` on `cfire::json::get_i32(obj, "cols", out.cols)`.
- **Workaround:** move the old prefix aside (`mv ~/.local/share/cfire
  ~/.local/share/cfire-2d8613d`) and clear `/tmp/cfire_pch_cache`; documented in
  `site/src/content/docs/start/build-from-source.md`.
- **Ideal:** the installer (or `cfire doctor`) warns when a runtime of another version sits
  earlier in the search order, or the compiler refuses a runtime whose version differs
  from its own.

### CF-097 · missing · `confirmed`: a click on the Dock icon does not bring back a window hidden by the close button
- **At `c5b1d4b`:** [read] `ext:webui` only gained the Windows test backend.
- **Repro (43431f2, macOS):** an `ext:webui` app with `set_hide_on_close(true)`: close the
  window, then click the app's icon in the Dock (or run `open -a` on it). Nothing appears:
  webui sets no `NSApplicationDelegate`, so `applicationShouldHandleReopen:hasVisibleWindows:`
  is never answered, and the hidden window stays hidden until the tray's own item shows it.
- **Workaround:** `install_app_menu` in `src/adapters/uievents/native/flint_gui.hpp` sets a
  small app delegate (only if none is set) whose reopen handler orders the windows front.
  Tagged with CF-073, the shim it lives in.
- **Related:** webui's own Quit item calls `performClose:` on the key window, which with
  hide-on-close only hides it; Flint's menu sends `stop:` instead.
- **Ideal:** with hide-on-close set, webui answers reopen by showing the window (and emits
  `window:reopened`), and its Quit item quits (`app.quit()`) whatever hide-on-close says.

### CF-098 · bug · `resolved ✓`: assigning a captured variable inside `scope.spawn` compiles and is lost
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-098/`: the assignment inside `scope.spawn` is now rejected at compile time (`cfire/ESCAPING-CAPTURE-MUT`: "wrap shared mutable state in `sync.Mutex[T]`, `sync.Atomic[T]`, or communicate via `sync.Channel[T]`"), the diagnostic the entry asked for. Flint's channel workaround is the pattern the diagnostic names: **resolved, nothing to remove**.
- **At `c5b1d4b`:** [ran] Still compiles and is lost: `seen = 5` inside `scope.spawn` leaves `seen` at 0.
- **Repro (43431f2, macOS):** `mut heard := ""` then `async.scope(workers: 2) |scope| { scope.spawn || { heard = "x" } }`;
  after the scope, `heard` is still `""`. The task gets a copy of every capture (as `src/drivers/gui/main.cf`
  notes, "captures are read-only inside the task"), but an assignment to one is accepted with no
  diagnostic, so a result written there vanishes silently.
- **Workaround:** the task sends its result on a `sync.make_channel[str]()` and the caller receives it
  (`src/adapters/ssh/sftp_test.cf`, milestone 16's spike). No native code.
- **Ideal:** reject an assignment to a captured variable inside a spawned task (a diagnostic such as
  `cfire/ASSIGN-TO-TASK-CAPTURE`), or capture `mut` locals by shared reference under the scope's join.

### CF-099 · missing · `partly resolved`: `core:fs` has no stat, no exclusive create and no error kind
- **At `v0.13.3` (milestone 88):** [ran, macOS, Docker Linux, Windows VM] **partly resolved**: `cf-099/` (new, 8 tests) passes on all three: `fs.stat` (size, mode, mtime, folder, `ERR_NOT_FOUND`), `create_new`'s mode and `ERR_EXISTS`, `fs.open` Write/Append/Read, `fs.rename` over a file, and a `fs.File` kept in a struct. Adopted: `LocalFs` holds an `fs.File` (read through `read_into`: a `File.read_text(max)` on a file reads it whole and fails past `max`), stat and list on `fs.stat` and `list_dir`, mkdir and remove in pure cfire with mkdir's and rmdir's refusals; the drops' and the activity file 0600 and the re-key's empty copy through `create_new`, its mode through `fs.stat`, its rename retries in pure cfire; the vault server's lock an exclusive file (D-166). Still none, so still native (7 tags): a folder made with a mode (`mkdir_all` takes none), `chmod`, a folder's fsync (CF-168), a non-recursive remove, `ENOTDIR` and `EISDIR` (`ENOTDIR` reads as not found, so a list of a file is told apart first), a link's own size and time (`stat` gives the target's).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `fs.stat`, `create_new`, `ERR_*` since `v0.12.2` (redesign); `lstat` declined (25 tags).
- **At `v0.12.2` (migration step 5):** [ran] `fs.stat` (size, mode, mtime, `is_dir`, `is_symlink`), `fs.create_new(path, mode)` (fails with code 17 on an existing file), `File.sync()`, `fs.realpath`. Still none: `chmod`, a single `mkdir` with a mode, `NotADirectory`/`IsADirectory` (`ENOTDIR` is folded into "not found"), a directory listing with kinds. **fixed differently: the shim could shrink, not go** (21 tags). Windows: `core:fs` has the Windows half.
- **At `c5b1d4b`:** [read] `core:fs` gained `is_file`, `is_dir`, `copy_file`, `append_*` and fd-based `File` handles, but still no stat (kind, size, mtime, mode in one call), no exclusive create and no error kind.
- **Repro (43431f2):** `cfire_stdlib_lookup core:fs` lists `exists`, `list_dir` (names only), `open`
  with Read/Write/Append/ReadWrite and `remove`, but nothing returns a file's kind, size, mtime or
  mode, nothing tells a link from its target (`lstat`), `open` has no create-exclusive mode, and a
  failure is a message only, so "no such file", "permission denied" and "not a directory" cannot be
  told apart. `flint cp` needs all of these to choose a target and to report stable errors.
- **Workaround:** `src/adapters/process/native/flint_fs.hpp` (stat/lstat, opendir, `open` with
  `O_EXCL`, read/write/fsync, rename, unlink/rmdir, mkdir, errno mapped to kinds), wrapped by
  `src/adapters/process/local_fs.cf`. Milestone 16.
- **Ideal:** `fs.stat(path) -> FileInfo!` and `fs.lstat` (kind, size, mtime, mode), `OpenMode::CreateNew`,
  and an `fs.ErrorKind` (`NotFound`, `PermissionDenied`, `AlreadyExists`, `NotADirectory`,
  `IsADirectory`) on every `core:fs` error, as Rust's `std::io::ErrorKind`.

### CF-100 · missing · `confirmed`: a type parameter cannot require two interfaces
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] `T: A + B` works; `application/files.cf` names both ports since the move (`copy_with_host`, `relay_with_hosts`, `relay_between_sessions`).
- **At `c5b1d4b`:** [ran] Still a parse error (`expected 'IDENT', got '+'`).
- **Repro (43431f2):** `fn both[T: A + B](t: T)` fails with "expected 'IDENT', got '+'", and an
  interface cannot embed another (`type AB interface { A; B }`: "expected '('"). A libssh link serves
  both `SshTransport` and `SftpTransport`; `copy_with_host` must call both on one value.
- **Workaround:** the parameter names `SshTransport` only, and the SFTP calls go through helpers that
  name `SftpTransport` (`open_sftp`, `copy_files` in `src/application/files.cf`). This compiles because
  cfire does not check a generic body's calls against its constraints, only the instantiation (C++
  concepts), so the second interface is never stated where it is used.
- **Ideal:** `T: A + B` (Rust) or interface embedding (Go), checked in the body.

### CF-101 · bug · `confirmed`: a precision spec (`{x:.1f}`) breaks interpolation
- **At `d182f32`:** [ran] Fixed: `"{value:.1f}x"` gives `1.5x`. `human_bytes` can use it once Flint moves.
- **At `c5b1d4b`:** [ran] Still fails in clang (`call to consteval function 'std::basic_format_string<char>::basic_format_string<char[15]>' is not a constant expression`).
- **Repro (43431f2, macOS):** `value := 1.5` then `return "{value:.1f} {units[u]}"` returns the literal
  text `{value:.1f} {units[u]}`, uninterpolated, with no diagnostic. In `println("a: {value:.1f}")` the same
  spec fails in clang instead ("call to consteval function std::basic_format_string … The argument
  index starts with an invalid character"). The rules sheet shows `{mask:04x}`, so format specs are
  meant to work.
- **Workaround:** `human_bytes` in `src/domain/files.cf` rounds to tenths with integer arithmetic.
  Milestone 16. No native code.
- **Ideal:** `{x:.1f}` lowers to `std::format("{:.1f}", x)`, and an interpolation cfire cannot lower is
  a compile error, never a literal.

### CF-102 · bug · `confirmed`: `none` passed for a raw pointer parameter lowers to `std::nullopt`
- **At `c5b1d4b`:** [read] Not rechecked; no change found in how arguments lower.
- **Repro (43431f2, macOS):** `fn f(p: *mut cpp::sftp_session_struct) -> i64 { ... }` called as `f(none)`
  fails in clang: "no known conversion from 'const nullopt_t' to 'sftp_session_struct *'". Assigning
  `none` to a raw pointer field (`self.sftp = none`) and comparing (`p == none`) lower correctly.
- **Workaround:** pass a pointer variable that native code has set to `nullptr` (`borrow_transfer` in
  `src/adapters/ssh/shared.cf`). Milestone 17. No new native code.
- **Ideal:** `none` in an argument position typed as a raw pointer lowers to `nullptr`, as it does in an
  assignment.

### CF-103 · bug · `confirmed`: a namespaced native function shadows a cfire function of the same name
- **At `c5b1d4b`:** [read] Not rechecked.
- **Repro (43431f2, macOS):** with `import cpp "flint_fs.hpp"` (which declares
  `flint_fs::remove_path(const std::string&, std::string&)`) anywhere in the build, a call to the cfire
  use case `remove_path[T: SftpTransport](mut sftp: T, path: str)` from another package lowers to
  `remove_path(std::string(link), std::string(req.path))`: cfire resolves the call against the
  native declaration, ignoring its namespace, and casts the arguments to its parameter types. clang
  then fails with "no matching conversion … from 'SshLink' to 'std::string'".
- **Workaround:** the use case is named `remove_remote` (`src/application/files.cf`). Milestone 17.
  No native code.
- **Ideal:** a qualified C++ name (`flint_fs::remove_path`) is only reachable qualified, and a cfire
  function is never resolved against a native one.

### CF-104 · bug · `confirmed`: a `"\0"` string literal is the empty string
- **At `d182f32`:** [ran] Still true: `nul: str = "\0"` has `len() == 0` and `"a.txt"` contains it.
- **At `c5b1d4b`:** [ran] Still true for every string: `"a.txt".contains("\0")` prints `true`.
- **Repro (43431f2, macOS):** `rel.contains("\0")` is true for every string, `"a.txt"` included: the literal
  lowers to `std::string("\0")`, built from a C string, which stops at the NUL and is empty.
- **Workaround:** `valid_drop_path` in `src/domain/files.cf` does not test for NUL. A NUL in a dropped
  file's path only shortens the path the native code sees (`c_str()`), which stays inside the drop's
  folder. Milestone 17. No native code.
- **Ideal:** string literals lower with their length (`std::string("\0", 1)` or a `""s` literal), so an
  embedded NUL survives.

### CF-105 · missing · `confirmed`: no generic struct, so a port cannot be wrapped as another
- **At `d182f32`:** [ran] `type Wrap[T: Src] struct { inner: T }` now parses, but a method on it (`fn (self: Wrap[T]) twice() -> i32`) fails in clang (5 errors around the generated `cfire_method_twice` forwarding template).
- **At `c5b1d4b`:** [ran] Still a parse error (`expected 'struct', 'enum', or 'interface' after type name`).
- **Repro (43431f2, macOS):** `type Wrap[T: Src] struct { inner: T }` fails with "expected 'struct',
  'enum', or 'interface' after type name". Milestone 18 copies from one host to another by reusing
  the copy written for this machine ↔ host: the destination host must serve `LocalFiles`, which an
  adapter struct `HostAsLocal[T: SftpTransport]` would do for any transport (and for test fakes).
- **Workaround:** `SshLink` itself carries the `local_*` methods, each the SFTP call of the same name
  (`src/adapters/ssh/sftp_far.cf`); `relay_with_hosts` names `SshTransport` only (CF-100). Tests use
  the existing `FakeLocal` as the destination host. No native code.
- **Ideal:** generic structs with constrained type parameters and methods on them (`fn (self:
  Wrap[T]) …`), as Go and Rust have.

### CF-106 · bug · `confirmed`: a false `REDUNDANT-TRY` on calls through a generic interface parameter
- **At `d182f32`:** [ran] Still reproduces, and is now an error: `cfire check` exits 1. The checker types `store.load()` by looking for a concrete struct method of that name, not through the bound: with `type Mem struct` and `fn (self: Mem) load() -> i32!` in the same package the error goes away, and with `load() -> i32` (not fallible) on `Mem` it comes back, whatever the interface says. Checking a Flint package alone (`src/application`, where no adapter is visible) gives 143 `REDUNDANT-TRY` and 30 `REDUNDANT-OR`; the CLI entry point gives 6, on ports only the GUI implements (`presence_confirm`, `mono_font_families`, `clipboard_copy_secret`). `cfire fix` deletes about 600 `try`s on Flint (CF-117).
- **Repro (c5b1d4b, macOS):** `type Store interface { save(n: i64) -> void! }` and
  `fn keep[S: Store](store: S) -> void! { try store.save(1) }` → `cfire check`: "'try' used on
  non-fallible expression; remove 'try' (cfire/REDUNDANT-TRY)". The call is fallible and the
  program builds and propagates the error correctly. The same blindness hides real misses:
  `x := store.load()` (an `i64!`) without `try` or `or` is not reported there.
- **Impact:** 137 false errors in Flint (every use case calls its ports this way), plus 3
  `REDUNDANT-OR`. `cfire check` still exits 0 and `cfire build` is not blocked, but the
  editor shows them, and `cfire fix` applies the fix-it, which deletes the `try` and drops
  the error. Flint does not run `cfire fix`.
- **Workaround:** none needed to build; the diagnostics are ignored.
- **Ideal:** resolve a method call on a value whose type is a constrained type parameter
  through the interface's signature, for both rules.

### CF-107 · bug · `confirmed`: `File.read_bytes(n)` now fails on a file longer than `n`
- **Repro (c5b1d4b, macOS):** `f := try fs.open("big.bin")` on a 100-byte file, then
  `f.read_bytes(16)` → error `fd_read_all exceeded max_bytes limit (16)`. At `43431f2` it
  returned the first 16 bytes. On a seekable file the argument is now a limit for reading the
  whole file, not a count; nothing warns about the change.
- **Impact:** Flint reads the vault's 16-byte salt this way, so every vault failed to open
  ("cannot read") while `cfire check` and the build passed.
- **Workaround:** `f.read_exact(16)` after checking `fs.file_size` (a shorter file stays
  "not a Flint vault"), `src/adapters/vault/store.cf`. No native code.
- **Ideal:** keep a call's meaning when its signature stays, or flag the old use
  (`cfire/DEPRECATED-API` already does it for `read_all` and `write_str`).

### CF-108 · improvement · `confirmed`: cfire's backlog reuses Flint's entry numbers
- **What happened:** cfire's commits `b3909cc` and `9cb6f7a` name their work "CF-086..CF-088"
  and "CF-089" (the `core:`/`ext:` split, `ai.Agent`, `ai.Client`, unified I/O), while Flint's
  CF-086..CF-089 are other entries (`make install`, the simdjson check, enum `==`, the leak
  check), all still open. Reading the commit log, they look answered.
- **Ideal:** one numbering: cfire's own items under another prefix, or a note in the commit
  when a number is not Flint's.

### CF-109 · bug · `confirmed`: on macOS the runtime's `VERSION` file breaks every build
- **At `d182f32`:** [read] Unchanged: `make install` (Makefile line 35) and `docs/install.sh` (line 191) still write `runtime/VERSION`.
- **Repro (c5b1d4b, macOS):** `CFIRE_VERSION=c5b1d4b sh install.sh` writes
  `~/.cfire/runtime/VERSION` (`0.10.0 c5b1d4b`). The runtime folder is on the include path and
  APFS ignores case, so libc++'s `#include <version>` (from `<fstream>`) reads it:
  `.cfire/runtime/version:1:1: error: expected unqualified-id`. simdjson warns about the same
  file (`non-portable path to file '<VERSION>'`).
- **Workaround:** `rm ~/.cfire/runtime/VERSION` after installing; `cfire doctor` then reads
  the version from the prelude's markers. In the build-from-source page. Linux file systems
  are case-sensitive and do not hit it.
- **Ideal:** keep the stamp out of the include path (`share/cfire/VERSION`, or a name no
  header has, such as `.cfire-version`).

### CF-110 · missing · `confirmed`: no way to keep a call's value and its error and go on
- **At `d182f32`:** [ran] Unchanged: `x := f(-1) or err { println(…); 7 }` is still `cfire/NON-DIVERGING-OR-BLOCK`.
- **What happened:** from `c5b1d4b` a fallible result cannot be stored or passed on, and a
  binding or assignment `x = f() or err { … }` must leave the block (`NON-DIVERGING-OR-BLOCK`).
  Code that keeps going after a failure and uses the value on success (a copy that records
  the error and still closes both files, a loop that logs and continues) has no direct form.
  `Error` cannot be named as a type either (`fn f(e: Error)` fails in clang: unknown type
  name 'Error'), so the error itself cannot be handed to a helper.
- **Workaround:** small helpers that take the value as a `mut` parameter and return the
  message or a `bool` (`side_stat_into` in `src/application/files.cf`,
  `open_tether_secret_into`, `settings_valid`), or that return from inside `or err`
  (`served_exit`, `relay_typed`); tests keep the message in a string
  (`f() or err { msg = "{err.message()}" }`). No native code.
- **Ideal:** a non-diverging form that yields a fallback and binds the error (`x := f() or
  err { log(err); fallback }`), or a nameable `Error` type.


### CF-111 · missing · `confirmed`: the macOS headless runner cannot resize its window
- **Repro (c5b1d4b, macOS):** in an app run with `run_webview_test`, a binding that calls
  `app.set_size(900, 600)` changes nothing: `run_macos_webview_test`
  (`core/webui/macos_ios.hpp`) sets `platform_eval`, `platform_set_title` and
  `platform_quit` but not `platform_set_size`, so `App::set_size` only stores the numbers.
  The page's `window.innerWidth` stays at the size the window was made with. In Flint's
  M21 run the page also never answered again after that call (no verdict until the 240 s
  cap); not narrowed further.
- **Workaround:** gui-e2e tells the page it is 900 px wide (`window.innerWidth` redefined
  plus a `resize` event) to check the narrow layout, and the real 900 px window is checked
  by the landing's screenshot script in Chromium (`FLINT_SHOTS_EXTRA`). No native code.
- **Ideal:** `platform_set_size` in the headless runner (`setContentSize:` on its
  off-screen window, then the WKWebView's frame), as `app.run()` has it.


### CF-112 · missing · `declined upstream`: no way to wait on several sockets at once
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-112/`: `net.poll` over several connections is still `cfire/UNKNOWN-STDLIB-FN`; the runtime's `Poller` stays internal (it is what `http.Server`'s event loop waits on). Declined upstream (cfire's CF-231); `flint_tunnel.hpp` keeps its own poll.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (cfire's CF-231) (3 tags).
- **At `v0.12.2` (migration step 5):** [read] one `poll` per `TcpConn`; the runtime's `Poller` is internal (`net::detail`); upstream CF-231 excluded. **still missing** (4 tags).
- **What happened (c5b1d4b, milestone 22):** a tunnel's worker must wait on its listeners,
  every accepted connection and the SSH session's socket at once, then move whatever is
  ready. `ext:net` has `listen_tcp_addr`, `accept` and `read` with a timeout per call, but
  no poll over a set of descriptors, no non-blocking read or write that says "would block",
  and no way to add a foreign descriptor (libssh's `ssh_get_fd`) to the wait. One thread
  per connection would work around the poll but needs a mutex per libssh session shared
  across threads (CF-026), which cfire cannot hold in a struct either.
- **Workaround:** `src/adapters/ssh/native/flint_tunnel.hpp`: the listener (bound to
  127.0.0.1 with `bind`/`listen`), `accept`, `poll` and non-blocking reads and writes in
  C++, one worker thread per host session, called from `src/adapters/ssh/tunnels.cf`.
- **Ideal:** a `Poller` (or `net.poll(fds, timeout)`) over `TcpListener`, `TcpConn` and raw
  descriptors, with non-blocking `try_read` / `try_write` on `TcpConn`.

### CF-113 · bug · `confirmed`: a generic call's `[]T!` result is typed `[][]T!` when assigned
- **At `v0.13.3` (milestone 87):** open. `cf-113/` (new): `picked = pick(1)` into a `[]str!` variable is still `UNHANDLED-RESULT`. The helper stays.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] cfire's plan lists it as resolved; `mut picked: []str! = []` then `picked = pick(K{…})` is `cfire/UNHANDLED-RESULT`: a `T!` variable still cannot take a fallible call's result. **Claimed resolved, still open** (1 tag).
- **At `v0.12.2` (migration step 5):** [ran] changed: `mut r: i64! = 0; r = f()` builds, but `mut picked: []str! = []` is typed `[]str` (no `.has_value()`), with or without a generic call. **still open, in a new form** (1 tag).
- **What happened (c5b1d4b, milestone 23):** in `src/drivers/gui/tunnels.cf`, assigning
  the result of a generic use case that returns `[]str!` to a declared fallible variable
  fails to build, and the message names the wrong type:
  ```cf
  fn pick[R: TunnelRunner](mut runner: R) -> []str! { return [] }
  mut picked: []str! = []
  picked = pick(mut runner)   // cfire/UNHANDLED-RESULT: returns '[][]str!'
  ```
  `run_gui_session` in `src/drivers/gui/rpc.cf` stores an `i64!` the same way
  (`mut result: i64! = 0`, then `.has_value()`) and builds; with a list from a generic
  call it does not, so the CF-110 gap has no way through here.
- **Workaround:** a small non-generic helper that returns `[]str!` with `try`, called with
  an `or err { …; return }` block that diverges.
- **Ideal:** the assignment type-checks as `[]str!`, as it does for `i64!`.

### CF-114 · missing · `confirmed`: no way to ask which process holds a port
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (1 tag).
- **At `v0.12.2` (migration step 5):** [read] nothing. **still missing** (3 tags).
- **What happened (milestone 23, design 16h2):** when a tunnel's local port is taken, the
  approval window names the program that holds it (`Python (pid 11121)`). cfire can bind a
  port to see that it is taken, but `core:os` has no process list and nothing that maps a
  listening socket to its process: no `libproc` on macOS, and reading `/proc/net/tcp` and
  every `/proc/<pid>/fd` link by hand needs `readlink` and directory listing of `/proc`,
  which `core:fs` does not offer for symlinks.
- **Workaround:** `flint_tunnel::port_owner` in `src/adapters/ssh/native/flint_tunnel.hpp`
  (`proc_listpids` / `proc_pidfdinfo` on macOS; `/proc/net/tcp{,6}` and `/proc/*/fd` on
  Linux), called from `tunnel_port_owner` in `src/adapters/ssh/tunnels.cf`.
- **Ideal:** `net.port_owner(port) -> (name: str, pid: i64)?`, or a process list with each
  process's sockets in `core:os`; plus `fs.readlink`.

### CF-115 · bug · `confirmed`: returning a slice from a `[]T!` function is a type mismatch
- **Repro (d182f32, macOS) [ran]:**
  ```cf
  fn many() -> []i32! {
      mut xs: []i32 = []
      xs.push(1)
      return xs   // error: return type mismatch: function 'many' expects '[]i32!', got '[]i32' (cfire/TYPE-MISMATCH)
  }
  ```
  `c5b1d4b` accepts it, builds it and runs it. Returning a plain `i32` from an `i32!`
  function, or a struct from a `P!` function, is still accepted: only slices fail.
- **Impact:** 48 places in Flint (`return found`, `return list`, `return key` in the
  keychain, crypto, config, vault and SFTP adapters and the application views). It blocks
  `cfire build` of both binaries.
- **Workaround:** none taken; Flint stays on `c5b1d4b`. `return xs` could be rewritten, but
  48 detours around a checker regression are not worth writing.
- **Ideal:** a value of type `T` is assignable to a `T!` return for every `T`, slices
  included, as before.

### CF-116 · bug · `confirmed`: `json.parse[T](…)` is typed as the bare parameter `T`
- **Repro (d182f32, macOS) [ran]:**
  ```cf
  import "core:json"
  type P struct { n: i32 `json:"n"` }
  fn parse(t: str) -> P! {
      return json.parse[P](t) or { return error("bad") }
      // error: return type mismatch: function 'parse' expects 'P!', got 'T' (cfire/TYPE-MISMATCH)
  }
  ```
  `c5b1d4b` accepts it and the program parses `{"n":3}`. The checker does not substitute the
  explicit type argument into the stdlib signature, so the result keeps the name of the
  type parameter.
- **Impact:** 7 places in Flint, also blocking the build: `src/adapters/ipc/relay.cf:243`,
  `src/drivers/clicmd/serve.cf:378` and `:621`, `src/adapters/vault/holder.cf:234`
  (`json.parse[AccessBook](text) or empty_access_book()`), and `return req` after a parse in
  `src/drivers/gui/rpc.cf:733`, `:781` and `src/drivers/gui/tunnels.cf:140`.
- **Workaround:** none taken; Flint stays on `c5b1d4b`.
- **Ideal:** `json.parse[P](…)` is typed `P!`, and an unresolved type parameter in a
  result is reported as a checker bug rather than compared as a type.

### CF-117 · bug · `confirmed`: `cfire fix` makes changes that alter behaviour or are not fixes
- **Repro (d182f32, macOS) [ran]:** `cfire fix` at the root of a clean copy of Flint
  (`5156a86`) changes 88 files (944 insertions, 806 deletions) and exits 0. Its own output
  lists 601 "Remove redundant 'try '", 187 discards, 26 separators, 17 imports and 30
  "Convert '…_*' constants to enum". The copy still does not build afterwards (CF-116).
  - **It deletes real `try`s** (CF-106): `try store.ui_state_save(cleaned)` becomes
    `store.ui_state_save(cleaned)`, so a failed write is dropped silently. About 580 net
    across the use cases.
  - **It adds imports Flint keeps out on purpose:** `ext:crypto/sodium` in
    `src/adapters/crypto/sodium.cf` (Flint calls libsodium through `import cpp "sodium.h"`),
    `core:keychain` in `src/application/session.cf` and its test (Flint has its own keychain
    adapter, D-044), and `core:net` in a clipboard test and `src/drivers/gui/main.cf`. These
    are guesses from a name, not missing imports: every one of these files checks cleanly on
    `c5b1d4b`.
  - **"Convert to enum" writes comments, not an enum:** above `PASTE_MAX_AGE` in
    `src/domain/paste.cf` it inserts `// Suggested refactoring: type Paste enum { ... }`
    three times, for constants that are sizes and ages, not a set of cases.
- **Impact:** Flint cannot use `cfire fix` even for the mechanical parts. The discard and
  separator changes it gets right are done with two `sed` lines instead.
- **Workaround:** Flint never runs `cfire fix` (D-060).
- **Ideal:** `fix` applies only fix-its marked safe (syntax spelling such as `_ =` and
  `cpp.`), and a `--rule <code>` flag picks them; a fix-it that removes error handling,
  adds a module or rewrites declarations is offered in the editor, not applied in bulk.

### CF-118 · bug · `confirmed`: a deprecated `_ :=` before `try … mut x` breaks the parse and floods the output
- **Repro (d182f32, macOS) [ran]:**
  ```cf
  fn take(n: i32, mut got: str) -> bool! { got = "x"; return n > 0 }
  fn run() -> void! {
      mut other := ""
      _ := try take(1, mut other)
  }
  ```
  gives the expected `cfire/DEPRECATED-DISCARD`, and then `expected ':=', got ')'
  (cfire/SYNTAX)` at the `mut other)`: the parser reads `mut other` as a new declaration.
  With `_ =` the file checks cleanly. Other argument shapes after `_ := try` fail the same
  way (`expected type name, got 'open'` inside a struct literal argument).
- **Impact:** on Flint, the 205 discards produce about 6,700 error lines, 10,500 of them
  `UNDECLARED-IDENT` for names of other files in the same package and of imported ones
  (`coded`, `ERR_INVALID`, …): the failed parse drops the rest of the file, and each package
  is reported again from every importer. The one real cause is hard to see in that output.
- **Workaround:** replace `_ :=` with `_ =` before checking anything else.
- **Ideal:** the parser accepts the deprecated form as a discard (so only the deprecation
  is reported) and a parse error in one file does not show up as undeclared names in its
  package.

### CF-119 · missing · `open`: no RDP client; winpr's `byte` clashes with the prelude
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] no RDP (declined); the prelude still exports `byte` globally (`cfire_prelude.hpp:2838`). Keep (33 tags).
- **At `v0.12.2` (migration step 5):** [ran] a header with a global `typedef unsigned char byte;` still fails ("redefinition of 'byte' as different kind of symbol"); no RDP in cfire. **still missing** (28 tags). Windows: the shim has `_WIN32` branches.
- **What Flint needs (milestone 28):** an RDP client session in the desktop app: connect
  with NLA, receive the desktop's frames, send keys and the mouse. cfire has no RDP, and a
  library like libfreerdp 3 works through C callbacks (`PostConnect`, `EndPaint`,
  `VerifyCertificateEx`) set on a struct, which cfire cannot write.
- **Workaround:** `src/adapters/rdp/native/flint_rdp.hpp` owns the FreeRDP instance, its
  event loop thread, the callbacks and a dirty-rectangle queue; `src/adapters/rdp/rdp.cf`
  calls it from `cpp {}` blocks. Linked through `flint-rdp.pc` (CF-031), so only the app
  links FreeRDP.
- **Second gap, repro [ran] (macOS, cfire `c5b1d4b`, FreeRDP 3.33.1):** any `.cf` file with
  `import cpp "freerdp/freerdp.h"` fails in clang with `winpr/wtypes.h:133: redefinition
  of 'byte' as different kind of symbol` against `cfire_prelude.hpp:1615: using
  cfire::byte;`. The prelude puts `byte` in the global namespace, where C libraries keep
  their own typedefs. **Workaround:** `#define byte flint_winpr_byte` around FreeRDP's
  includes in the shim.
- **Ideal:** the prelude keeps `byte` inside `cfire::` (generated code can qualify it), so
  a C header that declares a global `byte` includes cleanly.
- **Milestone 30:** the shim now also implements the RemoteDesktop port's tabs (one per
  page id, reconnects that keep the frame channel), the certificate check
  (`VerifyX509Certificate`), the Display Control channel through `libfreerdp-client3`, and
  the keyboard layout (Carbon's Text Input Sources on macOS, included before winpr, whose
  `CreateEvent` macro renames Carbon's own).
- **Milestone 31:** the clipboard channel (`cliprdr`, a static channel loaded beside
  `drdynvc`; text only, UTF-16 and CRLF converted in the shim), a `TCPConnect` hook that
  adds `TCP_RXT_CONNDROPTIME` on macOS, and a test server
  (`native/testserver/flint_rdp_testserver.cpp`, built by `scripts/rdp-testserver.sh`
  against `libfreerdp-server3`): FreeRDP's sample server has no clipboard channel, and a
  server is callbacks on C structs too. It is test code, never linked into Flint.

### CF-120 · bug · `confirmed`: `cfire test <dir>` reports "No test suites found" when a test file does not compile
- **Repro (c5b1d4b, macOS) [ran]:** in a package folder with a `_test.cf` that uses a
  reserved word as a name (`mut out := ""`), `cfire test src/adapters/rdp` prints
  `✓ No test suites found in src/adapters/rdp` and exits 0. `cfire test
  src/adapters/rdp/rdp_test.cf` shows the real error (`'out' is a reserved parameter-intent
  keyword…`). Found in milestone 30.
- **Impact:** a broken test file looks like a folder with no tests, and a suite run passes.
  `scripts/test.sh` would have reported the RDP adapter green with none of its tests run.
- **Workaround:** run a changed test file by its path once before trusting the folder run.
- **Ideal:** a test file that fails to compile fails the run with its error.

### CF-121 · missing · `resolved ✓`: no way to turn off the webview's form autofill (Windows)
- **At `v0.12.2`:** [read] `app.set_autofill(bool)` (WebView2 `ICoreWebView2Settings4` `put_IsGeneralAutofillEnabled` and `put_IsPasswordAutosaveEnabled`, plus `autocomplete="off"` enforced by the bridge); on by default, so Flint calls it in milestone 64 (D-138). Clearing what a profile already stored is the app's own job.
- **Seen (owner, Windows 11, Flint's Windows branch on cfire `c5b1d4b` + its Windows patches) [ran]:**
  registering a second RDP host in the app, the user field offered the user typed in the
  first. WebView2 is Chromium, and its general autofill is on by default: values typed into
  the page's inputs are stored in the webview's profile on disk and offered back.
- **Checked in cfire's source:** `runtime/core/webui/windows_webview2.hpp:519-523` sets only
  `IsStatusBarEnabled` and `IsWebMessageEnabled` on `ICoreWebView2Settings`;
  `ICoreWebView2Settings4::put_IsGeneralAutofillEnabled` and `put_IsPasswordAutosaveEnabled`
  are never called. WKWebView and WebKitGTK have no general autofill.
- **Impact:** an app that keeps its data encrypted (Flint's vault) leaks what the user types
  into a plain profile folder (`%LOCALAPPDATA%\…\EBWebView\`).
- **Workaround:** `autocomplete="off"` on the page's inputs (Chromium may ignore it on a field
  that looks like a username).
- **Ideal:** a `webui.App` option for autofill, off by default for an app (not a browser), and
  password autosave always off.

### CF-122 · missing · `resolved ✓`: the web inspector and the browser's context menu are on in every build
- **At `v0.12.2`:** [read] off by default in `cfire build` (`-DCFIRE_RELEASE_BUILD=1`), on in `cfire run`/`cfire test`, with `app.set_devtools(bool)` and `app.set_context_menu(bool)` on all three backends. The menu is all or nothing (WebKitGTK's `context-menu` signal refused, macOS `willOpenMenu` empties it, WebView2 `AreDefaultContextMenusEnabled`), so text fields lose copy and paste: Flint draws its own field menu (milestone 64, D-138). `AreBrowserAcceleratorKeysEnabled` is left on (F5, Ctrl+R): checked at 64.
- **Seen (owner, Windows 11) [ran]:** right-click in Flint's window shows Edge's menu with
  *Inspect*, *Reload*, *Print*, *Save as* and *Back*.
- **Checked in cfire's source:** WebView2 leaves `AreDevToolsEnabled` and
  `AreDefaultContextMenusEnabled` at their default, on (`windows_webview2.hpp:519-523`);
  macOS sets `developerExtrasEnabled` to `YES` for every app
  (`runtime/core/webui/macos_ios.hpp:244`, inside `apply_macos_unthrottled_prefs`);
  `linux_gtk.hpp` does not touch `enable-developer-extras` (off by default) nor the default
  context menu.
- **Impact:** a shipped app opens its own inspector, where the page's state can be read (in
  Flint, whatever the unlocked vault has shown); *Reload* restarts the UI under open sessions.
- **Workaround:** the page can cancel `contextmenu` outside text fields; the inspector itself
  cannot be turned off from the page.
- **Ideal:** a `webui.App` option, e.g. `devtools: bool`, off by default and applied per
  backend (`put_AreDevToolsEnabled`, `developerExtrasEnabled`, `enable-developer-extras`),
  so an app turns it on for development (an environment variable or a debug build). And a
  way to filter the default context menu (WebView2's `ContextMenuRequested`; WebKit's
  `context-menu` signal; `WKUIDelegate` on macOS) that keeps copy and paste in text fields.

### CF-123 · bug · `confirmed`: `core:build` documents `build.Step`; the manifest reads `build.Command`
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**: `build.Step` runs (`rbuild`). The workaround goes in the cleanup (1 tag).
- **At `v0.12.2` (migration step 5):** [ran] `build.Step("stamp", { Command: "sh", Args: [...] })` never runs; `build.Command` does. The reference still documents both. **still open** (1 tag).
- **Seen (milestone 32) [ran]:** the reference (`docs/STDLIB_REFERENCE.md:98`,
  `cfire_stdlib_lookup core:build`) offers `build.Step(name, StepConfig)` for a pre-build
  command. The manifest parser only recognises a call whose member is `Command`
  (`src/build/manifest.hpp:250`); `Step` is not matched there. `build.Command("sh", { Args:
  ["scripts/version.sh", "--write"] })` in Flint's `build.cf` runs before every `cfire build`
  and `cfire test` (checked: `FLINT_VERSION=9.9.9-probe cfire build Flint` gave
  `flint 9.9.9-probe`, the next plain build `flint 0.0.0-dev`).
- **Also undocumented:** a command with no `Outputs` runs on every build
  (`src/build/deps.hpp:597`), which is what a version stamp needs.
- **Impact:** a project following the docs gets no pre-build step, silently.
- **Workaround:** `build.Command`, as Flint does.
- **Ideal:** one name in the docs and the parser (or both accepted), and "no `Outputs` runs
  every time" stated in the reference.

### CF-124 · missing · `partly resolved`: an interface method cannot declare a `mut` parameter
- **At `v0.13.3` (milestone 88):** [ran, macOS] **partly resolved** (owner, 2026-11-29): `Crypto.wipe(mut buf: []byte)`, every caller passes its buffer `mut` and the fakes zero it; no `const_cast` left for buffers. `wipe_text(text: str)` keeps its read-only borrow and cast: its texts are fields of read-only requests, and `mut` would have to reach up every chain (1 tag).
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed**: `cf-124/` (new), an interface method with a `mut` parameter zeroes the caller's buffer through a generic. Flint's read-only `wipe` stays until milestone 88 (the `Crypto` port, Principle 4: owner review).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] fixed since `v0.12.2`; the redesign is ROADMAP §5 (2 tags).
- **Step 5 (2026-11-18):** kept: ~50 calls wipe fields of read-only parameters (`req.password`), which cannot be passed `mut` without making those parameters `mut` up the chain. A ROADMAP item (§5).
- **At `v0.12.2` (migration step 5):** [ran] `type Wiper interface { wipe(mut buf: []byte) }` checks, and a generic call with `mut` zeroes the caller's buffer. **fixed** (2 tags).
- **Repro (c5b1d4b, macOS) [ran]:** `type Wiper interface { wipe(mut buf: []byte) }` fails with
  `expected type name, got 'mut'`; `wipe(buf: mut []byte)` fails the same way. A free
  function or a method on a struct takes `mut` as usual. Found in milestone 36.
- **Impact:** a port cannot offer an operation that changes the caller's value. Flint's
  `Crypto` port needs one to wipe a secret in place with `sodium_memzero`: the core may not
  import the adapter (Principle 1), so the call has to go through the port.
- **Workaround:** `Crypto.wipe(buf: []byte)` and `wipe_text(text: str)` take a read-only
  borrow, and the libsodium adapter writes through it with a `const_cast` in a `cpp {}` block
  (`src/adapters/crypto/sodium.cf`, tagged `CF-124`). Defined behaviour, since the caller's
  local is never `const`, but the signature lies about what it does, and a fake of the port
  cannot do the same without native code (Flint's fake records the values instead).
- **Ideal:** `mut` (and `out`, `move`) accepted on interface method parameters, with the call
  site's `mut` checked against them as for any function.

### CF-125 · missing · `confirmed`: `ext:webui`'s full screen is a toggle that never hears the window
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `set_fullscreen(on)`, `is_fullscreen()`; no `window:fullscreen` event, no top inset. In part; to run (6 tags).
- **At `v0.12.2` (migration step 5):** [read] webui now hears the window (`NSWindowDidEnter/ExitFullScreen`, `window-state-event`, Win32) and emits `window:fullscreen` to the page; still a toggle with no `set(on)`, no state the core can read, no top inset, no headless inject. **in part (kept)** (6 tags). Windows: webui's Windows full screen exists (step 6).
- **Seen (milestone 37) [read]:** `webui.App.fullscreen()` and the page's
  `WindowFullscreen()` flip `is_fullscreen` and call the platform's toggle
  (`core/webui.hpp:336`, `core/webui/bridge.hpp:492`): `-toggleFullScreen:` on macOS
  (`macos_ios.hpp:610`), `gtk_window_fullscreen`/`unfullscreen` on Linux
  (`linux_gtk.hpp:256`), nothing on Windows (`windows_webview2.hpp` sets no
  `platform_fullscreen`). There is no "enter" or "leave", no way to read the window's real
  state, and no event when it changes another way (the green button, the system's own
  ⌃⌘F, a window manager's key), so the flag drifts from the window after the first such
  change.
- **Repro:** call `app.fullscreen()`, leave full screen with the green button, call it
  again: the flag says "full screen" and the window enters it a second time instead of
  leaving, or the other way round; nothing tells the page the window left.
- **Why Flint needs it:** an RDP tab goes immersive (no chrome) exactly while the window is
  full screen, whichever way it got there (spec v10, milestone 37).
- **Workaround:** `src/adapters/uievents/native/flint_window.hpp`: macOS enters or leaves
  with `-toggleFullScreen:` only when `NSWindowStyleMaskFullScreen` differs and hears
  `NSWindowDidEnter/ExitFullScreenNotification`; Linux hears `window-state-event`; Windows
  (built on the owner's branch) switches the style to `WS_POPUP` over the monitor's rectangle
  and back. Each change reaches the page as `window:fullscreen` through `App.eval`. The shim
  also measures what macOS reveals over a full-screen window at the top edge (the menu bar
  and the title bar), which nothing in `ext:webui` exposes.
- **Ideal:** `App.set_fullscreen(on: bool)`, `App.is_fullscreen() -> bool` read from the
  window, and a `window:fullscreen` event (`{ on }`) emitted by webui on every change, on
  all three systems; for macOS, the inset the top edge reveals.

### CF-126 · missing · `confirmed`: `ext:webui` has one window per `App` and no list of screens
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (multi-window); `native_window_handle()` may thin the shim (9 tags).
- **At `v0.12.2` (migration step 5):** [read] one window per `App`, no screen list. **still missing** (9 tags). Windows: the shim has `_WIN32` branches.
- **Seen (milestone 38 spike) [read, ran]:** an `App` owns exactly one native window and one
  web view (`run_macos_app`, `run_linux_webkitgtk`, `run_win32_webview2`); its `AppState`
  (the app:// files, the RPC table, the event target `platform_eval`) is private, so a second
  window cannot share the page's RPC or events, and a page's RPC reply always goes to the
  first window. Nothing reports the screens (position, size, scale, rotation, the notch's
  inset). A second `App` would start a second run loop.
- **Repro:** `spike/multimon` (`./run.sh`, `SPIKE_AUTO=1,0`): the second window had to be
  built natively (`spike/multimon/native/spike_multimon.hpp`) with its own app:// handler
  on macOS (the default WebKitWebContext's handler serves it on Linux) and its own script
  message handler; replies reach it only through that shim.
- **Why Flint needs it:** two monitors (spec v10, milestone 38): one borderless or full-screen
  window per monitor, each drawing its part of the remote desktop and sending its own mouse;
  later an RDP tab in a window of its own.
- **Workaround:** a native shim in `adapters/` (macOS `NSWindow` + `WKWebView`, Linux
  `GtkWindow` + `WebKitWebView`, Windows an `HWND` + a WebView2 controller) whose page talks
  to the process through its own message handler, relayed to the main page; the monitors read
  per OS (`NSScreen` + CoreGraphics, `GdkMonitor`, `EnumDisplayMonitors` +
  `GetDpiForMonitor`).
- **Ideal:** `App.new_window(url, opts) -> Window` sharing the app's files, RPC table and
  events (events addressed to one window or all), with `Window.set_frame`,
  `Window.set_fullscreen(on, monitor)`, borderless; and `webui.screens() -> []Screen` (frame
  and work area in points, top-left origin, scale, rotation, refresh, primary, safe-area top).

### CF-127 · missing · `suspected`: `ext:webui` on Windows declares no per-monitor DPI awareness
- **At `v0.12.2` (migration step 5):** [read] webui sets per-monitor-v2 awareness and handles `WM_DPICHANGED` (`windows_webview2.hpp:193`, `:294`). **fixed upstream, Windows only** (3 tags). Windows: the shim exists for Windows: kept until step 6.
- **Seen (milestone 38) [read]:** neither cfire's runtime (`core/webui/windows_webview2.hpp`)
  nor the owner's Windows branch (`windows-port-2`) declares DPI awareness: no manifest
  entry and no `SetProcessDpiAwarenessContext`. A process that does not is scaled by
  Windows as a bitmap on a monitor whose scale differs from the system's, and
  `GetDpiForMonitor` reports the system's DPI for every monitor, so a layout across a 100 %
  and a 150 % monitor cannot be read right. Not run: only the owner tests Windows.
- **Repro (to confirm on Windows):** two monitors at 100 % and 150 %; a webui app's window
  on the 150 % one is blurred, and `GetDpiForMonitor` returns 96 for both.
- **Why Flint needs it:** a remote desktop across monitors (spec v10, milestone 38) reads
  each monitor's size and scale to tell Windows the layout, and opens a window on each.
- **Workaround:** `src/adapters/uievents/native/flint_monitors.hpp` calls
  `SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)` at install,
  before webui opens its window; the monitors are read in physical pixels with their own
  scale and the core lays them out in points (`domain/monitors.cf`, `logical_monitors`).
- **Ideal:** webui declares per-monitor-v2 awareness on Windows (in the manifest or before
  its first window) and handles `WM_DPICHANGED`, so its window is sharp on every monitor.

### CF-128 · bug · `confirmed`: a function of an `import cpp` header takes over a cfire call of the same name in another package
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed** (`repros-multi/r193`: another package's `first_index`).
- **At `v0.12.2` (migration step 5):** [ran] a package with `fn first_index(ms: []Item, id: str) -> i64`, called unqualified in its own package, while another package of the program imports a header with `n::first_index(const std::string&)`: "no matching conversion for functional-style cast from 'const []Item' to 'str'". **still open** (1 tag).
- **Seen (milestone 38) [ran, Linux]:** `src/domain/monitors.cf` defines
  `fn monitor_index(ms: []LocalMonitor, id: str) -> i64`. The `uievents` package imports
  `flint_monitors.hpp`, whose GTK branch declared `flint_monitors::monitor_index(const
  std::string&)`. Built on Linux, every call in the domain was lowered as
  `monitor_index(str(locals), id)`: cfire resolved the name against the C++ function it
  ingested for another package and cast the first argument to it, so clang failed ("no
  matching conversion for functional-style cast from '[]LocalMonitor' to 'str'"). On
  macOS the same tree built, because that branch of the header is not compiled there.
- **Repro:** a package with `fn f(xs: []T, s: str) -> i64` and calls to it; a second
  package of the same program with `import cpp "h.hpp"` where `h.hpp` declares
  `namespace n { inline int f(const std::string&); }`. Build: the first package's calls
  come out as `f(str(xs), s)`.
- **Why Flint needs it:** the domain must not depend on what an adapter's C++ header
  happens to name (Principle 1); a shim added later can break a build on one system only.
- **Workaround:** the C++ function is named `gdk_monitor_number`, a name no cfire code uses.
- **Ideal:** names from an `import cpp` header resolve only inside the package that imports
  it, and only as qualified (`n::f`) or inside `cpp { }` blocks; a cfire function of the
  same name is never cast to a C++ signature.

### CF-129 · bug · `resolved ✓`: a method called on a string literal does not compile
- **Resolved at `v0.12.2` (migration step 5):** `activity_id_ok` in `adapters/vault/activity.cf` calls `"0123456789abcdef".contains(…)` on the literal.
- **At `v0.12.2` (migration step 5):** [ran] a method on a string literal builds and runs. **fixed** (1 tag).
- **Seen (milestone 39) [ran, macOS, `c5b1d4b`]:** `if !"0123456789abcdef".contains(id.substr(i, 1)) { … }`
  in `src/adapters/vault/activity.cf` passes `cfire check` and fails in clang: "member
  reference base type 'const char[17]' is not a structure or union". The literal lowers to
  a bare C string, so `.contains` lands on a `const char[]`.
- **Repro:** `fn f(c: str) -> bool { return "abc".contains(c) }`, then `cfire build`.
- **Why Flint needs it:** small membership checks read best on the literal; the checker
  accepting what clang rejects turns a type error into a C++ error message.
- **Workaround:** the literal assigned to a `str` local first (`digits: str = "…"`),
  tagged `// CFIRE-UPSTREAM: CF-129`.
- **Ideal:** a method call on a string literal lowers the literal to `std::string` (or a
  `std::string_view` with the same methods), as a `str` local does.

### CF-130 · bug · `resolved ✓`: indexing a map passed as a parameter does not compile
- **Resolved at `v0.12.2` (migration step 5):** the tag is gone from `domain/merge.cf`; the site keeps `get(id) or -1`, since it wants `-1` for an id with no tombstone.
- **At `v0.12.2` (migration step 5):** [ran] `m[k]` on a read-only map parameter builds and runs. The site wants `-1` for a missing key, so its code stays; only the tag goes. **fixed** (1 tag).
- **Seen (milestone 40) [ran, macOS, `c5b1d4b`]:** the strength estimate's word lists
  (`src/domain/strength.cf`) are a `map[str]i64` read by functions that take them as a
  plain (read-only) parameter.
- **Repro:** `fn get(m: map[str]i64, k: str) -> i64 { return m[k] }` passes `cfire check`
  and fails in clang: "no viable overloaded operator[] for type 'const cfire::Map<str,
  i64>'": `Map::operator[]` inserts a missing key, so it has no `const` overload.
- **Why Flint needs it:** a borrowed map is the default intent; reading one by key is the
  common case.
- **Workaround:** `m.get(k) or 0` (`Map::get` is `const`), tagged
  `// CFIRE-UPSTREAM: CF-130`.
- **Ideal:** `m[k]` on a read-only map lowers to a `const` lookup (a missing key a runtime
  error, as an index out of range is), or the checker rejects it with the `get` fix-it.

### CF-131 · bug · `resolved ✓`: a slice of a `[]T` passes to no `[]T` parameter
- **Resolved at `v0.12.2` (migration step 5):** `sub_bytes` is gone from `domain/strength.cf`; its eight calls pass a slice (`pw[i..j + 1]`), and the one over a temporary keeps the bytes in a local first.
- **At `v0.12.2` (migration step 5):** [ran] `total(xs[1..3])` with `xs: []u8` builds and runs. **fixed** (1 tag).
- **Seen (milestone 40) [ran, macOS, `c5b1d4b`]:** `uppercase_variations(pw[i..j + 1])`
  in `src/domain/strength.cf`.
- **Repro:** `fn total(xs: []u8) -> i64 { return i64(xs.len()) }`, then
  `total(xs[1..3])` with `xs: []u8`: passes `cfire check`, fails in clang ("no known
  conversion from '&[]unsigned char' to 'const []u8'"). The slice is a span, the
  parameter a `const std::vector&`. The same as CF-060 for `str`, but with no checker
  error or fix-it.
- **Workaround:** a copy by a helper (`sub_bytes(xs, from, to)`), tagged
  `// CFIRE-UPSTREAM: CF-131`.
- **Ideal:** as CF-060: a read-only `[]T` parameter takes a slice (lowered to a span), or
  the checker says to copy it.

### CF-132 · bug · `resolved ✓`: `xs.insert(i, x)` on a slice does not compile
- **Resolved at `v0.12.2` (migration step 5):** `domain/strength.cf` builds the match sequence with `seq.insert(0, m)`; the reversed copy is gone.
- **At `v0.12.2` (migration step 5):** [ran] `xs.insert(0, 1)` builds and runs. **fixed** (1 tag).
- **Seen (milestone 40) [ran, macOS, `c5b1d4b`]:** building the strength estimate's
  match sequence backwards (`seq.insert(0, m)`).
- **Repro:** `mut xs: []i64 = [2, 3]; xs.insert(0, 1)` passes `cfire check` and lowers to
  `std::vector::insert(0, 1)`, which takes an iterator: "no matching member function for
  call to 'insert'".
- **Workaround:** push, then reverse the slice by hand, tagged `// CFIRE-UPSTREAM: CF-132`.
- **Ideal:** `insert(index, value)` lowers to `insert(begin() + index, value)` with a bounds
  check, or the checker rejects the call.

### CF-133 · bug · `resolved ✓`: a tuple with an empty slice literal does not compile
- **Resolved at `v0.12.2` (migration step 5):** `strength_guesses` returns `(1.0, [])`; the typed local is gone.
- **At `v0.12.2` (migration step 5):** [ran] `return (1.0, [])` from `-> (f64, []i64)` builds and runs. **fixed** (1 tag).
- **Seen (milestone 40) [ran, macOS, `c5b1d4b`]:** `return (1.0, [])` from a function
  typed `-> (f64, []StrengthMatch)`.
- **Repro:** `fn pair() -> (f64, []i64) { return (1.0, []) }` passes `cfire check` and
  lowers to `std::make_tuple(1.0, {})`, which cannot deduce the second type.
- **Workaround:** a typed local (`none_yet: []StrengthMatch = []`) returned in the tuple,
  tagged `// CFIRE-UPSTREAM: CF-133`.
- **Ideal:** the tuple is built as the declared return type (`std::tuple<f64,
  std::vector<i64>>{1.0, {}}`), as CF-091 asks for nested literals.

### CF-134 · bug · `resolved ✓`: a generic method does not compile
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed**: `MergeReport.report_diff` is a generic method again (`domain/merge.cf`).
- **At `v0.13.3` (milestone 87):** open. `cf-134/` (new): a generic method with a `[]T` parameter still fails in clang. The free function stays.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] cfire's plan lists it as "verified already resolved in `v0.12.3`". Generic methods do build now (`fn (b: Box) add[T](x: T) -> T`, and with an interface bound), but **not with a `[]T` parameter**: `fn (mut self: R) add[T: I](xs: []T)` called with `[K{ v: 2 }]` fails in clang ("no matching function for call to 'cfire_method_add'"). **Claimed resolved, still open, narrower** (1 tag).
- **At `v0.12.2` (migration step 5):** [ran] still fails in clang: "no matching function for call to 'cfire_method_add'". **still open** (1 tag).
- **Seen (milestone 41) [ran, macOS, `c5b1d4b`]:** the merge report's diff
  (`src/domain/merge.cf`), one method for every kind of record.
- **Repro:** `type R struct { n: i64 }` and `fn (mut self: R) add[T: I](xs: []T) { ... }`
  with any interface `I`: passes `cfire check`, then clang fails on the forward
  declaration: "use of undeclared identifier 'T'" (`inline auto R__add(R& self, const []T&
  xs)`, with no `template <typename T>` and the slice type left unlowered).
- **Why Flint needs it:** a method that works on any record kind reads best on the value
  it fills.
- **Workaround:** a free generic function taking the receiver as `mut self`
  (`report_diff[T](mut r, ...)`), tagged `// CFIRE-UPSTREAM: CF-134`.
- **Ideal:** a generic method lowers to a member template (or the free function form it
  already uses, with its `template` line), or the checker rejects it.

### CF-135 · bug · `resolved ✓`: `for k, v in m` over a map does not compile
- **Resolved at `v0.12.2` (migration step 5):** `domain/merge.cf` reads the keys with `m.keys()` where it sorts them (the tombstone ids, through a typed local for CF-156; the group and record names). The tunnels keep their host list, which holds the order of first appearance the merge report follows: a map gives its keys in no set order.
- **At `v0.12.2` (migration step 5):** [ran] `for k, v in m` and `m.keys()` build and run. A map is iterated in hash order, not insertion order (`b` before `a`), so each site keeps its order by sorting where order matters. **fixed** (4 tags).
- **Seen (milestone 41) [ran, macOS, `c5b1d4b`]:** walking the names, groups and
  tombstones the merge collects (`src/domain/merge.cf`).
- **Repro:** `mut m: map[str]i64 = {}; m["a"] = 1; for k, v in m { println("{k} {v}") }`
  passes `cfire check` and lowers as a slice loop, `for (std::size_t k = 0; k < m.size();
  ++k)` with `v = m[k]`: clang fails ("no viable overloaded operator[]" with a `size_t`
  key). `for k, _ in m` lowers the same way. There is no `keys()` either.
- **Why Flint needs it:** grouping by a key and then visiting each group is the common
  shape of a map.
- **Workaround:** a slice of the keys kept beside the map, in insertion order, and sorted
  where the order matters, tagged `// CFIRE-UPSTREAM: CF-135`.
- **Ideal:** `for k, v in m` lowers to `for (const auto& [k, v] : m)`, and `m.keys()`
  exists; or the checker rejects the loop over a map with that fix-it.

### CF-136 · missing · `partly resolved`: `core:fs` has no realpath (and no symlink)
- **At `v0.13.3` (milestone 88):** [read] unchanged: `fs.realpath` is used; no way to make a symbolic link, so the test still makes one natively (1 tag).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `fs.realpath` since `v0.12.2`; symlink declined (1 tag).
- **Partly resolved at `v0.12.2` (migration step 5):** `local_real_path` (`adapters/process/local_fs.cf`) calls `fs.realpath`, through an owned copy for CF-158, and `flint_fs::native_real_path` is gone. Left: `fs.symlink`, which the test still makes with `::symlink`.
- **At `v0.12.2` (migration step 5):** [ran] `fs.realpath` gives `/private/tmp/…` for `/tmp/…`; still no `fs.symlink`. **fixed in part** (2 tags).
- **Seen (milestone 41) [ran, macOS, `c5b1d4b`]:** the app compares the vault a CLI
  command names with the one it holds, as text; `/tmp/fp/lab.flint` and
  `/private/tmp/fp/lab.flint` (macOS's `/tmp` is a link) were two vaults, so `vault merge`
  and `vault passwd` went ahead while the app held the vault unlocked.
- **Repro:** there is no `fs.real_path` / `fs.canonical`; `std::filesystem::canonical`
  exists in the C++ it lowers to. A test that needs a link has no `fs.symlink`.
- **Why Flint needs it:** a file's identity through links (cloud folders are often linked
  into the home folder).
- **Workaround:** `real_path` over `realpath(3)` in `src/adapters/process/native/
  flint_fs.hpp`, and `::symlink` in a test, tagged `// CFIRE-UPSTREAM: CF-136`.
- **Ideal:** `fs.real_path(path) -> str!` and `fs.symlink(target, link) -> void!`.

### CF-137 · bug · `resolved ✓`: `HttpServer` has no request deadline and a fixed body cap
- **Resolved at `v0.12.7` (milestone 78):** `flint-vault-server` serves on `http.Server` with explicit `ServerLimits` (header 10 s + body 50 s, the cap answered `413` by the loop); `read_request`, its own `core:net` loop and the tag are gone (D-156).
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-137/`: `ServerLimits` bounds the headers (`header_timeout_ms`, from accept) and the whole body (`body_timeout_ms`, one deadline from the end of the headers, not per read: a body dripped a byte every 250 ms got `408` at 1.5 s), answers `413` above `max_body_bytes` before reading the body, and a body cut short never reaches the handler (the loop answers `400`). **Fixed**; milestone 78 moves the server onto it. What `ServerLimits` still cannot hold is CF-209, CF-210 and CF-211.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] unchanged (redesign) (1 tag).
- **At `v0.12.2` (migration step 5):** [read] `HttpServer.set_limits(ServerLimits{ header_timeout_ms, body_timeout_ms, max_body_bytes, … })`, `413` above the cap, `408` on a deadline, `req.remote_addr`. **fixed differently: the listener rewritten on `HttpServer`** (1 tag).
- **Seen (milestone 42 spike) [ran, macOS, `c5b1d4b`]:** `read_http_request`
  (`core/net/http.hpp:392`) reads with the accepted socket's fixed 2 s idle timeout per
  read and no total deadline: a client sending one byte every 1.5 s held a request open
  for 30 s. A body that stops early (`Content-Length: 1000`, 10 bytes sent, then silence)
  reaches the handler as a complete 10-byte body after 2 s. The body cap is a hard-coded
  10 MB and an oversized body is answered `400`, not `413`; neither is configurable from
  `make_server`.
- **Repro:** `make_server(0)`, a `put` route that prints `req.body.len()`, then from Python
  send the headers with `Content-Length: 1000` and 10 bytes; the handler prints `len=10`.
- **Why Flint needs it:** `flint-vault-server` must bound every request (Principle 8) and
  must never store a truncated vault upload.
- **Workaround:** the server runs its own accept loop on `core:net` (`listen_tcp_addr`,
  `poll`, `read_text`) with header and request deadlines, its own cap answered `413`, and
  `http.parse_request` + `Router.dispatch` (`src/drivers/vault-server/listen.cf`), tagged
  `// CFIRE-UPSTREAM: CF-137`.
- **Ideal:** `make_server(port, ServerOptions{ header_timeout_ms, request_timeout_ms,
  max_body })`, `413` above the cap, and an error (not a short body) when the body ends
  before `Content-Length`.

### CF-138 · missing · `partly resolved`: no way to run work on another thread from cfire
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-138/`: `http.Server` reads slow clients in an event loop and runs handlers on a worker pool (`workers`): a GET was answered in a few ms while another client dripped its body, and three handlers sleeping 600 ms ended together. User code starts threads with `async.scope` + `scope.spawn` (two tasks sleeping 500 ms took about 500 ms); they are joined when the scope ends, and a task cannot assign a capture (CF-098). There is still no `spawn` for a thread that outlives its caller's scope, and no way to share a libssh session across tasks under a lock held in a struct (CF-026). **In part:** the vault server needs nothing more (milestone 78); the native threads of `flint_ssh.hpp`, `flint_tunnel.hpp` and `flint_rdp.hpp` stay (ROADMAP §5). Seen on the way: `sync.Channel.recv()` is typed `T?`, not `T!` as `cfire doc --llm` says.
- **Seen (milestone 42 spike) [ran, macOS, `c5b1d4b`]:** `HttpServer` serves one
  connection at a time on its single worker thread; while one client dripped its body,
  a second `GET` waited 29.6 s. cfire has channels and mutexes (`core:sync`) but no
  `spawn`/`go` to start a thread, so a server cannot hand a connection to a worker.
- **Why Flint needs it:** one slow or hostile client stalls every other one until its
  deadline.
- **Workaround:** none in cfire; the vault server stays single-threaded with tight
  deadlines (D-097). Flint's other threads live in native shims (`flint_ssh.hpp`,
  `flint_tunnel.hpp`, `flint_rdp.hpp`).
- **Ideal:** `spawn(fn)` returning a joinable handle, or a worker pool in `HttpServer`.

### CF-139 · missing · `resolved ✓`: an accepted connection has no peer address
- **Resolved at `v0.12.2` (migration step 5):** `drivers/vault-server/listen.cf` reads the client from `conn.remote_addr()`; `peer_address` (`adapters/serverfs`), its shim and its one test are gone (`serverfs` 45 → 44 tests). An IPv4 client of a dual-stack listener is now `a.b.c.d`, not `::ffff:a.b.c.d`.
- **At `v0.12.2` (migration step 5):** [ran] `TcpConn.remote_addr()` gives `127.0.0.1` for an accepted connection. **fixed** (2 tags).
- **Seen (milestone 42 spike) [read, `c5b1d4b`]:** `http.Request` carries no client address
  and an accepted `TcpConn` has an empty endpoint (`TcpListener::accept`).
- **Why Flint needs it:** the vault server limits rate and locks out repeated bad tokens
  per client.
- **Workaround:** `getpeername(2)` over `conn.fd()` in `src/adapters/netpeer/`, tagged
  `// CFIRE-UPSTREAM: CF-139`.
- **Ideal:** `fn (c: TcpConn) peer_addr() -> str` and `req.remote_addr`.

### CF-140 · bug · `resolved ✓`: a chunked request body reaches the handler undecoded
- **Resolved at `v0.12.7` (milestone 78):** the vault server accepts a chunked upload, decoded under its cap; its `411` to `Transfer-Encoding` is gone (a PUT with no length and no body still gets `411`).
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-140/`: a chunked body reaches the handler decoded (`hello world`), with `Transfer-Encoding` removed from its headers, and one over `max_body_bytes` is `413`. **Fixed**.
- **Seen (milestone 42 spike) [ran, macOS, `c5b1d4b`]:** `curl -X PUT -H 'Transfer-Encoding:
  chunked' --data-binary @file` hands the handler the chunk framing (`req.body[0]` is the
  first hex digit of the chunk size) as if it were the body. The client side decodes
  chunked responses (`decode_chunked_body`); the server side does not.
- **Workaround:** the vault server answers `411` to any request with `Transfer-Encoding`.
- **Ideal:** decode chunked request bodies under the same cap, or answer `411` itself.

### CF-141 · improvement · `resolved ✓`: `make_server` binds only `0.0.0.0`; `Router.put` undocumented
- **Resolved at `v0.12.7` (milestone 78):** the vault server binds `FLINT_VAULT_LISTEN`'s host through `make(http.Server, port, host:)`.
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-141/`: `make(http.Server, port, host: "127.0.0.1")` binds that address and a name that is not an IP literal is refused; `Router.put` and `delete_` are in the stdlib docs. **Fixed**.
- **Seen (milestone 42 spike) [read, `c5b1d4b`]:** `make_server(port)` calls `listen_tcp`,
  which binds every interface; a bare server behind a local reverse proxy wants
  `127.0.0.1`. `Router.put` (and `handle`) exist and work but are not in the stdlib docs.
- **Workaround:** `net.listen_tcp_addr(host, port)` in the vault server's own loop (CF-137).
- **Ideal:** `make_server(port, host = "0.0.0.0")`; document `put`, `delete`, `handle`.

### CF-142 · bug · `confirmed`: `http.request` with headers does not compile
- **At `v0.14.1` (milestone 112, 2026-12-11):** [ran, macOS] **fixed**: `cf-142/` (its header map now `collections.Map[str, str]`, the `v0.14` spelling) builds and the server sees the header. Flint's client stays on libcurl for what CF-146 still lacks, so nothing moves yet.
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-142/`: still `cfire/INTERNAL-BACKEND-ERROR` ("C++ backend rejected generated code for a pure .cf file that Sema accepted") for a `map[str]str` variable passed as `headers`, on all three. **Still open.**
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] cfire's plan lists the headers case as handled; a `map[str]str` local passed as `headers` still fails, "no viable conversion from 'cfire::Map<str, str>' to 'const std::unordered_map<str, str>'" (`r142`). **Claimed resolved, still open**; it blocks CF-146's new `max_response_bytes` and macOS headers from cfire code.
- **Seen (milestone 42 spike) [ran, macOS, `c5b1d4b`]:** passing a `map[str]str` variable as
  `headers` to `http.request` / `http.get` fails in C++: the runtime takes
  `std::unordered_map<str, str>` and cfire's map is `cfire::Map<str, str>`. A map literal
  in the same place lowers to a designated initializer (`{.If-Match = …}`) and fails too.
- **Repro:** `mut h: map[str]str = {}`, `h["If-Match"] = "1"`,
  `try http.request("PUT", url, body, "application/octet-stream", h)`.
- **Why Flint needs it:** milestone 43's `VaultRemote` sends `Authorization`, `If-Match` and
  the vault id on every request. Not blocking 42 (its tests drive the server with `curl`
  and raw sockets).
- **Ideal:** the runtime takes `cfire::Map`, and a map literal argument lowers to a map.

### CF-143 · missing · `resolved ✓`: `core:fs` has no fsync; `File.flush` does nothing
- **Resolved at `v0.12.2` (migration step 5):** `adapters/serverfs/store.cf` writes through `fs.create_new` and `File.sync()` and flushes a folder with `fs.open` + `sync()`; the lock's age is `fs.stat`'s `mtime_ms`. `flint_server::write_synced`, `sync_dir` and `mtime_ms` are gone. The exclusive lock folder stays native, now tagged CF-099 (core:fs has only `mkdir_all`).
- **At `v0.12.2` (migration step 5):** [ran] `File.sync()` (`F_FULLFSYNC` on macOS, then `fsync`), and `fs.open(dir)` + `sync()` syncs a folder. **fixed** (6 tags).
- **Seen (milestone 42) [read, `c5b1d4b`]:** `File::flush` (`core/fs.hpp:417`) returns success
  without touching the file; there is no `fsync` or `sync_dir`. A temp file + rename is
  atomic against a crash of the process, not of the machine: the rename can reach the disk
  before the data.
- **Why Flint needs it:** the vault server stores each upload so a power cut leaves the
  previous version whole (Principle 14 on the server side).
- **Workaround:** `write_synced` and `sync_dir` in `src/adapters/serverfs/native/
  flint_server.hpp`, tagged `// CFIRE-UPSTREAM: CF-143` (the client side has its own in
  `flint_fs.hpp`, milestone 40).
- **Ideal:** `fs.write_atomic(path, data)` (temp, fsync, rename, fsync the folder), or
  `File.sync()` and `fs.sync_dir(path)`.

### CF-144 · bug · `confirmed`: `cfire test` passes a folder whose test file does not parse
- **Seen (milestone 42) [ran, macOS, `c5b1d4b`]:** with a syntax error in a `_test.cf` file
  (`out` as a variable name, an `if` used as an expression, `pair.0`), `cfire test <dir>`
  prints `✓ No test suites found in <dir>` and exits 0. A suite that stops compiling reads
  as a suite with nothing to run, and `scripts/test.sh` would count it as passed.
- **Repro:** a folder with `package p` and `test "t" { x := if true { 1 } else { 2 } }`;
  `cfire test <folder>; echo $?` prints the line above and `0`.
- **Workaround:** none; Flint reads the count of tests run, not only the exit status, when a
  suite is new.
- **Ideal:** a parse error in any `.cf` file of the folder fails `cfire test` with the
  diagnostic, as `cfire check` does.

### CF-145 · bug · `confirmed`: `\u{0}` in a string literal ends the string
- **Seen (milestone 42) [ran, macOS, `c5b1d4b`]:** `"ab\u{0}de"` has length 2 at run time:
  the literal lowers to a C string and the `str` built from it stops at the NUL. A test
  that sent `Content-Length: 5` with that body timed out waiting for the last 3 bytes.
- **Workaround:** test data with a NUL byte is built from a `[]byte` (`str(bytes)`).
- **Ideal:** a literal with an embedded NUL lowers to `std::string(ptr, len)` (or a `""s`
  literal), so `len()` counts every byte.

### CF-146 · missing · `partly resolved`: no HTTP client usable from cfire for an API with headers and deadlines
- **At `v0.14.1` (milestone 112, 2026-12-11):** [ran, macOS] `cf-146/` passes: response headers (read by looping over `headers`, since `Response.header` is CF-251) and the deadline against a server that stalls. TLS through the system's stack and a connect deadline apart from the total are still read only, so Flint's libcurl shim stays; whether to move off it is a ROADMAP item.
- **At `v0.12.7` (milestone 78 audit, 2026-11-26):** [ran] on macOS, Docker Linux and the Windows VM (`--no-shard`), `tools/cfire-repros/cf-146/`: over `http://`, `http.get` returns every response header (`ETag`, `X-Flint-Vault-Id`) and ends at `timeout_ms` against a server that accepts and never answers (700 ms). Sending headers is still blocked by CF-142, so Flint's libcurl client stays; TLS through each system's stack was not run. **In part.**
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `max_response_bytes`, macOS `NSURLSession` with headers; [ran] blocked by CF-142 (9 tags).
- **At `v0.12.2` (migration step 5):** [read] `http.request` takes a header map and `timeout_ms`; on macOS an `https://` URL still goes through `NSURLConnection` and returns no response headers (Flint needs `ETag` and `X-Flint-Vault-Id`); no response size cap. **in part (kept)** (5 tags).
- **Seen (milestone 43) [read, `c5b1d4b`]:** besides CF-142 (headers do not compile),
  `http.request` has no connect or total timeout (`connect_tcp` and a read loop until the
  peer closes), returns no way to cap the response size, and on macOS an `https://` URL
  goes through `tls::wrap_client` over a dlopen'd OpenSSL, which macOS does not ship, so
  it falls back to `NSURLConnection` (`request_apple_foundation`), whose `Response` carries
  the status and body but no headers: the vault's version travels in `ETag` and its id in
  `X-Flint-Vault-Id`.
- **Why Flint needs it:** the remote vault client (`VaultRemote`) sends `Authorization`,
  `If-Match` / `If-None-Match` and `X-Flint-Vault-Id`, reads `ETag` and the vault id, and
  must time out (Principle 8).
- **Workaround:** libcurl through `src/adapters/vaultremote/native/flint_remote.hpp`
  (pkg-config `flint-remote`, so `flint-vault-server` never links it), tagged
  `// CFIRE-UPSTREAM: CF-146`.
- **Ideal:** `http.request(method, url, body, headers, timeout_ms, max_bytes)` that takes a
  cfire map, returns every response header on every platform, and uses the system's TLS
  (Security.framework / OpenSSL / SChannel) with the system trust store.

### CF-147 · bug · `resolved ✓`: a statement starting with `(` continues the line before; no field access through `shared[T]`
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-147/`, new): fields read, written and pushed through a `shared[T]` field. The test fakes' accessor methods are gone (`alerts_test`, `stats_test`, `fakes_test`, `sync_test`), and the `if n >= 0 { … }` guards with them.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] the `(` half stays **fixed** (`r147`). The `shared[T]` half **regressed in `v0.12.3`** (found only now): a field read or write through a `shared[T]` field (`self.state.now`, `self.bank.blobs = list`, `self.sent.items.push(x)`) fails in clang, "no member named 'now' in 'shared[St]'; did you mean to use '->'" (the review's `new-regressions/shared-field-access.cf`: `v0.12.2` `OUT 5 1`, `v0.12.6` and `v0.12.7` the clang error). Method calls through the field work (`shared-method-call.cf`). Flint: 15 sites in `src/application`'s test fakes (`stats_test.cf`, `fakes_test.cf`, `sync_test.cf`, `alerts_test.cf`), worked around with accessor and setter methods on the shared type, tagged. **regressed** (1 + 4 tags).
- **At `v0.12.2` (migration step 5):** [ran] fields through a `shared[T]` field work; a statement starting with `(` still continues the line before (`cfire::vec_push(v, 1)(s).x = v`), and a local copy of the field is of unknown type (CF-156). **still open** (1 tag).
- **At `v0.12.0`:** [ran] `self.bank.blobs` reads and writes through a `shared[T]` field (`src/application/fakes_test.cf`), and `(*p).x` is now `cfire/RAW-POINTER`. A local copy of the field (`mut bank := self.bank`) still lowers with `.` instead of `->` (CF-156). The `(` statement half is not rechecked yet.
- **Seen (milestone 43, a test fake) [ran, macOS, `c5b1d4b`]:** with `mut bank :=
  self.bank` (a `shared[FakeBank]`), `bank.blobs` fails in C++ ("no member named 'blobs'
  in 'shared[FakeBank]'"; CF-085 in cfire's plan); `(*bank).blobs.len()` lowers to
  `(*bank).blobs.size()((*bank)).blobs` when the next line also starts with `(`: the
  parser takes `list.push(x)` followed by a line `(*bank).blobs = list` as one call,
  `vec_push(list, x)((*bank)).blobs = list`. A bare `{ … }` block is not a statement
  either, so there is no way to start a fresh statement there.
- **Repro:** `mut v: []i64 = []`, then on two lines `v.push(1)` and `(*p).x = v` with `p`
  a `shared[S]`.
- **Workaround:** the assignment inside `if n >= 0 { … }` (`src/application/fakes_test.cf`).
- **Ideal:** a newline ends a statement before `(` as Go does; `shared[T]` auto-derefs on
  `.field`.

### CF-148 · missing · `confirmed`: `[]byte` has no `clone()`
- **Seen (milestone 43) [ran, macOS, `c5b1d4b`]:** `key.clone()` on a `[]byte` fails in C++
  ("no member named 'clone'"). Assigning a slice copies it already, so it is only the
  spelling a reader expects for an explicit copy.
- **Workaround:** `copy_of_bytes` in `src/adapters/vault/store.cf`.
- **Ideal:** `clone()` on slices, or a diagnostic pointing at plain assignment.

### CF-149 · bug · `confirmed`: a macOS build's minimum version is the build machine's, not `LSMinimumSystemVersion`
- **Seen (2026-11-15) [ran, macOS 27.2 → 27.1, `c5b1d4b`]:** `Flint.app` built on macOS 27.2
  would not open on another Mac with 27.1 ("can't be used with this version of macOS").
  cfire writes `LSMinimumSystemVersion` 12.0 in `Info.plist`, but passes no deployment target
  to clang, which takes the SDK's: `vtool -show-build Flint.app/Contents/MacOS/Flint` shows
  `minos 27.2`, `sdk 27.2`. The same holds for a console executable (`flint`).
- **Repro:** `cfire build` any `build.Executable` on macOS, then `vtool -show-build <binary>`.
- **Workaround:** none in Flint yet (no release build). By hand on the other Mac:
  `vtool -set-build-version macos 27.0 27.2 -replace -output <bin> <bin>`, then ad-hoc
  signing again. `MACOSX_DEPLOYMENT_TARGET` before `cfire build` is untested.
- **Ideal:** pass `-mmacosx-version-min` to compile and link, equal to the bundle's
  `LSMinimumSystemVersion`, with a `MinMacOS`-style field on `build.Executable` to set both
  (and a diagnostic when a linked library's `minos` is newer).

### CF-150 · bug · `confirmed`: a variable named like a stdlib module turns its method calls into module calls
- **At `v0.12.0` [ran, macOS]:** fixed: the repro returns `true false`. Flint's workaround
  (the fake's parameter named `u`) stays until step 5 of the move removes workarounds;
  then this entry is `resolved ✓`.
- **Seen (milestone 45) [ran, macOS, `c5b1d4b`]:** in a test fake, `fn fake_url_id(url: str, …)`
  with `url.starts_with(prefix)` and `url.substr(…)` compiles to
  `cfire::url::starts_with(prefix)` and fails in C++ ("'url' is not a class, namespace, or
  enumeration"). The package does not import `core:url`; the parameter shadows nothing in
  cfire, yet the lowering treats `url.` as the module.
- **Repro:** `fn f(url: str) -> bool { return url.starts_with("https") }` in any package.
- **Workaround:** name the parameter otherwise (`u`). Flint's other `url: str` parameters
  only pass `url` to functions, never call a method on it.
- **Ideal:** resolve a local before a module name; a module that is not imported is never
  the target of `name.`.

### CF-151 · bug · `confirmed`: `cfire fix` rewrites `str.replace` to `.replace`, which now replaces only the first match
- **Seen (migration step 2) [ran, macOS, `v0.12.0` `7b68799`]:** on 0.10, `str.replace(s,
  from, to)` was `replace_all` (`runtime/core/str.hpp:87`). `cfire fix` (`cfire/RETIRED-API`)
  rewrites it to `s.replace(from, to)`, which in 0.12 is "copy with the **first**
  occurrence replaced" (`STDLIB_REFERENCE.md`). It compiles, so the behaviour changes
  silently. In Flint it removed the sudo password from a command's output only once.
- **Repro:** on 0.10, `str.replace("a-b-c", "-", "+")`; `cfire fix` on 0.12; run it:
  `a+b-c`, where 0.10 gave `a+b+c`.
- **Workaround:** the five rewritten calls changed to `replace_all` by hand
  (`src/domain/sudo.cf`, two test fakes). The other rewrites (`trim`, `split`, `join`,
  `to_lower`, `to_upper`, `parse_i64`/`parse_i32`, `index_of`, `last_index_of`) were probed
  and keep their meaning, or fail to compile where the type changed (`index_of` now
  returns `usize?`).
- **Ideal:** the fix-it rewrites `str.replace` to `.replace_all`.

### CF-152 · bug · `confirmed`: `cfire/DANGLING-RETURN` on a slice of a local returned as an owned `str`
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed** (`r152`); the `str(s[1..])` copies in `domain/files.cf`, `paste.cf` and `vault-server/listen.cf` go in the cleanup.
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** `fn f(p: str) -> str { s := p + "!";
  return s[1..] }` is rejected ("cannot return pointer/view borrowing local variable 's'"),
  and so is `tail: str = s[1..]; return tail` and a `mut s := p` reassigned from its own
  slice in a loop. GUIDE Ch5 says a copy is made where an owned value is needed, a return
  value among them; the return type is `str`, not a view.
- **Repro:** the function above, `cfire check`.
- **Workaround:** an explicit copy, `str(s[1..])` (`src/domain/files.cf`, `paste.cf`;
  `client_of`, `src/drivers/vault-server/listen.cf`). The same with `trim()`, which gives
  a view: put in an owned `str` field of a struct literal from inside a block it is
  "pointer/view 'ask' cannot borrow 'treq' from an inner scope" (`cfire/DANGLING-POINTER`,
  `gate`, `src/drivers/gui/serve.cf`).
- **Ideal:** a slice returned or bound as an owned `str` is copied, as the GUIDE says.

### CF-153 · bug · `resolved ✓`: two `for i, x in` loops in one block do not compile
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-153/`). The two comments go; the loops keep their names.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**. The workaround goes in the cleanup (6 tags).
- **At `v0.12.2` (migration step 5):** [ran] "redefinition of '_col_i'"; the same for `for k, v` over two maps. **still open** (6 tags).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** each indexed loop lowers to
  `auto&& _col_<index> = <collection>;` **before** its `for`, in the enclosing block
  (`src/codegen/stmt.hpp:390`), so a second loop with the same index name redefines it:
  "redefinition of '_col_i'".
- **Repro:** `xs := [1, 2]`, then `for i, x in xs { println("{i} {x}") }` twice in `main`.
- **Workaround:** a different index name in the later loop (six loops in
  `src/domain/merge.cf`, `monitors.cf`, `src/application/tunnels_test.cf`).
- **Ideal:** the `_col_` binding inside a block of its own, or a unique name per loop.

### CF-154 · bug · `resolved ✓`: `join` does not compile on a read-only `[]str` parameter
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-154/`): `join_with` and `join_ids` join their parameter directly.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**. The workaround goes in the cleanup (2 tags).
- **At `v0.12.2` (migration step 5):** [ran] "no matching function for call to 'join'". **still open** (2 tags).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** a read-only `[]str` parameter lowers
  to `slice_ref<str>`, and `cfire::bm::join` requires `detail::Seq` (a `std::vector` or
  `std::array`, `runtime/core/builtin_methods.hpp:50`): "no matching function for call to
  'join'". `cfire check` accepts it; clang fails. Other `Seq` builtins (`binary_search`, …)
  are likely the same.
- **Repro:** `fn j(parts: []str) -> str { return parts.join(",") }`, called from `main`.
- **Workaround:** `mut own := parts` and `own.join(…)` (`src/domain/merge.cf`).
- **Ideal:** the `Seq` builtins accept `slice_ref<T>`/`std::span`.

### CF-155 · missing · `confirmed`: no byte-wise cut of a `str`
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] `s[0..2]` across a code point still panics, by cfire's decision (`Q12`). `s.bytes()[0..2]` is the documented byte cut, and already worked on `v0.12.2` (`r155b`). **resolved by recipe** once Flint's workaround uses it (1 tag).
- **At `v0.12.2` (migration step 5):** [ran] `s[0..2]` on `"a€b"` panics. **still missing** (1 tag).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** a `str` slice panics on a bound inside
  a UTF-8 character (`check_utf8_boundary`, `cfire_prelude.hpp:908`). 0.10's `substr` cut
  bytes. Flint cuts by byte count or position in places where that is the point: a 100-byte
  password cap, byte loops in the strength estimate and hex checks, the last 4 KiB of a
  terminal's output, binary bodies carried in a `str`.
- **Repro:** `s := "a€b"; println(s[0..2])`: panic.
- **Workaround:** `byte_slice(s, a, b)` = `str(s.bytes()[a..b])` (`src/domain/bytes.cf`),
  which copies the whole string first.
- **Ideal:** a byte view of a `str` (`s.byte_slice(a, b)` or `s.bytes()` as a view), or a
  bytes type that HTTP and IPC data can live in.

### CF-156 · bug · `resolved ✓`: in an imported package, a type inferred from a parameter's field is lost
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** for parameters and fields (`cf-156/`, from the review's `r156`): `find_approval` loops over `book.pending`, the typed locals in `merge`, `sudo`, `serve` and `ssh_commands` are gone. Globals are CF-196.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed** for parameters and fields (`r156`); globals regressed (CF-195). The workaround goes in the cleanup, except `paste.cf` (8 tags).
- **At `v0.12.2` (migration step 5):** [ran] "expects 'lib.Item?', got 'auto'"; `it.tags.join(",")` lowers to a C++ member ("no member named 'join' in '[]str'") once the package is imported. **still open** (8 tags).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** `fn find_item(book: Book, id: str) ->
  Item? { for it in book.pending { if it.id == id { return it } } return none }` checks
  clean in its own package, but `cfire check` of a package that imports it reports
  "return type mismatch: function 'find_item' expects 'lib.Item?', got 'auto'". A loop over
  a parameter itself (`for g in grants`) is fine.
- **Repro:** package `lib` with the function above and `type Book struct { pending: []Item }`;
  package `app` with `import "../lib"` and any function using `lib.Book`; `cfire check app`.
- **Same cause, in codegen:** `x.tags.join(",")` or `mut rest := w.pending; rest.replace_all(…)`
  with `x`/`w` parameters compiles in its own package, but once the package is imported
  the call lowers to a C++ member ("no member named 'join' in '[]str'", "no member named
  'replace_all' in 'str'"): the builtin dispatch does not know the value's type.
- **Repro (codegen):** `fn tags_of(it: Item) -> str { return it.tags.join(",") }` in `lib`,
  called from a test in `app`; `cfire test app`. A typed local (`t: []str = it.tags`) fixes it.
- **Workaround:** an index loop (`find_approval`, `src/domain/access.cf`); `join_with` in
  `src/domain/merge.cf`; a typed local in `sudo_flush`.
- **Ideal:** the item's or field's type is resolved the same from either package.

### CF-157 · bug · `resolved ✓`: `json.stringify` of a read-only `[]T` parameter gives `{}`
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-157/`): `links_save` stringifies its parameter.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**. The workaround goes in the cleanup (1 tag).
- **At `v0.12.2` (migration step 5):** [ran] `json.stringify` of a `[]L` parameter gives `{}`. **still open** (1 tag).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** a read-only `[]T` parameter lowers to
  `slice_ref<T>`, which `json.stringify` serializes as an empty object, with no diagnostic.
  The same slice as a local gives the array. A file written this way is silently empty:
  Flint's test fake for the remote links stored `{}`, and every sync test failed reading
  it back ("INCORRECT_TYPE"). **Severe**: it loses data without an error.
- **Repro:** `fn dump(list: []L) -> str { return json.stringify(list) }` with `L` a
  JSON-tagged struct; `dump([L{ url: "a" }])` gives `{}`, `json.stringify(xs)` on the local
  gives `[{"url":"a"}]`.
- **Workaround:** `mut own := list` before `json.stringify` (`FakeLinks.links_save`,
  `src/application/fakes_test.cf`). A slice put into a struct field (`RemotesFile{ vaults:
  list }`, the real store) is copied and serializes correctly.
- **Ideal:** `slice_ref<T>` and `std::span` serialize as arrays (and `json.parse` and
  `stringify` are covered for every lowering of `[]T`).

### CF-158 · bug · `resolved ✓`: a stdlib call takes the argument coercion of a C function with the same last name
- **At `v0.13.3` (milestone 88):** [ran, macOS, Windows VM] **resolved ✓**: `adapters/process/update.cf`'s rename is `fs.rename` (Principles 15 and 17, owner 2026-11-29: only folders are renamed there, which `MOVEFILE_REPLACE_EXISTING` does not replace). Its tree removal stays native for another reason (CF-230), and its real path for CF-175.
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-158/`): `fs.rename` and `fs.remove` on `str` views beside `<stdio.h>`. Every `str(…)` copy and owned local is gone, and `update_feed_test`'s native `std::remove`; left: `adapters/process/update.cf`'s native rename and remove (with CF-176), for milestone 88 (the update path, Principles 15 and 17: owner review).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed** (`r158`, macOS and Linux). The workaround goes in the cleanup (21 tags).
- **Seen again (milestone 53):** `fs.rename`, `fs.remove` and `fs.realpath` in
  `src/adapters/process/update.cf` (the package's headers include `<stdio.h>` and
  `<stdlib.h>`); worked around in `flint_update.hpp`. The same last-name lookup bit the
  other way: the header's first names (`rename_path`, `spawn_detached`, `alive`, …) took
  over cfire calls of the same name in the GUI (`files.cf`'s `rename_path`, `sftp_realpath`:
  "no matching function"), so every function there is `upd_*`.
- **At `v0.12.2` (migration step 5):** [ran] `fs.rename(from, to)` with `str` parameters, in a package whose header includes `<stdio.h>`: "no viable conversion from 'CStrViewHolder' to 'const std::filesystem::path'". **still open** (14 tags).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** in `src/adapters/serverfs`, whose
  native header pulls in `<stdio.h>`, `fs.rename(tmp, path)` lowers to
  `cfire::fs::rename(cfire::c_str(tmp), cfire::c_str(path))` and clang fails ("no viable
  conversion from 'CStrViewHolder' to 'const std::filesystem::path'"). `cfire check`
  accepts it. The C parameter list is looked up by the callee's **last** component
  (`lookup_name` after the final `::`, `src/codegen/expr.hpp:1068`), so stdio's
  `rename(const char*, const char*)` drives the coercion of `cfire::fs::rename`. A string
  literal argument escapes it (`starts_with("\"")`), so a quick test with literals passes.
  Only a **view** argument fails: a `str` parameter is a `str_ref`, and `c_str` of a view is
  a `CStrViewHolder`, which does not convert to `std::filesystem::path`; an owned `str`
  goes through `c_str` to `const char*` and on to `path`. `fs.remove` (stdio's `remove`)
  and `fs.open` (fcntl's `open`) hit it too: 12 calls in the vault and server adapters.
- **Wider than stdlib calls, and program-wide:** the table holds every function of every
  header any package of the program imports, under its last name, namespace or not.
  `src/adapters/config/atomic.cf` checks alone but not once `src/drivers/clicmd` imports
  it. And in `src/drivers/gui`, the application's generic `rename_path(mut sftp: T, from,
  to)`, `make_dir` and `real_path` took the parameters of Flint's own
  `flint_sftp::rename_path(sftp_session, const std::string&, …)`: `std::string(link)`
  around an `SshLink` ("no matching conversion for functional-style cast … to 'str'").
  33 names are shared between Flint's `.cf` functions and its headers; most are wrappers
  passing the same arguments, so the coercion happens to be harmless.
- **Repro:** `import "core:fs"`, `import cpp "<stdio.h>"`, then
  `fn f(path: str) -> void! { tmp := path + ".tmp"; fs.write_text(tmp, "x") or {}; fs.rename(tmp, path) or err { return error("no") } }`;
  `cfire run`. Without the `import cpp`, or with `<cstdio>`, it runs.
- **Workaround:** an owned copy of each view argument, `fs.rename(tmp, str(path))`
  (`src/adapters/serverfs/store.cf`; `activity.cf`, `rekey.cf`, `store.cf`, `sync.cf` in
  `src/adapters/vault`, `src/adapters/config/atomic.cf`); the four colliding C++ helpers
  renamed `native_*` (`flint_sftp.hpp`, `flint_fs.hpp`).
- **Ideal:** the C signature table is consulted only for a callee that resolves to a C++
  function (`cpp.name`, `ns::name` inside a `cpp` type, an unqualified name from an
  `import cpp`), keyed by its qualified name, never for a cfire function.

### CF-159 · bug · `confirmed`: a literal brace is spelled differently with and without interpolation
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**: one escape, `\{` `\}`, everywhere; `{{` is rejected in interpolated strings. The raw string can stay.
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** 0.12 interpolates `{name}` in every
  double-quoted string, so curl's `"%{http_code}"` became an undeclared identifier. The
  escapes disagree by context:

  | Spelling | In a string with no `{expr}` | In an interpolated string |
  |---|---|---|
  | `{{` | stays `{{` (`"%{{http_code}}"` is 14 bytes) | `{` |
  | `\{` | `{` | passes `cfire check`, then a lone `{` in `std::format`: clang fails ("call to consteval function … is not a constant expression") |

  `"%{{http_code}}"` checked and built, and curl got `%{{http_code}}` and printed `}`: a
  live RDP test failed with no compile-time sign. The GUIDE documents neither escape.
- **Repro:** `xs := ["%{{x}}"]; println(xs[0])` prints `%{{x}}`; `println("%{{x}}")` prints
  `%{x}`; `println("c %\{x} d")` does not compile.
- **Workaround:** a raw string, `` `%{http_code}` `` (`http_status`, `src/adapters/rdp/rdp_test.cf`).
- **Ideal:** one escape with one meaning in every double-quoted string (`{{` → `{` or
  `\{` → `{`, both if need be), documented.

### CF-160 · missing · `confirmed`: no `.cf` type for a copyable, non-owning C handle
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] GUIDE Ch11 recipe (a C++ `using` alias), no `.cf` type: what Flint does. **resolved ✓ (by recipe)** (2 tags).
- **At `v0.12.2` (migration step 5):** [ran] `*mut cpp::FILE` in a struct field is `cfire/RAW-POINTER`. **still missing** (2 tags).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** 0.12 rejects `*mut cpp::T` in `.cf`
  (`cfire/RAW-POINTER`). Flint's SSH adapter keeps libssh's `ssh_session`, `ssh_channel`,
  `sftp_session` and `sftp_file`, and the vault keeps `sqlite3*`, in struct fields and
  locals, copied freely (a jump chain's hops share one session; a borrowed link uses the
  app's session without owning it) and freed by an explicit `close()`. The GUIDE's answer
  (Ch11, "Wrapping C Handles with Custom Deleters") is a move-only RAII class held by
  value, which changes that design: every copy would need to become a move or a
  `shared[...]`.
- **Repro:** `type Conn struct { session: *mut cpp::ssh_session_struct }`, `cfire check`.
- **Workaround:** a C++ alias of the pointer type, `using SshSession = ssh_session_struct*;`
  (`src/adapters/ssh/native/flint_ssh.hpp`, `src/adapters/vault/native/flint_db.hpp`), named as an opaque `cpp.flint_ssh::SshSession`
  in `.cf`; every use stays in a `cpp` block. It checks, defaults to `nullptr` and copies
  as before. A loophole in `cfire/RAW-POINTER` more than a design.
- **Ideal:** a documented non-owning handle form (an opaque `cpp` type, or a `handle[T]`
  that is copyable, comparable with `none` and only dereferenced in `cpp`), or the GUIDE
  saying the alias is the sanctioned way.

### CF-161 · improvement · `confirmed`: a `str` in a `cpp` block is a view, and `cfire::c_str` leaves an unwiped copy
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `~CStrViewHolder` wipes. The workaround goes in the cleanup (1 tag).
- **At `v0.12.2` (migration step 5):** [ran] "no member named 'c_str' in 'cfire::str_ref'". **still open** (1 tag).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** a `str` parameter is a
  `cfire::str_ref` on 0.12, so `cpp { f(x.c_str()); }` no longer compiles ("no member named
  'c_str' in 'cfire::str_ref'"). The breaking-change notes do not say so for `cpp` blocks.
  The runtime's `cfire::c_str(string_view)` gives a NUL-terminated `CStrViewHolder`, a
  copy in a 256-byte buffer or on the heap, never cleared: for a private key or a
  passphrase handed to libssh that is one more copy of a secret left in memory.
- **Repro:** `fn f(x: str) { cpp { std::puts(x.c_str()); } }`, `cfire check`.
- **Workaround:** `flint_ssh::CText` (`src/adapters/ssh/native/flint_ssh.hpp`), a
  NUL-terminated copy wiped by its destructor, at the ten `.c_str()` sites of the SSH
  adapter.
- **Ideal:** the notes name the change for `cpp` blocks; `CStrViewHolder` clears its buffer
  on destruction (cheap, and `c_str` is used for any text a C API takes).

### CF-162 · bug · `resolved ✓`: a value from `try f[T](…)` keeps the type `T` and cannot be returned
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-162/`): the five request checks call `parse_req[T]`.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] fixed since `v0.12.3`. The workaround goes in the cleanup (5 tags).
- **At `v0.12.2` (migration step 5):** [ran] "expects 'Req!', got 'T'". **still open** (4 tags).
- **Seen (migration step 2) [ran, macOS, `v0.12.0`]:** with `fn parse_req[T](params: str)
  -> T!`, `req := try parse_req[Req](params)` then `return req` from a `-> Req!` function
  is "return type mismatch: … expects 'Req!', got 'T'". `req.tab` reads fine, so the field
  types resolve; the value's own type is left unsubstituted. A typed local
  (`req: Req = try …`: "cannot initialize … with expression of type 'T'"), `or err {…}`
  in place of `try`, and `return parse_req[Req](params)` all fail the same way. 66 other
  calls of the same generic in the GUI driver only read fields and compile.
- **Repro:** `fn parse_req[T](s: str) -> T! { return json.parse[T](s) or err { return error("bad") } }`,
  ``type Req struct { tab: str `json:"tab"` }``,
  `fn open_check(s: str) -> Req! { req := try parse_req[Req](s); return req }`; `cfire check`.
- **Workaround:** `json.parse[X]` called directly with the same error, at the four checks
  that return the request (`rdp_open_check`, `session_open_check`, `host_test_check`,
  `tunnel_start_check` in `src/drivers/gui`).
- **Ideal:** a generic call's result type is substituted (`T` := `Req`) wherever the value
  flows, not only for field access.


### CF-163 · improvement · `confirmed`: `cfire test` builds at `-O0` by default, undocumented, and CPU-bound tests run ten times slower
- **Seen (migration step 3) [ran, macOS, `v0.12.1` `71adeb7`]:** `scripts/test.sh` took
  11 min 54 s with every binary cached, against 7 min 44 s on 0.10 compiling everything.
  One fuzz test of the password estimator (`the estimate never fails and stays in range`,
  `src/domain/strength.cf`) took 32 s in each of the 17 suites, 549 s of the 714; `sample`
  showed un-inlined `std::string::size()`/`data()` frames. `cfire test` without `--bench`
  sets the DevDebug profile, `-O0 -g` (`src/cli/common_args.hpp:493`, since `14a1a51`); 0.10
  built tests optimized. The same test: 0.10 ~2.5 s for its 100 iterations, 0.12.1
  `--release` 3.5 s, 0.12.1 default 31 s. `cfire test --release` is accepted but is not in
  `cfire test`'s usage line, the GUIDE or the changelog.
- **Repro:** a `fuzz` block that builds a `map[str, i64]` of ~93k words per iteration (Flint's password estimator does);
  `cfire test` and `cfire test --release`, compare.
- **Workaround:** `cfire test --release` in `scripts/test.sh` (the UB traps of test mode
  stay on with it, `src/buildsys.hpp:205`): the warm run went from 11 min 54 s to 1 min 40 s,
  the fuzz test from 549 s to 56 s over the 17 suites.
- **Ideal:** the profile of `cfire test` named in its usage and the GUIDE, with
  `--release` listed; or tests at `-O1`/`-O2 -g` by default, as debuggable and far faster.

### CF-164 · bug · `resolved ✓`: on Linux, every `json.parse` fails to compile in a package whose C++ headers include `<chrono>`
- **At `v0.13.3` (milestone 87):** [ran, macOS; Linux by Docker's whole set] **fixed** (`cf-164/`): every `json.parse[T](payload: …)` is a plain call again (39 tags).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, Linux] **fixed**. The workaround goes in the cleanup (39 tags).
- **At `v0.12.2` (migration step 5):** [ran] found on `v0.12.2` itself (step 4, Docker); not rerun. **still open (Linux)** (35 tags).
- **Seen (migration step 4) [ran, Linux arm64 in Docker (Debian trixie, clang 19, libstdc++ 14), `v0.12.2` `5be0987`]:**
  `cfire build flint` fails in `src/adapters/ipc` with "unknown type name '_CharT'" at
  its four `json.parse[T](…)` calls (`relay.cf`, `relay_files.cf`), lowered to
  `cfire::json::parse<T>(cfire::c_ptr<const _CharT *>(arg))`. The same tree builds on
  macOS (libc++). It is CF-158's lookup again: the C signature table is keyed by the
  callee's last name (`src/codegen/expr.hpp:1064`), and libstdc++ 14's `<chrono>`
  (`bits/chrono_io.h:2999`) declares the C++20 `std::chrono::parse(const _CharT* __fmt,
  _Parsable&)`, so `json.parse`'s first argument takes the pointer branch
  (`expr.hpp:1165`, `cfire::c_ptr<{ptype}>`) with the template's parameter name pasted
  in. The pointer branch has no literal exception, so a string literal fails too.
  Flint's `flint_ipc.hpp` includes `<chrono>`, as do five other native headers.
- **Repro:** on Linux with libstdc++ (`flint-linux-check` image):
  ```
  package main
  import "core:json"
  import cpp "<chrono>"
  type Req struct { tab: str `json:"tab"` }
  fn main() {
      r := json.parse[Req](`{"tab":"x"}`) or Req{ tab: "none" }
      println(r.tab)
  }
  ```
  `cfire run main.cf`: "unknown type name '_CharT'". Without the `import cpp` it prints
  `x`; on macOS it prints `x` with it. A parameter, a local or a call as the argument
  fail the same way.
- **Program-wide:** the table holds the headers of every package the program links, so
  every `json.parse` of a program with one such header fails, in any package, generics
  included: a `json_decode[T]` helper in `src/domain` (no C++ imports) failed the same
  way inside the CLI and the app. A build stops at the first failing unit, so each run
  showed a few sites only. `flint-vault-server` (no `<chrono>`) builds.
- **Workaround:** a labeled argument, `json.parse[T](payload: x)`: a call with a label
  goes through the stdlib signature (`expr.hpp:1085`) and returns before the C table is
  read. All 35 calls in `src/`, tests included (`cfire test` links every executable's
  headers), each under a `// CFIRE-UPSTREAM: CF-164` line. Same behaviour on macOS and
  Linux, a returned value included (no generic, so CF-162 does not apply).
- **Ideal:** as CF-158: the C signature table only for a callee that resolves to a C++
  function, by its qualified name; never a template's parameter type pasted into a cast.

### CF-165 · bug · `resolved ✓`: `sync.MutexGuard` has no `.value`, and `with_lock` returns an unresolved `R`
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-165/`): `strength.cf` reads `fixed.value`.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] fixed since `v0.12.3`. The workaround goes in the cleanup (1 tag).
- **At `v0.12.2` (migration step 5):** [ran] found on `v0.12.2` itself (step 4b); the checker's own message still says "read a locked value as 'guard.value'". **still open** (1 tag).
- **Seen (migration step 4b) [ran, macOS arm64, `v0.12.2` `5be0987`]:** keeping the
  password estimator's word lists for the process (`src/domain/strength.cf`) behind a
  package-level `sync.Mutex[T]`. The GUIDE's "Read a locked value: `guard.value` on a
  `sync.MutexGuard[T]`" (GUIDE.md:644, Chapter 4) passes `cfire check` and fails in
  C++: "no member named 'value' in 'cfire::sync::MutexGuard<W>'"; the runtime's guard
  (`runtime/core/sync.hpp:376`) has `get()`, `set()`, `->` and `*` only. And
  `m.with_lock(|mut w: W| -> i64 { … })` returned from an `i64` function is rejected:
  "return type mismatch: function 'lookup' expects 'i64', got 'R'" (`cfire/TYPE-MISMATCH`).
- **Repro:**
  ```
  package main
  import "core:sync"
  type W struct { n: i64 }
  M: sync.Mutex[W] = make(sync.Mutex[W], W{ n: 1 })
  fn a() -> i64 {
      mut g := M.lock()
      return g.value.n          // C++: no member named 'value'
  }
  fn b() -> i64 {
      return M.with_lock(|mut w: W| -> i64 { return w.n })   // got 'R'
  }
  fn main() { println("{a()} {b()}") }
  ```
- **Workaround:** `g.get()` on the guard, mutable through `mut g` (`fill(mut g.get())`
  changes the locked value in place, no copy). One site, under a
  `// CFIRE-UPSTREAM: CF-165` line.
- **Ideal:** `guard.value` as documented (or the GUIDE says `get()`), and `with_lock`'s
  `R` taken from the closure's return type.

### CF-166 · bug · `confirmed`: `build.cf` drops an unknown `PkgConfig` name and any computed value, silently
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed** for an unknown name ("pkg-config package '…' was not found", `rbuild`); the `Requires` half [read].
- **Seen (migration step 5) [ran, macOS arm64, `v0.12.2` `5be0987`]:** checking whether
  `build.cf` can pick a list per OS (CF-031). A header guarded by `#ifndef FLINT_PROBE
  #error` reached through `import cpp`, built with `cfire build app`:
  - `Defines: ["FLINT_PROBE=1"]` on the executable: builds (the macro arrives).
  - `D := if build.os() == "darwin" { ["FLINT_PROBE=1"] } else { [] }`, then `Defines: D`:
    the `#error` fires, and the same with `"linux"`. The manifest takes the `if` without a
    message and uses an empty list for both branches.
  - `PkgConfig: ["nonexistent-pkg-xyz"]` on an executable that needs no library: builds,
    exit 0, nothing printed.
- **Impact:** a misspelt package or a per-OS list written the way the reference's
  `build.os()` suggests fails later at link time, far from its cause, or not at all.
- **Ideal:** `cfire/INVALID-BUILD-VALUE` (or similar) for a manifest value that is not a
  literal, until computed values are supported; an error for a `PkgConfig` name
  pkg-config does not know, as `pkg-config --exists` reports it.
- **Seen again (milestone 51) [ran, GitHub's `macos-26` runner, `v0.12.2`]:** a known
  name whose `Requires` do not resolve is dropped the same way. Flint's `flint-rdp.pc`
  requires `freerdp3`; a FreeRDP built with the wrong version installed `freerdp0.pc`,
  and `cfire build FlintGui` failed only at `fatal error: 'flint_rdp.hpp' file not found`
  (the `-I` comes from that `.pc`), with no word of pkg-config. Flint's workaround:
  `scripts/package.sh` runs `pkg-config --cflags --libs` on every `PkgConfig` name in
  `build.cf` first and prints pkg-config's own error.

### CF-167 · missing · `confirmed`: a crashed test leaves no core and no backtrace
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**: backtrace printed; re-raise [read]. `crash-bt.c` may go (1 tag).
- **Seen (migration step 5) [ran, Linux arm64 in Docker, `v0.12.2` `5be0987`]:** Flint's
  RDP adapter suite died once by SIGSEGV with nothing to read but the test's name (ROADMAP
  §5). A package with `test "segv" { cpp { volatile int* p = nullptr; *p = 1; } }`, run
  with `ulimit -c unlimited` and `core_pattern` `core`: `cfire test` prints `--- FAIL: segv
  (…: test crashed: invalid memory access (SIGSEGV))` and `FAIL (test runner crashed;
  remaining tests were not run)`, exits 1, and no core file is written anywhere.
- **Cause:** `install_crash_handlers` (`cfire_test_runtime.hpp`) handles SIGSEGV, SIGBUS,
  SIGABRT, SIGILL, SIGFPE and SIGTRAP, writes the report and ends with `std::_Exit(1)`.
  The signal is never re-raised, so the kernel writes no core, and nothing prints a
  backtrace. There is no flag or environment variable to leave the signals alone.
- **Workaround:** `scripts/linux/crash-bt.c`, preloaded into `cfire test` by
  `scripts/test.sh` on Linux with gdb: it wraps the handler, attaches gdb from a child and
  writes every thread's backtrace, then runs cfire's handler. Linux only, and at
  `--release` the test function is inlined into `main` (no `-g`), so the frames of Flint's
  own code are thin; shared libraries keep theirs.
- **Ideal:** after the report, restore the default action and re-raise the signal (the
  exit status then says which signal, and a core is written where the system allows it);
  or a backtrace of the crashing thread in the report (`backtrace_symbols_fd` on Linux and
  macOS, `CaptureStackBackTrace` on Windows); and `-g` kept in `cfire test --release`, or
  a `--debug-info` flag.

### CF-168 · missing · `confirmed`: a folder cannot be flushed on Windows
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] Windows `fs.rename` write-through; `fs.sync_dir` declined. In part (1 tag).
- **Seen (migration step 6) [ran, Windows 11 in MSYS2 CLANG64, `v0.12.2` `5be0987`]:**
  `fs.open(dir)` then `sync()` flushes a folder on macOS and Linux (CF-143's fix), and on
  Windows `fs.open` fails: `failed to open file C:\…\versions: Permission denied`. The
  CRT's `_wopen` opens no folder; Windows opens one only with `CreateFileW` and
  `FILE_FLAG_BACKUP_SEMANTICS`. core:fs has nothing else for it, so a "rename then flush
  the folder" written with core:fs works on two of three systems.
- **Repro:** `d := try fs.open("C:/Windows")` in any test, on Windows.
- **Workaround:** `flint_server::folders_sync()` (`src/adapters/serverfs/native/
  flint_server.hpp`), false on Windows; `sync_folder` returns there without flushing. The
  server ships for Linux; the Windows build is for the test VM's checks.
- **Ideal:** `fs.sync_dir(path)` (an `fsync` of the folder on POSIX; on Windows a no-op or
  `FlushFileBuffers` on a backup-semantics handle, and `MoveFileExW` with
  `MOVEFILE_WRITE_THROUGH` in `fs.rename`), or `fs.write_atomic` as CF-143 suggested.

### CF-169 · bug · `confirmed`: a failed pkg-config probe stays cached after the package is installed
- **Seen (migration step 7, Zorin's battery) [ran, Zorin OS 18.1 x86_64, `v0.12.2`
  `5be0987`]:** `cfire build` of `flint` on a box without `libcurl4-openssl-dev` fails at
  `flint_remote.hpp: file not found` (Flint's `flint-remote.pc` requires `libcurl`, so its
  Cflags never arrive). After `apt install libcurl4-openssl-dev`, `pkg-config --cflags
  flint-remote` answers, but `cfire build` (and `cfire build --no-cache`) fails the same way
  in half a second. Deleting `~/.cache/cfire/probes.json` fixes it.
- **Cause:** `probe_pkg_config` (`src/build/probe_cache.hpp`) keeps a negative result while
  `pkg_search_dir_stamps` is unchanged. That stamp covers `PKG_CONFIG_PATH`,
  `PKG_CONFIG_LIBDIR`, `/opt/homebrew/lib/pkgconfig`, `/usr/local/lib/pkgconfig` and
  `/usr/lib/pkgconfig`, but not Debian's multiarch `/usr/lib/<triple>/pkgconfig` or
  `/usr/share/pkgconfig`, where apt puts `libcurl.pc`; and a package found but with a
  missing `Requires:` changes nothing in its own folder either. `--no-cache` does not reach
  this cache.
- **Workaround:** `rm ~/.cache/cfire/probes.json` after installing a native library.
- **Ideal:** stamp the folders `pkg-config --variable pc_path pkg-config` reports, do not
  cache negative results (a miss costs one `pkg-config` call), or let `--no-cache` skip
  the probe cache too.

### CF-170 · bug · `confirmed`: a cached pkg-config result ignores a change to a package it requires
- **Seen (milestone 48) [ran, macOS 27.2 arm64, `v0.12.2` `5be0987`]:** Flint's
  `flint-rdp.pc` requires `freerdp-client3`. After rebuilding FreeRDP with fewer channels,
  `pkg-config --static --libs flint-rdp` no longer names `-lrdpsnd-common`, but `cfire build
  --portable FlintGui` (and with `--no-cache`) kept passing it and the link failed
  (`library 'rdpsnd-common' not found`); `probes.json` held the old line.
- **Cause:** a found result is reused while the fingerprint of the package's own `.pc` file
  is unchanged (`probe_pkg_config`, `src/build/probe_cache.hpp`); the `.pc` files it
  `Requires` are not part of the fingerprint. CF-169 is the same cache's negative side.
- **Workaround:** `scripts/package.sh` builds with `CFIRE_CACHE_DIR` set to a folder of its
  own (`build/deps/cfire-cache`), and `scripts/deps-macos.sh` empties it whenever it
  rebuilds a library.
- **Ideal:** fingerprint every `.pc` file `pkg-config --print-requires(-private)` reaches,
  or let `--no-cache` skip the probe cache.

### CF-171 · gap · `confirmed`: `core:fs` has no symbolic links
- **At `v0.13.3` (milestone 88):** [read] unchanged: `fs.stat().is_symlink` tells a link, but nothing reads its target, makes or removes one, or asks whether a folder is writable, all of which the probe needs (5 tags).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (5 tags).
- **Seen (milestone 48):** the app links the `flint` command into a folder on the PATH and
  must tell its own link from someone else's file and from a dangling link. `core:fs` has
  `stat` (`is_symlink`, which follows nothing for a dangling one) but no `lstat`,
  `readlink`, `symlink` or a way to run a command as an administrator.
- **Workaround:** `src/adapters/clilink/native/flint_clilink.hpp`: `lstat`, `readlink`,
  `symlink` + `rename` over the old link, `unlink`, and `osascript … with administrator
  privileges` on macOS.
- **Ideal:** `fs.lstat`, `fs.readlink`, `fs.symlink(target, path)` (on Windows, a directory
  junction or a symlink where Developer Mode allows it).

### CF-172 · bug · `resolved ✓`: `or none` on a parse in a function returning `T?` fails in clang
- **At `v0.13.3` (milestone 87):** [ran, macOS] **answered by design**: `or none` is a diagnostic that names `.ignore_error()`, which `cf-172/` passes; `stats_int`, `stats_float` and `digits` use it.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] now a diagnostic: `.ignore_error()`. The workaround goes in the cleanup (3 tags).
- **Repro (cfire `v0.12.2`, macOS, milestone 52):**
  `fn digits(text: str) -> i64? { return i64.parse(text) or none }` passes `cfire check`
  and fails in clang: "no matching conversion for static_cast from 'const cfire::None_t'
  to 'V'".
- **Workaround:** `digits` in `src/domain/update.cf` writes `or { return none }`. No
  native code.
- **Ideal:** `x or none` lowers to an empty optional when the function returns `T?`, or
  `cfire check` refuses it.

### CF-173 · bug · `resolved ✓`: `.len()` on a string literal fails in clang
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-173/`). The named separators stay as names; the tags go.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**. The workaround goes in the cleanup (2 tags).
- **Repro (cfire `v0.12.2`, macOS, milestone 52):** `n := " — ".len()` passes `cfire check`
  and fails in clang: "member reference base type 'const char[6]' is not a structure or
  union" (the literal lowers to a C array, `" — ".size()`).
- **Workaround:** `parse_changelog` in `src/domain/update.cf` keeps the separator in a
  named `str` constant. No native code.
- **Ideal:** a method on a string literal lowers on a `std::string_view` (`" — "sv.size()`).

### CF-174 · gap · `resolved ✓`: no way to ask the running program's CPU
- **At `v0.13.3` (milestone 87):** [read, macOS ran] `os.arch()`: `cpu_arch` calls it, the `#if` block is gone.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**: `os.arch()`, `os.name()`. The workaround goes in the cleanup (1 tag).
- **Seen (milestone 52):** the update check picks the package for this system
  (`macos-arm64`, `windows-x86_64`, …). `core:build`'s `arch()` exists only in `build.cf`;
  a program has no `os.arch()` (nor `os.name()`, CF-031's `os_name` shim).
- **Workaround:** `cpu_arch` in `src/adapters/process/process.cf`, a `cpp` block testing
  `__aarch64__` / `_M_ARM64` and `__x86_64__` / `_M_X64`.
- **Ideal:** `os.arch()` and `os.name()` in `core:os`, the values `core:build` already
  uses.

### CF-175 · gap · `confirmed`: no detached process, no process list, no process liveness
- **At `v0.13.3` (milestone 88):** [read] unchanged: `core:os` has `getpid`, `command` (which waits) and no detached spawn, process list, liveness or stop (11 tags).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (11 tags).
- **Seen (milestone 53):** the self-update starts `flint update-apply` from the app, and
  that process outlives the app that started it, then starts the new app and waits for
  it. `os.command` waits for the child and captures its output; there is no way to start
  a program detached (its own session, output to a file, its pid returned), to ask
  whether a pid is still alive, to stop one, or to list the processes running an
  executable from inside a folder (update-apply waits for every `flint` from the app's
  folder before it renames it).
- **Workaround:** `src/adapters/process/native/flint_update.hpp`: `posix_spawn` with
  `POSIX_SPAWN_SETSID`, `waitpid(WNOHANG)` + `kill(pid, 0)`, SIGTERM then SIGKILL,
  `proc_listallpids` + `proc_pidpath` on macOS and `/proc/<pid>/exe` on Linux; `chmod` for
  the CLI copied out of the package (`core:fs` has no mode setter). **Windows (milestone
  50):** `CreateProcessW` with `DETACHED_PROCESS` and only the log handle inherited
  (`PROC_THREAD_ATTRIBUTE_HANDLE_LIST`), `OpenProcess` + `WaitForSingleObject`,
  `TerminateProcess`, a Toolhelp snapshot with `QueryFullProcessImageNameW`, `MoveFileExW`
  and a tree removal on `FindFirstFileW` (`core:fs`'s `rename` and `remove` are not used
  there for CF-158's reason).
- **Ideal:** `os.spawn(binary, args, detached: true, stdout: path) -> Process` with
  `pid()`, `alive()`, `kill()`; `os.processes()` with each one's executable path;
  `fs.set_mode(path, mode)`.

### CF-176 · bug · `unconfirmed`: `cfire check` spins forever on a package whose native header includes `<filesystem>`
- **Seen (milestone 53) [ran, macOS, `v0.12.2`]:** `cfire check` in `src/adapters/process`
  ran for minutes at ~92 % CPU with 3 MB of memory and printed nothing, where the package
  checks in 18 s. Bisected: a file holding only `import cpp "flint_update.hpp"` and one
  function still hung; the header with its `#include <filesystem>` line removed checked at
  once (the rest unchanged: `<spawn.h>`, `<sys/wait.h>`, `<libproc.h>`, `extern char**
  environ;`, and three functions on `std::filesystem::rename`, `remove_all` and
  `canonical` with `std::error_code`).
- **Not reproduced alone:** a header with only `#include <filesystem>` and one inline
  function, imported by a one-file program, checks in 4 s. So it takes something else in
  that header or in the package (it includes `flint_fs.hpp` and `flint_process.hpp` too).
  Unconfirmed until a small repro hangs.
- **Workaround:** no `<filesystem>` in Flint's native headers: `rename(2)`, `nftw` and
  `realpath(3)` in `flint_update.hpp`.
- **Ideal:** the checker never spins on a header; a time limit on header analysis with a
  diagnostic naming the header.


### CF-177 · bug · `unconfirmed`: a generic call's `mut` and struct arguments lowered as `str(...)`
- **Seen (milestone 53) [ran, macOS, `v0.12.2`]:** in `src/application/update_apply.cf`,
  `return give_back(mut files, mut procs, p, r.os, apply_failed(...))`, with
  `fn give_back[F: UpdateFiles, P: UpdateProcesses](mut files: F, mut procs: P, p:
  UpdatePaths, os: str, o: ApplyOutcome) -> ApplyOutcome`, built in `cfire test` with the
  test's fakes, but `cfire build flint` (the adapters' `OsUpdateFiles`) failed in clang:
  `give_back(str(files), procs, str(p), …)`, "no matching conversion for functional-style
  cast from 'UpdatePaths' to 'str'". `cfire check` accepted it. Other generic helpers in
  the same file taking `mut files: F, p: UpdatePaths` (`discard_staging`) lower correctly.
- **Workaround:** the helper's two statements inlined at each of its four call sites.
- **Ideal:** the same lowering for a generic call whatever type instantiates it; `cfire
  check` failing where the build will.

### CF-178 · gap · `confirmed`: no Windows registry, no way to change the user's environment
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (4 tags).
- **Seen (milestone 50):** the app offers to put its `bin` folder on the person's `PATH`,
  as `install.ps1` does. On Windows the user's own `Path` is the `Path` value of
  `HKCU\Environment` (`REG_EXPAND_SZ`, with `%VARIABLES%` kept unexpanded), and a change
  reaches terminals opened later only after a `WM_SETTINGCHANGE` broadcast. cfire has no
  registry access (`core:os` reads the process's environment only) and no way to expand
  `%VARIABLES%` or to broadcast the change.
- **Workaround:** `src/adapters/clilink/native/flint_clilink.hpp`: `RegGetValueW` with
  `RRF_NOEXPAND`, `RegSetValueExW` as `REG_EXPAND_SZ`, `SendMessageTimeoutW(HWND_BROADCAST,
  WM_SETTINGCHANGE, …, L"Environment")`, `ExpandEnvironmentStringsW`, `GetFileAttributesW`.
- **Ideal:** `os.user_env_get(name)` / `os.user_env_set(name, value)` (the persistent,
  per-user variable: HKCU on Windows, nothing elsewhere), or a small `core:winreg`.

### CF-179 · gap · `confirmed`: `ext:webui` opens an empty window when WebView2 is missing
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `webui.runtime_version() -> str?` (part 1); `VERSIONINFO` since `v0.12.3` (part 2). To run on the VM (3 tags).
- **Seen (milestone 50):** on a Windows with no WebView2 Runtime, `webui.App.run()` opens
  its window and prints `the WebView2 Runtime is not installed` on stderr, which a
  windowed program has nowhere to show (`windows_webview2.hpp`, `report`). The person sees
  an empty window and nothing else. The app cannot ask before opening it either: there is
  no `webui.runtime_available()`.
- **Workaround:** `src/adapters/uievents/native/flint_webview_runtime.hpp` asks
  `GetAvailableCoreWebView2BrowserVersionString` of the `WebView2Loader.dll` beside the
  app before the window opens, and shows a `MessageBoxW` that offers Microsoft's
  download page.
- **Ideal:** `webui.runtime_available() -> (bool, version)` and a `run()` that returns an
  error instead of an empty window, so the app says it its own way.
- **Also seen:** the `.exe` gets its icon from a `.ico` beside `Icon` (`windres`), but no
  version resource (`FileDescription`, `ProductName`, `FileVersion`), so Explorer's
  Properties and Task Manager's details show none. A `Version` field in
  `build.Executable` would fill it.


### CF-180 · gap · `confirmed`: no file owner, no uid lookup, no `openat`/`O_NOFOLLOW`, and `os.command` has no deadline
- **At `v0.13.3` (milestone 88):** [read] unchanged: `os.command(timeout_ms:)` still works; not adopted for the package installer's `timeout` (Principle 17; not in milestone 88). Owner, uid, `openat` and `O_NOFOLLOW` still none (10 tags).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] `os.command(timeout_ms:)` and `fs.mkdtemp` **work**; owner, uid, `openat` declined. In part (10 tags).
- **Seen (milestone 54):** flint-update-root runs as root (pkexec) and must read files in
  the caller's home without trusting a path twice. `core:fs` has `stat` (size, mode,
  `is_symlink`) but no owner (`st_uid`), no link count, no descriptor-relative open
  (`openat`) and no `O_NOFOLLOW`/`O_NONBLOCK`, so a check and the open that follows it
  can be raced by the file's owner (a link swapped in between). `core:os` has no uid
  (`getuid`/`geteuid`) and no user database (`getpwuid`): the caller's home can only come
  from `$HOME`, which root must not trust. `mkdtemp` is missing too. And `os.command`
  waits forever: a package manager that hangs holds the helper with it (worked around
  with coreutils' `timeout`, which macOS lacks).
- **Workaround:** `src/adapters/rootupdate/native/flint_root_update.hpp`: `getpwuid_r`,
  each folder opened with `openat(…, O_NOFOLLOW | O_DIRECTORY)` and checked with `fstat`,
  the file opened `O_NOFOLLOW | O_NONBLOCK` and checked on its descriptor (regular, the
  caller's, one link, its size), copied from that descriptor into a `mkdtemp` folder;
  `geteuid`, `PKEXEC_UID`. The package manager runs under `/usr/bin/timeout`.
- **Ideal:** `fs.open(path, { no_follow: true, dir: parent_handle })`, `File.info()` with
  `uid`, `gid`, `nlink`; `os.uid()`, `os.euid()`, `os.user(uid).home`; `fs.mkdtemp`; and
  `os.command(…, { timeout_ms })` that kills the child and says so.
- **Also seen:** `cfire test` of a package whose `import cpp` header comes from a `.pc`
  prints `clang AST ingestion failed … file not found` for that header and then runs
  every test and passes; the line reads like a failure.

### CF-181 · bug · `confirmed`: a function named like a Windows macro (`near`) breaks the Windows build
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] to run on the Windows VM.
- **Seen (milestone 56, on the Windows VM):** the domain suite stopped compiling on Windows
  after milestone 55: `src/domain/stats_test.cf` declares `fn near(a: f64, b: f64) -> bool`,
  lowered as `inline auto near(double a, double b) -> bool`, and `<windows.h>` (through
  `minwindef.h`) has `#define near`, so clang reads `auto (double a, …)`: `expected
  unqualified-id`. macOS and Linux build it. `far`, `min`, `max`, `IN`, `OUT`, `ERROR`,
  `DELETE` and the like would do the same.
- **Repro:** `package main` · `fn near(a: f64) -> bool { return a > 0.0 }` ·
  `fn main() { println("{near(1.0)}") }`, built with cfire 0.12.2 on Windows (MSYS2
  CLANG64).
- **Workaround:** the test helper is `close_to`.
- **Ideal:** cfire mangles (or refuses, with a clear error) identifiers that collide with
  the macros of the platform headers it includes, or `#undef`s them after including
  `<windows.h>` (`NOMINMAX` covers only `min`/`max`).

### CF-182 · bug · `resolved ✓`: two `for i, x in xs` loops over the same slice in one function do not compile
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-182/`). The comment goes.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**. The workaround goes in the cleanup (1 tag).
- **Seen (milestone 58):** `src/domain/rdp_type.cf` walks one slice of scan codes twice,
  each time as `for i, k in keys`; the C++ fails with `redefinition of '_col_i'`: the
  collection temporary is named after the index variable, in the function's scope, not
  the loop's.
- **Repro (cfire 0.12.2, `cfire eval`):** `keys := [1, 2]` · `mut n := 0` ·
  `for i, k in keys { n += i + k }` · `for i, k in keys { n += i * k }` ·
  `println("{n}")` → `error: redefinition of '_col_i'`.
- **Workaround:** each loop names its variables differently (`for j, kk in keys`).
- **Ideal:** the temporary lives inside the loop's own block (or takes a unique name).

### CF-183 · gap · `confirmed`: no way to add a key to the macOS bundle's `Info.plist`
- **Seen (milestone 60):** the microphone of an RDP tab (FreeRDP's `audin` on
  AVFoundation) needs `NSMicrophoneUsageDescription` in `Flint.app`'s `Info.plist`, or
  macOS ends the process the moment it asks for the microphone. `build.Executable`
  writes the plist itself (`src/build/apple_bundle.hpp`) from a fixed set: executable,
  id, name, minimum macOS, icon and URL schemes; nothing else can be added.
- **Repro (cfire 0.12.2):** any `build.Executable(..., { BundleId: ... })` on macOS;
  `Contents/Info.plist` has no usage strings and no option to put one there.
- **Workaround:** `scripts/build-gui.sh` adds the key with `PlistBuddy` after `cfire
  build` and signs the bundle again (ad hoc), so `scripts/package.sh`'s copy carries it.
- **Ideal:** a `Plist: { "NSMicrophoneUsageDescription": "…" }` option (or a plist file
  merged in), so a bundle that needs the camera, microphone or location can say why.

### CF-184 · bug · `confirmed`: `inspect_header` loops forever when clang's stderr lands inside the JSON AST
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] stderr isolated, fail-fast parser. To run with the sweep repro (1 tag).
- **Seen (releases v0.27.0 and v0.28.0, 2026-11-22/23):** the macOS release job's `cfire
  build --portable --macos-min 13.3 FlintGui` printed nothing for 40-86 minutes until it was
  cancelled, three runs out of three since milestone 60. Stacks taken 20 and 21 minutes in
  (`sample`, artifact `macos-hang` of run 45103137186): one thread at 100% CPU,
  `inspect_header → extract_clang_json_symbols → ClangAstParser::parse_node` (8 levels)
  `→ skip_value`, **every sample at the same depth, a minute apart**: a loop with no
  progress, not a slow parse. v0.26.0 built on the same runner image in ~4.5 minutes.
- **Cause (found 2026-11-23, `src/clang_bridge.hpp` at v0.12.2):**
  1. `inspect_header` runs clang through `run_command_capture`, which appends `2>&1`:
     clang's diagnostics share the pipe with the JSON. They come before it, except the
     count line (`1 warning generated.`), written after the dump while clang's stdout still
     holds its last, partial 16 KB block: the line lands **inside the JSON**, at the last
     multiple of 16 384 bytes of the dump (measured: always there, `| cat` or a file).
  2. `ClangAstParser` makes no progress on what is not JSON: inside an `inner` array,
     `skip_value` on the stray text stops at the next `,`; later, at the child's `}`, its
     scalar branch neither consumes nor fails, and the element loop calls it again forever
     (the same at a `]` in a key position). Whether it hangs depends on what sits at that
     16 KB boundary, so it is deterministic for one machine's paths and SDK, and about
     1.5-2% of boundary positions are fatal: on the runner every time, on the owner's
     Mac (other paths, other SDK) not.
  3. Flint's `flint_rdp.hpp` started drawing a warning in milestone 60: the new
     `freerdp/channels/rdpdr.h` includes `winpr/interlocked.h`, which uses
     `WINPR_SINGLE_LIST_ENTRY`, deprecated since FreeRDP 3.27. Until then no header Flint
     inspects wrote anything to stderr.
- **Also measured (the Mac, M-series, the same dump):** the parser is **quadratic in
  depth**: a node's `inner` is skipped once to find its end, then rewound and parsed, at
  every level, so each byte is read once per enclosing `inner` (13.4 times on average for
  `flint_rdp.hpp`'s 1.67 GB dump, max depth 77; 22.4 billion byte reads). 15.1 s per
  inspection, against 0.99 s for a one-pass parse giving the same 46 463 symbols byte for
  byte. Flint's three largest dumps are `flint_gui.hpp`, `flint_monitors.hpp` and
  `flint_window.hpp` (2.2-2.3 GB each). A **truly cold** `cfire build --portable
  --macos-min 13.3 FlintGui` (29 headers inspected) takes **250 s** with stock 0.12.2 and
  **99 s** with the patch below, both peaking at ~5.7 GB. Truly cold means without the
  header index cache, which lives in each workspace's `.cfire/cache/ast` (the nearest
  `build.cf`), not under `CFIRE_CACHE_DIR`: a runner's fresh checkout is always cold, a
  developer's machine almost never (the Mac's earlier "4-5.6 minutes cold" had it warm).
- **A second bug, same cause:** the parse starts at the first `{` of the captured text.
  When a warning quotes a source line with a brace (`inline int f() { return old(); }`),
  that brace is taken for the root node, the "parse" ends at its `}`, and the header gets
  **no symbols at all**, silently. Reading stdout alone removes this one too.
- **Repro, end to end (cfire 0.12.2 as released, the owner's Mac):** a 10-line project
  (`cfire new`, `Includes: ["."]`, `main.cf` importing `warn.hpp` and calling one
  function) whose header draws one warning quoting no brace (`[[deprecated]] inline int
  old_value = 41;` read on a line of its own inside a function), with a padding function
  first (`inline int pad_ppp…() { return 0; }`) and a deeply nested expression last, so the
  dump's end is mostly `inner` arrays. Sweeping the padding's length (clang's dump through
  one pipe, cfire's parser copied verbatim) found hangs at 152, 153 and 156 characters;
  `cfire build` with the 152 one was still running after 90 s (normally 3 s), `sample`
  showing the runner's stack. The same project builds in 1.7 s with the patch. Which
  padding hangs depends on the machine's paths, so the sweep is part of the repro.
- **Repro (the dump alone):** with Flint's flags, `clang++ -std=c++2b -Xclang -ast-dump=json
  -fsyntax-only … tu.cpp 2>&1 | cat > dump.json` (tu.cpp: `#include <flint_rdp.hpp>`) puts
  `1 warning generated.` 5 268 bytes before the end, right after `"inner": [`; cfire's
  `ClangAstParser` (copied verbatim into a harness) never returns on that file, nor on the
  minimal `{"kind":"TranslationUnitDecl","inner":[\n1 warning generated.\n{"kind":"VarDecl","name":"x"}]}`.
- **Workaround (Flint, 2026-11-23):** `flint_rdp.hpp` reads FreeRDP's headers under
  `#pragma GCC diagnostic ignored "-Wdeprecated-declarations"` (tagged CF-184), so clang
  writes nothing to stderr; every header FlintGui imports was checked to write nothing.
  Any new header that draws a warning brings the hang back until cfire is fixed.
  **Confirmed on the runner:** v0.29.0's release (run 45174579362) packaged macOS in
  15 min 7 s, the first macOS package built there since v0.26.0.
- **Fix proposed (a patch against v0.12.2 in a worktree of cfire's clone, `cfire-cf184`):**
  (1) clang's stderr to a file in the AST's private temp dir (`run_command_capture` gains
  `merge_stderr = true`; `inspect_header` passes false and reads the file back for its
  error); (2) the parser always advances or fails: anything that is not JSON where a key or
  an element belongs ends the parse as malformed, with its offset, and `inspect_header`
  reports it; (3) a node's `inner` is parsed where it stands, so each byte is read once
  (clang writes `inner` after a node's own keys; checked on the real dump). Same symbols as
  today on the clean dump; the spliced dumps end as malformed at the splice instead of
  looping. Two unit tests beside `test_cpp_ast_ingestion_and_overloads` (a stray line
  inside `inner`; 200 levels of nesting with scopes after it). `make test-unit` (44 groups)
  and `.cfire_test_runner stdlib` pass. Measured: 1.16 s against 18.4 s for
  `flint_rdp.hpp`'s dump, 99 s against 250 s for a cold FlintGui. The patch is
  `cf184.patch` at the root of that worktree (uncommitted). Also worth having: print the
  header being inspected, so a slow one names itself.

### CF-185 · bug · `confirmed`: `x := f().bytes()` keeps a view of a destroyed string, with no diagnostic
- **Seen (milestone 63):** the ntfy notifier sent `alert_text(kind).bytes()` as its POST
  body; the stub server received 37 bytes of the right length and the wrong content.
  `cfire check` is clean.
- **Repro (cfire 0.12.2, macOS):**
  ```cf
  fn text() -> str { return "An agent is waiting for your approval, a text long enough to leave the SSO buffer" }
  fn main() {
      body := text().bytes()
      mut s := ""
      for b in body { s += "{u8(b)} " }
      println(s[0..16])   // prints "6 0 0 0 0 0 0 0 ", not "65 110 32 97 …"
  }
  ```
  It lowers to `auto body = cfire::to_bytes(text());`: a span into the temporary `str`,
  which dies at the end of the statement.
- **Workaround:** name the string first (`t := text()` then `body := t.bytes()`), as
  `src/adapters/vaultremote/ntfy.cf` does. No native code.
- **Ideal:** `cfire/DANGLING-POINTER` (or a new code) on a borrowed view of a temporary
  bound to a local, or `.bytes()` on an rvalue returning an owned `[]byte`.

### CF-186 · bug · `resolved ✓`: on Windows a webui window's page gets no keys after Alt+Tab back until it is clicked
- **At `v0.13.3` (milestone 90, 2026-12-04):** [ran, the Windows VM's desktop session] **resolved ✓**: the WndProc's `WM_SETFOCUS` calls `MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)`. `windows/probes/webui_focus/drive.py` brought the probe to the front, clicked its box and typed 3 keys, brought Notepad to the front, the probe back with no click, and typed 4: the screenshot read `keys: 7`, `page focus: true`. The owner then checked Flint 0.43.0 on the VM by hand (noVNC): Alt+Tab back with no click, the terminal takes keys; one click from another app is enough; a double click inside herdr from another app copies the word (the lost first click of ROADMAP's herdr row). `windows/front.py` keeps its click for another case, the focus when the app opens (CF-244).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] to run on the Windows VM (by hand: keys after Alt+Tab).
- **Seen (owner, in Flint, since 2026-11-09; again on `v0.12.2`, 2026-11-19):** switch to
  another window and back with Alt+Tab. The window is active, but the page reports
  `document.hasFocus()` false and gets no keys, and a Ctrl+V pastes nothing, until it is
  clicked. macOS does not have it, because WKWebView restores the first responder by
  itself. Also in [`cfire-windows.md`, W-16](cfire-windows.md#w-16-on-v0122), which was
  not in the 2026-11-09 package.
- **Cause (`runtime/core/webui/windows_webview2.hpp`, still in `v0.12.4`):** when a window
  is activated, Windows gives the focus to the top-level window, and WebView2 does not
  take it back on its own. The host is expected to call
  `ICoreWebView2Controller::MoveFocus` on `WM_SETFOCUS` (WebView2's documented pattern).
  `cfire_win32_wndproc` has no `WM_SETFOCUS` case (only `WM_ACTIVATE`, which emits
  `app:active`), and `MoveFocus` is declared (line ~888 in `v0.12.4`) and never called.
- **Repro:** [`windows/probes/webui_focus/main.cf`](../windows/probes/webui_focus/main.cf).
  Build it with `cfire build -o focus.exe main.cf` in MSYS2 CLANG64 and start it from the
  desktop, not a remote shell (a window started from a remote shell never gets the
  foreground). Type into the box and "keys: N" grows. Alt+Tab to another window and back,
  then type again: N stays the same until the box is clicked.
- **Fix to make in cfire (Flint's old patch 0009, checked by hand 2026-11-09, gui-e2e
  green):** in the WndProc, `case WM_SETFOCUS:` →
  `controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)`, then
  `DefWindowProcW`. `PROGRAMMATIC` keeps the page's own focused element; `NEXT` and
  `PREVIOUS` would move it to a tab stop.
- **Not possible in an app:** the controller lives in `run()`'s locals (`std::optional<Wv2Host>
  wv2`), and the window's `GWLP_USERDATA` context holds only lambdas that capture it.
  `SetFocus` on WebView2's child window (`Chrome_WidgetWin_0`) succeeds and leaves the
  page unfocused (tried 2026-11-19). `native_webview_handle()` (`v0.12.4`) gives the
  `ICoreWebView2`, which cannot reach its controller. So the only way around it in an app
  is to patch the controller's vtable, which Flint will not do (D-137).
- **Workaround in Flint:** none in the code. A person clicks the terminal, and the VM's
  gui-e2e clicks Flint's title bar once the window is in front (`windows/front.py`).
- **Ideal:** the `WM_SETFOCUS` case above. If useful beyond this bug, also a
  `native_controller_handle()` beside `native_webview_handle()`.

### CF-187 · missing · `resolved ✓`: `core:os` has `cwd()` and no way to change the current directory
- **At `v0.13.3` (milestone 88):** [ran, macOS] **resolved ✓**: `set_working_dir` is `os.chdir` (`SetCurrentDirectoryW` on Windows, as the shim was).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**: `os.chdir`, `os.command(cwd:)`. The workaround goes in the cleanup (1 tag).
- **Needed (fix after v0.30.0):** `flint update-apply` inherits the app's current
  directory. On Windows that is the installed folder when the app was opened from its
  Start menu shortcut, and Windows does not rename a folder that is a process's current
  directory (error 32), so the self-update's swap failed every time. update-apply has to
  move to its own folder before the swap.
- **Workaround:** `upd_set_cwd` in `src/adapters/process/native/flint_update.hpp`
  (`chdir` on POSIX, `SetCurrentDirectoryW` on Windows), wrapped as `set_working_dir` in
  `src/adapters/process/update.cf`, tagged `// CFIRE-UPSTREAM: CF-187`.
- **Ideal:** `os.chdir(path: str) -> void!` beside `os.cwd()`, and a working-directory
  option on `os.command` (and on any detached spawn, CF-175), so a child need not
  inherit the parent's.

### CF-188 · missing · `confirmed`: WebView2's browser keys (F5, Ctrl+R, Ctrl+P) reload and print a release's page
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] to run on the Windows VM (by hand: F5, Ctrl+R, Ctrl+P).
- **Seen (milestone 64, the Windows VM, Flint's release build on cfire `v0.12.2`) [ran]:**
  real key presses (`keybd_event`) into Flint's window right after it came to the front:
  F5, Ctrl+R and Ctrl+Shift+R each reloaded the page (it loaded four times) and Ctrl+P
  started printing (`beforeprint`), while the page saw no `keydown` at all (it did not
  have the keyboard focus yet, CF-186). A reload restarts the UI over open sessions.
- **Checked in cfire's source:** `apply_webview2_settings` (`windows_webview2.hpp:577`)
  sets devtools, the default context menu and autofill, never
  `ICoreWebView2Settings3::put_AreBrowserAcceleratorKeysEnabled`, so the browser's keys
  stay on in a release.
- **Impact:** the page can cancel the keys it receives (Flint's guard, milestone 64), but
  not the ones WebView2 handles without the page: whenever the page lacks the keyboard
  focus, and in any case WebView2 decides before the page.
- **Workaround:** none from the app: the main window's controller and its settings are
  `run()`'s locals (D-137). Flint cancels the keys in the page (`ui/src/lib/browserKeys.ts`).
- **Ideal:** `put_AreBrowserAcceleratorKeysEnabled(FALSE)` with the devtools default
  (off in `cfire build`, on in `cfire run`), or an `app.set_browser_keys(bool)`. WebKit
  has no such keys, so it is Windows only.

### CF-189 · missing · `confirmed`: nothing tells an app whether its tray icon is shown
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] `app.tray_shown()`. To run on Zorin (3 tags).
- **Needed (milestone 65, D-138 (3)):** on a Linux desktop with no tray (Zorin's GNOME,
  any Wayland session) `set_hide_on_close(true)` hides the window behind an icon nobody
  sees: Flint keeps running with no way back but a second launch. The app must know
  whether the icon shows to decide what ✕ does.
- **Checked in cfire's source (`v0.12.2`):** `linux_gtk.hpp` puts up a `GtkStatusIcon`
  (XEmbed) and never asks `gtk_status_icon_is_embedded`, nor offers it to the app; a
  Wayland GDK backend shows no status icon at all.
- **Workaround:** `src/adapters/uievents/native/flint_tray.hpp`: on an X11 GDK display,
  a connection of its own asks whether anyone owns `_NET_SYSTEM_TRAY_S<screen>` (the
  XEmbed tray manager's selection); Wayland is *no*; macOS and Windows are *yes*. Wrapped
  as `has_system_tray()` in `src/adapters/uievents/tray.cf`, tagged
  `// CFIRE-UPSTREAM: CF-189`; `x11` added to `flint-native-gui.pc`.
- **Ideal:** `app.tray_shown() -> bool` (`gtk_status_icon_is_embedded` for the
  GtkStatusIcon, true for `NSStatusItem` and `Shell_NotifyIcon`), and, with CF-082's
  StatusNotifierItem, the watcher's `IsStatusNotifierHostRegistered`.

### CF-190 · missing · `confirmed`: nothing in `core:os` says which processes hold a file open
- **At `v0.13.3` (milestone 88):** [read] unchanged: nothing in `core:os` names a file's holders (2 tags).
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] declined (2 tags).
- **Needed (milestone 65, D-138 (1)):** on Windows, `flint update-apply`'s folder swap
  fails when any program holds a file in Flint's folder open (a PowerShell, an editor, an
  antivirus scan), and the person had only "a program has a file open" to go on.
- **Workaround:** `upd_holders` in `src/adapters/process/native/flint_update.hpp`: the
  Restart Manager (`RmStartSession`, `RmRegisterResources` with the folder's files, at
  most 4096, `RmGetList`), each holder's pid and `strAppName`; none on macOS and Linux
  (an open file never stops a rename there) and none on any failure. Wrapped as
  `proc_holders` in `src/adapters/process/update.cf`, tagged `// CFIRE-UPSTREAM: CF-190`;
  `-lrstrtmgr` added to the Windows `flint-native.pc`.
- **Ideal:** `os.file_holders(paths: []str) -> []ProcessInfo!` (Restart Manager on
  Windows; `lsof`-like `proc_pidinfo` / `/proc/*/fd` elsewhere).

### CF-191 · missing · `resolved ✓`: nothing in `core:os` says the OS's preferred language
- **At `v0.13.3` (milestone 87):** [read; macOS ran] `os.preferred_languages()` (CoreFoundation on macOS, `GetUserPreferredUILanguages` on Windows): `os_language_tag` calls it off Linux; Linux keeps `domain.locale_of_env`. `native/flint_language.hpp` is deleted.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed**: `os.preferred_languages()`. The workaround goes in the cleanup (3 tags).
- **Needed (milestone 66, D-140):** the desktop app follows the OS's language when
  `Settings.language` is `system`. A macOS app's environment has no `LANG`, and the
  webview's `navigator.language` follows the app bundle's localizations, not the person's.
- **Workaround:** `flint_language::preferred()` in
  `src/adapters/uievents/native/flint_language.hpp`: CoreFoundation's
  `CFLocaleCopyPreferredLanguages` on macOS, `GetUserDefaultUILanguage` and
  `LCIDToLocaleName` on Windows, nothing on Linux, where `os_language` in
  `src/adapters/uievents/language.cf` (tagged `// CFIRE-UPSTREAM: CF-191`) reads
  `LANGUAGE`, `LC_ALL`, `LC_MESSAGES` and `LANG`.
- **Ideal:** `os.preferred_languages() -> []str` (BCP 47 tags, the person's order).

### CF-192 · missing · `confirmed`: a tray item cannot be relabelled after `run()`
- **Needed (milestone 68, D-140):** the tray's *Open Flint*, *Lock Vault* and *Quit
  Flint* follow the language chosen in Settings → Appearance, which changes while Flint
  runs.
- **Gap:** `webui.App` has `add_tray_item(title, event)` only, which appends to the
  menu spec before `run()`. macOS (`macos_ios.hpp`) and Linux (`linux_gtk.hpp`) build the
  `NSMenu` / `GtkMenu` from that spec once, when the app starts; Windows builds its popup
  from `tray_items` each time, but nothing outside the runtime can change them.
- **Workaround:** none in native code (D-137): the GUI driver labels the items from a
  table in the start-up language (`tray_labels` in `src/drivers/gui/window.cf`), so a
  change of language reaches the tray at the next start. The docs say so.
- **Ideal:** `app.set_tray_item_title(event: str, title: str)` (or `clear_tray_items()`
  and `add_tray_item` again), applied on the UI thread on every platform.

### CF-193 · wrong · `confirmed`: a cfire function named like a function of its `import cpp` header is called with the header's parameter types
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] **fixed** (`repros-multi/r193`: `greet` wrapping `hns::greet`).
- **Found (milestone 69, D-144):** `install_app_menu(app_name: str, labels: []str)` in
  `src/adapters/uievents/webui_sink.cf` wraps `flint_gui::install_app_menu` of the
  header it imports. Called from another package, cfire cast the `[]str` argument to
  `str` (`str(app_menu_labels(lang))`), and the generated declaration read
  `slice '[a..b]'_ref<str> labels`; clang refused both. With one `str` parameter, as
  before, the two signatures agreed and nothing showed.
- **Repro** (cfire `v0.12.2`, macOS): `a/h.hpp` declares
  `namespace hns { inline void greet(const std::string&, const std::vector<std::string>&); }`;
  `a/a.cf` is `package a`, `import cpp "h.hpp"` (its folder on the include path through
  a `.pc` file), and `fn greet(name: str, xs: []str) { cpp { std::vector<std::string> v(xs.begin(), xs.end()); hns::greet(name, v); } }`;
  `main.cf` imports `./a` and calls `greet("hi", ["x", "y"])`. `cfire build` emits
  `greet(str("hi"), str({"x", "y"}))` and fails with "no matching function for call
  to 'greet'". Renaming the cfire function (`say_hi`) builds and prints `hi 2`.
- **Workaround:** the cfire wrapper is `install_menu_bar`, a name the header does not
  use. No native code.
- **Ideal:** a cfire function shadows a header's name inside its package, and a header
  function in a namespace (`hns::greet`) is never matched by an unqualified cfire call.

### CF-194 · missing · `confirmed`: nothing in `core:os` points stdin elsewhere
- **At `v0.13.3` (milestone 88):** [read] unchanged: `os.stdin()` wraps descriptor 0 and nothing points it elsewhere (1 tag).
- **Needed (milestone 73's release, 2026-11-26):** the desktop app must not hand its
  SSH sessions the modes of the terminal that launched it. libssh's
  `ssh_channel_request_pty_size` copies the process' stdin terminal modes into each PTY
  request (`ttyopts.c`, `encode_current_tty_opts`) and sends its sane defaults only when
  stdin is not a TTY. Flint launched from a terminal in raw mode (a TUI, an agent's
  shell) opened every session with `-echo -icanon`, and bash's readline then echoed
  nothing (zsh draws its own line, so only bash hosts showed it). From Finder or the
  Dock stdin is not a terminal and nothing happens.
- **Gap:** `core:os` has `stdin()`, `is_tty()` and `make(os.RawTerminal)`, but no
  `dup2`, `freopen` or a way to open `/dev/null` onto FD 0.
- **Workaround:** `detach_stdin` in `src/adapters/process/process.cf` (native
  `flint_proc::detach_stdin`, POSIX only), tagged `// CFIRE-UPSTREAM: CF-194`, called
  first thing in the GUI driver's `main`.
- **Ideal:** `os.redirect_stdin(path: str) -> void!` (or `os.stdin_null()`), a no-op on
  Windows.

### CF-195 · bug · `confirmed`: a type from an imported package, used without its package name, is "a local type"
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, Linux] unchanged (`rbare`). Flint qualifies every imported type (D-154).
- **Seen (cfire version review) [ran, macOS and Linux, `v0.12.6`]:** with
  `import "../dom"`, a bare `Settings` (declared only in `dom`) is now a type of its own:
  `fn load() -> Settings { return default_settings() }` fails with "return value of
  function 'load' expects 'Settings', got 'dom.Settings'; 'Settings' is a local type,
  distinct from 'dom.Settings'". The bare *function* `default_settings()` from the same
  import still resolves. On `v0.12.2` it builds and runs. No local type named `Settings`
  exists, so the message is wrong as well.
- **Repro:** `tools/repros-multi/rbare` in the review folder: package `dom` with
  `type Settings struct { n: i64 }` and `fn default_settings() -> Settings`; package `ad`
  with `import "../dom"`, `fn load() -> Settings { return default_settings() }` and a test
  calling it; `cfire test ad`.
- **Impact:** about 800 of the 1,185 errors `cfire check` gives Flint on `v0.12.6`.
  Flint writes every imported name bare (one qualified use in the tree). `cfire fix` has
  no fix-it for it.
- **Workaround:** qualify every imported type (`tools/qualify.py`: 2,214 names in 141
  files), with CF-197's alias where a package is named like a stdlib module.
- **Ideal:** say which is the rule. Either bare names from a workspace import resolve, for
  types as for functions (as in `v0.12.2`), or they are rejected with
  `cfire/UNQUALIFIED-IMPORT` and a fix-it that adds the package name, for functions too.

### CF-196 · bug · `resolved ✓`: a loop over another package's global slice types its element `auto`
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed**: the five annotated locals infer their type.
- **At `v0.14.1` (milestone 112):** [ran, macOS] open, and worse: the typed-local workaround itself now fails in the HIR verifier (CF-249).
- **At `v0.13.3` (milestone 87):** open. `cf-196/` (new, from `rglob`): a loop over another package's global slice still types its element `auto`. The typed locals stay.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, Linux] unchanged (`rglob`); the five `mut x := CONST` sites too.
- **Seen (cfire version review) [ran, macOS and Linux, `v0.12.6`]:** `for i, rel in
  dom.DIRS { out += join2("h", rel) }`, with `DIRS: []str = [...]` in package `dom`:
  "argument 2 of 'join2' expects 'str', got 'auto'". Bare (`DIRS`) or qualified
  (`dom.DIRS`), the same. On `v0.12.2` it builds and the test passes. A regression of the
  CF-156 fix (cfire's CF-266), which covers parameters and fields but not globals.
- **Repro:** `tools/repros-multi/rglob`; `cfire test ad`.
- **Same cause, scalars:** `mut dial := SSH_CONNECT_TIMEOUT_SECS` (an `i64` global of
  `domain`) is "could not infer concrete type for variable 'dial'" (`cfire/UNKNOWN-TYPE`).
- **Flint sites:** `application/paste.cf:55` (`for i, rel in PASTE_HOME_DIRS`); five
  `mut x := CONST` locals (`clicmd/serve.cf:415`, `clicmd/ssh_commands.cf:97`,
  `gui/serve.cf:222`, `update-root/main.cf:56`, `vault-server/main.cf:75`).
- **Workaround:** a typed local: `dirs: []str = PASTE_HOME_DIRS`, `mut dial: i64 = …`.
- **Ideal:** a global's type, and its element type, are resolved the same from any package.

### CF-197 · bug · `resolved ✓`: a workspace package named like a stdlib module is taken for the stdlib module
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed**. `flint_crypto` keeps its name: it reads better beside `core:crypto`.
- **At `v0.13.3` (milestone 87):** open. `cf-197/` (new, from `rstdname`): a workspace package `keychain` is still taken for `core:keychain`. The `as flint_<name>` imports stay.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, Linux] unchanged (`rstdname`).
- **Seen (cfire version review) [ran, macOS and Linux, `v0.12.2` and `v0.12.6`]:** with
  only `import "../keychain"` (Flint's own adapter package, no `core:keychain` import),
  `keychain.OsKeychain` fails: "'keychain.OsKeychain' is not a type in 'core:keychain';
  the module exports no types". `cfire fix` then "fixes" it by adding
  `import "core:keychain"`. Flint never saw it because it never qualifies (CF-195).
- **Repro:** `tools/repros-multi/rstdname`: package `keychain` with a type, package `app`
  importing `"../keychain"` and naming `keychain.OsKeychain`; `cfire test app`.
  `import "../keychain" as fkc` and `fkc.OsKeychain` work.
- **Flint packages it hits:** `adapters/keychain`, `adapters/ipc` (`core:net/ipc`),
  `adapters/ssh` (`ext:net/ssh`); any package later named `crypto`, `config`, `http`…
- **Worse with `crypto`:** `crypto` is the parent of `core:crypto/*`, so Flint's
  `adapters/crypto` (`package crypto`) qualified as `crypto.Sodium` lowers to
  `cfire::crypto::Sodium` at the clang stage ("no member named 'crypto' in namespace
  'cfire'", reported against the wrong file and line); with `as flint_crypto` the type
  no longer satisfies `ports.Crypto` ("missing method 'random_bytes'"). Renaming the
  package (`package flint_crypto`) works.
- **Workaround:** `import "../../adapters/keychain" as flint_keychain` (18 files);
  `adapters/crypto` renamed to `package flint_crypto`, imported `as flint_crypto`.
- **Ideal:** an import that is in the file (or the package) wins over a stdlib module
  that is not imported; two imports with the same last segment are an error that asks for
  `as`.

### CF-198 · bug · `confirmed`: `cfire fix` inserts the `try` of a forwarded result at the call's `(`
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] unchanged; also, the dry run **left out** three forwarded returns it proposed on `v0.12.6` (`gui/files.cf:162`, `:185`, `gui/paste.cf:37`); the check reports them, and they got `try` by hand.
- **Seen (cfire version review) [ran, macOS, `v0.12.6`]:** the fix-it for
  `cfire/UNHANDLED-RESULT` on `return link_result(why, path)` (a `T!` function returning
  another `T!` call) writes `return link_resulttry (why, path)`: the edit's column is the
  call's `(`, not the start of the expression. Every one of Flint's 146 forwarded returns
  comes out broken, as `cfire/UNDECLARED-IDENT` or `UNKNOWN-FIELD` on the next check.
- **Repro:** `tools/new-regressions/return-forwarding.cf`; `cfire fix --dry-run --json`
  shows `start_col` on the `(`.
- **Workaround:** `tools/returntry.py` takes the dry run's edits and puts `try ` after the
  `return` on that line.
- **Ideal:** the edit starts at the call expression. Related: CF-117 (`cfire fix` makes
  changes that are not fixes).

### CF-199 · bug · `suspected`: a value returned by a generic parameter's interface method loses its type's package
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] not seen in the `v0.12.7` move (nor after the hand fixes on `v0.12.6`): seen once, not isolated.
- **Seen (cfire version review) [ran, macOS, `v0.12.6`]:** in
  `application/clilink.cf`, `p := links.cli_link_probe(path)` with `links: L` and
  `L: ports.CliLinks`, whose method returns `domain.LinkProbe`: `p` is typed bare
  `LinkProbe`, and passing it on fails with "expects 'domain.LinkProbe', got
  'LinkProbe'". Seen after qualifying (CF-195); not isolated yet.
- **Workaround:** `p: domain.LinkProbe = links.cli_link_probe(path)`.
- **To do:** a three-package repro (domain, ports, application).

### CF-200 · bug · `confirmed`: a non-empty map literal passes `cfire check` and fails in clang
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] unchanged (`map-literal`).
- **Seen (cfire version review) [ran, macOS, `v0.12.2` and `v0.12.6`]:**
  `h: map[str]str = {"X-Probe": "1"}` checks clean; clang: "expected '=' or another
  designator" (`v0.12.6` wraps it as `cfire/INTERNAL-BACKEND-ERROR`). `= {}` and index
  assignment work.
- **Repro:** `tools/new-regressions/map-literal.cf`.
- **Ideal:** map literals lower to the map's initializer list, or the checker rejects them.

### CF-201 · bug · `confirmed`: a `cpp.f()` call inside an interpolated string fails in clang
- **At `v0.12.7` (cfire version review, 2026-11-26):** [read] not touched by the release; not rerun.
- **Seen (cfire version review) [ran, macOS, `v0.12.2` and `v0.12.6`]:**
  `println("OUT probe={cpp.probe_value()}")` with `probe_value` from an `import cpp`
  header: "call to consteval function 'std::basic_format_string…' is not a constant
  expression". `v: i64 = cpp.probe_value()` first, then `{v}`, works.
- **Repro:** `tools/repros-multi/rbuild` with the `main.cf` kept in `work/interp-cpp-main.cf`.
- **Ideal:** the interpolation takes the call's C++ type, or the checker asks for a
  typed local.

### CF-202 · bug · `confirmed`: `return try g()` in a `void!` function passes the checker and fails in clang
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] unchanged (`return-forwarding`; 47 sites split).
- **Seen (cfire version review) [ran, macOS, `v0.12.6`]:** `fn check_update_manifest(m:
  UpdateManifest) -> void! { return try check_update_manifest_from(m, PREFIX) }` (the
  form `cfire/UNHANDLED-RESULT` asks for) checks clean, then: "no viable conversion from
  returned value of type 'void' to function return type 'void!'" (`cfire/TYPE-ERROR`).
  47 of Flint's 146 forwarded returns are in `void!` functions.
- **Workaround:** `try g()` on its own line, then `return` (`tools/returntry.py`).
- **Ideal:** `return try g()` lowers to the statement and an empty `return` when `g` is
  `void!`, or the diagnostic for a `void!` callee proposes `try g()` then `return`.

### CF-203 · bug · `resolved ✓`: with one C++ file per `.cf` file, a user method named like a stdlib method breaks the stdlib call in other packages
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed**. `ipc_close` and `HintQueue`'s place stay as they are.
- **At `v0.13.3` (milestone 100):** [ran, macOS] seen again with `send`: `sync.Channel[str].send` in `adapters/vault` (and in `adapters/process`) fails in clang, "use of undeclared identifier 'cfire_method_send'", because `IpcConn.send` and `HttpVaultRemote.send` declare the helper only in their packages' shards. **Workaround:** the holder's `HintQueue` lives in `adapters/ipc` (tagged `CF-203`).
- **At `v0.13.3` (milestone 87):** open. `cf-203/` (new, from `rclose`): a user `close()` still breaks `fs.File.close` in another package (clang). `ipc_close` stays.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, Linux] unchanged (`rclose`).
- **Seen (cfire version review) [ran, macOS, `v0.12.6`]:** `adapters/ipc` declares
  `fn (mut self: IpcConn) close()`. `adapters/vault/store.cf`'s `defer f.close()` on an
  `fs.File` (a package that does not import ipc) lowers to `cfire_method_close(f)`,
  declared only in ipc's shard header: "use of undeclared identifier
  'cfire_method_close'". On `v0.12.2` (one translation unit) it builds and runs.
- **Repro:** `tools/repros-multi/rclose`: package `conn` with a `close()` method, package
  `store` closing an `fs.File`, `main` importing both; `cfire build app`.
- **Risk in Flint:** user methods named `read`, `write`, `send`, `recv`, `stop` exist
  too; only `close` broke the build in the spike.
- **Workaround:** `close()` renamed `ipc_close()` on `IpcListener` and `IpcConn`
  (11 call sites).
- **Ideal:** a builtin method of a stdlib type never goes through a user method's
  dispatch helper, or the helper is declared wherever the call is emitted.

### CF-204 · bug · `resolved ✓`: a struct with a field whose type is from another package serializes as `{}` (data loss)
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, macOS and Linux] fixed (`5ce8d5c`, whose unit test is this repro). `rjsonpkg` passes 4 of 4 and the auto round-trip test for `File` is generated again; the five Flint tests it broke pass.
- **Seen (cfire version review) [ran, macOS, `v0.12.6`]:** in package `ad`,
  `type File struct { version: i64 \`json:"version"\`; settings: dom.Settings
  \`json:"settings"\`; list: []dom.Settings \`json:"list"\` }`: `json.stringify(file)` gives
  `{}` (its own `version` too), and `json.parse[File]` of a full document gives empty
  fields, with no error and no diagnostic. cfire no longer generates the
  `[auto] json round-trip: File` test for it. `json.stringify` of a `dom.Settings` or a
  `[]dom.Settings` directly is right. On `v0.12.2` (where the field is written bare) the
  whole document round-trips. `--no-shard` does not change it. The bare spelling is
  rejected on `v0.12.6` (CF-195), so there is no spelling that works.
- **Repro:** `tools/repros-multi/rjsonpkg`; `cfire test ad`.
- **Impact on Flint:** every file whose shape struct lives in an adapter and holds a
  domain type: `settings.json` (`SettingsFile`), `remotes.json`, the vault server's store
  (`application/vaultserver`), the remote vault client. In the spike's `scripts/test.sh`:
  `adapters/config` (2), `adapters/vaultremote` (1), `application/vaultserver` (2) fail
  on exactly this. **Severe**: settings and links silently lost on the first save.
- **Workaround:** none that keeps the layering. Declaring the shape structs in the
  package of their field types would work (to confirm).
- **Ideal:** JSON codegen resolves a field's type across packages as the checker does,
  and a struct the JSON code cannot handle is an error, never `{}`. It blocked the move to `v0.12.6`; `v0.12.7` does both (the second as `cfire/JSON-UNSUPPORTED-TYPE`).

### CF-205 · bug · `confirmed`: a struct with a `json.Value` field does not build
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, macOS and Linux] new in `v0.12.7`.
- **Seen (cfire version review) [ran, macOS and Linux, `v0.12.7`]:** `type R struct {
  name: str; extra: json.Value }` and any use of `R` fail in clang: "call to
  implicitly-deleted default constructor of 'formatter<cfire::json::Value, char>'",
  reported as `cfire/INTERNAL-BACKEND-ERROR`. No JSON tag or JSON call is needed: the
  struct's generated formatting is enough. On `v0.12.2` and `v0.12.6` it builds (and
  `json.parse[R]` then loses every field, `name` included). `v0.12.7` documents
  `json.Value` as a supported field type (`cfire/JSON-UNSUPPORTED-TYPE`), so this is the
  new support half-done.
- **Repro:** `tools/new-regressions/json-value-field.cf` (no tags) and
  `tools/json-probes/jvalue` (tagged, parse then stringify); `cfire run main.cf`.
- **Impact on Flint:** none today: `gui/monitors.cf` keeps `json.parse_dynamic`'s result in
  a local, never in a struct.
- **Ideal:** `std::formatter<cfire::json::Value>` in the runtime (its JSON text), so a
  struct can carry a raw JSON subtree, which is what `json.Value` fields are for.

### CF-206 · bug · `resolved ✓`: a struct with a `[]bool` field does not build in a package that imports `core:json`
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed** (`cf-206/`, fixed since `v0.12.8`): the RDP fake's `announces` is `[]bool` again.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran, macOS] new in `v0.12.7`: it broke the build of `src/application`'s tests.
- **Seen (cfire version review) [ran, macOS, `v0.12.7`]:** in a package that imports
  `core:json`, cfire generates JSON reflection for every struct, tagged or not. For
  `type D struct { n: i64; flags: []bool }` the generated `stringify_struct<D>` calls
  `cfire::json::stringify` on a `std::vector<bool>` element, a
  `std::__bit_const_reference`, which now hits the runtime's new `static_assert`
  ("missing generated JSON reflection specialization for type"):
  `cfire/INTERNAL-BACKEND-ERROR`, reported at an unrelated line. On `v0.12.2` and
  `v0.12.6` it builds (and `json.stringify` of a `[]bool` gives `[{},{}]`, wrong, with no
  error).
- **Repro:** `tools/new-regressions/bool-slice-field.cf`: the struct above, plus any use of
  `core:json` in the file; `cfire run main.cf`. Without the import it builds.
- **Flint:** `src/application/rdp_test.cf`, `FakeDesktop.announces: []bool`: the whole
  `src/application` suite (328 tests) does not build. `domain/monitors.cf`'s `[]bool` are
  locals, unaffected.
- **Workaround:** `announces: []str` ("text" / "none"), tagged `CFIRE-UPSTREAM: CF-206`.
- **Ideal:** `[]bool` is a JSON array of booleans (the `vector<bool>` reference handled in
  `stringify` and `parse`), and a struct no JSON call names gets no reflection that can
  fail the build.

### CF-207 · bug · `resolved`: on Windows, a sharded build's link command is longer than `cmd.exe` takes
- **At `v0.15.5` (milestone 113):** [ran, Windows VM] Flint's four binaries build sharded with no shim (1389 s, nothing kept from before); the shim is gone.
- **At `v0.13.3` (milestone 87):** [ran, Windows VM] the link is **fixed** (`@link.rsp`, `4094882`): every repro builds and links with no shim. Flint does not build sharded yet: `cfire.exe build flint` stops compiling `drivers/cli`'s `unit_flint_5fkeychain__reflect.cpp` on `<commctrl.h>` (CF-228). The shim stays.
- **At `v0.13.1` [ran, Windows VM]:** open. `cfire.exe build flint` without the shim: 488 s, then "The command line is too long."; `src/buildsys.hpp` still has no response file. The shim stays.
- **Seen (the move to `v0.12.7`, Windows VM) [ran, `v0.12.7`, MSYS2 CLANG64]:** `cfire
  build` of each of Flint's executables ends with "The command line is too long." then
  "error building target 'native' for executable 'flint': compilation failed", after
  every unit compiled (981 s for the three targets). Since `v0.12.6` a multi-package
  build compiles one C++ unit per `.cf` file and links them in one command:
  `src/buildsys.hpp:2299-2310` appends the quoted path of every unit object to
  `link_cmd` and runs it through `run_command_capture`, which on Windows goes through
  `cmd.exe` and its 8,191-character limit. Flint's CLI has about 200 units, each object
  path about 90 characters. macOS and Linux take it (their limits are far higher). The
  same happens to `cfire test` on a suite with many packages.
- **Repro:** any workspace with enough `.cf` files that the object paths add up to more
  than 8,191 characters (Flint's `cfire build flint`), on Windows.
- **Workaround:** `--no-shard` on every `build`, `test`, `run` and `bench`, through
  `windows/bin/cfire-shim/cfire` (first on `PATH` from `windows/bin/env.sh`), tagged
  `CFIRE-UPSTREAM: CF-207`. One translation unit, as on `v0.12.2`.
- **Ideal:** pass the objects in a response file (`clang++ @objs.rsp`, which clang and lld
  read on every OS), or run the linker with `CreateProcess` (32,767 characters) and a
  response file past that.

### CF-208 · bug · `partly resolved`: listening on a busy port succeeds, on an in-process "virtual" port
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] fixed on macOS and Linux, **still open on Windows** (both tests). `serverfs.listen_refusal` stays.
- **Seen (milestone 78 audit) [ran, `v0.12.7`, macOS, Docker Linux, Windows VM]:**
  `net.listen(port, host)` and `make(http.Server, port, host:)` return a listener when
  another socket already holds `port`: `listen_tcp_addr` (`core/net/tcp.hpp:639`) falls back
  to `TcpListener(-1, port)`, an in-process loopback port, whenever `bind` fails, so the
  program reports it listens and nothing outside it can connect. On Windows the socket is
  also opened with `SO_REUSEADDR`, which there lets a second socket share a port that is in
  use. `flint-vault-server`'s "cannot listen" error (`port_in_use`) never fired.
- **Repro:** `tools/cfire-repros/cf-208/`: hold a port with `net.listen`, then
  `net.listen` / `make(http.Server)` on it: both return a listener.
- **Workaround:** `flint_server::port_free(host, port)` binds the address once with the
  options of a plain server (`SO_EXCLUSIVEADDRUSE` on Windows) and closes it before
  `make(http.Server)` (`src/adapters/serverfs/native/flint_server.hpp`), tagged
  `CFIRE-UPSTREAM: CF-208`. A port taken between the two calls is not caught.
- **Ideal:** a failed `bind` is an error (`EADDRINUSE` as an error kind); the virtual port
  only when asked for (`net.listen_virtual`), and `SO_EXCLUSIVEADDRUSE` on Windows.

### CF-209 · bug · `partly resolved`: what `http.Server` answers itself reads "Error" for 408 and 413
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] 408 "Request Timeout", 413 "Payload Too Large"; 411, 412 and 428 are now "OK", which is worse than "Error". `reason_phrase` stays.
- **Seen (milestone 78 audit) [ran, `v0.12.7`, macOS, Docker Linux, Windows VM]:** the
  loop's own answers go through `Response::text`, whose reason table has no 408 or 413:
  `HTTP/1.1 408 Error`, `HTTP/1.1 413 Error` (431 and 400 have theirs).
  `Response.text(408, …).status_text` is `"Error"`.
- **Repro:** `tools/cfire-repros/cf-209/`.
- **Workaround:** none needed: Flint's clients read the code. `flint-vault-server` sets the
  phrase on its own replies (`reason_phrase`); server-e2e checks the loop's by code.
- **Ideal:** the reason table covers every status RFC 9110 names (408, 411, 412, 413, 428,
  429, 431 at least).

### CF-210 · bug · `resolved ✓`: the 64 KB header cap lets a larger header section through
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed** (macOS, Linux, Windows). Nothing to remove.
- **Seen (milestone 78 audit) [ran, `v0.12.7`, macOS, Docker Linux, Windows VM]:**
  `RequestAssembler` checks `buf_.size() > 65536` only while the header section is not
  complete, after each read burst (up to 8 reads of 16 KB per wake-up), so a 70 KB header
  section sent at once is served `200`; one of about 200 KB is `431`. Memory stays bounded,
  the cap is just not the one documented.
- **Repro:** `tools/cfire-repros/cf-210/`.
- **Workaround:** none; `flint-vault-server` keeps the loop's cap (D-156). Its own loop
  answered `431` above 64 KB.
- **Ideal:** the header section's size checked against the cap when it completes too, and
  the cap a `ServerLimits` field (`max_header_bytes`).

### CF-211 · missing · `confirmed`: a request `http.Server` refuses itself is invisible to the program
- **Seen (milestone 78 audit) [ran, `v0.12.7`, macOS, Docker Linux, Windows VM]:** what the
  event loop answers itself (`400` bad framing or a body cut short, `408` deadlines, `413`
  over the cap, `431`, `503` over `max_connections` / `max_pending`) reaches no handler and
  no `Router.use` middleware, and there is no hook or counter, so a server cannot log or
  count it.
- **Repro:** `tools/cfire-repros/cf-211/`: a middleware counter stays 0 after a `413`.
- **Workaround:** none; `flint-vault-server`'s log has a line for every request its handler
  sees, and no longer for those (D-156).
- **Ideal:** `ServerLimits{ on_refused: fn(remote_addr, status, reason) }`, or a refused
  request handed to middleware with its status.

### CF-212 · bug · `partly resolved`: a closure handed to `serve_in_background` captures by reference
- **At `v0.15.5` (milestone 113):** [ran, macOS, the Windows VM] fixed in the Flat-C11 backend, **still open** in the C++ one, which `flint-vault-server` takes. `serve_while` stays as it is.
- **Seen (milestone 78) [ran, `v0.12.7`, macOS, Docker Linux, Windows VM]:** a closure passed to
  `HttpServer.serve_in_background` lowers to a C++ lambda with `[&]`, though the server's
  threads keep it after the call returns: once the function that started the server returns,
  the handler reads its dead frame. `flint-vault-server`'s first version of the move
  crashed with SIGSEGV on its first request; the repro answers without the captured
  text. No diagnostic: `cfire/ESCAPING-CAPTURE-MUT` (CF-098) checks a mutation only.
- **Repro:** `tools/cfire-repros/cf-212/`: `start()` captures a local in the handler and
  returns the server; a GET does not get the local back.
- **Workaround:** the server never outlives the frame that made its handler:
  `serve_while(crypto, cfg, opts, body)` in `src/drivers/vault-server/listen.cf` serves
  while `body(port)` runs, then stops it (forever in `serve`, the test's body in tests).
- **Ideal:** an escaping closure captures by value (`[=]`, or a move of each capture), as
  `async.scope`'s tasks do; or `cfire/ESCAPING-CAPTURE-REF` when it cannot.

### CF-213 · missing · `confirmed`: `websocket.connect` sends no header of the caller's, has no deadline, and hides the refusal's status
- **Seen (mobile milestone 11) [ran, `v0.12.7`, macOS, iOS 27 simulator]:** the relay's
  WebSocket on `flint-vault-server` (`GET /v1/relay/ws`, the mobile branch's spec 3)
  takes the vault token in `Authorization` at the upgrade, as every vault route does, and
  refuses with 401 before the 101. `websocket.connect(url, verify_peer)` writes only
  `Host`, `Upgrade`, `Connection`, `Sec-WebSocket-Key` and `Sec-WebSocket-Version`: no
  way to add `Authorization` (or `Sec-WebSocket-Protocol`, `User-Agent`). The desktop's
  relay client cannot authenticate the way the server does. Also, `connect` calls
  `connect_tcp` with no timeout and reads the handshake with none, so a server that
  accepts and stays silent holds the caller for good. And a refusal comes back as "server
  did not return 101 Switching Protocols", with no status: a client cannot tell 401
  (its token) from 429 (wait), 503 (busy) or a proxy's 502.
- **Repro:** `scripts/mobile/repros/router-ws/` on the `mobile` branch: a `Router.ws`
  route behind a middleware that wants `Authorization`. `websocket.connect` to it fails
  with that message, and no argument makes it send the header. In short:
  `websocket.connect("ws://127.0.0.1:<port>/ws")` against a server answering
  `HTTP/1.1 401` gives `Err("websocket handshake failed: server did not return 101 …")`.
- **Workaround:** none in the core yet. The branch's scripted checks write the upgrade by
  hand (`scripts/mobile/ws-client.py`, `relay_ws_test.cf`). The desktop's client
  (mobile milestone 14) needs a header, a shim, or a token sent in the first frame.
- **At `v0.13.3`, mobile milestone 14 [ran, macOS, iOS simulator]:** still open
  (`connect(url, verify_peer)`, nothing more). The branch's relay client takes a socket
  port, and on Apple systems the socket is `URLSessionWebSocketTask` in an Objective-C++
  shim (`src/adapters/relaysocket/` on `mobile`, its DM-043 and CFI-008): `Authorization`
  at the upgrade, and the refusal's status from the task's response. Network.framework
  was tried first and reports every refused upgrade as POSIX 53, with no status. The
  desktop's socket on Linux and Windows is still to choose (mobile milestone 15): this
  entry fixed, or libcurl's `curl_ws_*` beside CF-146's shim.
- **Ideal:** `websocket.connect(url, headers: map[str]str = {}, verify_peer: bool = true,
  timeout_ms: i64 = 30000)`, as `http.request` takes them, and an error that carries the
  status line, or a `websocket.HandshakeError{status, headers, body}`.

### CF-214 · bug · `partly resolved`: a double-quoted string that spans lines passes Sema, then the backend rejects it
- **At `v0.15.5` (milestone 113):** [ran, macOS] fixed in the Flat-C11 backend, **still open** in the C++ one. `md_lines` stays.
- **Seen (milestone 77) [ran, `v0.12.7`, macOS]:** `flint agent-guide` prints a few pages
  of Markdown, full of backticks. A raw string (`` `…` ``) cannot hold a backtick, and a
  double-quoted string with a newline inside is accepted by the checker and then fails
  with `internal compiler error: C++ backend rejected generated code for a pure .cf file
  that Sema accepted (cfire/INTERNAL-BACKEND-ERROR)` (the backend: `expected expression`).
- **Repro:** `tools/cfire-repros/cf-214/`: `s := "a` + newline + `b"`, then
  `assert_eq(s.len(), usize(3))`.
- **Workaround:** the guide's hand-written text is an array of one-line double-quoted
  strings joined with `\n` (`md_lines` in `src/drivers/clicmd/agent_guide.cf`). No native
  code.
- **Ideal:** either a double-quoted string may span lines (lowered to a C++ string with
  `\n`), or Sema rejects it with its own code; and a raw string form that can hold a
  backtick (a longer fence, as Markdown's ``` `` ``` or Rust's `r#"…"#`).

### CF-216 · bug · `confirmed`: `core:build` documents `build.Library`, and the manifest rejects it
- **At `v0.13.1` [ran, macOS]:** open: the same `unknown build manifest builder 'build.Library'`. No longer needed for CF-215.
- **Seen (milestone 83) [ran, `v0.12.7`, macOS]:** looking for a way to compile Flint's
  `domain` once for every suite (CF-215), `cfire_stdlib_lookup core:build` lists
  `build.Library` ("a static or shared C/C++/cfire library target with `Sources`, …") and
  `build.Target` as what it returns. A `build.cf` that declares one fails:
  `build.cf:6: unknown build manifest builder 'build.Library' (cfire/INVALID-BUILD-VALUE)`,
  for `cfire build` and for every suite of `cfire test .`.
- **Repro:** `tools/cfire-repros/cf-216/`: `build.Library("core", { Sources: ["core/core.cf"] })`
  and one test calling `core.add`.
- **Workaround:** none; nothing in Flint depends on it.
- **Ideal:** `build.Library` works as documented, and a suite whose package is in a
  declared library links its object instead of compiling the package again (CF-215); or
  the documentation drops it until it does.

### CF-217 · bug · `resolved ✓`: a test file that does not parse is skipped, and `cfire test` passes
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] **fixed**: `✗ 1 file(s) failed to parse`, exit 1.
- **At `v0.13.1` [ran, macOS]:** open. The repro's `pub fn` is valid from `v0.13.0`, so it now uses `struct Point {`: still `✓ No test suites found in .` and exit 0.
- **Seen (milestone 83) [ran, `v0.12.7`, macOS]:** a scratch suite written with `pub fn`
  and `struct Point {` (not cfire) printed `✓ No test suites found in .` and exited 0.
  Suite discovery (`src/cli/build_commands.cpp`, `parse_source`) drops a file whose parse
  fails (`if (!ast) continue;`) before any diagnostic is printed. A suite whose only test
  file has a syntax error disappears from `cfire test src`, and a CI run stays green.
  (When another file of the package still parses, the build reports the error, so
  Flint's suites have not hit it.)
- **Repro:** `tools/cfire-repros/cf-217/`: `repro_test.cf` with `pub fn f()`.
- **Workaround:** none needed in Flint today; `scripts/check-times.sh` counts each suite's
  tests, so a suite that vanishes shows as a row with none.
- **Ideal:** discovery reports the parse error with its location and the run fails, as
  `cfire test repro_test.cf` does.

### CF-218 · bug · `resolved ✓`: the runtime's and local headers' fingerprints are their mtimes, so a reinstall or a fresh checkout recompiles everything
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] **fixed**: headers are hashed by content (`4094882`); every header touched, nothing compiled again. `scripts/package.sh`'s by-content rsync stays (it only writes what changed); its comment no longer names this.
- **At `v0.13.1` [ran, macOS]:** open. `tools/cfire-repros/cf-218/` (new): a copy of the runtime, a build, every header touched, a build again: `RECOMPILED`. `runtime_headers_fingerprint` still hashes mtimes. The workarounds stay.
- **Seen (milestone 83) [ran, `v0.12.7`, GitHub's ubuntu-24.04 runners]:** the release's
  Linux jobs kept their build between runs (`actions/cache`, the same `/cache/work` path,
  the same image). The second run restored 300 MB and still compiled every unit: the `.rpm`
  took 23 min against 18 cold, the `.deb` 32 against 31.5. `runtime_headers_fingerprint`
  (`src/build/pch.hpp`) hashes each runtime header's path, **mtime** and size, and that
  fingerprint is fed into every object's hash (`rt` in `src/buildsys.hpp`, `shard-obj-v2`)
  and every PCH key. The image installs the runtime with `cp -R`, which dates each header
  at the image's build, and the image is built in every run: a new fingerprint each time,
  every object renamed. `compiler_binary_fingerprint` is the same (`file_fingerprint_string`:
  path, mtime, size), and so are **the workspace's own C++ headers** (`local_cpp_hdr_fp` in
  `src/buildsys.hpp`: every `import cpp` header found locally, as path, mtime and size, fed
  into every unit as `cpp_hdr`). With the runtime fixed, the next run still compiled all
  284 objects: a fresh checkout dates every file at the checkout, `rsync -a` carried those
  dates into the cache, and Flint's adapter headers (`flint_ssh.hpp`, …) changed every
  unit's hash.
- **Repro:** install cfire's runtime, build a workspace, `touch` every header under the
  runtime (same content), build again: every unit compiles again.
- **Workaround:** every install copies the runtime with `cp -Rp`, keeping the release
  archive's mtimes (`scripts/linux/package-tools.sh`, `scripts/linux/Dockerfile`,
  `scripts/install-cfire.sh`); the tree is copied into a kept cache by content
  (`rsync -rlpcD`, no `-t`), so an unchanged header keeps the cached copy's mtime
  (`scripts/package.sh`, `scripts/linux/inside.sh`).
- **Ideal:** fingerprint the runtime and the compiler by content (a hash of the headers,
  or of the release's version and build id) rather than by mtime, as the units already are.

### CF-215 · gap · `resolved ✓`: every suite compiles its own copy of a package it imports
- **At `v0.13.1` [ran, macOS]:** resolved. Objects live in the workspace's `.cfire/obj`, named by the unit alone (`u_core__core_<hash>.o`); the repro prints `SHARED: core compiled once`. Flint's 20 suites and four binaries share one folder; times in `docs/check-times.md` (milestone 86).
- **Seen (milestone 83) [ran, `v0.12.7`, macOS]:** `scripts/test.sh` runs 20 suites, one
  per package folder with tests; each compiles `domain` (and `ports`, `application` where
  imported) again into its own `.cfire/obj`, named with the suite's prefix
  (`fonts_test_test__u_domain__access_….o`). Between the `fonts` and `keychain` suites all
  32 shared units are byte-identical once the source paths are normalised: the generated
  C++ embeds paths relative to the suite (`src/adapters/fonts/./../../domain/access.cf`, in
  `#line` and in `cfire::index_at(…)`), the object folder is the entry's own
  (`cf_parent / ".cfire" / "obj"`, `src/buildsys.hpp`), and each unit's hash includes its own
  path (`feed("unit_path", …)`). So nothing is shared.
- **Cost (Mac, 11 cores, `docs/check-times.md`):** the 20 suites take 1293 s cold and
  106 s warm. The smallest adapter suites (`clilink` 6 tests, `fonts` 4, `keychain` 6) take
  ~32 s cold each, almost all of it the shared base; across the 17 suites other than
  `domain`, `application` and `drivers/*` that is ~8-9 min of the 21.5 min. Docker: 3.8 GB
  of `.cfire` across 34 folders, domain's copies more than half the objects. A change in
  `domain` compiles it again in every suite. (Zorin, the VM and Docker numbers in
  `docs/check-times.md`.)
- **Repro:** `tools/cfire-repros/cf-215/`: two suites (`a`, `b`) import one package (`core`);
  `check.sh` prints `COPIES: core compiled 2 times`, `SHARED` when fixed.
- **Workaround:** none in Flint without merging suites (which would lose a suite per
  package); milestones 84 and 85 cut what runs instead.
- **Ideal:** a workspace-level object cache keyed by the unit's content, with source paths
  in the generated C++ made relative to the workspace (`src/domain/access.cf`) so the same
  package lowers to the same units in every suite; or `build.Library` (CF-216) for a
  package the suites link.

### CF-219 · bug · `resolved ✓`: pruning a unit's old objects deletes another unit's live object
- **At `v0.13.3` (milestone 87):** [read] **fixed** (`3fe8cc6`): the `u_{id}_` prefix prune is gone; a build pins what any target's manifest (`.cfire/obj/.manifests`) names. `scripts/package.sh`'s one-object-per-unit prune is removed.
- **At `v0.13.1` [read]:** open. The prune keeps 8 stale objects now, matched by `u_{id}_` as a prefix (`src/buildsys.hpp`), so `u_domain__update_` still matches `update_5fapply`. Not reproduced locally: a build renews the mtime of every object it reuses, so the live one is never the oldest; the CI failure needed a restored cache. `scripts/package.sh`'s one-object-per-unit prune stays (the names lost the target prefix; the key, the name less its hash, still separates units).
- **Seen (milestone 83) [ran, `v0.12.7`, GitHub's ubuntu-24.04 runner, Fedora 43 image]:**
  with the release's build cache kept (CF-218 worked around), a build that compiled a few
  units again failed to link:
  `clang++: error: no such file or directory: '/cache/work/src/drivers/gui/.cfire/obj/main__u_domain__update_5fapply_035f58cad47d3931.o'`.
  After compiling the dirty units, `src/buildsys.hpp` prunes each unit's stale objects by
  the prefix `{stem}__u_{id}_`, keeping the three newest by mtime and never the unit's own
  live object. Unit ids escape `_` as `_5f`, so `domain/update.cf`'s prefix
  `main__u_domain__update_` also matches `update_5fapply_…` and `update_5fpackage_…`: their
  live objects count as `update`'s stale ones, and once more than three gather, the oldest
  is deleted, while the link still lists it. It needs a kept cache (old versions pile up)
  and a partial rebuild, so a cold build never hits it; the build after it compiles the
  missing unit and passes. Any package with `x.cf` beside `x_y.cf` qualifies (Flint:
  `domain/update`, `update_apply`, `update_package`; `rdp`, `rdp_type`; and in a test build
  every `x.cf` beside `x_test.cf`).
- **Repro:** a package with `update.cf` and `update_apply.cf`; build; change
  `update_apply.cf` four times, building each time (four stale objects under `update`'s
  prefix); then change only `update.cf` and build: `update_apply`'s live object is deleted
  and the link fails.
- **Workaround:** `scripts/package.sh` keeps one object per unit (the newest, matched by the
  name less its 16-hex hash) before and after the build, so no prefix ever counts more
  than three.
- **Ideal:** match a unit's objects exactly (`{stem}__u_{id}_` followed by 16 hex digits and
  `.o`), or keep a manifest of the live objects per target and prune against it.

### CF-220 · bug · `resolved ✓`: a package's generated header follows the folder's listing order, so the same code recompiles everything
- **At `v0.13.3` (milestone 87):** [ran, Docker] **fixed** (`SAME`): a package's files are read sorted. `scripts/package.sh`'s folder re-sort is removed.
- **At `v0.13.1` [read; ran on Linux below]:** open. `package_loader.hpp` still lists a package's files with an unsorted `directory_iterator`. `tools/cfire-repros/cf-220/` (new) copies one package in name order and in reverse and compares the generated C++; on macOS it says `SKIP` (APFS lists by name). The workaround stays.
- **Seen (milestone 83) [ran, `v0.12.7`, GitHub's ubuntu-24.04 runners and Docker]:**
  with CF-218 and CF-219 worked around, the release's kept build cache still compiled
  every unit in one of the two Linux jobs, now one, now the other, with the compiler, the
  runtime, the local headers and the system packages all unchanged. The diagnostics showed
  the generated `pkg_domain.hpp` changed with its size the same. The loader lists an
  imported package's `.cf` files with `std::filesystem::directory_iterator` and does not
  sort them (`src/build/package_loader.hpp`, `pkg_dir = target;`; still so at `v0.13.1`), and
  the declarations are emitted in that order. On Linux the listing order is the order the
  entries were made, which a restored cache and rsync change between runs; every unit
  includes the header, so every unit compiles again. The Mac (APFS lists by name) never
  sees it.
- **Repro [ran, Docker]:** the same tree copied twice, once with files made in name order
  and once in reverse; `cfire build FlintUpdateRoot` in each: `pkg_domain.hpp` differs
  (`struct CallerProc, Caller, …` against another order). Re-made in name order, the two
  are identical once their folder paths are normalised.
- **Workaround:** `scripts/package.sh` re-makes every source folder in name order after the
  copy (`mv` into a new folder, deepest first; mtimes kept, CF-218).
- **Ideal:** sort a package's files (and anything else read from a directory listing) before
  generating code, so the output depends on the code only.

### CF-221 · gap · `resolved ✓`: `cfire test --no-cache` also turns off the binary cache, so a test can't be re-run without compiling it again
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] **fixed** (`86dfb2d`): `--no-cache` keeps the compiled binary, `--no-bin-cache` drops it. Its check now watches the binary cache under `--no-shard` (second run 1.7 → 0.2 s). Sharded, a `--no-cache` run reads that cache but does not fill it.
- **At `v0.13.1` [ran, macOS]:** open. `tools/cfire-repros/cf-221/` (new): a second `cfire test --release --no-cache` writes the build again (`RELINKED`).
- **Seen (milestone 83) [ran, `v0.12.7`, macOS and the Windows VM]:** `--no-cache` is
  documented as bypassing the content-hashed test cache (`(cached) PASS`), but it also sets
  `g_no_binary_cache` (`src/cli/common_args.hpp:149`), so the suite's binary is linked again
  every time. With sharding the per-unit objects still help, so only the link is paid. Under
  `--no-shard` with `--release` (Windows, CF-207) no object is kept at all
  (`use_persistent_obj` needs DevDebug, `src/buildsys.hpp:1860`), and the binary cache is
  all there is. On the VM, `scripts/check-times.sh`'s warm suites therefore took 50-330 s
  each, the same as cold, against 1-3 s on the Mac, Docker and Zorin.
- **Repro [ran, macOS]:** a one-file test (`import "core:json"`, one struct, one test), with
  `CFIRE_CACHE_DIR` set to an empty folder: `cfire test --release --no-shard x_test.cf`
  5.7 s, then `(cached) PASS` 0.0 s, then with `--no-cache` 1.7 s and 1.9 s (compiled
  again), then with only `<cache>/test` removed 0.1 s (the binary restored).
- **Workaround:** none in Flint yet. To time a suite's run without paying its build, remove
  the test cache's entry instead of passing `--no-cache` (milestone 84 measures that way).
- **Ideal:** `--no-cache` skips only the test-result cache, as its help says, and a separate
  flag (`--no-binary-cache`) turns off the binary's.

### CF-222 · bug · `resolved ✓`: another package's names used bare pass `pub`, and count as unused
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] **fixed**: a bare private global is `PRIVATE-SYMBOL`. Flint had one left (`GATE_BAD_MAX` in `server_test.cf`), now `pub` and qualified.
- **Seen (milestone 86) [ran, `v0.13.1`, macOS]:** after `cfire fix --only
  cfire/PRIVATE-SYMBOL`, `cfire check` passed every package, yet 99 `UNUSED-SYMBOL`
  warnings named `domain` globals other packages use (`COPY_RELAY` in `application/files.cf`,
  `RDP_EVENT_RUNNING` in `adapters/rdp`), and 89 `UNUSED-IMPORT` warnings named imports
  those files need. Flint wrote another package's globals bare (1,573 references to 260
  globals) and many of its functions bare too (2,428 calls to 575 functions: `coded(…)`,
  `os_name()`): sema resolves a bare name of an imported package, and
  - a bare **global** skips the `pub` check (a private one compiles) and does not count as
    a use, of the global or of the import;
  - a bare **function** is checked for `pub` (`core.twice` is private), but its call does not
    count as a use of the import. `cfire fix --only cfire/UNUSED-IMPORT` then removed
    imports the build needed: `undeclared identifier 'os_name'`
    (`drivers/cli/update_apply.cf`), `'new_sodium'` (`drivers/vault-server/main.cf`).
  Interpolations (`"{FLINT_VERSION}"`) are the same. And a bare name of an imported
  package **wins over a local variable** of the same name: in `application/ui_state_test.cf`,
  `digits := "0123456789abcdef"` then `digits[a..b]` reads `domain.digits` (a function):
  `cannot slice value of non-sliceable type 'fn(str) -> i64?'`, and `UNUSED-VAR` calls the
  local unused.
- **Repro:** `tools/cfire-repros/cf-222/`: `core` has a private `LIMIT` and a `pub fn
  twice`; the test calls `twice(LIMIT)` bare. It passes, with `unused import './core'` and
  `unused private global 'LIMIT'` from `cfire check`.
- **Workaround:** every such name qualified (`domain.COPY_RELAY`, `process.os_name()`), by
  the review's `qualify-globals.py` and `qualify-functions.py`, then `pub` where the check
  then asked. Nothing is tagged: the qualified form is the right one.
- **Ideal:** a bare name of another package is an error (the guide: workspace imports are
  namespaced), or at least checked for `pub` and counted as a use of the declaration and
  of the import.

### CF-223 · bug · `resolved ✓`: an `import cpp` called a "duplicate unused import" that the package needs
- **At `v0.13.3` (milestone 87):** [ran, macOS] **fixed**: `perpkg` gives none of the five warnings.
- **Seen (milestone 86) [ran, `v0.13.1`, macOS]:** five warnings, `duplicate unused import
  'flint_db.hpp'` (`adapters/vault/sqlcipher.cf:10`), `'sqlite3.h'` (`adapters/vault/rekey.cf`),
  `'mutex'` and `'flint_ssh.hpp'` (`adapters/ssh/libssh.cf`), `'flint_sftp.hpp'`
  (`adapters/ssh/sftp.cf`). `sqlcipher.cf` is the only file that imports `flint_db.hpp`, and
  uses it (`cpp.flint_db::Db` fields). `cfire fix --only cfire/UNUSED-IMPORT` removes the
  five, and the build fails: `pkg_vault.hpp:149: use of undeclared identifier 'flint_db'`.
- **Repro:** in Flint at milestone 86, delete `import cpp "flint_db.hpp"` from
  `src/adapters/vault/sqlcipher.cf` and run `cfire build flint`. (A minimal one needs a
  header on a pkg-config include path, as Flint's are.)
- **Workaround:** the five imports stay, with their warnings.
- **Ideal:** an `import cpp` whose names a file uses (types included) is never unused;
  "duplicate" only when the same file imports the same header twice.

### CF-224 · bug · `resolved ✓`: `pub` is required on a `main` type, then called redundant
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] **fixed** (`cf-224/`, new): a `main` type builds without `pub`; `RdpTabSink` and `GuiStatsSink` lose theirs.
- **Seen (milestone 86) [ran, `v0.13.1`, macOS]:** `drivers/gui` (`package main`) passes its
  `RdpTabSink` and `GuiStatsSink` to generic use cases in `application`
  (`application/rdp.cf:274`, `application/stats.cf:89`). Without `pub`: `struct
  'main.RdpTabSink' is private to package 'main'; mark it 'pub' to export it`. With it:
  `'pub' on struct 'RdpTabSink' has no effect in package 'main' because 'main' cannot be
  imported (cfire/REDUNDANT-PUB)`.
- **Repro:** a `package main` type passed to a generic `fn run[S: Sink](mut s: S)` of an
  imported package.
- **Workaround:** the `pub` stays, with its warning.
- **Ideal:** a type instantiating another package's generic needs no `pub` (it is the
  caller's own), or `REDUNDANT-PUB` is not raised when it does.

### CF-225 · bug · `resolved ✓`: `cfire fix` renames a write-only variable's declaration, not its writes
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] **fixed** (`cf-225/`, new): `cfire fix` leaves a write-only variable alone.
- **Seen (milestone 86) [ran, `v0.13.1`, macOS]:** `application/tunnels_test.cf` had
  `mut why := ""` and `… or err { why = err.message() }`, the variable never read.
  `cfire fix --only cfire/UNUSED-VAR` made the declaration `mut _why := ""` and left the
  assignment `why = …`; sema accepted it and the backend failed:
  `tunnels_test.cf:419: error: internal compiler error: C++ backend rejected generated code
  for a pure .cf file that Sema accepted (cfire/INTERNAL-BACKEND-ERROR)`. Two faults: the
  fix renames one occurrence, and sema accepts an assignment to an undeclared `why`.
- **Repro:** `mut why := ""` then `f() or err { why = err.message() }` in a test, with
  `fn f() -> void!`; `cfire fix --only cfire/UNUSED-VAR .`, then `cfire test .`.
- **Workaround:** the write-only variable removed by hand (`f() or {}`).
- **Ideal:** the fix renames every occurrence (or removes a write-only variable with its
  writes), and an assignment to an undeclared name is a sema error.

### CF-226 · bug · `resolved ✓`: every suite's test runner is one unit, `__test_main`, and the prune keeps 8
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] **fixed** (`3fe8cc6`): `KEPT: 10 runners`. Its ROADMAP row's workaround is not needed.
- **Seen (milestone 86) [ran, `v0.13.1`, macOS]:** `scripts/check-times.sh` warm, right
  after a cold run with nothing changed: the small suites took 6-8 s (1.1 s on `v0.12.7`),
  `src/application` 117.7 s (2.8 s), `src/drivers/clicmd` 107.3 s (1.8 s). The workspace's
  `.cfire/obj` held 9 objects named `u___test_main_<hash>.o` for Flint's 20 suites. The
  sharded test build gives every suite's runner (the unit with all its tests) the same id
  (`.id = "__test_main"`, `src/codegen/declarations.hpp:1101`), and after a build with dirty
  units the prune keeps the 8 newest objects under `u_{id}_` (`src/buildsys.hpp`, CF-219's
  loop). So each suite that compiles anything deletes another suite's runner, the next run
  of that suite compiles it again (the biggest suites' runners are most of their cost), and
  with more than 8 suites a run is never warm. Object reuse across suites (CF-215) is what
  put every runner in one folder.
- **Repro:** `tools/cfire-repros/cf-226/`: ten suites importing one package, `cfire test
  --no-cache .` twice with nothing changed: `RECOMPILED: 9 of 10 runners compiled again`.
- **Workaround:** none yet (milestone 84, caches kept, is where Flint would keep the runners
  aside and put them back before each suite).
- **Ideal:** the runner's id names its suite (`__test_main_<entry>`), as every other unit is
  named by its file, or the prune keeps what any target's last link used.


### CF-227 · bug · `resolved ✓`: the precompiled header gets `CFIRE_APP_ICON_PATH` unquoted, the compile quoted, and a GUI build can fail on it
- **At `v0.14.1` (milestone 112, 2026-12-11):** [ran, macOS] **resolved**: `cf-227/` prints `USED: no unit retried without the PCH`. Flint had no workaround to remove.
- **At `v0.13.3` (milestone 87):** [ran, macOS, Docker, VM] open. `cf-227/` (new): `RETRIED: 1 unit(s) retried without the PCH`; `pch.hpp` still appends flags raw.
- **Seen (milestone 86) [ran, `v0.13.1`, Docker Linux, `flint-package-deb` image]:**
  `scripts/linux/selfupdate-test.sh` built its first test package (0.90.0, `.deb` and
  `.rpm`) and then failed building the second (0.90.1 `.deb`): `error building target
  'native' for executable 'Flint': ... error: definition of macro 'CFIRE_APP_ICON_PATH'
  differs between the precompiled header ('assets/app-icon/Flint.icns') and the command
  line ('"assets/app-icon/Flint.icns"')`. The two `scripts/package.sh linux` runs just before
  it passed. [read] cfire adds `-DCFIRE_APP_ICON_PATH="<path>"` to a GUI executable's flags
  (`src/buildsys.hpp:1732`); the compile command shell-quotes that flag
  (`build_compile_cflags_with`, `src/buildsys.hpp:2226`), so the macro is the string
  literal, but `ensure_composite_pch` appends every flag raw (`src/build/pch.hpp:697`), so
  the shell strips the quotes and the PCH holds the bare path. The same code is in
  `v0.12.7` (`pch.hpp:697`, `buildsys.hpp:1606`, `2092`): not a regression. Both compile
  paths retry without the PCH on a failure (`buildsys.hpp:2377`, `2535`), which usually
  hides it; why that build did not retry is not known.
- **The diagnosis pass [ran, the same test again with `CFIRE_VERBOSE=1`]:** all four test
  packages built and every check passed (0 failed on Ubuntu 24.04, Debian 13, Fedora 43),
  and the log holds 317 `note: precompiled header compilation failed for <unit>; retrying
  without PCH`: **every unit of every GUI build is compiled twice**, once with the PCH, which
  fails, and once without. So the bug costs every build of the app (the release's packages,
  `scripts/build-gui.sh`), and once in two runs it failed a build outright.
- **Repro:** `CFIRE_VERBOSE=1` on any GUI executable with an icon (`scripts/package.sh linux`
  passes it into the container since milestone 86): the `retrying without PCH` notes, one per
  unit.
- **Workaround:** none in Flint (the retry is cfire's own; a failed build is run again).
- **Ideal:** the PCH command quotes its flags as the compile command does (one helper for
  both), so the macro is the same string in both and the PCH is used for GUI units.

### CF-228 · bug · `partly resolved`: on Windows, a sharded unit includes `<shlobj.h>` after cfire's macro cleanup undefined `NEAR`
- **At `v0.15.5` (milestone 113):** [ran, Windows VM] the runtime's own `<shlobj.h>` is in
  `runtime/src/os.cpp` now, so the first repro passes and Flint's four binaries build with no
  shim. A package's native header that includes `<shlobj.h>` still fails: the preamble reads
  `<windows.h>`, undefines `NEAR`, and `commctrl.h:852` stops the unit. The `uievents` suite
  did not build for it (the GUI does, its unit reads the shell headers earlier). Workaround:
  `flint_clipboard.hpp` and `flint_dialog.hpp` define `NEAR` and `FAR` before the include.
  The repro's native header includes `<shlobj.h>` since.
- **At `v0.14.1` (milestone 112):** [ran, Windows VM] the repro passes; Flint still builds through the shim until a build without it has run the battery (ROADMAP §5).
- **Seen (milestone 87) [ran, `v0.13.3`, Windows VM, MSYS2 CLANG64]:** with CF-207's link
  fixed, `cfire.exe build flint` with no `--no-shard` compiles until `drivers/cli`'s
  `.cfire/gen/shards/main/unit_flint_5fkeychain__reflect.cpp`, then fails in
  `C:/msys64/clang64/include/commctrl.h:852` (`} TBBUTTON,NEAR *PTBBUTTON,*LPTBBUTTON;`):
  "expected ';' after top level declarator", then `typedef redefinition` and "unknown type
  name 'LPTBBUTTON'" in `shobjidl.h` (6 errors). The include chain: the unit's
  `pkg_flint_5fkeychain_reflect.hpp` → `pkg_flint_5fkeychain.hpp` (`preamble.hpp`,
  `pkg_domain.hpp`, `core/fs.hpp`, `core/os.hpp`, `<flint_keychain.hpp>`) → `core/os.hpp:70`
  `#include <shlobj.h>` → `commctrl.h`. [read] `runtime/detail/win32_clean_macros.hpp`
  (no `#pragma once`, emitted by `src/codegen/declarations.hpp:777` and `:828` into the
  preamble and after imports) undefines `near`, `far`, `NEAR`, `FAR`, `IN`, `OUT`, `small`,
  `min`, `max`, `Yield`, `ERROR`, `DELETE`. Once `<windows.h>` has been read earlier in the
  unit (its guard set) and the cleanup has run, `core/os.hpp`'s `<windows.h>` is a no-op and
  its `<shlobj.h>` meets `NEAR` undefined. Under `--no-shard` the one unit reads the headers
  in another order, and it builds.
- **Repro:** Flint at milestone 87 on the Windows VM: `windows/bin/env.sh`, then
  `"$FLINT_CFIRE/cfire.exe" build flint`. `tools/cfire-repros/cf-228/` (a package with a
  Windows header, `core:fs` and `core:os`, importing one with `core:sync` and
  `core:encoding/hex`) passes on the VM: it does not reproduce yet.
- **Workaround:** the `--no-shard` shim stays (`windows/bin/cfire-shim`, CF-207).
- **Ideal:** the runtime's own Windows includes come before any cleanup in every unit (or
  `core/os.hpp` includes `<shlobj.h>` under its own `NEAR`/`FAR` definitions), so a unit's
  header order cannot break an SDK header.

### CF-229 · bug · `confirmed`: an optional `fs.File` field does not compile
- **Seen (milestone 88) [ran, `v0.13.3`, macOS and the Windows VM]:** a struct with
  `file: fs.File?`, read with `if mut f := h.file { f.write_text(…) }` and cleared with
  `h.file = none`, passes Sema and fails in clang: "call to implicitly-deleted copy
  constructor of 'fs.File?'" (the binding copies the optional of a move-only handle) and
  "use of overloaded operator '=' is ambiguous (with operand types 'fs.File?' and 'const
  None_t')" (`cfire/INTERNAL-BACKEND-ERROR`).
- **Repro:** `tools/cfire-repros/cf-229/`.
- **Workaround:** a plain `fs.File` field, closed until opened (`is_open()`), in
  `adapters/process/local_fs.cf` (`LocalFs`). No tag: nothing native.
- **Ideal:** `if mut f := opt` binds a reference into the optional for a move-only `T`, and
  `= none` resets it, as for any other optional.

### CF-230 · bug · `confirmed`: `fs.remove` stops at a read-only file on Windows
- **At `v0.15.5` (milestone 113):** [ran, the Windows VM] **still open** there (`repro_test.cf:22`).
- **At `v0.14.1` (milestone 112):** [ran, macOS, Windows VM] **still open**: the repro passes on macOS, where it always did, and fails on the VM as at `v0.13.3` (`repro_test.cf:22`, the tree is still there). The native removal stays.
- **Seen (milestone 88) [ran, `v0.13.3`, the Windows VM]:** `fs.remove(dir)` of a tree
  holding a file made with `fs.create_new(path, 0o400)` (`FILE_ATTRIBUTE_READONLY`) fails;
  it passes on macOS and Linux. `std::filesystem::remove_all` does not clear the attribute
  before `DeleteFileW`.
- **Repro:** `tools/cfire-repros/cf-230/`.
- **Workaround:** the self-update keeps its native tree removal, which clears read-only
  first and never follows a link (`adapters/process/native/flint_update.hpp`,
  `upd_remove_tree`; tagged `CF-230` in `update.cf`): a package's files can be read-only
  there.
- **Ideal:** `fs.remove` clears `FILE_ATTRIBUTE_READONLY` on what it removes, as `rm -rf`
  removes a read-only file on POSIX.

### CF-231 · bug · `resolved ✓`: `fs.File.is_open()` does not compile beside a user method `is_open`
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed** (the repro gives its `fs.File` outright, or CF-259 hides it on Flat-C11). `LocalFs` keeps its own `open` (CF-262).
- **Seen (milestone 88) [ran, `v0.13.3`, macOS]:** `adapters/process/local_fs.cf` calls
  `self.file.is_open()` on an `fs.File` field. The `process` suite builds and passes; the
  CLI (`drivers/cli`, which also imports `adapters/vault`, where `CipherDb` has a method
  `is_open`) fails in clang in `local_fs.cf`'s code: "use of undeclared identifier
  'cfire_method_is_open'". A user method of that name makes every `.is_open()` call go
  through its dispatch helper, which the unit of a package that does not import the
  declaring one never sees.
- **Repro:** `tools/cfire-repros/cf-231/` (package `holder` calls `File.is_open()`, package
  `other` declares `Db.is_open`, the test imports both).
- **Workaround:** `LocalFs` keeps an `open` flag beside its file and never calls
  `is_open()`. No tag: nothing native.
- **Ideal:** a stdlib method call is never routed through a user method's dispatch helper,
  or the helper is declared wherever a call to that name is emitted.

### CF-232 · improvement · `confirmed`: an imported package's `[auto]` json round-trips run in every importer's suite
- **Seen (milestone 84) [ran, `v0.13.3`, macOS]:** `collect_auto_json_structs`
  (`src/codegen/test_runner.hpp`) synthesizes `[auto] json round-trip: <Struct>` for every
  json-tagged struct of the program being tested, its imports included, and there is no
  setting to limit it. Flint's 19 suites report 2029 tests of which 1194 are `[auto]`
  (`docs/check-times.md`, milestone 87): `domain`'s 47 structs run in every suite, the CLI's
  114 in `clicmd`. Run, they cost little (14-23 ms a suite on the Mac, ~0.3 s over the 19);
  what they cost is the counts (a suite of 6 own tests reports 53) and the runner unit's
  code (every struct's arbitrary generator in each suite's `__test_main`).
- **Repro:** `tools/cfire-repros/cf-232/` (`model` declares a json-tagged `Host`; `user`'s
  suite imports it and declares none: `REPEATED` while user's suite runs Host's round-trip).
- **Workaround:** none needed; the counts in `docs/check-times.md` keep *own* and `[auto]`
  apart.
- **Ideal:** a suite synthesizes the round-trips of its own package's structs only (an
  imported package's run in that package's suite), or a `build.cf` / `cfire test` setting
  (`--auto-json=own|all|off`) chooses.

### CF-233 · missing · `confirmed`: a server's `websocket.Conn` cannot wait for a frame with a deadline, be sent on from another thread, see a pong, or close after the handshake
- **Seen (mobile milestone 13) [ran, `v0.13.3`, macOS]:** the relay on `flint-vault-server`
  (the mobile branch's spec 3) holds one socket per end and must deliver at once what the
  other end sent, ping each end and drop one that stops answering. A session thread blocked
  in `recv_text` cannot deliver; with `set_timeout_ms`, a read that times out closes the
  socket (`recv_frame` takes the failed read for the peer's end and closes the descriptor),
  so the client's next frame is lost. `Conn` is move-only and unsynchronized, so a second
  thread cannot send on it. `recv_frame` answers a ping and drops a pong with no trace, so
  a server cannot tell an end that answers its pings from one that stopped. And `close`
  sends the close frame and closes the descriptor at once: when the end's last frame (a
  pong to the last ping) is unread or crosses the close, the kernel resets the connection
  and the end loses the close frame (the branch's scripted run: ping, pong, `unpaired`,
  `ConnectionResetError`).
- **Repro:** `tools/cfire-repros/cf-233/`: a server session reads with a 200 ms deadline;
  it times out (expected), `is_open()` is then false and the client's `hello`, sent after,
  is lost (`timed out,false,lost`; fixed: `timed out,true,hello`). The reset at the close
  is timing-bound and has no minimal repro; the branch's
  `scripts/mobile/relay-e2e.sh` printed it from the client's timeline.
- **Workaround:** `src/adapters/serverfs/relay_socket.cf` + `native/flint_relay_socket.hpp`
  on the mobile branch: `relay_wait_frame` `poll`s the `Conn`'s descriptor with a deadline,
  answers a ping and takes a pong itself (control frames only, read whole), and leaves
  every data or close frame to `recv_text`; `relay_close` sends the close frame, shuts the
  writing side and reads what the end still sends for up to a second before `close`
  (RFC 6455 §7.1.1). Plain sockets only (the server sits behind a TLS proxy). Tagged
  `// CFIRE-UPSTREAM: CF-233`.
- **Ideal:** `ws.poll(timeout_ms) -> bool` (readable, as `TcpConn.poll`), a read deadline
  that returns an error and keeps the socket open, a pong counter or `last_pong_ms()`, a
  `send_text` safe beside a thread in `recv_text` (or a `split()` into a reader and a
  writer), and `close` waiting for the peer's close frame up to a deadline.

### CF-234 · bug · `confirmed`: a struct holding a `net.TcpConn` passes Sema, then the backend rejects it
- **Seen (mobile milestone 13) [ran, `v0.13.3`, macOS]:** a test helper of the relay kept
  a client's socket and what it had read past the last frame in one struct
  (`type WsEnd struct { conn: net.TcpConn, buf: str }`). `cfire check` passes; the build
  fails with `internal compiler error: C++ backend rejected generated code for a pure .cf
  file that Sema accepted (cfire/INTERNAL-BACKEND-ERROR)`: the struct's generated
  default constructor needs one of `TcpConn`'s, which has none, and its defaulted
  `operator<=>` is deleted.
- **Repro:** `tools/cfire-repros/cf-234/` (a `check.sh`: `main.cf`'s struct and a
  function returning one; `BUILT` when it builds).
- **Workaround:** the socket and its buffer passed apart (`fn next_frame(mut c:
  net.TcpConn, mut buf: []byte)`), in `src/drivers/vault-server/relay_ws_test.cf` on the
  mobile branch. No tag: nothing native.
- **Ideal:** a struct may hold a handle (it is then move-only, with no default), or Sema
  refuses it with a diagnostic that says so.

### CF-235 · bug · `confirmed`: an interpolation inside a string whose other braces are not escaped stays text, or the backend rejects it
- **Seen (mobile milestone 14) [ran, `v0.13.3`, macOS]:** tests of the relay's frames
  wrote JSON with an id interpolated into it: `"{\"device\":\"{ID}\"}"`. `cfire check`
  passes. Passed to a function (`assert_eq(x, "…")`, `show("…")`), the string keeps
  `{ID}` as text, silently: the test failed on a right side that read
  `{"device":"{ID}"}`. Passed to `println`, the build fails with `internal compiler
  error: C++ backend rejected generated code for a pure .cf file that Sema accepted
  (cfire/INTERNAL-BACKEND-ERROR)`. With the JSON's own braces escaped (`\{ \}`) the same
  string interpolates. Related to CF-034 (a `{` in a literal read as an interpolation),
  this is the other way round: an interpolation not made.
- **Repro:** `tools/cfire-repros/cf-235/` (a `check.sh`: `main.cf` passes
  `"{\"k\":\"{X}\"}"` to a function; `BUILT` when it reads `{"k":"abc"}`, `LITERAL`
  while the interpolation stays text).
- **Workaround:** escape every brace of the JSON, `"\{\"k\":\"{X}\"\}"`, as the
  project's rule for interpolated strings says (`.claude/rules/cfire.md`). No tag:
  nothing native.
- **Ideal:** one reading of `{…}` in every position, or a Sema error when a string's
  braces cannot all be an interpolation or an escape; never a literal that differs by
  where the string is passed.

### CF-236 · bug · `resolved ✓`: a slice compared with a slice literal passes Sema and fails in the C++ backend
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed**.
- **Seen (mobile milestone 15) [ran, `v0.13.3`, macOS]:** a test of the pairing file
  compared what it read back with a literal, `assert(try d.pair_file_read(id) == [byte(9), 8])`.
  `cfire check` passes; `cfire test` fails with `no matching function for call to
  'assert_binop_at'`. Outside `assert` the same comparison, `ok := bytes_of() == [byte(9), 8]`,
  fails as `internal compiler error: C++ backend rejected generated code for a pure .cf file
  that Sema accepted (cfire/INTERNAL-BACKEND-ERROR)`. With the literal in a typed variable
  first (`want: []byte = [byte(9), 8]`, then `bytes_of() == want`) it builds and holds.
- **Repro:** `tools/cfire-repros/cf-236/` (a `check.sh`: `main.cf` compares a function's
  `[]byte` with `[byte(9), 8]`; `BUILT` when it builds and holds, open while the backend
  rejects it).
- **Workaround:** the literal in a typed variable, or the elements compared one by one.
  No tag: nothing native.
- **Ideal:** the literal typed from the other side of `==` as an assignment types it, or a
  Sema error naming the comparison; never a pure `.cf` file the backend refuses.

### CF-237 · improvement · `resolved ✓`: a new declaration in a package compiles every unit of every importer again
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed**: the second run compiles neither unit.
- **Seen (2026-11-30, the checks' review) [read, then ran, `v0.13.3`, macOS]:** a package
  lowers to one header, `pkg_<name>.hpp`, that every unit of the package and of each
  importer includes (directly, or through the suite's `decls.hpp`). It holds every type,
  constant and declaration, and the bodies of generics with their source lines
  (`cfire::index_at(…, "…/merge.cf", 226)`). Each unit's object is keyed on the headers
  it includes. So a `pub` constant or function added to any file of `domain`, or a line
  moved in a file that holds a generic, compiles every unit of every suite and binary
  again, whether or not that unit names it. Flint's `pkg_domain.hpp` is 308 KB; milestone
  82 added `install_place` and `UPDATE_HOW_MOVE` to `domain/update.cf` and every unit
  compiled again; `.cfire/obj` held 11 objects of `domain/bytes.cf` (which never changed)
  after one day's work. On an idle Mac that is the cold time: `scripts/test.sh` ~61 s,
  `cfire build` ~190 s (`docs/check-times.md`).
- **Repro:** `tools/cfire-repros/cf-237/` (`check.sh`: `core` has `core.cf` and
  `extra.cf`; `a`'s suite calls `core.add`; a second run with one more `pub` constant in
  `extra.cf` prints `RECOMPILED: 2 unit(s)`: `a`'s unit and `core.cf`, neither naming it;
  `KEPT` when fixed).
- **Workaround:** none in Flint; `checks-for-diff.sh` runs only the suites the change
  reaches, but they compile in full.
- **Ideal:** a unit keyed on the declarations it uses (a per-unit dependency list), or a
  header per source file so an importer includes what it names; and source lines out of
  a generic's header body (a table the unit links), so moving a line recompiles only its
  own unit.

### CF-238 · bug · `confirmed`: an importer's private name changes the imported package's header, so the package compiles once per importer that collides
- **Seen (2026-11-30, the checks' review) [read, then ran, `v0.13.3`, macOS]:** when the
  importing package has a private function named like one of the imported package's
  private ones, cfire renames the imported one in that importer's copy of the header
  (`[[nodiscard]] auto cfire_pkg_domain__host_alias_of(…)` against `host_alias_of(…)`).
  The header differs, so every unit of the imported package compiles again for that
  importer, and CF-215's reuse is lost there. Flint has three such names:
  `application/hosts.cf`'s `host_alias_of` and `group_within` (like `domain/merge.cf`'s
  and `domain/access.cf`'s) and `application/vaultserver`'s `is_lower_hex`. That makes
  three variants of `pkg_domain.hpp` among the 21 suites and binaries, so `domain`
  compiles three times per change, and a binary (which imports `application`) reuses
  none of the adapter suites' `domain` objects.
- **Repro:** `tools/cfire-repros/cf-238/` (`check.sh`: `a` and `b` import `core`; `b`
  declares its own `fn helper` like `core`'s private `helper`: `COPIES: core compiled 2
  times`; `ONCE` when fixed; CF-215's repro, the same without the shared name, says
  `SHARED`).
- **Workaround:** rename Flint's three helpers (ROADMAP §5, with the next milestone that
  touches `domain`). No tag: nothing native.
- **Ideal:** the imported package's symbols renamed the same way in every importer (for
  example always qualified), so its header does not depend on who includes it.

### CF-239 · missing · `confirmed`: `ext:webui` cannot read, move or hear its window's frame, nor say whether it is maximized
- **Seen (milestone 76, 2026-12-01) [read, `v0.13.3`]:** `webui.App` has `set_size`
  (content size before or after `run()`), `maximize()` (a toggle of a flag), `center()` and
  `set_min_size`, but no way to read the window's frame or move it, no "is maximized", no
  event when the window moves or resizes, and no screens (CF-126). The window is made inside
  `run()`, so nothing can place it before it shows. Flint opens the window at a size from the
  screen and reopens it where it was (spec v19, milestone 76), so it needs all of that.
- **Repro:** read `runtime/core/webui/macos_ios.hpp` (`initWithContentRect:` then
  `[window center]` in `run()`), `linux_gtk.hpp` (`GTK_WIN_POS_CENTER`) and
  `windows_webview2.hpp` (`CW_USEDEFAULT`): the only placement is centred at `make`'s size.
- **Workaround:** `src/adapters/uievents/native/flint_window_frame.hpp` (`window_frame.cf`,
  tagged `CF-239`): the screens' work areas per system (`visibleFrame`, `rcWork`,
  `gdk_monitor_get_workarea`) in one top-left coordinate space; the screen under the
  pointer; the window placed once its loop runs (`dispatch_async`, a thread timer,
  `g_idle_add`), then zoomed or maximized; a snapshot kept on every move, resize and state
  change (`NSWindowDidMove`/`DidResize`, `EVENT_OBJECT_LOCATIONCHANGE`, `configure-event`),
  read after `run()` returns.
- **Ideal:** `App.frame() -> Rect`, `App.set_frame(Rect)` (before `run()` too),
  `App.is_maximized()`, `App.set_maximized(on)` explicit rather than a toggle, an
  `"window:frame"` event on move and resize, and CF-126's `webui.screens()` with each work
  area.

### CF-240 · bug · `confirmed`: an interface's own package type, unqualified, does not match the same type qualified in an implementer
- **Seen (mobile milestone 16) [ran, `v0.13.3`, macOS]:** a port in `ports/` declared
  `pub type PhoneOfferReply struct {…}` beside `pub type PhoneRelayApi interface {
  phone_offer(…) -> PhoneOfferReply! }`. A test fake in `application/` implemented it
  returning `ports.PhoneOfferReply!`, and a generic use case took `[A: ports.PhoneRelayApi]`.
  `cfire check` and `cfire test` refuse it: `type 'PhoneFakeApi' does not satisfy
  interface 'ports.PhoneRelayApi' …: 'phone_offer' returns 'ports::PhoneOfferReply!',
  interface expects 'PhoneOfferReply!' (cfire/UNSATISFIED-CONSTRAINT)`. The two names are
  the same type; the constraint check compares the interface's unqualified spelling with
  the implementer's qualified one.
- **Repro:** `tools/cfire-repros/cf-240/` (`check.sh`: `ports/p.cf` declares `Reply` and
  `Api { call() -> Reply! }`; `app/a_test.cf` implements `call() -> ports.Reply!` and
  passes it to `use_api[A: ports.Api]`: `PASS` when fixed, the `UNSATISFIED-CONSTRAINT`
  line while open).
- **Workaround:** the replies live in `domain` (`domain.PhoneOfferReply`,
  `domain.PhoneDeviceReply`), as every other port's types already do. No tag: nothing native.
- **Ideal:** the constraint check resolves both spellings to the declaring package's
  type before comparing.

### CF-241 · missing · `confirmed`: `ext:webui`'s open dialog selects one file only
- **Seen (2026-12-02, planning spec v20's milestone 96) [read, `v0.13.3`]:** `App.open_file_dialog(title) -> std::string` (`runtime/core/webui.hpp:607`) returns one path on every system (`NSOpenPanel`, `win32_open_file_dialog` in `windows_webview2.hpp:112`, GTK), with no option for several, so Flint's Upload button cannot pick several files though a drop can.
- **Repro:** read `runtime/core/webui.hpp:607` and `runtime/core/webui/windows_webview2.hpp:112` at `v0.13.3`: no `allowsMultipleSelection`, no `OFN_ALLOWMULTISELECT` / `FOS_ALLOWMULTISELECT`, a `std::string` result.
- **Workaround (milestone 96, in place):** `flint_dialog::choose_many` in `src/adapters/uievents/native/flint_dialog.hpp`, tagged `CF-241`: an `NSOpenPanel` with `allowsMultipleSelection` on macOS, CF-077's GTK chooser with `set_select_multiple` on Linux, an `IFileOpenDialog` with `FOS_ALLOWMULTISELECT` on Windows (no 32K path buffer, unlike `GetOpenFileNameW`; `-luuid` in `flint-native-gui.pc`), behind the `FileDialogs` port (`uievents.OsFileDialogs`). The paths cross to cfire one per line, so a name holding a newline is left out. The one-file dialogs (a vault, a key) stay webui's.
- **Ideal:** `open_files_dialog(title) -> []str` (empty when cancelled), and an error for "no dialog on this platform" (CF-077's ideal).


### CF-242 · missing · `confirmed`: no ECDSA P-256 verification in `core:crypto`
- **Seen (2026-12-02, mobile milestone 17 on the `mobile` branch, DM-033) [`v0.13.3`]:** the desktop checks a phone's approval signature, ECDSA P-256 with SHA-256 over the approval's bytes (the Secure Enclave signs only P-256), and `cfire_stdlib_lookup` finds no ECDSA, P-256 or `secp256r1` in the stdlib; `core:crypto` covers what libsodium does (Ed25519, X25519, BLAKE2b, AEADs), none of which is P-256.
- **Repro:** `cfire mcp`'s `cfire_stdlib_lookup` for `ecdsa`, `p256`, `secp256r1` at `v0.13.3`: no match.
- **Workaround (mobile milestone 17):** an OpenSSL shim, `src/adapters/p256/native/flint_p256.hpp` (EVP: the X9.63 public key through `EVP_PKEY_fromdata`, `EVP_PKEY_public_check`, `EVP_DigestVerify`), linked through its own pkg-config file (`flint-p256`, `Requires: libcrypto`) by the desktop app only; the raw `r ‖ s` to DER with a low `s` stays in pure cfire. Tagged `CF-242`. On iOS the app verifies with Security.framework (the branch's CFI-006).
- **Ideal:** `crypto.p256_verify(public_key: []byte, message: []byte, sig: []byte) -> bool` (SHA-256, raw `r ‖ s` or DER), with an option to refuse a high `s`.

### CF-243 · bug · `confirmed`: a closure local of one package is taken for a function of the program's `package main` with the same name
- **Seen (2026-12-02, mobile milestone 17 on the `mobile` branch, DM-033) [`v0.13.3`]:** in `application/mobile_desk.cf`, `refuse := |code: str| -> DeskAnswerOut { … }` and then `return refuse(…)`: the package's own suite builds and passes, but the desktop's GUI, whose `package main` has `fn refuse(why: str) -> GateOutcome` (`src/drivers/gui/serve.cf`), fails with `return value of function 'desk_answer' expects 'application.DeskAnswerOut', got 'GateOutcome' (cfire/TYPE-MISMATCH)`: the call to the local closure resolves to `main`'s function.
- **Repro:** `tools/cfire-repros/cf-243/check.sh` (package `lib` with a closure local `refuse`, `app/main.cf` with `fn refuse(why: str)`): `argument 1 of 'refuse' expects 'str', got 'i64' (cfire/TYPE-MISMATCH)` at `v0.13.3`; fixed when it prints `no 42`.
- **Workaround (mobile milestone 17):** a named private function (`desk_refusal`) in place of the closure.
- **Ideal:** a local binding shadows every top-level name, and a package's names never see another package's `main`.

### CF-244 · bug · `confirmed`: on Windows a webui window's page has no keyboard focus when the app opens, until it is clicked
- **Seen (milestone 90, 2026-12-04) [ran, `v0.13.3`]:** the owner, in the Windows VM's desktop through noVNC, opened Flint 0.43.0 from the Start menu and from the tray: the lock screen's password field looks focused, and no key reaches it until it is clicked. The Mac's Flint takes keys at once. On the same Flint, Alt+Tab away and back with no click (CF-186) works.
- **Cause (read, `runtime/core/webui/windows_webview2.hpp` at `v0.13.3`):** CF-186's fix calls `MoveFocus` on `WM_SETFOCUS` only once the controller exists (`ctx.on_set_focus = [&wv2]() { if (wv2) wv2->focus(); }`, line ~1582). The window takes its thread's keyboard focus when it is created, before WebView2's controller does, and nothing moves it into WebView2 once the controller is ready; a later `SetForegroundWindow` sends no new `WM_SETFOCUS` to a window that already has the focus. Tried from a test helper, none gave the page the focus: activating it 3 or 10 s after it shows, the taskbar to the front and back, minimizing and restoring it (`diag:` lines of `document.hasFocus()` every 500 ms, false for 15 s each time).
- **Repro:** `windows/probes/webui_focus/` built with `cfire build -o focus.exe main.cf`, then `python3 -I drive.py <focus.exe> <shot.png> --start` in the desktop session: no click, 3 keys after 3 s. The screenshot reads `keys: 0`, `page focus: false`; fixed when it reads `keys: 3`. Or by hand: open the probe and type at once.
- **Workaround in Flint:** none in the app (the controller is out of an app's reach, as for CF-186, D-137); a person clicks once. The VM's gui-e2e keeps `windows/front.py`'s click on the title bar.
- **Ideal:** once the controller is created, if the host window has the focus (`GetFocus() == hwnd`), call `MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)`, as `WM_SETFOCUS` does.

### CF-245 · bug · `confirmed`: suites built at once in one workspace delete each other's shard objects before they link
- **Seen (milestone 100, 2026-12-07) [ran, `v0.13.3`, macOS]:** in `scripts/test.sh`'s pool (7 suites at once, `--release`, a cache cold after a refactor) `src/application` and `src/application/vaultserver` failed with `cfire/INTERNAL-BACKEND-ERROR` and no location; alone they passed. Reproduced on the third cold run of the same 7 suites (`--no-bin-cache --verbose`, `.cfire/obj` and every `.cfire/gen` deleted first): 4 suites' first link failed (`application`, `vaultserver`, `domain`, `clicmd`), and 2 failed their retry too (`application` with the same `INTERNAL-BACKEND-ERROR`, `clicmd`, which has C++ interop, with the raw output). The raw output under `--verbose` is the linker's: `clang++: error: no such file or directory: '<repo>/.cfire/obj/u_domain__workspace_603dd7e995e85382.o'`, 20 such lines. A watcher counting the `.o` files in `.cfire/obj` every 2 s saw them drop right after each link that succeeded (334 → 267, 416 → 300, 360 → 314, 479 → 420). Runs 1 and 2 passed; run 1 still shows `link failed after PCH compilation; recompiling shards without PCH` in 4 suites.
- **Cause (read, `src/buildsys.hpp` at `v0.13.3`):** every sharded build of a workspace writes its objects to one folder (`resolve_shared_obj_dir`: `<the folder with build.cf or .git>/.cfire/obj`). After a link that succeeds with units recompiled, `prune_unpinned_shard_objects` (line ~1573) deletes the oldest `.o` files no manifest in `.cfire/obj/.manifests` names, once there are more than 128 or 512 MB of them, sparing only those younger than 60 s. A build writes its manifest only after its own link (line ~2672). So the objects of a build still compiling, older than 60 s, are fair game for any other build that links first; with a cold cache and several suites of 50–150 units at once, that is most of them. Its link then fails, the failure is taken for a PCH problem (`note: link failed after PCH compilation`), every shard is recompiled without the PCH and linked again, and a third build's prune in that window fails the retry too. The linker's `no such file or directory` carries no `.cf` location, so it is reported as a pure-`.cf` `cfire/INTERNAL-BACKEND-ERROR` (or, beside C++ interop, as raw clang output), and without `--verbose` nothing says which file was missing.
- **Repro:** at Flint `99504536`, delete `.cfire/obj` and every `src/**/.cfire/gen`, then start at once (each its own process) `cfire test --release --no-bin-cache --verbose` on `src/adapters/ipc`, `src/adapters/process`, `src/adapters/vault`, `src/application/access_test.cf`, `src/application/vaultserver`, `src/domain` and `src/drivers/clicmd` (under `scripts/test.sh`'s `FLINT_TEST_CMD`, for its test servers). It reproduced on 1 run of 3 on an 11-core Mac (load ~200); a `CFIRE_CXX` wrapper that lists the response file's missing objects before each link shows it on the run that fails. Fixed when no link reports a missing object.
- **Workaround in Flint (milestone 100):** while its suites run, `scripts/test.sh` keeps a manifest of its own, `.cfire/obj/.manifests/m_flint_test_sh_pin.txt`, naming every object in `.cfire/obj`, rewritten every 2 s and removed at the end (`# CFIRE-UPSTREAM: CF-245`), so the prune finds nothing to delete while they run; the next build prunes as before. Goes when cfire pins a build's objects before it compiles.
- **Ideal:** a build's objects are pinned before it compiles, not after it links (write the manifest, or a pending one, with the planned `unit_obj_paths` first, and drop it if the build fails), or the prune skips objects a live build of the workspace may still need (a lock per build, or a grace measured from the oldest build still running rather than 60 s). Apart from that: a link that fails on a missing input is not a PCH failure, and its message should name the missing file without `--verbose` rather than an internal compiler error.

### CF-246 · bug · `confirmed`: on Windows `core:fs` reads a UTF-8 path through the ANSI code page, so a name outside ASCII is written garbled
- **Seen (v21 close, 2026-12-08) [ran, `v0.13.3`, Windows 11, MSYS2 CLANG64]:** the RDP suite on the Windows VM failed its two tests with names outside ASCII (`rdp_files_test.cf` with `Docs\año ✓.md`, `rdp_save_test.cf` with `Report ✓.txt`), 143 of 145. In the first `fs.write_text` made the file and Flint's shim (`winpr_fopen`, UTF-8 to UTF-16) did not find it; in the second the shim wrote the file and `fs.read_text` could not open it.
- **Cause (read, `runtime/core/fs.hpp` at `v0.13.3`; ran):** every `fs.*` function takes a `std::filesystem::path`, and the generated code builds it from the UTF-8 `std::string` of a `str`. On Windows `path(std::string)` converts through the process's ANSI code page (1252 on an en-US Windows), so each UTF-8 byte becomes a character of its own. cfire agrees with itself (`exists`, `read_text`, `list_dir` all see the file and `list_dir` gives the name back as written), but the name on disk is `aÃ±o âœ“.md` (UTF-16 `0061 00c3 00b1 006f 0020 00e2 0153 201c …`), which is what Explorer, any other program and a remote desktop see, and a path that came from Windows itself (a folder under `C:\Users\José`) is not found. CF-010.a and CF-010.l name the same UTF-8/UTF-16 boundary for `c_str` and the console.
- **Repro:** on Windows, a `package main` whose `main` does `dir := fs.mkdtemp("u8-") or { return }` then `fs.write_text("{dir}/año ✓.md", "x") or { return }`, and list `dir` with PowerShell (`Get-ChildItem … | % { ($_.Name.ToCharArray() | % { '{0:x4}' -f [int]$_ }) -join ' ' }`): the name is `0061 00c3 00b1 …`, not `0061 00f1 006f 0020 2713 …`. Fixed when the name reads as written.
- **Workaround in Flint (v21 close, D-202):** every executable and test binary links an application manifest whose `activeCodePage` is `UTF-8` (`windows/manifest/`, compiled by `windows/bin/env.sh`, linked through the `flint-utf8` pkg-config file; `# CFIRE-UPSTREAM: CF-246`), so the ANSI code page is 65001 and the conversion is UTF-8's. Checked with a C++ program that builds the path as cfire does: code page 1252 and the garbled name without it, 65001 and the right name with it. A manifest beside the `.exe` (`u8.exe.manifest`) changes nothing: it must be linked in. `windows/package.sh` refuses an `.exe` without it. Goes when cfire builds its paths from UTF-8 on Windows.
- **Ideal:** the generated code (or `resolve_path`) builds every `std::filesystem::path` from a `str` as UTF-8 (`std::filesystem::path(std::u8string_view(…))`), and every path the runtime hands back is `u8string()`, never `string()`; or `cfire build` links a UTF-8 `activeCodePage` manifest into every Windows executable and test binary by default, which also fixes the `A` APIs of CF-010.d and CF-010.l.

### CF-247 · bug · `confirmed`: a slice literal of a `mut` struct local, with no declared type, passes Sema and fails in the C++ backend
- **Seen (milestone 107, 2026-12-10) [ran, `v0.13.3`, macOS]:** two domain tests that started a list as `mut list := [s]` from a `mut s := ActivityEntry{ … }` (changed after) failed the suite with `cfire/INTERNAL-BACKEND-ERROR`; `--verbose` shows clang's `no matching function for call to 'own_copy'`.
- **Repro:** a `_test.cf` with `type E struct { id: i64, name: str }` and a test doing `mut s := E{ id: 1, name: "a" }`, `s.id = 2`, `mut list := [s]`, `list.push(E{ id: 3, name: "b" })`: the backend rejects line `mut list := [s]`. With `s := E{ … }` (not `mut`) the same. Fixed when it compiles and the list holds a copy.
- **Workaround in Flint:** a declared type, `mut list: []E = [s]`, compiles and passes; no shim, the tests write it so.
- **Ideal:** the untyped slice literal deduces `[]E` from its element and copies it as the typed one does (CF-091 and CF-236 are the same family: a slice literal Sema accepts and the backend does not).

### CF-248 · bug · `confirmed`: an empty `collections.Map` literal `{}` passes Sema and fails the HIR verifier
- **Seen (milestone 112, 2026-12-11) [ran, `v0.14.1`, macOS]:** the move from `map[K]V` (retired in `v0.14`) to `collections.Map[K, V]` kept Flint's `= {}`: every such declaration, and a struct literal giving a map field `{}`, stops the build with `cfire/IR-VERIFIER-ERROR`: "HIR invariant violation: pure .cf HIR IrStructLit expression has TypeKind::Unknown". `cfire check` reports it too; nothing before codegen does.
- **Repro:** `tools/cfire-repros/cf-248/`: `mut m: collections.Map[str, i64] = {}` in a test. Fixed when it compiles and `m.length()` is 0.
- **Workaround in Flint:** `make(collections.Map[K, V])` (`tools`' map rewrite wrote it for the 30 declarations and four struct literals: `domain/merge.cf`, `domain/strength.cf`, `domain/rdp_type.cf`, `application/clilink_test.cf`); no shim.
- **Ideal:** `{}` with a declared map type is the empty map, as `[]` is the empty slice; failing that, a Sema error naming `make`.

### CF-249 · bug · `resolved ✓`: another package's global can no longer be indexed, copied or combined with another (CF-196's workaround fails)
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed**: `paste_home_dirs()` and `rdp_test.cf`'s local are gone.
- **Seen (milestone 112, 2026-12-11) [ran, `v0.14.1`, macOS]:** with `pub X: i64 = 1`, `pub Y: i64 = 2` and `pub L: []str = [...]` in package `dom`: `both: i64 = dom.X | dom.Y`, `l: []str = dom.L` (CF-196's own workaround) and `s: str = dom.L[1]` all fail the HIR verifier (`IrBinary`, `IrOwnCopy`, `IrIndex` "has TypeKind::Unknown"); untyped, `x := dom.L[0]` is `cfire/UNKNOWN-TYPE`. `a: i64 = dom.X`, `a | dom.Y`, `3 > dom.X`, `dom.L.length()` and `for s in dom.L` work.
- **Repro:** `tools/cfire-repros/cf-249/` (two packages). Fixed when the three lines compile and give `3`, `b` and 2.
- **Workaround in Flint:** an accessor in the owning package (`domain.paste_home_dirs()`, `domain.rdp_lock_flags_valid()`), or one side in a typed local (`application/rdp_test.cf`); tagged `CF-249`.
- **Ideal:** a global's type is resolved the same from any package (CF-196's ideal).

### CF-250 · bug · `confirmed`: a negation inside an interpolation produces C++ that does not compile
- **Seen (milestone 112, 2026-12-11) [ran, `v0.14.1`, macOS]:** `"cannot start {exe} (error {-pid})"` (`pid: i64`) passes Sema; clang stops on "call to consteval function `std::basic_format_string<…>` is not a constant expression". It built on `v0.13.3`.
- **Repro:** `tools/cfire-repros/cf-250/`: `n: i64 = 5` and `s := "{-n}"`. Fixed when it compiles and `s` is `-5`.
- **Workaround in Flint:** a local (`code := -pid`) in `adapters/process/update.cf`; tagged `CF-250`.
- **Ideal:** any expression the interpolation accepts formats.

### CF-251 · bug · `confirmed`: Sema refuses methods the runtime has (`App.is_window_hidden`, `Response.header`, `Response.to_http_wire`, `Router.all`)
- **Seen (milestone 112, 2026-12-11) [ran, `v0.14.1`, macOS]:** `v0.14` checks every stdlib method against its catalog (`src/docgen/stdlib_catalog_entries.hpp`); four Flint uses are not in it, though `runtime/core/webui.hpp` and `runtime/core/net/http.hpp` still define them: "unknown webui.App method 'is_window_hidden'", "unknown http.Response method 'header'" and "'to_http_wire'", "unknown http.Router method 'all'; use '.use()' instead". Reading a header through the field instead, `r.headers.get(k)` or `r.headers[k]`, passes Sema and fails in the C++ backend (`cfire/INTERNAL-BACKEND-ERROR`).
- **Repro:** `tools/cfire-repros/cf-251/`: a test calling `r.header("etag")` on a `Response` with that header set. Fixed when it compiles and reads it.
- **Workaround in Flint:** `uievents.window_hidden(app)`, a `cpp` block calling the runtime's method (`adapters/uievents/window_hidden.cf`); the vault server's catch-all route is its `use()` middleware, which answers every request but the relay's upgrade (`drivers/vault-server/listen.cf`); the server's test reads a header by looping over `headers` (`listen_test.cf`'s `header_of`) and checks the status instead of the wire. Tagged `CF-251`.
- **Ideal:** the catalog lists every public method the runtime defines, or Sema reads them from the headers.

### CF-252 · bug · `confirmed`: a `cpp.ns::f(...)` call inside a `.cf` function or method named `f` is bound to the `.cf` one
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** lifting `sodium.cf`'s blocks into `flint_sodium.hpp`, `fn (self: Sodium) seal(...)` calling `cpp.flint_sodium::seal(sealed, plaintext, aad, key)` fails with "call to 'seal' expects at most 3 argument(s), got 4" (`cfire/ARITY-MISMATCH`), and `fn wipe(mut buf)` calling `cpp.flint_sodium::wipe(buf)` with `cfire/MUT-CALLSITE`: the qualified name resolves to the enclosing `.cf` function. It is not only the enclosing one: `cpp.flint_files::is_cancelled(id)` in `ssh/shared.cf` was bound to a zero-argument `is_cancelled` that no Flint package declares ("expects at most 0 argument(s), got 1"), so a name of cfire's own reaches it too; `last_error` and `readable` did the same.
- **Repro:** `tools/cfire-repros/cf-252/`: a method `add` calling `cpp.ns::add(a, self.k)`. Fixed when it compiles and gives 7.
- **Workaround in Flint:** each header's functions are named apart from any `.cf` one (`flint_sodium::aead_seal` for `seal`, `flint_files_ops::cancelled_now` for `is_cancelled`); tagged `CF-252` where a wrapper exists only for the name.
- **Ideal:** a `cpp.`-qualified name is looked up in C++ only.

### CF-253 · bug · `confirmed`: a `str` parameter passed to a C++ function template's `std::string_view` parameter does not compile
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** `serverfs/relay_socket.cf` calling the template `flint_relay_socket::close_lingering(Conn&, int, std::string_view, int)` with its own `reason: str` parameter: clang says "no matching function for call to 'close_lingering'". The argument goes through `cfire::c_arg`, which makes a view into a `CStrViewHolder`; reaching `std::string_view` from it takes two user conversions. A non-template function with the same parameter compiles (cfire knows its signature), and so does an owned local (`std::string` gives a `const char*`).
- **Repro:** `tools/cfire-repros/cf-253/`: `fn through(s: str)` calling the template `ns::len_plus(i64(1), s)`. Fixed when it compiles and gives 4.
- **Workaround in Flint:** an owned copy before the call (`why: str = reason`), tagged `CF-253`.
- **Ideal:** a `str` argument to a C++ template is passed as `std::string_view` (or the holder converts to it).

### CF-254 · bug · `confirmed`: a closure in a generic function that captures a value of the type parameter fails the MIR verifier
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2` and `v0.15.1`, macOS]:** `flint-vault-server`'s handlers, `fn handle_request[C: ports.Crypto](crypto: C, …)` and three more, pass `crypto` into a `Mutex.with_lock` closure; the build stops with `cfire/IR-VERIFIER-ERROR`: "MIR invariant violation (3B): unresolved TypeParam in local 'crypto' of concrete MIR function 'handle_request$closure_0'". It built on `v0.14.1`. Any closure does it, not only `with_lock`'s.
- **Repro:** `tools/cfire-repros/cf-254/`: `fn run[C: Adder](c: C)` with `f := |v: i64| -> i64 { return c.add(v) }`. Fixed when it compiles and gives 7.
- **Workaround in Flint:** the vault server's six handlers take the concrete `flint_crypto.Sodium`, the only type its `main` and tests pass (`drivers/vault-server/listen.cf`, `relay_ws.cf`); tagged `CF-254`. Goes back to `[C: ports.Crypto]` when fixed.
- **Ideal:** a closure's captures are substituted with the instantiation's types, as before `v0.15`.

### CF-255 · bug · `confirmed`: a `mut str` passed to a C++ `std::string&` does not compile
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** with the inline blocks gone, every native call that writes a text back through a `std::string&` (an error message, a line read, a frame) fails: `rc = cpp.flint_proc::read_secret_tty(prompt, mut line)` gives clang's "non-const lvalue reference to type 'basic_string<...>' cannot bind to a temporary". A `mut` scalar binds (`int64_t&`), and so does a `mut []byte` to a `std::vector<uint8_t>&`; a `str` goes through a converted temporary. 26 of Flint's native functions write a string this way.
- **Repro:** `tools/cfire-repros/cf-255/`: `mut s := ""` and `cpp.ns::fill(mut s)` with `inline int fill(std::string& out)`. Fixed when it compiles and `s` is `filled`.
- **Workaround in Flint:** a small wrapper per function returns a struct with the text as a field (`flint_proc::secret_line`, `flint_fs::dirs_made`, `flint_ipc::frame_read`, …), read field by field in `.cf`; tagged `CF-255`. A secret read this way is copied once more than before.
- **Ideal:** a `mut str` argument binds to `std::string&` as a `mut` scalar binds to its reference.

### CF-256 · bug · `confirmed`: the elements of a C++ container that `import cpp` returns are untyped (`auto`) in `.cf`
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** `sqlcipher.cf`'s query returns its rows from C++. A field `std::vector<std::int64_t>` can be looped over, but each element is `auto`: `n: i64 = w` fails with "variable 'n' of type 'i64' expects 'i64', got 'auto'", `0..w` with "range end bound must be an integer type, got 'auto'", and a `std::vector<std::vector<T>>` field's inner vector "cannot iterate over non-iterable type 'auto'". A `std::vector<std::string>` returned whole reaches `[]str`, and a field of a returned struct is typed.
- **Repro:** `tools/cfire-repros/cf-256/`: a struct with `std::vector<std::int64_t> widths` and `std::vector<std::vector<std::int64_t>> rows`, summed in `.cf`. Fixed when it compiles and gives 9.
- **Workaround in Flint:** the rows come back flat with typed accessors (`flint_sqlcipher::row_count`, `width`, `cell`); tagged `CF-256`.
- **Ideal:** an element's C++ type maps to its `.cf` type as a returned value's does.

### CF-257 · bug · `resolved ✓` (was **silent**): `str()` of a slice of a local `str` is no longer a copy, and outlives its source
- **At `v0.15.5` (milestone 113):** [ran, macOS, Zorin, the Windows VM] **fixed** in both backends, also for a tuple, a struct field, a map, an optional, a result and a list, short and long texts (`shapes_test.cf`). It was the Flat-C11 backend's: `v0.15.2` passes with `--backend=cpp`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2` and `v0.15.1`, macOS; `v0.14.1` correct]:** the relay suite, which runs `domain`'s doc-tests, crashed on `rdp_save.cf`'s `rdp_same_folder("/Users/me/", "/Users/me")`: false there, true in `domain`'s own suite. `rdp_folder_key` trims with `s = str(s[..s.length() - 1])`, and `s` came back as whatever the freed buffer held next (`"diag: end"` in one run). Narrowed: with `s := mk(3)` (a local built at run time) `t := str(s[..2]); return t`, `return str(s[..2])`, `s = str(s[..2])`, `l.push(str(s[..2]))` and `(str(s[..2]), …)` all give garbage; `t: str = s[..2]`, `t: str = str(s[..2])`, `s = s[..2]`, `return s[..2]`, a slice of a parameter, and `str()` of a `[]byte` are right. Flint spells "an owned copy" `str(x[a..b])` (0.12's rule), at about 45 sites.
- **Repro:** `tools/cfire-repros/cf-257/`: the four forms over `mk(3)`. Fixed when each gives `x0`.
- **Workaround in Flint:** none: the milestone waited for `v0.15.5` (owner, D-216).
- **Ideal:** `str(view)` is an owned `str`, as before `v0.15`.

### CF-258 · bug · `seen`: the GUI's `reflect` unit includes every package's native headers at once
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** the desktop app's build stopped in `shards/main/unit_main__reflect.cf`, which includes `pkg_main.hpp`, which includes each package's header: `pkg_rdp.hpp` (FreeRDP's winpr, `typedef signed char BOOL` on Apple) and `pkg_uievents.hpp` (`flint_clipboard.hpp`'s `<objc/message.h>`, `typedef bool BOOL` on arm64): "typedef redefinition with different types ('bool' vs 'signed char')". On `v0.14.1` the same headers built, each package in its own unit. A two-package test with clashing typedefs fails on both versions (a test is one unit), so it is no repro of the change; the repro is Flint's own GUI build before the workaround.
- **Workaround in Flint:** `flint_clipboard.hpp` renames objc's BOOL while it includes the objc headers (`#define BOOL flint_objc_BOOL` … `#undef BOOL`); Flint uses neither BOOL there. The app itself is Objective-C++ again (CF-264), where winpr takes objc's `BOOL` and the rename is off; it serves the units built as plain C++. Tagged `CF-258`.
- **Ideal:** a unit includes only the packages it reads, or reflection does not pull in native headers.

### CF-259 · bug · `confirmed`, **silent**: a struct field left out of a literal loses its own type's field defaults (Flat-C11 backend)
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.15.2`, macOS, Zorin, the Windows VM; `v0.14.1` and `--backend=cpp` correct]:** with `type Inner struct { port: i64 = 22 }` and `type Outer struct { n: i64, inner: Inner }`, `Outer{ n: 1 }.inner.port` is 0, not 22; the same for another package's type and for the stdlib's (`fs.File`'s `_fd: i32 = -1` is 0, so a file never opened says it is standard input, open). A struct's own scalar defaults are right, and so are `Inner{}` said outright and `json.parse`.
- **Repro:** `tools/cfire-repros/cf-259/` (with `REPRO_BACKEND=c`; it passes on the C++ backend).
- **Workaround in Flint:** none needed in what ships (C++ backend). A scan of Flint's 713 structs found one field at risk, `LocalFs.file`, now given outright (`fs.File.from_fd(-1, false)`); tagged `CF-259`.
- **Ideal:** a field left out is its type's empty literal, in every backend.

### CF-260 · bug · `confirmed`: `--no-shard` does not compile a program that uses `core:net` and `core:net/http`
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.15.2`, macOS, the Windows VM; `v0.14.1` correct]:** in the single unit, `std/core/net/net.cf`'s `extern "C"` declarations meet the ones of `abi/cfire_net_tcp_abi.h`, which `http`'s header includes: "conflicting types for 'cfire_net_listen_tcp_addr'", and 60 like it. `cfire check src` over all of Flint says the same, a package at a time does not.
- **Repro:** `tools/cfire-repros/cf-260/` (`check.sh`: a listener and a server, built with `--no-shard`).
- **Workaround in Flint:** no build passes `--no-shard`: the Windows shim that did is gone (CF-207, CF-228).
- **Ideal:** the ABI's functions declared once, whichever way the program is split.

### CF-261 · bug · `confirmed`: `Atomic.add` on a captured parameter is taken for `time.Duration.add`
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, macOS, Zorin, the Windows VM]:** CF-137's repro, unchanged since `v0.14.1`, stops in Sema: `calls.add(1)`, with `calls: sync.Atomic[i64]` captured by a route's closure in a file that imports `core:time`: "argument 1 of 'add' expects 'cfire_std_core_time__Duration', got 'i64'" (`cfire/TYPE-MISMATCH`).
- **Repro:** `tools/cfire-repros/cf-137/` (the build error, before any of its tests).
- **Workaround in Flint:** none needed: Flint uses no `sync.Atomic`.
- **Ideal:** a method is looked up on its receiver's type.

### CF-262 · bug · `confirmed`, **silent**: a read-only method on an `fs.File` kept in a field closes the file (Flat-C11 backend)
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.15.2`, macOS, the Windows VM; `v0.14.1` and `--backend=cpp` correct]:** `h.file.is_open()` or `h.file.fd()` answers right, and the next `h.file.write_text(…)` fails with "Bad file descriptor" or "file is not open": the field is copied for the call and the copy's `drop` closes the descriptor. A number closed twice can by then be another file's. A `File` in a local is right, and so are `mut` methods on the field. The types with a `drop` in the stdlib (`net.TcpConn`, `net.TcpListener`, `ipc.Conn`, …) are likely the same [read].
- **Repro:** `tools/cfire-repros/cf-099/`, its last test, and `cf-229/` (with `REPRO_BACKEND=c`).
- **Workaround in Flint:** none needed: what ships takes the C++ backend, and `LocalFs`, Flint's only struct holding such a type, calls only `mut` methods on it.
- **Ideal:** a method's receiver is borrowed, never copied, for a type with a `drop`.

### CF-263 · bug · `confirmed`: on Windows, a Flat-C11 program writes stdout in text mode
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, the Windows VM; `--backend=cpp` correct]:** `println("a")` writes `a\r\n`, three bytes. The C++ backend's `detail/cfire_main.hpp` sets the three standard streams to `_O_BINARY`; the C backend's `main` does not. Three of Flint's `core` probes failed on it (300 000 bytes read as 303 000).
- **Repro:** `tools/cfire-repros/cf-263/` (`check.sh`, Windows only).
- **Workaround in Flint:** none needed in what ships (C++ backend, D-217); `windows/run-probes.sh` builds on it too. Tagged `CF-263`.
- **Ideal:** the same `_setmode` calls in every backend's `main`.

### CF-264 · bug · `confirmed`, **silent**: a macOS program that imports `ext:webui` is no longer Objective-C++
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, macOS; `v0.14.1` correct]:** `v0.14.1` set `plan.uses_objc` when a program imports `ext:webui`; in `v0.15.5` nothing sets it any more (`src/build/manifest.hpp:185` declares it, `buildsys.hpp` only reads it) [read]. iOS is right, through `is_ios && is_gui`. So the `__OBJC__` branches of an `import cpp` header are left out with no message: Flint's app built, started and passed every suite with no Touch ID, no phone relay, no monitor windows and no Dock click. `sim.sh --check relay` found it. Only asking for the language is not enough: the build is now one unit per `.cf` file, and an `@implementation` in a header is then defined many times ("duplicate symbol '_OBJC_CLASS_$_…'"); and cfire's precompiled header is C++, so every unit is compiled twice, the second time without it (the app from nothing: 59 s to about 210 s).
- **Repro:** `tools/cfire-repros/cf-264/` (`check.sh`, macOS only).
- **Workaround in Flint:** `src/adapters/pkgconfig/darwin-app/flint-native-gui.pc` passes `-x objective-c++ -fobjc-arc`, `scripts/build-gui.sh` compiles the five classes once (`native/*.mm`, `FLINT_OBJC_APART`) and fails when the app lacks them. A plain `cfire build FlintGui`, and the suites, are still C++. Tagged `CF-264`.
- **Ideal:** `uses_objc` set again for `ext:webui` on macOS, with an Objective-C++ precompiled header; and a unit of its own for native code (`.mm` in `Sources` already is one).

### CF-265 · bug · `confirmed`: a sharded build drops `-DLIBSSH_STATIC=1` and `-DSODIUM_STATIC=1` from the program's own units
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.14.1`, macOS; Flint's own build on the Windows VM]:** `filter_unit_cflags` (`src/buildsys.hpp`) takes those exact texts out of a unit that does not import `core:ssh` or `core:sodium`, as if they were cfire's own. On Windows the headers then declare `dllimport` and the link stops: "undefined symbol: __declspec(dllimport) ssh_disconnect". The `--no-shard` shim hid it until `v0.15` (CF-260).
- **Repro:** `tools/cfire-repros/cf-265/`.
- **Workaround in Flint:** `pkgconfig/windows/flint-native.pc` says `-DLIBSSH_STATIC -DSODIUM_STATIC`, which the filter does not match. Tagged `CF-265`.
- **Ideal:** only the flags cfire added are filtered, never the program's.

### CF-266 · bug · `confirmed`: an error that crosses the C layer loses its message and keeps only its trace
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, macOS; `v0.14.1` correct]:** a page's call bound with `app.bind_raw` that returns `error("invalid: bad name")` rejects with `"\n  at main.cf:8 in inner\n  at main.cf:10 in mid"`. `take_err` (`runtime/abi/cfire_abi_cpp.hpp:150`) moves `err.message` out with `take_str`, which empties it, and then calls `cfire_error_format_trace(&err)`, which formats the empty message plus the frames and replaces the text it had taken [read]. Every refusal in Flint's window lost its text and its code; gui-e2e and serve-e2e found it. `bind_async` copies the message and is right. Any stdlib call whose C error carries frames is open to it.
- **Repro:** `tools/cfire-repros/cf-266/`.
- **Workaround in Flint:** `src/adapters/webuirpc`: `webuirpc.bind_raw(mut app, name)` in place of `app.bind_raw(name)`, in the desktop app and the phone's; it drops the frames before the error crosses. Tagged `CF-266`.
- **Ideal:** `take_err` keeps `message` as the message and gives the frames back with `push_frame`.

### CF-267 · gap · `confirmed`: `core/webui.hpp` no longer declares WebView2's interfaces on Windows
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, the Windows VM; `v0.14.1` had them]:** webui moved into a compiled archive, and `core/webui.hpp` includes `webui/windows_webview2.hpp` only for cfire's own tests. Flint's monitor windows (milestone 38) open their own WebView2 with cfire's declarations (`cfire::webui::detail::ICoreWebView2`, `wv2_handler`): "no member named 'ICoreWebView2' in namespace 'cfire::webui::detail'". The names are cfire's internals, so this is no broken promise.
- **Repro:** none; the include is the whole of it.
- **Workaround in Flint:** `flint_monitors.hpp` includes `core/webui/windows_webview2.hpp` itself on Windows. Tagged `CF-267`.
- **Ideal:** more than one window in `ext:webui`, so Flint needs no WebView2 of its own.

### CF-268 · bug · `confirmed`: `base64.decode_str` replaces the bytes that are not UTF-8, with no error
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, macOS; `v0.14.1` correct]:** `decode_str` now ends in `str.from_utf8_lossy` (`std/core/encoding/base64/base64.cf`): three bytes `89 50 ff` come back as seven, `ef bf bd 50 ef bf bd`. Flint decoded a pasted or dropped file's chunks with it, so any file that is not text reached the server corrupted, with a success message; gui-e2e's `paste` run found it (a 70-byte PNG arrived as 94 bytes). The other lossy ones (`hex.decode_str`, `net/url`, `csv`, `aes`'s text form) are not used on bytes in Flint [read].
- **Repro:** `tools/cfire-repros/cf-268/`.
- **Workaround in Flint:** `application.dropped_chunk` decodes with `base64.decode` and holds the bytes in a `str`. OSC 52's text still goes through `decode_str`: a clipboard holds text. Tagged `CF-268`.
- **Ideal:** `decode_str` fails on bytes that are not UTF-8, or says in its name that it is lossy.

### CF-269 · bug · `confirmed`: on Linux, writing to a connection the other side closed ends the process
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, Zorin; the `v0.14.1` sources pass `MSG_NOSIGNAL`]:** `src/net_tcp.cpp:1091`, `src/net_websocket.cpp:258` and `src/net_ipc.cpp:639` guard their `send` with `#ifdef MSG_NOSIGPIPE`, a name no system defines: Linux's is `MSG_NOSIGNAL`. macOS is covered by `SO_NOSIGPIPE` and Windows has no such signal, so only Linux is hit: SIGPIPE ends the process, with no message. The `serverfs` and `vault-server` suites died in the middle of a test on it. In a released `flint-vault-server` any client that hangs up while it is being answered could stop the server.
- **Repro:** `tools/cfire-repros/cf-269/` (Linux).
- **Workaround in Flint:** `src/adapters/nosigpipe/native/flint_nosigpipe.h`, included in every unit by the Linux pkg-config files: the binary's own `send`, libc's with `MSG_NOSIGNAL` added. Sockets only, so a pipe closed early (`flint ... | head`) still ends the CLI quietly. Tagged `CF-269`.
- **Ideal:** `MSG_NOSIGNAL` in the three places, and a test that writes to a closed peer on Linux.

### CF-270 · bug · `confirmed`: `http.Server` closes on a refused body it has not read, and on Windows the client loses the answer
- **Seen (milestone 87, understood in 113, 2026-12-23) [ran, `v0.15.5` and `v0.13.3`, the Windows VM; macOS keeps the answer]:** on a request it refuses while reading (`413`, `431`, `400`), `advance` in `runtime/src/net_http.cpp` writes the answer and closes at once. With part of the body still unread the close is a reset, and Windows' client drops what it had received: curl ends with `000`, exit 56, "Connection was reset". Measured with a 1.5 MB upload against a 1 MB cap, 12 of each:

  | Upload | `v0.13.3` server lost | `v0.15.5` server lost |
  |---|---|---|
  | `Content-Length`, with curl's `Expect: 100-continue` | 0 | 0 |
  | `Content-Length`, no `Expect` (what Flint sends) | 10 | 9 |
  | chunked | 1 (none in a second round) | 12 |

  With only the chunk's header sent, so nothing is left unread, the `413` arrived 20 of 20. A vault over the cap of a server hosted on Windows therefore reads as a connection error, not as "over the server's size cap"; nothing is stored either way.
- **Repro:** `flint-vault-server` on Windows with `FLINT_VAULT_MAX_BYTES=1000000`, and `curl -X PUT -H 'Expect:' --data-binary @<1.5 MB file>` with the token and vault headers.
- **Workaround in Flint:** none.
- **Ideal:** after an answer sent before the body's end, shut the socket for sending and read what is left, under a short deadline and a cap, before the close (RFC 9112 §9.6).

### CF-271 · missing · `confirmed`: executables of one workspace compile the same package again, because every unit takes its executable's flags
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, macOS, every compiler call traced; `v0.14.1` keys units the same way, read]:** a unit's key and command take all of its executable's flags (`filter_unit_cflags` in `src/buildsys.hpp`): the `-I` of each `PkgConfig` entry and `-DCFIRE_APP_ICON_PATH`. Flint's app adds seven `-I` and the icon to the CLI's, so 141 units (`domain`, `application`, `clicmd`, most adapters) compile twice in one `cfire build`: 475 s of compiler time, about 55 s on 11 cores, though `unit_domain__settings.cpp`, `unit_application__files.cpp` and `pkg_domain.hpp` are byte for byte the same in both.
- **Repro:** two executables in one `build.cf` over a shared package, one with an extra `PkgConfig` entry or an `Icon`: `CFIRE_VERBOSE=1 cfire build` recompiles the package for the second.
- **Workaround in Flint:** none. The same `PkgConfig` on both would link FreeRDP into the CLI, and the icon would still differ.
- **Ideal:** a unit with no C++ header in reach takes no `PkgConfig` `-I`, one with some takes only its imports'; the icon's define goes to the one unit that reads it (`detail/cfire_main.hpp`).

### CF-272 · missing · `confirmed`: a build reads the C++ headers of `import cpp` one after another, and again for each executable
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, macOS, traced; `v0.14.1` the same]:** `clang -ast-dump=json` runs once per header, one at a time, before any unit compiles: 30 s for the CLI and 67 s for the app, on one core of 11. A `cfire build` that finds every binary in its cache still spends 105 s, most of it here. The index is kept in the workspace's `.cfire/cache/ast`, so only a clean tree pays it.
- **Repro:** `rm -rf .cfire` at Flint's root, then `cfire build` twice removed the same way: the second compiles nothing and takes 105 s.
- **Workaround in Flint:** none.
- **Ideal:** the headers read in parallel, and the index keyed by the header's content and the flags it needs, so a second executable finds it.
