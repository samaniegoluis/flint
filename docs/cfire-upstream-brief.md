# cfire: what Flint needs, in short

For cfire's author. Only what is still so on `v0.15.8` (`3f68ccb`), most valuable first:
checked on `v0.15.5`, 2026-12-23, and nothing it names changed since. The resolved entries are out of the list
([`cfire-upstream-resolved.md`](cfire-upstream-resolved.md)); what you declined, and what
Flint no longer asks for, is only named in section 6, to skip. Details, cause and an ideal for each are in
[`cfire-upstream.md`](cfire-upstream.md).

**Numbers are Flint's.** Your `docs/planning/` uses the same `CF-NNN` for other things from
CF-086 on.

**To run one:** clone Flint; nothing of Flint is linked, only `cfire` is needed.

```sh
tools/cfire-repros/run.sh cf-268                   # prints: CF-268  open | fixed  <why>
REPRO_BACKEND=c tools/cfire-repros/run.sh cf-259   # on Flat-C11
```

## 1. Silent faults, on what Flint ships

| Entry | What goes wrong | Where | What would fix it |
|---|---|---|---|
| **CF-269** (Linux) | Writing to a connection the other side closed ends the process with SIGPIPE: any client that hangs up can stop a server | `src/net_tcp.cpp:1091`, `net_websocket.cpp:258`, `net_ipc.cpp:639` guard with `MSG_NOSIGPIPE`, a name no system defines | `MSG_NOSIGNAL` in the three |
| **CF-268** | `base64.decode_str` replaces bytes that are not UTF-8: a decoded file is corrupted, with no error | `std/core/encoding/base64/base64.cf` ends in `from_utf8_lossy` | An error, or a name that says it is lossy |
| **CF-266** | An error that crosses the C layer loses its message and keeps only its trace: a page's refused call shows no reason | `take_err` in `runtime/abi/cfire_abi_cpp.hpp:150` empties `message`, then formats it | Keep the message, push the frames apart |
| **CF-264** (macOS) | A program that imports `ext:webui` is no longer Objective-C++: every `__OBJC__` branch of its headers is left out, with no message | Nothing sets `plan.uses_objc` since `v0.15` | Set it again, with an Objective-C++ precompiled header |

## 2. Build times

| Entry | What it costs | What would fix it |
|---|---|---|
| **CF-271** | Two executables compile a shared package twice, because each unit takes its executable's `-I` and icon define. Flint: 141 units, 475 s of compiler time | A unit takes only the flags its own imports need |
| **CF-272** | The C++ headers of `import cpp` are read one at a time, and again for each executable. Flint: about 100 s on one core before anything compiles | Read them in parallel; key the index by content and flags |
| **CF-238** | A private name shared by two packages changes the imported one's header, so it compiles again for that importer. Flint: `domain` two to three times per change | Name the imported symbols the same way for every importer |
| **CF-245** | Builds at the same time in one workspace delete each other's objects before the link (no small repro) | Pin a build's objects before it compiles |
| **CF-265** | `-DLIBSSH_STATIC=1` and `-DSODIUM_STATIC=1` are dropped from the program's own units | Filter only the flags cfire added |

## 3. Flat-C11: what keeps Flint on the C++ backend

Flint stays on the C++ backend for now (D-219), so nothing here blocks it. The silent ones
matter to any program on Flat-C11. All run with `REPRO_BACKEND=c`.

| Entry | What goes wrong |
|---|---|
| **CF-259** | **Silent.** A field left out of a literal loses its type's own defaults (`22` reads as `0`) |
| **CF-262** | **Silent.** A read-only method on an `fs.File` kept in a field closes the file (repro: `cf-229`) |
| **CF-273** | **Silent.** Each read of a map kept in a field copies the whole map: 4000 keys take 4 s |
| **CF-274** | `json.parse[T]` of a type from another package does not compile |
| **CF-276** | A generic method is refused |
| **CF-275** | The pointer `import c` returns cannot be a field, so no adapter can keep its handle (both backends) |
| **CF-263** (Windows) | `println` writes `\r\n` |

## 4. The language and the standard library

Each has a repro of its own number.

| Entry | What |
|---|---|
| **CF-034** | `"eq={v == "a\"b"}"` stays as text, with no message |
| **CF-250** | `"{-n}"` stays as text, with no message |
| **CF-235** | An interpolation beside unescaped braces stays as text, or the backend rejects it |
| **CF-252** | `cpp.ns::f(…)` inside a `.cf` function named `f` calls the `.cf` one |
| **CF-243** | A closure local is taken for a function of `package main` with the same name |
| **CF-254** | A closure in a generic function cannot capture a value of the type parameter |
| **CF-202** | `return try g()` in a `void!` function: `INTERNAL-BACKEND-ERROR` (C++ backend) |
| **CF-198** | `cfire fix` writes `return gtry (n)` |
| **CF-200**, **CF-248** | No map literal: neither `{"a": 1}` nor `{}` |
| **CF-261** | `Atomic.add` on a captured parameter is taken for `time.Duration.add` (repro: `cf-137`) |
| **CF-113** | A generic call's `[]T!` is typed `[][]T!` |
| **CF-240** | A package's own type, unqualified in its interface, does not match the qualified one |
| **CF-229**, **CF-234** | `fs.File?` as a field; a struct holding a `net.TcpConn` |
| **CF-253**, **CF-255**, **CF-256** | `import cpp`: a `str` to a template, a `mut str` to `std::string&`, the elements of a container |
| **CF-212**, **CF-214** | A closure given to `serve_in_background` captures by reference; a quoted string over several lines (both fixed on Flat-C11) |
| **CF-211**, **CF-251** | A request the server refuses is invisible; methods the runtime has and the checker refuses |
| **CF-277** | A `listen` refused for its address leaks its socket |
| **CF-216**, **CF-232**, **CF-260** | `build.Library`; an imported package's round-trips run in every importer; `--no-shard` with `core:net/http` |
| **CF-208**, **CF-228**, **CF-230** (Windows) | `listen` on a busy port succeeds; a package's own header that includes `<shlobj.h>` fails in a sharded unit; `fs.remove` stops at a read-only file |

## 5. Read in the source, with no repro here

| Entry | What |
|---|---|
| **CF-270** (Windows) | `http.Server` closes with the refused body unread, so the client loses the `413` |
| **CF-244** (Windows) | A window's page has no keyboard until it is clicked: nothing calls `focus()` once WebView2 is ready |
| **CF-209** | 411, 412 and 428 go out as "OK" |
| **CF-213** | `websocket.connect` takes no header and no deadline, and hides the refusal's status |
| **CF-233** | A server's `websocket.Conn` hides a pong and does not wait for the other side's close |
| **CF-239**, **CF-241**, **CF-082** | `ext:webui`: the window's frame, more than one file in the open dialog, a Linux tray GNOME shows |

## 6. Skip: nothing to do

Nothing here needs work or an answer. Skip these numbers wherever they come up.

- **Declined by cfire, or by design (21).** Flint accepts each one: CF-003, CF-005, CF-018,
  CF-026, CF-043, CF-053, CF-073, CF-084, CF-089, CF-107, CF-112, CF-126, CF-138, CF-148,
  CF-168, CF-171, CF-175, CF-178, CF-180, CF-190, CF-195.
- **Closed on Flint's side (24).** Still so in cfire, but Flint keeps its own code, has
  another way, or never reduced it to a repro: CF-006, CF-007, CF-008, CF-024, CF-042,
  CF-050, CF-051, CF-074, CF-077, CF-092, CF-093, CF-108, CF-110, CF-111, CF-114, CF-117,
  CF-119, CF-136, CF-160, CF-177, CF-194, CF-242, CF-258, CF-267.
