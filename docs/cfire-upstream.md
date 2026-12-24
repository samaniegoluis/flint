# cfire: upstream requests from Flint

What Flint needs from [cfire](https://github.com/gsandoval/cfire) and does not find, finds
broken, or had to write in native C++. Every entry was checked on cfire `v0.15.5`
(`e4f10f5`) in milestone 114, 2026-12-23. Flint is on `v0.15.8` since 2026-12-24 (D-220):
it changes only `ext:audio` and the LLVM backend, so every entry stands as written.

- **[`cfire-upstream-brief.md`](cfire-upstream-brief.md)**: the short version for cfire's
  author, the most valuable first.
- **This file:** 53 entries open, then 45 that stay as they are.
- **[`cfire-upstream-resolved.md`](cfire-upstream-resolved.md)**: 179 entries that need
  nothing more, and the history of each cfire version.

## Conventions

- One entry per gap, with an ID of the form `CF-NNN`. IDs are never reused, and an entry
  keeps its ID when it moves between the files. They are Flint's own numbers: from CF-086
  on, cfire's planning files use the same numbers for other things.
- Every native C++ workaround lives in `adapters/` and is tagged `// CFIRE-UPSTREAM: CF-NNN`.
  Run `grep -rn CFIRE-UPSTREAM` to list them all.
- **Kind:** `missing` or `gap` (no support), `bug` (wrong behaviour), `improvement` (works,
  could be better).
- **Status:**
  - `open`: still so on the pinned cfire, and worth a fix. **silent** means it goes wrong
    with no message.
  - `stays so`: declined by cfire, or old and of little value to Flint. Not asked for again;
    the entry names what Flint does instead.
  - `resolved ✓`: fixed, or no longer needed; moved to the resolved file.
- An **At `<version>`** line under the heading says what that cfire does and how it was
  checked: **[ran]** (a repro or a probe was run), **[compiled]** (built, not run) or
  **[read]** (the source was read, nothing was run). Older lines and older status words
  below it are history.
- A new entry gives what Flint needed, a minimal repro (in `tools/cfire-repros/`), the
  workaround and where it lives, and what an ideal API would look like.
- A move to a new cfire runs `tools/cfire-repros/run.sh`, gives each open entry its line,
  and moves what is fixed. `tools/cfire-repros/check-list.sh` holds the files together: each ID
  once, and an entry for each tag.

## Open at a glance

| Entry | What |
|---|---|
| CF-034 | a quote escaped inside a literal inside an interpolation leaves the string as text |
| CF-082 | no tray / menu bar icon in `ext:webui` |
| CF-113 | a generic call's `[]T!` result is typed `[][]T!` when assigned |
| CF-198 | `cfire fix` inserts the `try` of a forwarded result at the call's `(` |
| CF-200 | a map literal with entries is refused |
| CF-202 | `return try g()` in a `void!` function passes the checker and fails in clang |
| CF-208 | listening on a busy port succeeds, on an in-process "virtual" port |
| CF-209 | `http.Server` answers 411, 412 and 428 with the word "OK" |
| CF-211 | a request `http.Server` refuses itself is invisible to the program |
| CF-212 | a closure handed to `serve_in_background` captures by reference |
| CF-213 | `websocket.connect` sends no header of the caller's, has no deadline, and hides the refusal's status |
| CF-214 | a double-quoted string that spans lines passes Sema, then the backend rejects it |
| CF-216 | `core:build` documents `build.Library`, and the manifest rejects it |
| CF-228 | on Windows, a sharded unit includes `<shlobj.h>` after cfire's macro cleanup undefined `NEAR` |
| CF-229 | an optional `fs.File` field does not compile |
| CF-230 | `fs.remove` stops at a read-only file on Windows |
| CF-232 | an imported package's `[auto]` json round-trips run in every importer's suite |
| CF-233 | a server's `websocket.Conn` hides a pong, cannot be sent on from another thread, and does not wait for the other side's close |
| CF-234 | a struct holding a `net.TcpConn` passes Sema, then the backend rejects it |
| CF-235 | an interpolation inside a string whose other braces are not escaped stays text, or the backend rejects it |
| CF-238 | an importer's private name changes the imported package's header, so the package compiles once per importer that collides |
| CF-239 | `ext:webui` cannot read, move or hear its window's frame, nor say whether it is maximized |
| CF-240 | an interface's own package type, unqualified, does not match the same type qualified in an implementer |
| CF-241 | `ext:webui`'s open dialog selects one file only |
| CF-243 | a closure local of one package is taken for a function of the program's `package main` with the same name |
| CF-244 | on Windows a webui window's page has no keyboard focus when the app opens, until it is clicked |
| CF-245 | suites built at once in one workspace delete each other's shard objects before they link |
| CF-248 | an empty `collections.Map` literal `{}` passes Sema and fails the HIR verifier |
| CF-250 | **Silent.** a negation inside an interpolation stays as text |
| CF-251 | Sema refuses methods the runtime has (`App.is_window_hidden`, `Response.header`, `Response.to_http_wire`, `Router.all`) |
| CF-252 | a `cpp.ns::f(...)` call inside a `.cf` function or method named `f` is bound to the `.cf` one |
| CF-253 | a `str` parameter passed to a C++ function template's `std::string_view` parameter does not compile |
| CF-254 | a closure in a generic function that captures a value of the type parameter fails the MIR verifier |
| CF-255 | a `mut str` passed to a C++ `std::string&` does not compile |
| CF-256 | the elements of a C++ container that `import cpp` returns are untyped (`auto`) in `.cf` |
| CF-259 | **Silent.** a struct field left out of a literal loses its own type's field defaults (Flat-C11 backend) |
| CF-260 | `--no-shard` does not compile a program that uses `core:net` and `core:net/http` |
| CF-261 | `Atomic.add` on a captured parameter is taken for `time.Duration.add` |
| CF-262 | **Silent.** a read-only method on an `fs.File` kept in a field closes the file (Flat-C11 backend) |
| CF-263 | on Windows, a Flat-C11 program writes stdout in text mode |
| CF-264 | **Silent.** a macOS program that imports `ext:webui` is no longer Objective-C++ |
| CF-265 | a sharded build drops `-DLIBSSH_STATIC=1` and `-DSODIUM_STATIC=1` from the program's own units |
| CF-266 | an error that crosses the C layer loses its message and keeps only its trace |
| CF-268 | `base64.decode_str` replaces the bytes that are not UTF-8, with no error |
| CF-269 | **Silent.** on Linux, writing to a connection the other side closed ends the process |
| CF-270 | `http.Server` closes on a refused body it has not read, and on Windows the client loses the answer |
| CF-271 | executables of one workspace compile the same package again, because every unit takes its executable's flags |
| CF-272 | a build reads the C++ headers of `import cpp` one after another, and again for each executable |
| CF-273 | **Silent.** reading a map kept in a struct field copies the whole map (Flat-C11 backend) |
| CF-274 | `json.parse[T]` of a type from another package does not compile (Flat-C11 backend) |
| CF-275 | the opaque pointer `import c` returns cannot be kept in a struct |
| CF-276 | a generic method is refused by Flat-C11 |
| CF-277 | a `listen` refused for its address leaves its socket open |

## Open

### CF-034 · bug · `open`: a quote escaped inside a literal inside an interpolation leaves the string as text
- **At `v0.15.5` (milestone 114):** [ran] What is left: a quote escaped inside the nested literal (`"eq={v == "a\"b"}"`) leaves the whole string as text, with no message, on both backends. Repro: `cf-034`. A literal that opens the interpolation (`"{"abc".to_lower()}"`) is refused with a misleading `UNDECLARED-IDENT`.
- **At `c5b1d4b`:** [ran] A related shape: a plain literal holding `{` (`"{not json"`) is read as an interpolation as soon as a `}` follows anywhere on the same line (`parse("{not json") or err { x = "{err.message()}" }` → "unexpected token '}' in expression"). Workaround: the literal on its own line (`src/drivers/clicmd/serve_test.cf`). There is still no escape for a literal `{`.
- **At `43431f2`:** [ran] `"{p.helper()}"` works. Still: an escaped quote in a nested literal, `"eq={v == "a\"b"}"`, passes `cfire check` and fails in clang (`call to consteval function 'std::basic_format_string<char>…' is not a constant expression`); the lowering is `std::println("eq={v == \"a\"b\"}")`, the expression kept as text.
- **At `466751b`:** nested quotes work (`"{f("x")}"`, `"{os.getenv("HOME")}"`). A call into an imported user package inside an interpolation (`"{p.helper()}"`) still fails in clang.
- **Repro:** `msg := "{f("x")}"` → `call to 'f' expects 1 argument(s), got 6`;
  `dir := "/tmp/" + "{os.getenv("USER")}"` → clang `use of undeclared identifier 'USER'`.
- **Workaround:** bind the inner call to a local first.
- **Ideal:** lex `{…}` as a nested expression, quotes included (as Swift, Kotlin and
  Python 3.12 do), or reject it in `cfire check` with a clear message.

### CF-082 · missing · `open`: no tray / menu bar icon in `ext:webui`
- **At `v0.15.5` (milestone 114):** [read] Linux still draws a `GtkStatusIcon`: GNOME shows it only with an extension, and a Wayland session may not at all. macOS and Windows are fine.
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

### CF-113 · bug · `open`: a generic call's `[]T!` result is typed `[][]T!` when assigned
- **At `v0.15.5` (milestone 114):** [ran] Still typed `[][]T!`. Repro: `cf-113`.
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

### CF-198 · bug · `open`: `cfire fix` inserts the `try` of a forwarded result at the call's `(`
- **At `v0.15.5` (milestone 114):** [ran] `cfire fix` still writes `return gtry (n)`, which does not parse. Repro: `cf-198`.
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

### CF-200 · bug · `open`: a map literal with entries is refused
- **At `v0.15.5` (milestone 114):** [ran] A map literal with entries is refused now (`cfire/UNKNOWN-TYPE`) rather than failing in clang. With CF-248, there is no map literal. Repro: `cf-200`.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] unchanged (`map-literal`).
- **Seen (cfire version review) [ran, macOS, `v0.12.2` and `v0.12.6`]:**
  `h: map[str]str = {"X-Probe": "1"}` checks clean; clang: "expected '=' or another
  designator" (`v0.12.6` wraps it as `cfire/INTERNAL-BACKEND-ERROR`). `= {}` and index
  assignment work.
- **Repro:** `tools/new-regressions/map-literal.cf`.
- **Ideal:** map literals lower to the map's initializer list, or the checker rejects them.

### CF-202 · bug · `open`: `return try g()` in a `void!` function passes the checker and fails in clang
- **At `v0.15.5` (milestone 114):** [ran] Still `INTERNAL-BACKEND-ERROR` on the C++ backend; Flat-C11 takes it. Repro: `cf-202`.
- **At `v0.12.7` (cfire version review, 2026-11-26):** [ran] unchanged (`return-forwarding`; 47 sites split).
- **Seen (cfire version review) [ran, macOS, `v0.12.6`]:** `fn check_update_manifest(m:
  UpdateManifest) -> void! { return try check_update_manifest_from(m, PREFIX) }` (the
  form `cfire/UNHANDLED-RESULT` asks for) checks clean, then: "no viable conversion from
  returned value of type 'void' to function return type 'void!'" (`cfire/TYPE-ERROR`).
  47 of Flint's 146 forwarded returns are in `void!` functions.
- **Workaround:** `try g()` on its own line, then `return` (`tools/returntry.py`).
- **Ideal:** `return try g()` lowers to the statement and an empty `return` when `g` is
  `void!`, or the diagnostic for a `void!` callee proposes `try g()` then `return`.

### CF-208 · bug · `open`: listening on a busy port succeeds, on an in-process "virtual" port
- **At `v0.15.5` (milestone 114):** [ran] Fixed on macOS and Linux, still open on Windows (milestone 113's runs on `v0.15.5`; macOS again in 114). `serverfs.listen_refusal` stays.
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

### CF-209 · bug · `open`: `http.Server` answers 411, 412 and 428 with the word "OK"
- **At `v0.15.5` (milestone 114):** [read] 408 and 413 have their words; 411, 412 and 428 still go out as "OK". Flint's `reason_phrase` stays.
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

### CF-211 · missing · `open`: a request `http.Server` refuses itself is invisible to the program
- **At `v0.15.5` (milestone 114):** [ran] A request the server refuses itself is still invisible. Repro: `cf-211`.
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

### CF-212 · bug · `open`: a closure handed to `serve_in_background` captures by reference
- **At `v0.15.5` (milestone 114):** [ran] Fixed on Flat-C11; the C++ backend still captures by reference. Repro: `cf-212`.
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

### CF-213 · missing · `open`: `websocket.connect` sends no header of the caller's, has no deadline, and hides the refusal's status
- **At `v0.15.5` (milestone 114):** [read] `websocket.connect(url, verify_peer)` is unchanged: no header, no deadline, no status.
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

### CF-214 · bug · `open`: a double-quoted string that spans lines passes Sema, then the backend rejects it
- **At `v0.15.5` (milestone 114):** [ran] Fixed on Flat-C11; the C++ backend still rejects it. Repro: `cf-214`.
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

### CF-216 · bug · `open`: `core:build` documents `build.Library`, and the manifest rejects it
- **At `v0.15.5` (milestone 114):** [ran] The manifest still rejects `build.Library`. Repro: `cf-216`.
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

### CF-228 · bug · `open`: on Windows, a sharded unit includes `<shlobj.h>` after cfire's macro cleanup undefined `NEAR`
- **At `v0.15.5` (milestone 114):** [ran] In part: Flint builds sharded on the Windows VM with no shim (milestone 113), but a package's own header that includes `<shlobj.h>` still fails. Repro: `cf-228` (Windows).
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

### CF-229 · bug · `open`: an optional `fs.File` field does not compile
- **At `v0.15.5` (milestone 114):** [ran] An optional `fs.File` field still does not compile. Repro: `cf-229`.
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

### CF-230 · bug · `open`: `fs.remove` stops at a read-only file on Windows
- **At `v0.15.5` (milestone 114):** [ran] Still open on Windows (milestone 113's run on the VM). Repro: `cf-230`.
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

### CF-232 · improvement · `open`: an imported package's `[auto]` json round-trips run in every importer's suite
- **At `v0.15.5` (milestone 114):** [ran] The importer's suite still runs the imported package's round-trips. Repro: `cf-232`.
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

### CF-233 · missing · `open`: a server's `websocket.Conn` hides a pong, cannot be sent on from another thread, and does not wait for the other side's close
- **At `v0.15.5` (milestone 114):** [ran] Partly: the repro (a read with a deadline) passes on the C++ backend. [read] A pong is still hidden, and nothing sends from another thread or closes after the handshake as RFC 6455 asks. Flint keeps its relay shim.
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

### CF-234 · bug · `open`: a struct holding a `net.TcpConn` passes Sema, then the backend rejects it
- **At `v0.15.5` (milestone 114):** [ran] Still rejected by the backend. Repro: `cf-234`.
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

### CF-235 · bug · `open`: an interpolation inside a string whose other braces are not escaped stays text, or the backend rejects it
- **At `v0.15.5` (milestone 114):** [ran] Still text, or a backend error. Repro: `cf-235`.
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

### CF-238 · bug · `open`: an importer's private name changes the imported package's header, so the package compiles once per importer that collides
- **At `v0.15.5` (milestone 114):** [ran] It still costs Flint two to three builds of `domain` per change (ROADMAP §5). Repro: `cf-238`.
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

### CF-239 · missing · `open`: `ext:webui` cannot read, move or hear its window's frame, nor say whether it is maximized
- **At `v0.15.5` (milestone 114):** [read] Nothing reads or moves the window's frame. Flint keeps `flint_window_frame.hpp`.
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

### CF-240 · bug · `open`: an interface's own package type, unqualified, does not match the same type qualified in an implementer
- **At `v0.15.5` (milestone 114):** [ran] Still a mismatch. Repro: `cf-240`.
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

### CF-241 · missing · `open`: `ext:webui`'s open dialog selects one file only
- **At `v0.15.5` (milestone 114):** [read] The open dialog still returns one `str`.
- **Seen (2026-12-02, planning spec v20's milestone 96) [read, `v0.13.3`]:** `App.open_file_dialog(title) -> std::string` (`runtime/core/webui.hpp:607`) returns one path on every system (`NSOpenPanel`, `win32_open_file_dialog` in `windows_webview2.hpp:112`, GTK), with no option for several, so Flint's Upload button cannot pick several files though a drop can.
- **Repro:** read `runtime/core/webui.hpp:607` and `runtime/core/webui/windows_webview2.hpp:112` at `v0.13.3`: no `allowsMultipleSelection`, no `OFN_ALLOWMULTISELECT` / `FOS_ALLOWMULTISELECT`, a `std::string` result.
- **Workaround (milestone 96, in place):** `flint_dialog::choose_many` in `src/adapters/uievents/native/flint_dialog.hpp`, tagged `CF-241`: an `NSOpenPanel` with `allowsMultipleSelection` on macOS, CF-077's GTK chooser with `set_select_multiple` on Linux, an `IFileOpenDialog` with `FOS_ALLOWMULTISELECT` on Windows (no 32K path buffer, unlike `GetOpenFileNameW`; `-luuid` in `flint-native-gui.pc`), behind the `FileDialogs` port (`uievents.OsFileDialogs`). The paths cross to cfire one per line, so a name holding a newline is left out. The one-file dialogs (a vault, a key) stay webui's.
- **Ideal:** `open_files_dialog(title) -> []str` (empty when cancelled), and an error for "no dialog on this platform" (CF-077's ideal).

### CF-243 · bug · `open`: a closure local of one package is taken for a function of the program's `package main` with the same name
- **At `v0.15.5` (milestone 114):** [ran] Still taken for `package main`'s function. Repro: `cf-243`.
- **Seen (2026-12-02, mobile milestone 17 on the `mobile` branch, DM-033) [`v0.13.3`]:** in `application/mobile_desk.cf`, `refuse := |code: str| -> DeskAnswerOut { … }` and then `return refuse(…)`: the package's own suite builds and passes, but the desktop's GUI, whose `package main` has `fn refuse(why: str) -> GateOutcome` (`src/drivers/gui/serve.cf`), fails with `return value of function 'desk_answer' expects 'application.DeskAnswerOut', got 'GateOutcome' (cfire/TYPE-MISMATCH)`: the call to the local closure resolves to `main`'s function.
- **Repro:** `tools/cfire-repros/cf-243/check.sh` (package `lib` with a closure local `refuse`, `app/main.cf` with `fn refuse(why: str)`): `argument 1 of 'refuse' expects 'str', got 'i64' (cfire/TYPE-MISMATCH)` at `v0.13.3`; fixed when it prints `no 42`.
- **Workaround (mobile milestone 17):** a named private function (`desk_refusal`) in place of the closure.
- **Ideal:** a local binding shadows every top-level name, and a package's names never see another package's `main`.

### CF-244 · bug · `open`: on Windows a webui window's page has no keyboard focus when the app opens, until it is clicked
- **At `v0.15.5` (milestone 114):** [read] `on_set_focus` is wired before the controller exists and nothing calls `focus()` when it is ready.
- **Seen (milestone 90, 2026-12-04) [ran, `v0.13.3`]:** the owner, in the Windows VM's desktop through noVNC, opened Flint 0.43.0 from the Start menu and from the tray: the lock screen's password field looks focused, and no key reaches it until it is clicked. The Mac's Flint takes keys at once. On the same Flint, Alt+Tab away and back with no click (CF-186) works.
- **Cause (read, `runtime/core/webui/windows_webview2.hpp` at `v0.13.3`):** CF-186's fix calls `MoveFocus` on `WM_SETFOCUS` only once the controller exists (`ctx.on_set_focus = [&wv2]() { if (wv2) wv2->focus(); }`, line ~1582). The window takes its thread's keyboard focus when it is created, before WebView2's controller does, and nothing moves it into WebView2 once the controller is ready; a later `SetForegroundWindow` sends no new `WM_SETFOCUS` to a window that already has the focus. Tried from a test helper, none gave the page the focus: activating it 3 or 10 s after it shows, the taskbar to the front and back, minimizing and restoring it (`diag:` lines of `document.hasFocus()` every 500 ms, false for 15 s each time).
- **Repro:** `windows/probes/webui_focus/` built with `cfire build -o focus.exe main.cf`, then `python3 -I drive.py <focus.exe> <shot.png> --start` in the desktop session: no click, 3 keys after 3 s. The screenshot reads `keys: 0`, `page focus: false`; fixed when it reads `keys: 3`. Or by hand: open the probe and type at once.
- **Workaround in Flint:** none in the app (the controller is out of an app's reach, as for CF-186, D-137); a person clicks once. The VM's gui-e2e keeps `windows/front.py`'s click on the title bar.
- **Ideal:** once the controller is created, if the host window has the focus (`GetFocus() == hwnd`), call `MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)`, as `WM_SETFOCUS` does.

### CF-245 · bug · `open`: suites built at once in one workspace delete each other's shard objects before they link
- **At `v0.15.5` (milestone 114):** [read] The manifest is still recorded only after the link, and the prune still spares only what is younger than 60 s. Flint's pin in `scripts/test.sh` stays.
- **Seen (milestone 100, 2026-12-07) [ran, `v0.13.3`, macOS]:** in `scripts/test.sh`'s pool (7 suites at once, `--release`, a cache cold after a refactor) `src/application` and `src/application/vaultserver` failed with `cfire/INTERNAL-BACKEND-ERROR` and no location; alone they passed. Reproduced on the third cold run of the same 7 suites (`--no-bin-cache --verbose`, `.cfire/obj` and every `.cfire/gen` deleted first): 4 suites' first link failed (`application`, `vaultserver`, `domain`, `clicmd`), and 2 failed their retry too (`application` with the same `INTERNAL-BACKEND-ERROR`, `clicmd`, which has C++ interop, with the raw output). The raw output under `--verbose` is the linker's: `clang++: error: no such file or directory: '<repo>/.cfire/obj/u_domain__workspace_603dd7e995e85382.o'`, 20 such lines. A watcher counting the `.o` files in `.cfire/obj` every 2 s saw them drop right after each link that succeeded (334 → 267, 416 → 300, 360 → 314, 479 → 420). Runs 1 and 2 passed; run 1 still shows `link failed after PCH compilation; recompiling shards without PCH` in 4 suites.
- **Cause (read, `src/buildsys.hpp` at `v0.13.3`):** every sharded build of a workspace writes its objects to one folder (`resolve_shared_obj_dir`: `<the folder with build.cf or .git>/.cfire/obj`). After a link that succeeds with units recompiled, `prune_unpinned_shard_objects` (line ~1573) deletes the oldest `.o` files no manifest in `.cfire/obj/.manifests` names, once there are more than 128 or 512 MB of them, sparing only those younger than 60 s. A build writes its manifest only after its own link (line ~2672). So the objects of a build still compiling, older than 60 s, are fair game for any other build that links first; with a cold cache and several suites of 50–150 units at once, that is most of them. Its link then fails, the failure is taken for a PCH problem (`note: link failed after PCH compilation`), every shard is recompiled without the PCH and linked again, and a third build's prune in that window fails the retry too. The linker's `no such file or directory` carries no `.cf` location, so it is reported as a pure-`.cf` `cfire/INTERNAL-BACKEND-ERROR` (or, beside C++ interop, as raw clang output), and without `--verbose` nothing says which file was missing.
- **Repro:** at Flint `99504536`, delete `.cfire/obj` and every `src/**/.cfire/gen`, then start at once (each its own process) `cfire test --release --no-bin-cache --verbose` on `src/adapters/ipc`, `src/adapters/process`, `src/adapters/vault`, `src/application/access_test.cf`, `src/application/vaultserver`, `src/domain` and `src/drivers/clicmd` (under `scripts/test.sh`'s `FLINT_TEST_CMD`, for its test servers). It reproduced on 1 run of 3 on an 11-core Mac (load ~200); a `CFIRE_CXX` wrapper that lists the response file's missing objects before each link shows it on the run that fails. Fixed when no link reports a missing object.
- **Workaround in Flint (milestone 100):** while its suites run, `scripts/test.sh` keeps a manifest of its own, `.cfire/obj/.manifests/m_flint_test_sh_pin.txt`, naming every object in `.cfire/obj`, rewritten every 2 s and removed at the end (`# CFIRE-UPSTREAM: CF-245`), so the prune finds nothing to delete while they run; the next build prunes as before. Goes when cfire pins a build's objects before it compiles.
- **Ideal:** a build's objects are pinned before it compiles, not after it links (write the manifest, or a pending one, with the planned `unit_obj_paths` first, and drop it if the build fails), or the prune skips objects a live build of the workspace may still need (a lock per build, or a grace measured from the oldest build still running rather than 60 s). Apart from that: a link that fails on a missing input is not a PCH failure, and its message should name the missing file without `--verbose` rather than an internal compiler error.

### CF-248 · bug · `open`: an empty `collections.Map` literal `{}` passes Sema and fails the HIR verifier
- **At `v0.15.5` (milestone 114):** [ran] Still a verifier error. Repro: `cf-248`.
- **Seen (milestone 112, 2026-12-11) [ran, `v0.14.1`, macOS]:** the move from `map[K]V` (retired in `v0.14`) to `collections.Map[K, V]` kept Flint's `= {}`: every such declaration, and a struct literal giving a map field `{}`, stops the build with `cfire/IR-VERIFIER-ERROR`: "HIR invariant violation: pure .cf HIR IrStructLit expression has TypeKind::Unknown". `cfire check` reports it too; nothing before codegen does.
- **Repro:** `tools/cfire-repros/cf-248/`: `mut m: collections.Map[str, i64] = {}` in a test. Fixed when it compiles and `m.length()` is 0.
- **Workaround in Flint:** `make(collections.Map[K, V])` (`tools`' map rewrite wrote it for the 30 declarations and four struct literals: `domain/merge.cf`, `domain/strength.cf`, `domain/rdp_type.cf`, `application/clilink_test.cf`); no shim.
- **Ideal:** `{}` with a declared map type is the empty map, as `[]` is the empty slice; failing that, a Sema error naming `make`.

### CF-250 · bug · `open`, **silent**: a negation inside an interpolation stays as text
- **At `v0.15.5` (milestone 114):** [ran] Silent now: `"{-n}"` compiles and stays as the text `{-n}`, on both backends. Repro: `cf-250`.
- **Seen (milestone 112, 2026-12-11) [ran, `v0.14.1`, macOS]:** `"cannot start {exe} (error {-pid})"` (`pid: i64`) passes Sema; clang stops on "call to consteval function `std::basic_format_string<…>` is not a constant expression". It built on `v0.13.3`.
- **Repro:** `tools/cfire-repros/cf-250/`: `n: i64 = 5` and `s := "{-n}"`. Fixed when it compiles and `s` is `-5`.
- **Workaround in Flint:** a local (`code := -pid`) in `adapters/process/update.cf`; tagged `CF-250`.
- **Ideal:** any expression the interpolation accepts formats.

### CF-251 · bug · `open`: Sema refuses methods the runtime has (`App.is_window_hidden`, `Response.header`, `Response.to_http_wire`, `Router.all`)
- **At `v0.15.5` (milestone 114):** [ran] Still refused. Repro: `cf-251`.
- **Seen (milestone 112, 2026-12-11) [ran, `v0.14.1`, macOS]:** `v0.14` checks every stdlib method against its catalog (`src/docgen/stdlib_catalog_entries.hpp`); four Flint uses are not in it, though `runtime/core/webui.hpp` and `runtime/core/net/http.hpp` still define them: "unknown webui.App method 'is_window_hidden'", "unknown http.Response method 'header'" and "'to_http_wire'", "unknown http.Router method 'all'; use '.use()' instead". Reading a header through the field instead, `r.headers.get(k)` or `r.headers[k]`, passes Sema and fails in the C++ backend (`cfire/INTERNAL-BACKEND-ERROR`).
- **Repro:** `tools/cfire-repros/cf-251/`: a test calling `r.header("etag")` on a `Response` with that header set. Fixed when it compiles and reads it.
- **Workaround in Flint:** `uievents.window_hidden(app)`, a `cpp` block calling the runtime's method (`adapters/uievents/window_hidden.cf`); the vault server's catch-all route is its `use()` middleware, which answers every request but the relay's upgrade (`drivers/vault-server/listen.cf`); the server's test reads a header by looping over `headers` (`listen_test.cf`'s `header_of`) and checks the status instead of the wire. Tagged `CF-251`.
- **Ideal:** the catalog lists every public method the runtime defines, or Sema reads them from the headers.

### CF-252 · bug · `open`: a `cpp.ns::f(...)` call inside a `.cf` function or method named `f` is bound to the `.cf` one
- **At `v0.15.5` (milestone 114):** [ran] Still bound to the `.cf` function. Repro: `cf-252`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** lifting `sodium.cf`'s blocks into `flint_sodium.hpp`, `fn (self: Sodium) seal(...)` calling `cpp.flint_sodium::seal(sealed, plaintext, aad, key)` fails with "call to 'seal' expects at most 3 argument(s), got 4" (`cfire/ARITY-MISMATCH`), and `fn wipe(mut buf)` calling `cpp.flint_sodium::wipe(buf)` with `cfire/MUT-CALLSITE`: the qualified name resolves to the enclosing `.cf` function. It is not only the enclosing one: `cpp.flint_files::is_cancelled(id)` in `ssh/shared.cf` was bound to a zero-argument `is_cancelled` that no Flint package declares ("expects at most 0 argument(s), got 1"), so a name of cfire's own reaches it too; `last_error` and `readable` did the same.
- **Repro:** `tools/cfire-repros/cf-252/`: a method `add` calling `cpp.ns::add(a, self.k)`. Fixed when it compiles and gives 7.
- **Workaround in Flint:** each header's functions are named apart from any `.cf` one (`flint_sodium::aead_seal` for `seal`, `flint_files_ops::cancelled_now` for `is_cancelled`); tagged `CF-252` where a wrapper exists only for the name.
- **Ideal:** a `cpp.`-qualified name is looked up in C++ only.

### CF-253 · bug · `open`: a `str` parameter passed to a C++ function template's `std::string_view` parameter does not compile
- **At `v0.15.5` (milestone 114):** [ran] Still does not compile. Repro: `cf-253`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** `serverfs/relay_socket.cf` calling the template `flint_relay_socket::close_lingering(Conn&, int, std::string_view, int)` with its own `reason: str` parameter: clang says "no matching function for call to 'close_lingering'". The argument goes through `cfire::c_arg`, which makes a view into a `CStrViewHolder`; reaching `std::string_view` from it takes two user conversions. A non-template function with the same parameter compiles (cfire knows its signature), and so does an owned local (`std::string` gives a `const char*`).
- **Repro:** `tools/cfire-repros/cf-253/`: `fn through(s: str)` calling the template `ns::len_plus(i64(1), s)`. Fixed when it compiles and gives 4.
- **Workaround in Flint:** an owned copy before the call (`why: str = reason`), tagged `CF-253`.
- **Ideal:** a `str` argument to a C++ template is passed as `std::string_view` (or the holder converts to it).

### CF-254 · bug · `open`: a closure in a generic function that captures a value of the type parameter fails the MIR verifier
- **At `v0.15.5` (milestone 114):** [ran] Still a verifier error. Repro: `cf-254`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2` and `v0.15.1`, macOS]:** `flint-vault-server`'s handlers, `fn handle_request[C: ports.Crypto](crypto: C, …)` and three more, pass `crypto` into a `Mutex.with_lock` closure; the build stops with `cfire/IR-VERIFIER-ERROR`: "MIR invariant violation (3B): unresolved TypeParam in local 'crypto' of concrete MIR function 'handle_request$closure_0'". It built on `v0.14.1`. Any closure does it, not only `with_lock`'s.
- **Repro:** `tools/cfire-repros/cf-254/`: `fn run[C: Adder](c: C)` with `f := |v: i64| -> i64 { return c.add(v) }`. Fixed when it compiles and gives 7.
- **Workaround in Flint:** the vault server's six handlers take the concrete `flint_crypto.Sodium`, the only type its `main` and tests pass (`drivers/vault-server/listen.cf`, `relay_ws.cf`); tagged `CF-254`. Goes back to `[C: ports.Crypto]` when fixed.
- **Ideal:** a closure's captures are substituted with the instantiation's types, as before `v0.15`.

### CF-255 · bug · `open`: a `mut str` passed to a C++ `std::string&` does not compile
- **At `v0.15.5` (milestone 114):** [ran] Still does not compile. Repro: `cf-255`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** with the inline blocks gone, every native call that writes a text back through a `std::string&` (an error message, a line read, a frame) fails: `rc = cpp.flint_proc::read_secret_tty(prompt, mut line)` gives clang's "non-const lvalue reference to type 'basic_string<...>' cannot bind to a temporary". A `mut` scalar binds (`int64_t&`), and so does a `mut []byte` to a `std::vector<uint8_t>&`; a `str` goes through a converted temporary. 26 of Flint's native functions write a string this way.
- **Repro:** `tools/cfire-repros/cf-255/`: `mut s := ""` and `cpp.ns::fill(mut s)` with `inline int fill(std::string& out)`. Fixed when it compiles and `s` is `filled`.
- **Workaround in Flint:** a small wrapper per function returns a struct with the text as a field (`flint_proc::secret_line`, `flint_fs::dirs_made`, `flint_ipc::frame_read`, …), read field by field in `.cf`; tagged `CF-255`. A secret read this way is copied once more than before.
- **Ideal:** a `mut str` argument binds to `std::string&` as a `mut` scalar binds to its reference.

### CF-256 · bug · `open`: the elements of a C++ container that `import cpp` returns are untyped (`auto`) in `.cf`
- **At `v0.15.5` (milestone 114):** [ran] Still untyped. Repro: `cf-256`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** `sqlcipher.cf`'s query returns its rows from C++. A field `std::vector<std::int64_t>` can be looped over, but each element is `auto`: `n: i64 = w` fails with "variable 'n' of type 'i64' expects 'i64', got 'auto'", `0..w` with "range end bound must be an integer type, got 'auto'", and a `std::vector<std::vector<T>>` field's inner vector "cannot iterate over non-iterable type 'auto'". A `std::vector<std::string>` returned whole reaches `[]str`, and a field of a returned struct is typed.
- **Repro:** `tools/cfire-repros/cf-256/`: a struct with `std::vector<std::int64_t> widths` and `std::vector<std::vector<std::int64_t>> rows`, summed in `.cf`. Fixed when it compiles and gives 9.
- **Workaround in Flint:** the rows come back flat with typed accessors (`flint_sqlcipher::row_count`, `width`, `cell`); tagged `CF-256`.
- **Ideal:** an element's C++ type maps to its `.cf` type as a returned value's does.

### CF-259 · bug · `open`, **silent**: a struct field left out of a literal loses its own type's field defaults (Flat-C11 backend)
- **At `v0.15.5` (milestone 114):** [ran] Flat-C11 only. Repro: `cf-259` with `REPRO_BACKEND=c`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.15.2`, macOS, Zorin, the Windows VM; `v0.14.1` and `--backend=cpp` correct]:** with `type Inner struct { port: i64 = 22 }` and `type Outer struct { n: i64, inner: Inner }`, `Outer{ n: 1 }.inner.port` is 0, not 22; the same for another package's type and for the stdlib's (`fs.File`'s `_fd: i32 = -1` is 0, so a file never opened says it is standard input, open). A struct's own scalar defaults are right, and so are `Inner{}` said outright and `json.parse`.
- **Repro:** `tools/cfire-repros/cf-259/` (with `REPRO_BACKEND=c`; it passes on the C++ backend).
- **Workaround in Flint:** none needed in what ships (C++ backend). A scan of Flint's 713 structs found one field at risk, `LocalFs.file`, now given outright (`fs.File.from_fd(-1, false)`); tagged `CF-259`.
- **Ideal:** a field left out is its type's empty literal, in every backend.

### CF-260 · bug · `open`: `--no-shard` does not compile a program that uses `core:net` and `core:net/http`
- **At `v0.15.5` (milestone 114):** [ran] Still does not compile. Repro: `cf-260`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.15.2`, macOS, the Windows VM; `v0.14.1` correct]:** in the single unit, `std/core/net/net.cf`'s `extern "C"` declarations meet the ones of `abi/cfire_net_tcp_abi.h`, which `http`'s header includes: "conflicting types for 'cfire_net_listen_tcp_addr'", and 60 like it. `cfire check src` over all of Flint says the same, a package at a time does not.
- **Repro:** `tools/cfire-repros/cf-260/` (`check.sh`: a listener and a server, built with `--no-shard`).
- **Workaround in Flint:** no build passes `--no-shard`: the Windows shim that did is gone (CF-207, CF-228).
- **Ideal:** the ABI's functions declared once, whichever way the program is split.

### CF-261 · bug · `open`: `Atomic.add` on a captured parameter is taken for `time.Duration.add`
- **At `v0.15.5` (milestone 114):** [ran] Still taken for `time.Duration.add`. Repro: `cf-137`, which stops on it.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, macOS, Zorin, the Windows VM]:** CF-137's repro, unchanged since `v0.14.1`, stops in Sema: `calls.add(1)`, with `calls: sync.Atomic[i64]` captured by a route's closure in a file that imports `core:time`: "argument 1 of 'add' expects 'cfire_std_core_time__Duration', got 'i64'" (`cfire/TYPE-MISMATCH`).
- **Repro:** `tools/cfire-repros/cf-137/` (the build error, before any of its tests).
- **Workaround in Flint:** none needed: Flint uses no `sync.Atomic`.
- **Ideal:** a method is looked up on its receiver's type.

### CF-262 · bug · `open`, **silent**: a read-only method on an `fs.File` kept in a field closes the file (Flat-C11 backend)
- **At `v0.15.5` (milestone 114):** [ran] Flat-C11 only. Repro: `cf-229` with `REPRO_BACKEND=c`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.15.2`, macOS, the Windows VM; `v0.14.1` and `--backend=cpp` correct]:** `h.file.is_open()` or `h.file.fd()` answers right, and the next `h.file.write_text(…)` fails with "Bad file descriptor" or "file is not open": the field is copied for the call and the copy's `drop` closes the descriptor. A number closed twice can by then be another file's. A `File` in a local is right, and so are `mut` methods on the field. The types with a `drop` in the stdlib (`net.TcpConn`, `net.TcpListener`, `ipc.Conn`, …) are likely the same [read].
- **Repro:** `tools/cfire-repros/cf-099/`, its last test, and `cf-229/` (with `REPRO_BACKEND=c`).
- **Workaround in Flint:** none needed: what ships takes the C++ backend, and `LocalFs`, Flint's only struct holding such a type, calls only `mut` methods on it.
- **Ideal:** a method's receiver is borrowed, never copied, for a type with a `drop`.

### CF-263 · bug · `open`: on Windows, a Flat-C11 program writes stdout in text mode
- **At `v0.15.5` (milestone 114):** [ran] Still so on Windows (milestone 113's run on the VM). Repro: `cf-263`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, the Windows VM; `--backend=cpp` correct]:** `println("a")` writes `a\r\n`, three bytes. The C++ backend's `detail/cfire_main.hpp` sets the three standard streams to `_O_BINARY`; the C backend's `main` does not. Three of Flint's `core` probes failed on it (300 000 bytes read as 303 000).
- **Repro:** `tools/cfire-repros/cf-263/` (`check.sh`, Windows only).
- **Workaround in Flint:** none needed in what ships (C++ backend, D-217); `windows/run-probes.sh` builds on it too. Tagged `CF-263`.
- **Ideal:** the same `_setmode` calls in every backend's `main`.

### CF-264 · bug · `open`, **silent**: a macOS program that imports `ext:webui` is no longer Objective-C++
- **At `v0.15.5` (milestone 114):** [ran] Repro: `cf-264`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, macOS; `v0.14.1` correct]:** `v0.14.1` set `plan.uses_objc` when a program imports `ext:webui`; in `v0.15.5` nothing sets it any more (`src/build/manifest.hpp:185` declares it, `buildsys.hpp` only reads it) [read]. iOS is right, through `is_ios && is_gui`. So the `__OBJC__` branches of an `import cpp` header are left out with no message: Flint's app built, started and passed every suite with no Touch ID, no phone relay, no monitor windows and no Dock click. `sim.sh --check relay` found it. Only asking for the language is not enough: the build is now one unit per `.cf` file, and an `@implementation` in a header is then defined many times ("duplicate symbol '_OBJC_CLASS_$_…'"); and cfire's precompiled header is C++, so every unit is compiled twice, the second time without it (the app from nothing: 59 s to about 210 s).
- **Repro:** `tools/cfire-repros/cf-264/` (`check.sh`, macOS only).
- **Workaround in Flint:** `src/adapters/pkgconfig/darwin-app/flint-native-gui.pc` passes `-x objective-c++ -fobjc-arc`, `scripts/build-gui.sh` compiles the five classes once (`native/*.mm`, `FLINT_OBJC_APART`) and fails when the app lacks them. A plain `cfire build FlintGui`, and the suites, are still C++. Tagged `CF-264`.
- **Ideal:** `uses_objc` set again for `ext:webui` on macOS, with an Objective-C++ precompiled header; and a unit of its own for native code (`.mm` in `Sources` already is one).

### CF-265 · bug · `open`: a sharded build drops `-DLIBSSH_STATIC=1` and `-DSODIUM_STATIC=1` from the program's own units
- **At `v0.15.5` (milestone 114):** [ran] Still dropped. Repro: `cf-265`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5` and `v0.14.1`, macOS; Flint's own build on the Windows VM]:** `filter_unit_cflags` (`src/buildsys.hpp`) takes those exact texts out of a unit that does not import `core:ssh` or `core:sodium`, as if they were cfire's own. On Windows the headers then declare `dllimport` and the link stops: "undefined symbol: __declspec(dllimport) ssh_disconnect". The `--no-shard` shim hid it until `v0.15` (CF-260).
- **Repro:** `tools/cfire-repros/cf-265/`.
- **Workaround in Flint:** `pkgconfig/windows/flint-native.pc` says `-DLIBSSH_STATIC -DSODIUM_STATIC`, which the filter does not match. Tagged `CF-265`.
- **Ideal:** only the flags cfire added are filtered, never the program's.

### CF-266 · bug · `open`: an error that crosses the C layer loses its message and keeps only its trace
- **At `v0.15.5` (milestone 114):** [ran] Still loses its message. Repro: `cf-266`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, macOS; `v0.14.1` correct]:** a page's call bound with `app.bind_raw` that returns `error("invalid: bad name")` rejects with `"\n  at main.cf:8 in inner\n  at main.cf:10 in mid"`. `take_err` (`runtime/abi/cfire_abi_cpp.hpp:150`) moves `err.message` out with `take_str`, which empties it, and then calls `cfire_error_format_trace(&err)`, which formats the empty message plus the frames and replaces the text it had taken [read]. Every refusal in Flint's window lost its text and its code; gui-e2e and serve-e2e found it. `bind_async` copies the message and is right. Any stdlib call whose C error carries frames is open to it.
- **Repro:** `tools/cfire-repros/cf-266/`.
- **Workaround in Flint:** `src/adapters/webuirpc`: `webuirpc.bind_raw(mut app, name)` in place of `app.bind_raw(name)`, in the desktop app and the phone's; it drops the frames before the error crosses. Tagged `CF-266`.
- **Ideal:** `take_err` keeps `message` as the message and gives the frames back with `push_frame`.

### CF-268 · bug · `open`: `base64.decode_str` replaces the bytes that are not UTF-8, with no error
- **At `v0.15.5` (milestone 114):** [ran] Repro: `cf-268`.
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, macOS; `v0.14.1` correct]:** `decode_str` now ends in `str.from_utf8_lossy` (`std/core/encoding/base64/base64.cf`): three bytes `89 50 ff` come back as seven, `ef bf bd 50 ef bf bd`. Flint decoded a pasted or dropped file's chunks with it, so any file that is not text reached the server corrupted, with a success message; gui-e2e's `paste` run found it (a 70-byte PNG arrived as 94 bytes). The other lossy ones (`hex.decode_str`, `net/url`, `csv`, `aes`'s text form) are not used on bytes in Flint [read].
- **Repro:** `tools/cfire-repros/cf-268/`.
- **Workaround in Flint:** `application.dropped_chunk` decodes with `base64.decode` and holds the bytes in a `str`. OSC 52's text still goes through `decode_str`: a clipboard holds text. Tagged `CF-268`.
- **Ideal:** `decode_str` fails on bytes that are not UTF-8, or says in its name that it is lossy.

### CF-269 · bug · `open`, **silent**: on Linux, writing to a connection the other side closed ends the process
- **At `v0.15.5` (milestone 114):** [ran] **Silent** (milestone 113's run on Zorin; the three guards read again in 114). Repro: `cf-269` (Linux).
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, Zorin; the `v0.14.1` sources pass `MSG_NOSIGNAL`]:** `src/net_tcp.cpp:1091`, `src/net_websocket.cpp:258` and `src/net_ipc.cpp:639` guard their `send` with `#ifdef MSG_NOSIGPIPE`, a name no system defines: Linux's is `MSG_NOSIGNAL`. macOS is covered by `SO_NOSIGPIPE` and Windows has no such signal, so only Linux is hit: SIGPIPE ends the process, with no message. The `serverfs` and `vault-server` suites died in the middle of a test on it. In a released `flint-vault-server` any client that hangs up while it is being answered could stop the server.
- **Repro:** `tools/cfire-repros/cf-269/` (Linux).
- **Workaround in Flint:** `src/adapters/nosigpipe/native/flint_nosigpipe.h`, included in every unit by the Linux pkg-config files: the binary's own `send`, libc's with `MSG_NOSIGNAL` added. Sockets only, so a pipe closed early (`flint ... | head`) still ends the CLI quietly. Tagged `CF-269`.
- **Ideal:** `MSG_NOSIGNAL` in the three places, and a test that writes to a closed peer on Linux.

### CF-270 · bug · `open`: `http.Server` closes on a refused body it has not read, and on Windows the client loses the answer
- **At `v0.15.5` (milestone 114):** [read] The server still closes on the unread body.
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

### CF-271 · missing · `open`: executables of one workspace compile the same package again, because every unit takes its executable's flags
- **At `v0.15.5` (milestone 114):** [ran] Two objects for one package. Repro: `cf-271`.
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, macOS, every compiler call traced; `v0.14.1` keys units the same way, read]:** a unit's key and command take all of its executable's flags (`filter_unit_cflags` in `src/buildsys.hpp`): the `-I` of each `PkgConfig` entry and `-DCFIRE_APP_ICON_PATH`. Flint's app adds seven `-I` and the icon to the CLI's, so 141 units (`domain`, `application`, `clicmd`, most adapters) compile twice in one `cfire build`: 475 s of compiler time, about 55 s on 11 cores, though `unit_domain__settings.cpp`, `unit_application__files.cpp` and `pkg_domain.hpp` are byte for byte the same in both.
- **Repro:** two executables in one `build.cf` over a shared package, one with an extra `PkgConfig` entry or an `Icon`: `CFIRE_VERBOSE=1 cfire build` recompiles the package for the second.
- **Workaround in Flint:** none. The same `PkgConfig` on both would link FreeRDP into the CLI, and the icon would still differ.
- **Ideal:** a unit with no C++ header in reach takes no `PkgConfig` `-I`, one with some takes only its imports'; the icon's define goes to the one unit that reads it (`detail/cfire_main.hpp`).

### CF-272 · missing · `open`: a build reads the C++ headers of `import cpp` one after another, and again for each executable
- **At `v0.15.5` (milestone 114):** [ran] The header is read once per executable. Repro: `cf-272`.
- **Seen (milestone 113, 2026-12-23) [ran, `v0.15.5`, macOS, traced; `v0.14.1` the same]:** `clang -ast-dump=json` runs once per header, one at a time, before any unit compiles: 30 s for the CLI and 67 s for the app, on one core of 11. A `cfire build` that finds every binary in its cache still spends 105 s, most of it here. The index is kept in the workspace's `.cfire/cache/ast`, so only a clean tree pays it.
- **Repro:** `rm -rf .cfire` at Flint's root, then `cfire build` twice removed the same way: the second compiles nothing and takes 105 s.
- **Workaround in Flint:** none.
- **Ideal:** the headers read in parallel, and the index keyed by the header's content and the flags it needs, so a second executable finds it.

### CF-273 · bug · `open`, **silent**: reading a map kept in a struct field copies the whole map (Flat-C11 backend)
- **Seen (milestone 114, 2026-12-23) [ran, `v0.15.5`, macOS]:** `r.rank.contains(k)` and `r.rank.get(k)`, with `rank` a `collections.Map` field, lower to `cfire_col_map_clone` before each read, so a loop that fills the map is quadratic: 10, 41 and 176 ms for 500, 1000 and 2000 keys on Flat-C11, against 0, 1 and 0 on the C++ backend; 4.2 s for 4000. The result is right, only slow: Flint's password-strength test ran past 100 s.
- **Repro:** `tools/cfire-repros/cf-273/` with `REPRO_BACKEND=c`.
- **Workaround in Flint:** none needed (C++ backend, D-217).
- **Ideal:** a read through a field borrows the map, as a local's does.

### CF-274 · bug · `open`: `json.parse[T]` of a type from another package does not compile (Flat-C11 backend)
- **Seen (milestone 114, 2026-12-23) [ran, `v0.15.5`, macOS]:** `json.parse[domain.MobilePairPayload](…)` in `src/application/mobile_pair_phone.cf` lowers to a function that names a C type never declared (`cfire_ty_…`); clang stops and cfire reports `cfire/INTERNAL-BACKEND-ERROR`. It is what stops Flint's `application` package on Flat-C11.
- **Repro:** `tools/cfire-repros/cf-274/` with `REPRO_BACKEND=c`.
- **Workaround in Flint:** none needed (C++ backend).
- **Ideal:** the type is declared where it is used.

### CF-275 · missing · `open`: the opaque pointer `import c` returns cannot be kept in a struct
- **Seen (milestone 114, 2026-12-23) [ran, `v0.15.5`, macOS, both backends]:** a field `handle: *mut c.counter` is refused (`cfire/RAW-POINTER`), though a local of that type is fine. Every handle Flint keeps (an SSH session, a database, a socket) lives in a struct, so its adapters cannot move from `import cpp` to `import c` as they are.
- **Repro:** `tools/cfire-repros/cf-275/`.
- **Workaround in Flint:** none (it uses `import cpp`). A C header can hand out an `i64` in place of the pointer, at the cost of its type.
- **Ideal:** an opaque C handle as a field, as `import cpp` allows, or a named wrapper with a destructor.

### CF-276 · missing · `open`: a generic method is refused by Flat-C11
- **Seen (milestone 114, 2026-12-23) [ran, `v0.15.5`, macOS]:** `fn (mut self: Report) add_all[T: Named](items: []T)` builds on the C++ backend and is an "unsupported method" on Flat-C11. A generic function is fine. Flint has one such method, `MergeReport.report_diff` in `src/domain/merge.cf`; with it as a function, `domain` builds on Flat-C11.
- **Repro:** `tools/cfire-repros/cf-276/` with `REPRO_BACKEND=c`.
- **Workaround in Flint:** none needed (C++ backend).
- **Ideal:** the same lowering as a generic function's.

### CF-277 · bug · `open`: a `listen` refused for its address leaves its socket open
- **Seen (milestone 113, 2026-12-22; its own entry since milestone 114) [ran, `v0.15.5`, macOS, both backends]:** `net.listen(0, "not-an-address")` returns its error and leaks one descriptor, which the test runner reports.
- **Repro:** `tools/cfire-repros/cf-277/`.
- **Workaround in Flint:** none needed: `flint-vault-server` ends when it cannot listen.
- **Ideal:** the socket is closed on every failed path.

## Stays so

Old or declined, and not asked for again. Each names what Flint does instead.

### CF-003 · improvement · `stays so`: high-throughput / binary event channel
- **At `v0.15.5` (milestone 114):** [read] No binary channel; declined by cfire. Flint's terminal output stays base64 in text events.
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

### CF-005 · missing · `stays so`: SSH client module
- **At `v0.15.5` (milestone 114):** [read] No SSH module; declined by cfire. Flint stays on libssh. Shim: `src/adapters/ssh/keys.cf`, `src/adapters/ssh/libssh.cf`, `src/adapters/ssh/link.cf`, `src/adapters/ssh/link_test.cf` and 7 more.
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

### CF-006 · missing · `stays so`: vetted crypto: Argon2id, XChaCha20-Poly1305
- **At `v0.15.5` (milestone 114):** [read] `ext:crypto/sodium` has no constant-time compare, and Flint's primitives stay in its own adapter (Principle 4). Shim: `src/adapters/crypto/kx.cf`, `src/adapters/crypto/native/flint_sodium.hpp`, `src/adapters/crypto/sodium.cf`.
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

### CF-007 · missing · `stays so`: encrypted SQLite in `ext:db/sqlite`
- **At `v0.15.5` (milestone 114):** [read] `ext:db/sqlite` opens no encrypted file and takes no cipher settings. Flint stays on SQLCipher. Shim: `src/adapters/vault/native/flint_sqlcipher.hpp`, `src/adapters/vault/rekey.cf`, `src/adapters/vault/sqlcipher.cf`, `src/adapters/vault/sqlcipher_test.cf`.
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

### CF-008 · missing · `stays so`: OS keychain module
- **At `v0.15.5` (milestone 114):** [read] `core:keychain` still shells out to `secret-tool` on Linux, and has no access option for the signed apps (D-170). Flint keeps its own adapter. Shim: `src/adapters/keychain/keychain.cf`, `src/adapters/keychain/native/flint_keychain.hpp`.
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

### CF-018 · improvement · `stays so`: the `cfire test` fd-leak canary has no opt-out
- **At `v0.15.5` (milestone 114):** [read] Declined by cfire: no opt-out for the descriptor canary. Flint's tests close what they open. Shim: `src/adapters/keychain/keychain_test.cf`.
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

### CF-024 · missing · `stays so`: CLI building blocks: argv, positional args, stderr
- **At `v0.15.5` (milestone 114):** [ran] `os.args`, `os.exit`, `os.cwd` and the standard streams are cfire's, and Flint uses them. What is left has no place in `core:os`: a capture of output per request, prompts on `/dev/tty` and the console, a stderr writer that flushes stdout first, the executable's folder. Shim: `src/adapters/process/native/flint_process.hpp`, `src/adapters/process/process.cf`.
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

### CF-026 · missing · `stays so`: concurrency primitives beyond `async.scope` and channels
- **At `v0.15.5` (milestone 114):** [read] No recursive lock and no wait on several channels; declined by cfire. The SSH shim keeps its own mutex per hop. Shim: `src/adapters/ipc/ipc.cf`, `src/adapters/relaysocket/native/flint_relay_ws.hpp`, `src/adapters/relaysocket/system_socket.cf`, `src/adapters/ssh/libssh.cf` and 14 more.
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

### CF-042 · missing · `stays so`: no terminal raw mode, window size or signal handlers
- **At `v0.15.5` (milestone 114):** [read] Raw mode, the window's size and signals exist; nothing tells a program the window was resized. Flint keeps its terminal shim. Shim: `src/adapters/process/native/flint_process.hpp`, `src/adapters/process/process.cf`.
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

### CF-043 · missing · `stays so`: no socketpair, poll or threads for a byte-stream bridge
- **At `v0.15.5` (milestone 114):** [read] Declined by cfire. Flint keeps its byte bridge. Shim: `src/adapters/ssh/link.cf`, `src/adapters/ssh/native/flint_ssh.hpp`.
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

### CF-050 · improvement · `stays so`: the headless WebView runner throttles timers
- **At `v0.15.5` (milestone 114):** [read] The macOS runner is the same: a window at (-2000, -2000), ordered back, its timers left to WebKit. Flint's page checks run in a real window.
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

### CF-051 · missing · `stays so`: a webui app on macOS has no menu bar
- **At `v0.15.5` (milestone 114):** [read] A standard menu exists, with no opt-out (CF-073). Flint sets its own after it.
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

### CF-053 · missing · `stays so`: no clipboard API in `ext:webui` (or anywhere in cfire)
- **At `v0.15.5` (milestone 114):** [read] The clipboard is text only; images are declined by cfire. Flint keeps its clipboard shim. Shim: `src/adapters/uievents/clipboard.cf`.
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

### CF-073 · bug · `stays so`: webui's built-in macOS menu takes ⌘W from the page, with no opt-out
- **At `v0.15.5` (milestone 114):** [read] webui's menu still takes ⌘W with no opt-out; declined by cfire. Flint replaces the menu once the loop runs. Shim: `src/adapters/uievents/native/flint_gui.hpp`, `src/adapters/uievents/webui_sink.cf`.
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

### CF-074 · bug · `stays so`: `cfire ide claude` writes LSP files Claude Code never loads
- **At `v0.15.5` (milestone 114):** [read] `cfire ide claude` still writes the same three files. Installing the plugin from cfire's marketplace works, and Flint needs nothing else.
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

### CF-077 · gap · `stays so`: `ext:webui` file dialogs are macOS-only and silently return "" on Linux
- **At `v0.15.5` (milestone 114):** [read] The dialogs still return `""` both for "cancelled" and for "no dialog here". Flint keeps its adapter. Shim: `src/adapters/uievents/dialogs.cf`, `src/adapters/uievents/native/flint_dialog.hpp`.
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

### CF-084 · missing · `stays so`: no way to hear screen lock, sleep or idle from the OS
- **At `v0.15.5` (milestone 114):** [read] Declined by cfire. Flint keeps its shim for lock, sleep and idle. Shim: `src/adapters/uievents/native/flint_sysevents.hpp`, `src/adapters/uievents/sysevents.cf`.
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

### CF-089 · bug · `stays so`: the descriptor-leak check is off for any package with `import cpp`
- **At `v0.15.5` (milestone 114):** [read] The descriptor check is still off for a package with a foreign import; cfire's choice.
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

### CF-092 · missing · `stays so`: no way to read another process's parent, start time or executable
- **At `v0.15.5` (milestone 114):** [read] Nothing in `core:os` reads another process. Flint keeps its shim (Principle 13). Shim: `src/adapters/ipc/native/flint_peer.hpp`, `src/adapters/ipc/peer.cf`.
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

### CF-093 · missing · `stays so`: no presence check (Touch ID, polkit, Windows Hello)
- **At `v0.15.5` (milestone 114):** [read] `authenticate_biometric` exists for Apple systems only; no polkit and no Windows Hello. Flint keeps its shim (Principle 12). Shim: `src/adapters/keychain/keychain.cf`, `src/adapters/keychain/native/flint_keychain.hpp`, `src/adapters/uievents/native/flint_presence.hpp`, `src/adapters/uievents/presence.cf`.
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

### CF-107 · bug · `stays so`: `File.read_bytes(n)` now fails on a file longer than `n`
- **At `v0.15.5` (milestone 114):** [ran] By design: the parameter is a cap, now documented as `max_bytes`, and a longer file is an error. Flint calls `read_exact`.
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

### CF-108 · improvement · `stays so`: cfire's backlog reuses Flint's entry numbers
- **At `v0.15.5` (milestone 114):** [read] Numbering only: from CF-086 on, a number in cfire's own planning files is another thing than the same number here. The brief says so.
- **What happened:** cfire's commits `b3909cc` and `9cb6f7a` name their work "CF-086..CF-088"
  and "CF-089" (the `core:`/`ext:` split, `ai.Agent`, `ai.Client`, unified I/O), while Flint's
  CF-086..CF-089 are other entries (`make install`, the simdjson check, enum `==`, the leak
  check), all still open. Reading the commit log, they look answered.
- **Ideal:** one numbering: cfire's own items under another prefix, or a note in the commit
  when a number is not Flint's.

### CF-110 · missing · `stays so`: no way to keep a call's value and its error and go on
- **At `v0.15.5` (milestone 114):** [ran] An `or` block that does not leave is still refused; `match` keeps both the value and the error, and Flint uses it.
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

### CF-111 · missing · `stays so`: the macOS headless runner cannot resize its window
- **At `v0.15.5` (milestone 114):** [read] The macOS test runner still sets no `platform_set_size`. Flint's page checks run in a real window.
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

### CF-112 · missing · `stays so`: no way to wait on several sockets at once
- **At `v0.15.5` (milestone 114):** [ran] Declined by cfire: no wait on several sockets. Flint's tunnels keep their poll. Shim: `src/adapters/ssh/native/flint_tunnel.hpp`, `src/adapters/ssh/tunnels.cf`, `src/adapters/ssh/tunnels_test.cf`.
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

### CF-114 · missing · `stays so`: no way to ask which process holds a port
- **At `v0.15.5` (milestone 114):** [read] Nothing says which process holds a port. Flint keeps its shim. Shim: `src/adapters/ssh/native/flint_tunnel.hpp`, `src/adapters/ssh/tunnels.cf`.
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

### CF-117 · bug · `stays so`: `cfire fix` makes changes that alter behaviour or are not fixes
- **At `v0.15.5` (milestone 114):** [read] Flint never runs a plain `cfire fix`; `--only <code>`, with its diff read, is what it uses. The `try` it misplaces is CF-198.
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

### CF-119 · missing · `stays so`: no RDP client; winpr's `byte` clashes with the prelude
- **At `v0.15.5` (milestone 114):** [read] No RDP client in cfire. Flint stays on FreeRDP. Shim: `src/adapters/pkgconfig/darwin/flint-rdp.pc`, `src/adapters/pkgconfig/linux/flint-rdp.pc`, `src/adapters/pkgconfig/windows/flint-rdp.pc`, `src/adapters/rdp/native/flint_rdp.hpp` and 3 more.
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

### CF-126 · missing · `stays so`: `ext:webui` has one window per `App` and no list of screens
- **At `v0.15.5` (milestone 114):** [read] Still one window per `App` and no list of screens; declined by cfire until a second program needs it. The costliest gap by lines: Flint opens its own webviews for RDP on several monitors. Shim: `src/adapters/uievents/monitors.cf`, `src/adapters/uievents/native/flint_monitors.hpp`, `src/adapters/uievents/native/flint_window_frame.hpp`, `src/adapters/uievents/window_frame.cf`.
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

### CF-136 · missing · `stays so`: `core:fs` has no realpath (and no symlink)
- **At `v0.15.5` (milestone 114):** [read] `fs.realpath` exists and Flint uses it; symbolic links are CF-171. Shim: `src/adapters/process/local_fs_test.cf`.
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

### CF-138 · missing · `stays so`: no way to run work on another thread from cfire
- **At `v0.15.5` (milestone 114):** [ran] Tasks run on threads, and join at their scope's end; one that outlives its caller is declined. Flint's session threads stay native.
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

### CF-148 · missing · `stays so`: `[]byte` has no `clone()`
- **At `v0.15.5` (milestone 114):** [ran] `.clone()` is refused with a hint that says what to write (`[..]`); declined by cfire.
- **Seen (milestone 43) [ran, macOS, `c5b1d4b`]:** `key.clone()` on a `[]byte` fails in C++
  ("no member named 'clone'"). Assigning a slice copies it already, so it is only the
  spelling a reader expects for an explicit copy.
- **Workaround:** `copy_of_bytes` in `src/adapters/vault/store.cf`.
- **Ideal:** `clone()` on slices, or a diagnostic pointing at plain assignment.

### CF-160 · missing · `stays so`: no `.cf` type for a copyable, non-owning C handle
- **At `v0.15.5` (milestone 114):** [read] No such type; a native class that owns nothing is cfire's advice, and what Flint has. Shim: `src/adapters/vault/native/flint_db.hpp`, `src/adapters/vault/sqlcipher.cf`.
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

### CF-168 · missing · `stays so`: a folder cannot be flushed on Windows
- **At `v0.15.5` (milestone 114):** [read] A rename on Windows is written through; a folder cannot be flushed there (declined by cfire). Flint's shim says so. Shim: `src/adapters/serverfs/native/flint_server.hpp`, `src/adapters/serverfs/store.cf`.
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

### CF-171 · gap · `stays so`: `core:fs` has no symbolic links
- **At `v0.15.5` (milestone 114):** [read] No symbolic links in `core:fs`; declined by cfire. Flint keeps its shim. Shim: `src/adapters/clilink/clilink.cf`, `src/adapters/clilink/native/flint_clilink.hpp`.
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

### CF-175 · gap · `stays so`: no detached process, no process list, no process liveness
- **At `v0.15.5` (milestone 114):** [read] Declined by cfire. Flint keeps its shim (Principle 15). Shim: `src/adapters/process/native/flint_update.hpp`, `src/adapters/process/update.cf`, `src/adapters/process/update_test.cf`.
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

### CF-177 · bug · `stays so`: a generic call's `mut` and struct arguments lowered as `str(...)`
- **At `v0.15.5` (milestone 114):** [read] Never reduced to a repro, and not seen again. The inlined statements stay.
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

### CF-178 · gap · `stays so`: no Windows registry, no way to change the user's environment
- **At `v0.15.5` (milestone 114):** [read] Declined by cfire. Flint keeps its shim. Shim: `src/adapters/clilink/clilink.cf`.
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

### CF-180 · gap · `stays so`: no file owner, no uid lookup, no `openat`/`O_NOFOLLOW`, and `os.command` has no deadline
- **At `v0.15.5` (milestone 114):** [read] Declined by cfire. Flint's root helper keeps its shim (Principle 17). Shim: `src/adapters/rootupdate/native/flint_root_update.hpp`, `src/adapters/rootupdate/rootupdate.cf`.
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

### CF-190 · missing · `stays so`: nothing in `core:os` says which processes hold a file open
- **At `v0.15.5` (milestone 114):** [read] Declined by cfire. Flint keeps its shim. Shim: `src/adapters/process/update.cf`.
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

### CF-194 · missing · `stays so`: nothing in `core:os` points stdin elsewhere
- **At `v0.15.5` (milestone 114):** [read] Nothing points stdin elsewhere. Flint keeps its shim. Shim: `src/adapters/process/process.cf`.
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

### CF-195 · bug · `stays so`: a type from an imported package, used without its package name, is "a local type"
- **At `v0.15.5` (milestone 114):** [ran] Still refused, now with the right name in the message (`did you mean 'dom.Settings'`). Qualified names are cfire's rule, and Flint's.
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

### CF-242 · missing · `stays so`: no ECDSA P-256 verification in `core:crypto`
- **At `v0.15.5` (milestone 114):** [read] No P-256 in `core:crypto`. Flint verifies the phone's signature with OpenSSL. Shim: `src/adapters/p256/native/flint_p256.hpp`, `src/adapters/p256/verifier.cf`, `src/adapters/pkgconfig/darwin/flint-p256.pc`, `src/adapters/pkgconfig/linux/flint-p256.pc` and 1 more.
- **Seen (2026-12-02, mobile milestone 17 on the `mobile` branch, DM-033) [`v0.13.3`]:** the desktop checks a phone's approval signature, ECDSA P-256 with SHA-256 over the approval's bytes (the Secure Enclave signs only P-256), and `cfire_stdlib_lookup` finds no ECDSA, P-256 or `secp256r1` in the stdlib; `core:crypto` covers what libsodium does (Ed25519, X25519, BLAKE2b, AEADs), none of which is P-256.
- **Repro:** `cfire mcp`'s `cfire_stdlib_lookup` for `ecdsa`, `p256`, `secp256r1` at `v0.13.3`: no match.
- **Workaround (mobile milestone 17):** an OpenSSL shim, `src/adapters/p256/native/flint_p256.hpp` (EVP: the X9.63 public key through `EVP_PKEY_fromdata`, `EVP_PKEY_public_check`, `EVP_DigestVerify`), linked through its own pkg-config file (`flint-p256`, `Requires: libcrypto`) by the desktop app only; the raw `r ‖ s` to DER with a low `s` stays in pure cfire. Tagged `CF-242`. On iOS the app verifies with Security.framework (the branch's CFI-006).
- **Ideal:** `crypto.p256_verify(public_key: []byte, message: []byte, sig: []byte) -> bool` (SHA-256, raw `r ‖ s` or DER), with an option to refuse a high `s`.

### CF-258 · bug · `stays so`: the GUI's `reflect` unit includes every package's native headers at once
- **At `v0.15.5` (milestone 114):** [read] One unit still holds every package's header. Flint's rename of objc's `BOOL` stays; never reduced to a repro. Shim: `src/adapters/uievents/native/flint_clipboard.hpp`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.2`, macOS]:** the desktop app's build stopped in `shards/main/unit_main__reflect.cf`, which includes `pkg_main.hpp`, which includes each package's header: `pkg_rdp.hpp` (FreeRDP's winpr, `typedef signed char BOOL` on Apple) and `pkg_uievents.hpp` (`flint_clipboard.hpp`'s `<objc/message.h>`, `typedef bool BOOL` on arm64): "typedef redefinition with different types ('bool' vs 'signed char')". On `v0.14.1` the same headers built, each package in its own unit. A two-package test with clashing typedefs fails on both versions (a test is one unit), so it is no repro of the change; the repro is Flint's own GUI build before the workaround.
- **Workaround in Flint:** `flint_clipboard.hpp` renames objc's BOOL while it includes the objc headers (`#define BOOL flint_objc_BOOL` … `#undef BOOL`); Flint uses neither BOOL there. The app itself is Objective-C++ again (CF-264), where winpr takes objc's `BOOL` and the rename is off; it serves the units built as plain C++. Tagged `CF-258`.
- **Ideal:** a unit includes only the packages it reads, or reflection does not pull in native headers.

### CF-267 · gap · `stays so`: `core/webui.hpp` no longer declares WebView2's interfaces on Windows
- **At `v0.15.5` (milestone 114):** [read] The names are cfire's internals. Flint includes the header itself, until CF-126. Shim: `src/adapters/uievents/native/flint_monitors.hpp`.
- **Seen (milestone 113, 2026-12-22) [ran, `v0.15.5`, the Windows VM; `v0.14.1` had them]:** webui moved into a compiled archive, and `core/webui.hpp` includes `webui/windows_webview2.hpp` only for cfire's own tests. Flint's monitor windows (milestone 38) open their own WebView2 with cfire's declarations (`cfire::webui::detail::ICoreWebView2`, `wv2_handler`): "no member named 'ICoreWebView2' in namespace 'cfire::webui::detail'". The names are cfire's internals, so this is no broken promise.
- **Repro:** none; the include is the whole of it.
- **Workaround in Flint:** `flint_monitors.hpp` includes `core/webui/windows_webview2.hpp` itself on Windows. Tagged `CF-267`.
- **Ideal:** more than one window in `ext:webui`, so Flint needs no WebView2 of its own.
