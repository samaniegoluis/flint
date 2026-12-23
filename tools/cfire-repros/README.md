# cfire repros

One folder per entry of [`docs/cfire-upstream.md`](../../docs/cfire-upstream.md) (or of its
[resolved file](../../docs/cfire-upstream-resolved.md)), each a
workspace of its own (`build.cf`, `repro_test.cf`) that links nothing of Flint. A test
asserts the **fixed** behaviour, so `PASS` means the entry is fixed and a failure (or a
build error) means it is still open; `fixed-when` holds the text that decides it (CF-098:
the diagnostic that now rejects its code).

```sh
tools/cfire-repros/check-list.sh                  # the list: each ID once, an entry per tag
tools/cfire-repros/run.sh                         # macOS, or Linux natively
FLINT_LINUX_STEPS=repros scripts/linux-check.sh   # Docker Linux
windows/remote.sh <a script that sources windows/bin/env.sh, then runs run.sh>
REPRO_BACKEND=c tools/cfire-repros/run.sh cf-259  # cfire's Flat-C11 backend
```

Milestone 78 added the threads, sockets and HTTP entries: 098, 112, 137, 138, 140, 141,
142, 146, 208-211.

Milestone 86 (cfire `v0.13.1`) added 218, 220, 221, 222 and 226; 215, 216 and 222's packages
mark what the test uses `pub`, as `v0.13.0` requires, and 217's file fails to parse on
something other than `pub`. A folder whose entry is about the build rather than a test has
a `check.sh` (215, 218, 220, 221, 222, 226). CF-219 has no repro: a local build renews the mtime
of every object it reuses, so the case milestone 83 hit needs a restored cache. CF-220 only
shows on Linux (`SKIP` on macOS).

Milestone 87 (cfire `v0.13.3`) added 224, 225 and 227 (each a `check.sh`). Since `v0.13.3`,
`--no-cache` keeps the compiled binary and `--no-bin-cache` drops it: 218 and 226 pass
`--no-bin-cache` when cfire has it, so their second run still asks the object layer, and
221 watches the binary cache's file under `--no-shard`. On the Windows VM, pack a copy from
macOS with `COPYFILE_DISABLE=1 tar --no-xattrs`: macOS's `._*` files reach cfire as tests.

Milestone 84 added 232 (a `check.sh`: whether an importer's suite runs an imported
package's `[auto]` json round-trips).

The mobile branch's milestone 13 (the relay on `flint-vault-server`) added 233 (a server
session's `websocket.Conn` read with a deadline: `timed out,true,hello` when fixed) and
234 (a `check.sh`: a struct holding a `net.TcpConn` builds).

The mobile branch's milestone 14 (the relay's client) added 235 (a `check.sh`: an
interpolation inside a JSON literal whose braces are not escaped).

The mobile branch's milestone 16 (pairing on the phone) added 240 (a `check.sh`: a fake
returning `ports.Reply!` for an interface in `ports` that says `Reply!`).

The mobile branch's milestone 17 (approvals from the phone) added 243 (a `check.sh`: a
closure local named like a function of the program's `package main`).

Milestone 112 (cfire `v0.14.1`) renamed `.len()` to `.length()` in every repro (CF-173's
literal and CF-137's and CF-138's bodies count bytes, `.bytes().length()`), gave CF-142's
and CF-146's repros `v0.14`'s spelling (`collections.Map`, a loop over `headers`), and
added 248 (an empty `collections.Map` literal), 249 (another package's globals, two
packages), 250 (a negation in an interpolation) and 251 (`Response.header`).

Milestone 113 (cfire `v0.15.5`) made `run.sh` judge on the C++ backend, the one Flint ships
through (`REPRO_BACKEND=c` for Flat-C11, D-217), with the cache off (it does not tell the
two apart); gave 154, 156 and 233 `str.join` and 228 a header in place of its inline block;
and added 252 to 256 (what `import cpp` gets wrong), 257 (`str()` of a slice, with
`shapes_test.cf`), 259 (a left-out field's defaults; Flat-C11) and 260 (a `check.sh`:
`--no-shard` with `core:net`). CF-258 has none (only Flint's own GUI build shows it),
CF-261 is 137's build error, and CF-262 is 099's last test and 229 on Flat-C11. It also
added 263 (Windows: stdout's line ends on Flat-C11), 264 (macOS: `ext:webui` and
Objective-C++), each a `check.sh`, 265 (defines a sharded build drops),
266 (an error from a page's call without its message),
268 (`base64.decode_str` replaces bytes) and 269 (Linux: a write to a closed connection
ends the process; passes elsewhere).

Milestone 114 (the list brought up to date) added 034, 181 and 246 (Windows), 198, 200,
202, 271 and 272 (each a `check.sh`: the objects and the header reads one build leaves),
and what an evaluation of Flat-C11 found: 273 to 276 (273, 274 and 276 pass on the C++
backend: run them with `REPRO_BACKEND=c`) and 277 (a refused `listen` leaks its socket, seen
as 141's failure). 215's `check.sh` passes `--no-bin-cache`: a kept binary compiled nothing
and it counted 0 objects.
