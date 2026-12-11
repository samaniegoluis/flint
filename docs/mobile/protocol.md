# Flint mobile — the protocol

How the phone, the open vault server and the desktop talk: pairing, the sealed messages,
the exact bytes the phone signs, the relay the server adds, and how each side knows the
other is there.
Written in milestone 4 of [spec 1](spec-1.md), before any code. Spec 2 builds it; this page
is what the code and its tests are checked against.

What the app is and why: `../flint-cloud/docs/mobile-approver.md`. The decisions this page
rests on: DM-005 (the signing key), DM-008 (what the server carries), DM-009 (what the
phone may see), DM-010 (the phone's approval as presence), DM-011 (what reaches the phone),
DM-012 (how the owner confirms an Allow), DM-013 (WebSocket, and state only while a phone
is there), DM-014 (the live view of a grant), all in [`decisions.md`](decisions.md).

**Revised after milestone 4** (DM-012 to DM-014): the relay was first written for polling,
on the belief that the server could hold no connection. cfire 0.12.7's `http.Server`
serves WebSockets on threads of their own (checked with a probe), so the relay is a
WebSocket and polling stays only as a fallback. That needs `main` to move
`flint-vault-server` onto `http.Server` first (§7).

In this page "Face ID" stands for the owner's authentication on the phone: Face ID or
Touch ID first, the device passcode as the fallback (DM-012).

## In one picture

```
 desktop Flint                    flint-vault-server                    iPhone
 ─────────────                    ──────────────────                    ──────
 Approval waits ── seal(request) ─▶ mailbox (memory) ── WebSocket ────▶ shows the ticket
                                                                        Face ID → P-256 sig
 verify sig    ◀── WebSocket ───── mailbox (memory) ◀── seal(answer) ── 
 grant, as today
```

- **The server relays sealed bytes and decides nothing.** It routes by ids, keeps queues
  in memory, and can delay or drop a message, never read, forge or replay one.
- **The desktop decides everything.** It rebuilds what the phone signed from its own
  pending approval and verifies the signature; the phone's answer carries no command,
  host or duration the desktop would trust.
- **The phone shows and signs.** It never holds a vault, a key from one or a secret
  from one (Principle 1, DM-009), and its signing key never leaves it (Principle 2).

## Contents

1. [Actors, keys and what each sees](#1-actors-keys-and-what-each-sees)
2. [Pairing](#2-pairing)
3. [Sealed messages](#3-sealed-messages)
4. [The messages](#4-the-messages)
5. [What the phone signs](#5-what-the-phone-signs)
6. [How the desktop checks an answer](#6-how-the-desktop-checks-an-answer)
7. [The relay](#7-the-relay)
8. [Presence and a machine's state](#8-presence-and-a-machines-state)
9. [The signing key (DM-005)](#9-the-signing-key-dm-005)
10. [What the design shows, and where it comes from](#10-what-the-design-shows-and-where-it-comes-from)
11. [What the desktop and the server must add](#11-what-the-desktop-and-the-server-must-add)

Conventions: byte strings in messages are **base64url without padding**; times are
**Unix milliseconds**; ids are lowercase hex; every hash is **BLAKE2b-256**
(libsodium's `crypto_generichash`, 32 bytes, no key) of a context string followed by the
data, so a hash made for one use never matches another.

---

## 1. Actors, keys and what each sees

| Key | Kind | Lives | Used for |
|---|---|---|---|
| Desktop box key `D` | X25519 (libsodium), one per machine | the desktop's Flint config, encrypted like the activity file | receiving the pairing offer; the session keys |
| Phone box key `P` | X25519 (libsodium), one per paired machine | the phone's Keychain, `ThisDeviceOnly`, no Face ID | the session keys (reading a ticket needs no Face ID) |
| Phone signing key `S` | **P-256 in the Secure Enclave** (DM-005), one per paired machine | the Secure Enclave, `.userPresence` (DM-012) | signing an Allow, behind Face ID, Touch ID or the passcode |
| Session keys `k_m2p`, `k_p2m` | from `crypto_kx` over `D` and `P` | both ends, derived when needed | sealing every message, one key per direction |
| Vault token | the server's bearer token (milestone 42) | the desktop only | the desktop's relay calls |
| Device token | 32 random bytes, issued at pairing | the phone's Keychain; the server keeps its hash | the phone's relay calls; reaches the relay only |

One key set per (phone, machine): unpairing one machine never touches another (B1.3, B8.4).

| Party | Sees | Never sees |
|---|---|---|
| Desktop | everything it already has | the signing key's private part |
| Phone | the metadata of a request, a grant and the activity log: caller, command, host alias, jump host, user, root, times, outcomes (DM-009) | a password, a key, the master password, the vault, a secret value, a command's output |
| Server | machine ids, device ids, message sizes and times, when a machine was last seen, the hash of each device token | anything inside a sealed message: no command, host, caller, state or count |

A command's **output never leaves the desktop** (B5.3: "Metadata only").

## 2. Pairing

The desktop shows a QR code in *Settings → Phone → Pair a phone* (B1.1); the phone scans
it, both show a 12-digit code, the person checks they match (B1.2) and confirms on both.

### 2.1 The payload

```
flint-pair:1:<base64url of the JSON below>
```

```json
{"u":"https://sync.example.dev","m":"5d1a9e0c7b3f42e8a6c1d0f9b2e4a7c3",
 "p":"7e3b0d9c4a5f4e21b8c6d1a0f3e2b5c4","s":"<32 bytes>","k":"<D, 32 bytes>",
 "e":1795689960000}
```

| Key | Field | Notes |
|---|---|---|
| `u` | server URL | the vault server the desktop already syncs with; `https://` (Principle 14's rule: `http://` only for `localhost`) |
| `m` | machine id | 16 random bytes, made once per machine, registered with the relay (§7) |
| `p` | pairing id | 16 random bytes; the server knows it, to route the offer |
| `s` | pairing secret | 32 random bytes; **never sent to the server**: it proves the offer came from whoever saw the QR |
| `k` | desktop box key `D` | its public part |
| `e` | expiry | 10 minutes after the QR is shown; the pairing route forgets it then |

The `1` is the payload's version; a phone refuses any other. The QR holds no name, OS or
vault detail: those arrive sealed, in `hello`.

### 2.2 The exchange

1. **Desktop** registers the pairing: `POST /v1/relay/pairings` with the vault token,
   `{machine, pairing, expires}` (§7). Shows the QR.
2. **Phone** scans it, makes `P` (Keychain) and `S` (Secure Enclave; making it needs no
   Face ID, every use does), and builds the offer:

   ```json
   {"v":1,"pairing":"7e3b…","box":"<P public>","sign":"<S public, 65-byte X9.63>",
    "name":"iPhone","mac":"<32 bytes>"}
   ```

   `mac` = BLAKE2b-256 keyed with the pairing secret `s` over
   `"flint/mobile-pair-offer/v1" ‖ lp(D) ‖ lp(P) ‖ lp(S) ‖ text(pairing) ‖ text(machine)`
   (`lp`, `text`: §5.1). The phone seals the offer to `D` with `crypto_box_seal` and sends
   it: `POST /v1/relay/pairings/<pairing>/offer`. The server answers with the new
   `device` id and `token`, not yet active.
3. **Desktop** fetches the sealed offer (`GET /v1/relay/pairings/<pairing>`), opens it,
   checks `mac` with `s`, and refuses it on any mismatch. A server that swaps the offer
   for its own cannot compute `mac` without `s`.
4. **Both** show the **pairing code**: BLAKE2b-256 of
   `"flint/mobile-pair-code/v1" ‖ lp(D) ‖ lp(P) ‖ lp(S) ‖ text(pairing)`, its first 8
   bytes as a big-endian integer mod 10¹², in three groups of four (`4821 7730 9152`).
   It catches another phone that scanned the same QR first.
5. **Codes match, on the desktop** → `POST /v1/relay/pairings/<pairing>/confirm` with the
   vault token and the `device` id: the server activates the device token for that
   machine, forgets the pairing, and the desktop stores `P`, `S` and the device id. Then
   it sends `hello` (§4).
   **Codes match, on the phone** only shows the next step; it waits for `hello`. Its
   token is refused at the WebSocket until the confirm, so the phone asks
   `GET /v1/relay/device` every few seconds (milestone 16, DM-050) and opens the socket
   once it says `active`; a `401` there means the desktop cancelled or the pairing ran out.
   **They don't match**, on either side: the desktop deletes the pairing
   (`DELETE /v1/relay/pairings/<pairing>`) and the phone deletes `P` and `S`.

The **machine's key fingerprint** shown later (B5.4, B8.4: `9F3A 51C0 77E2`) is the first
6 bytes of BLAKE2b-256(`"flint/mobile-key-id/v1" ‖ D`), in hex groups of four.

### 2.3 Unpairing and a changed face

- **Unpair on the phone** (B8.4): sends `unpair` sealed; the desktop unpairs it as its own
  *Unpair* does (`DELETE /v1/relay/devices/<device>` with the vault token, then its pairing
  file), and the phone deletes `P` and `S` on the `unpaired` frame (D-205: the server
  drops a deleted device's mailboxes, so a phone that deleted itself first would never
  reach an offline desktop). B8.4's Unpair (milestone 108) and a pairing replaced by a
  newer one of the same machine both leave this way (`leaving`, milestone 105): hidden at
  once, it sends `unpair` each time its machine is online,
  and after seven days without it deletes its own device with its token and forgets it.
  Grants already running keep going until they end (B8.4's copy); the desktop stops
  sending to that device.
- **Unpair on the desktop:** `DELETE /v1/relay/devices/<device>` with the vault token;
  the server closes the phone's WebSocket with an `unpaired` frame (a `410` on a
  fallback poll), and the phone shows the machine as unpaired.
- **Biometrics changed, or the passcode removed.** With `.userPresence` (DM-012) a face
  added keeps `S` working: whoever can unlock the phone can approve, as with Apple Pay.
  Removing the passcode deletes every Secure Enclave key bound to it: the machine must
  be paired again.

## 3. Sealed messages

### 3.1 Session keys

`crypto_kx`: the phone is the client, the desktop the server.

- Phone: `crypto_kx_client_session_keys(P, P_secret, D)` → `rx = k_m2p`, `tx = k_p2m`.
- Desktop: `crypto_kx_server_session_keys(D, D_secret, P)` → `rx = k_p2m`, `tx = k_m2p`.

The keys are static for the pairing: there is no forward secrecy. A stolen `P` or `D`
would open messages recorded before; they carry metadata, never a secret, and re-pairing
makes new keys. A ratchet is in [`ROADMAP.md`](../../ROADMAP.md) §11, not here.

### 3.2 The envelope

What the server sees and routes:

```json
{"v":1,"machine":"5d1a…","device":"c0ff…","dir":"m2p","seq":42,"slot":"queue",
 "nonce":"<24 bytes>","box":"<ciphertext>"}
```

| Field | Meaning |
|---|---|
| `v` | envelope version, 1 |
| `machine`, `device` | the pair it travels between |
| `dir` | `m2p` (machine to phone) or `p2m` |
| `seq` | per direction, starts at 1 and only grows; the receiver refuses a `seq` at or below the last it took in that `slot` |
| `slot` | `queue` (kept in order until delivered) or `state` (replaces the previous `state` message of this pair: states never pile up) |
| `nonce` | 24 random bytes |
| `box` | XChaCha20-Poly1305 (`crypto_aead_xchacha20poly1305_ietf`) of the padded message, with the header as additional data |

Additional data = `text("flint/mobile-msg/v1") ‖ text(machine) ‖ text(device) ‖ text(dir)
‖ u64(seq) ‖ text(slot)`: the server cannot move a message to another pair, flip its
direction, renumber it or change its slot.

Plaintext = the message's JSON (§4), padded with `sodium_pad` to a multiple of 512 bytes,
so the server cannot tell a short command from a long one by size.

Each end keeps the last `seq` it sent per direction, and the last it took per direction
and slot, in its own storage (the desktop beside the pairing, the phone in the Keychain
item), so a restart never reuses or accepts an old one. One taken per slot (milestone
107, D-208): the relay sends a mailbox's queue before its `state` slot (§7.1), so a
`state` sealed just before a queued message arrives after it; each slot's own counter
still refuses a repeat or a replay, and the slot is in the additional data, so a queued
message cannot be passed off as a state. A pairing kept before 107 starts its states at
the one `taken` it had. A locked desktop seals from a reserve above the last `seq` it kept
(§8, D-206).

### 3.3 What a message cannot prove

The seal proves a message came from the paired other end and was not changed. It does
**not** prove a person was there: `P` opens without Face ID. So:

- **An Allow is signed** with `S`, behind Face ID (§5). Only that signature makes a grant.
- **A Deny, a Stop, a log query and a live view are only sealed.** The design lets Deny go without
  Face ID (B8.2: "Deny from the Lock Screen"), and none of them can give anything: a
  forged one is no worse than a dropped message, which the server can always do.

## 4. The messages

Every message is a JSON object with a `type`. Fields marked † are additive to the
desktop's types today (§11).

### Machine → phone

**`hello`**: after pairing, and again on each new relay socket of the machine (milestone
108), so a Flint updated or a system upgraded since is what B8.4 shows.

```json
{"type":"hello","name":"MacBook Pro","os":"macOS 15","os_family":"macos",
 "battery":true,"flint":"0.37.0","key_id":"9f3a51c077e2","now":1795689660000}
```

`os_family` is `macos`, `linux` or `windows`; with `battery` it picks the icon (window
for Windows, laptop with a battery, server without one). `name` is the computer's name
as the OS gives it.

**`state`** (slot `state`): the machine as it is now. Sent by presence (§8): at once
when a phone of the pair comes online, then on every change while it stays (a request
arrives or closes, a grant opens or ends, the vault locks or opens, a command starts or
ends); while no phone is online, only when `pending` or `desk_waits` changes, so a
request waits in the slot. No periodic heartbeat.

```json
{"type":"state","now":1795689660000,"state":"wait","lock_wait_since":0,
 "pending":[<Request>],"desk_waits":0,"approve":true,"grants":[<Grant>],"recent":[<Line>, …],
 "alerts":"ntfy"}
```

| Field | Meaning |
|---|---|
| `now` | the desktop's wall clock when sent; the phone keeps `phone_now − now`, taken when the state arrives, as the offset it shows times with (mobile milestone 17: taken at each read, it grew with the state's age) |
| `state` | `wait`, `work`, `idle` or `lock` (§8). `off` is never sent: the phone derives it |
| `lock_wait_since` | with `lock`: when the oldest CLI started waiting for the vault to open (B4.4, B7.3: "Agent waits 8:40"); 0 for none |
| `pending` | every approval the phone may answer, oldest first, in full (below). The list is the truth: a request missing from it is closed |
| `desk_waits` | approvals waiting that only the desk can answer (DM-011): the phone says *waiting at the computer* |
| `approve` | *Approve from this phone* is on for this phone (mobile milestone 17, DM-059): off, every request is in `desk_waits` and home says where to turn it on (Settings → Phone); on, `desk_waits` holds only the kinds the phone cannot answer |
| `grants` | the live grants and root periods, in full (below) |
| `recent` | the newest 5 activity lines, newest first (home's tail) |
| `alerts` | milestone 108 (D-209): `ntfy` while this machine's Settings → Alerts are on with a topic, `""` while off; sent locked too (the setting is the machine's, not the vault's). Read-only on the phone (B8.2, B8.4); absent from a desktop before 108, which the phone reads as unknown |

**One frame** (milestone 108, D-209): a `state` is kept within 44 KiB before sealing. A
request's `argv` is never cut (the signature covers its hash, §5), so the newest requests
that do not fit are counted in `desk_waits` instead, and home's tail loses its oldest lines
if it still does not fit. Every request fits alone (`argv` is at most 16 KiB).

While the vault is locked, `pending`, `grants` and `recent` are empty: the desktop shows
nothing of a locked vault, here as in its own window (milestone 14).

A **Request** (one pending approval):

```json
{"id":"9f2c4e81a7d03b56","kind":"exec","caller":"Claude Code",
 "argv":["git","pull","--ff-only"],"host":"prod-api-01","jump":"bastion","user":"luis",
 "root":false,"has_password":false,"asked":1795689612000,"expires":1795689960000,
 "nonce":"<32 bytes>","durations":["once","15m","1h","4h","lock"]}
```

| Field | Source on the desktop |
|---|---|
| `id` | `Approval.id` |
| `kind` | `exec`, `sudo` or `read` (DM-011), from `Approval.need.action` |
| `caller` | `label_program(Approval.label)` ("Claude Code") |
| `argv` | `exec`/`sudo`: the remote argv as it will run, without Flint's `sudo --` (`SudoAsk.argv`; for a plain `exec`, `Approval.argv` †). `read`: one element, the CLI command as the window shows it (`Approval.command.text`) |
| `host` | `need.host`, the alias (`""` for `read`) |
| `jump` | the host's jump host alias at the time, `""` for none † |
| `user` | the login user (`SudoAsk.user`; for a plain `exec`, the host's user †) |
| `root` | `kind == "sudo"` |
| `has_password` | `sudo` only: Flint has the host's sudo password (`SudoAsk.has_password`). False → the phone cannot allow it (DM-011): the ticket says *Allow it at the computer* |
| `asked` | `Approval.created_ms` |
| `expires` | `Approval.deadline_ms`: at this time Flint denies it on the computer |
| `nonce` | 32 random bytes the desktop made for this request and this device † |
| `durations` | what the phone may offer now: `once 15m 1h 4h lock` for `exec` and `read`; for `sudo`, `once`, plus `2m 5m 15m` only while *Allow sudo for a while* is on |

A command whose argv is over 16 KB (milestone 15's cap) is never sent: it waits at the
desk, counted in `desk_waits`, so the phone never signs a command it was shown cut.

**How the phone writes the command** (mobile milestone 17, DM-056): a plain `exec` runs
its words joined by spaces on the remote shell, as Flint's window shows it, so the phone
shows that line as it is (`ls; rm -rf ~`); quoting each word would show something safer
than what runs. An `exec --sudo` runs each argument quoted by Flint, so its words are
quoted where they must be (`echo '$HOME'`); a `read`'s one element is shown as it is.
What is signed is the argv either way (§5.2).

**Only while the machine is online** (milestone 17): the phone shows a machine's
requests only while its Flint holds its socket (the `machine` frame, §7.1). A lock
clears every pending approval, and a `state` left in the slot by a machine gone offline
is not offered. Since v22 (milestone 106, D-204 (1)) the socket stays open while the
vault is locked, and its `state` says `lock` (§8).

A **Grant** (one live grant or root period):

```json
{"id":"a41c…","caller":"Codex","hosts":["CodeBox"],"all":false,"groups":[],"actions":["exec"],
 "root":false,"duration":"1h",
 "created":1795689180000,"expires":1795692780000,
 "approved":{"by":"phone","device":"c0ff…","at":1795689180000},"ran":14}
```

`expires` 0 = until the vault locks. `hosts` are aliases (`grant_view`). `all` (the
whole vault), `groups` (by path) and `actions` (`read`, `exec`, `write`; a root period
says `exec`) came with v22's milestone 106, so a grant with no host says what it covers;
a desktop before it sends none of them, which the phone reads as a command grant. `approved.by` is
`phone` (with the device that signed) or `desk` †. `ran` is how many activity lines carry
this grant's id.

A **Line** (one activity entry):

```json
{"id":1832,"at":1795689540000,"caller":"Claude Code","host":"prod-api-01",
 "jump":"bastion","command":"git pull --ff-only","root":false,"outcome":"allowed",
 "running":false,"exit":0,"took":2400,"waited":0,"grant":"a41c…","grant_duration":"1h",
 "request":"9f2c4e81a7d03b56","event":"","device":"c0ff…"}
```

| Field | Source |
|---|---|
| `id`, `caller`, `host`, `command` | `ActivityEntry` (`caller` through `label_program`); `command` as it ran, Flint's `sudo -- ` included for root |
| `at` | `ActivityEntry.at` × 1000 |
| `jump` | the jump host at the time † |
| `root` | the entry was an `exec --sudo` |
| `outcome` | `allowed`, `denied` or `expired` (`ActivityEntry.outcome`; its `timeout` is sent as `expired`, the design's word) |
| `running`, `exit`, `took` | `state == running`, `exit`, `duration_ms` |
| `waited` | how long it waited for an answer, 0 when it did not † |
| `grant`, `grant_duration` | the grant that allowed it, and that grant's duration † (it outlives the grant) |
| `request` | the approval it answered, if any † |
| `event` | `""` for a command; `grant_stopped` for the line a Stop leaves (B6.3) † |
| `device` | the paired phone that signed its approval or its Stop, `""` for this computer (milestone 107, D-207): the phone says *this iPhone* for its own id, *another phone* for any other, *at <machine>* for none † |

A `grant_stopped` line's `took` is how long the grant was open (B5.3s's *Ran*; 0 on a line
from before milestone 107).

**`answered`**: the desktop's reply to an `answer`, sent once it acted.

```json
{"type":"answered","request":"9f2c…","ok":true,"grant":<Grant or null>,"error":""}
```

`error` is one of `closed` (answered at the desk, withdrawn or already answered),
`expired`, `desk_only`, `no_password`, `periods_off`, `bad_duration` (a duration the
request did not offer, DM-024), `not_allowed` (phone approvals off on this machine),
`bad_signature`, `locked`. The phone shows the result screen from this
reply, not from its own guess: the end time it shows is the grant's real `expires`.

**`log_page`**: the answer to a `log_query`.

```json
{"type":"log_page","query":"q-7","lines":[<Line>, …],"more":true,"total":14,
 "hosts":["prod-api-01","db1","CodeBox"],"callers":["Claude Code","Codex"]}
```

`hosts` and `callers` are the values found in the queried period, for the filter's
choices (B5.2). `total` counts what matches. The desktop reads at most the newest 20,000
lines of the period (D-207); past that, older ones are not searched. `error` is `""`, or
`unavailable` when the activity file could not be read. A locked desktop opens nothing a
phone sends (§8), so a query waits until the vault opens; the phone sends none to a
machine whose state is `lock` and says its log is read once it is unlocked.
It also answers a `live` (below), with `query` set to `live:<id>`.
A page holds as many of its lines as keep the message within 44 KiB before sealing
(`MOBILE_MESSAGE_MAX`, so the sealed frame stays under the relay's 64 KiB, §7.1), at
least one; the rest set `more`, read with `before` as any next page. A `Line`'s
`command` is at most 4 KiB, ending in "…" when cut (milestone 107's owner check: a
week of an agent's heredocs was one frame too big and never left).

**`line`** (slot `queue`): one line of a live view (DM-014), as it starts and again as it
ends, with the same `id`: the phone replaces it.

```json
{"type":"line","live":"a41c…","line":<Line>}
```

### Phone → machine

**`answer`**: the only message that can give anything.

```json
{"type":"answer","request":"9f2c…","allow":true,"duration":"1h","sig":"<64 bytes>"}
```

`sig` is the P-256 signature of §5, raw `r ‖ s`. A deny is
`{"type":"answer","request":"9f2c…","allow":false}`, unsigned (§3.3).

**`log_query`**: B5.1–B5.5.

```json
{"type":"log_query","query":"q-7","from":1795219200000,"to":1795737600000,
 "hosts":["prod-api-01","db1"],"callers":["Claude Code"],"outcomes":["failed"],
 "before":0,"limit":50}
```

`outcomes` ⊂ `allowed`, `denied`, `expired`, `failed` (allowed, ran, exit ≠ 0). `before`
is the last line id of the previous page (0 for the first). `limit` ≤ 100. An optional
`grant` keeps only the lines that grant allowed (B6.1).

The log lives on the machine, never on the server: while the machine is `off` the phone
sends no query and shows *The log lives on forge: open Flint there to see it*; a query
with no answer in 10 s shows the same.

**`live`**: the live view of one grant, or of one request allowed once (DM-014).

```json
{"type":"live","grant":"a41c…"}            {"type":"live","request":"9f2c…"}
```

The desktop answers with a `log_page` of what already ran under it since it was given
(newest 50, `more` for *Show earlier*; every line that carries its id, the command its own
approval let run among them, logged when it asked), then a `line`
for each command that starts or ends under it, until `live_stop`
(`{"type":"live_stop"}`), the phone going offline (§8), or the grant ending; a request's view ends once its command has ended. A phone has one live
view at a time: a new `live` replaces the last. The desktop looks for new lines on each
turn of its relay loop (500 ms). The phone draws the page and the streamed lines apart:
*N earlier · new since you opened*. The result screen after an Allow (B3.4, B4.1c) opens
it by itself, so nothing that ran between the Allow and a look at the phone is missed;
there everything in its first page ran after the Allow (*Nothing earlier*).

**`stop`**: B6.2. `{"type":"stop","grant":"a41c…"}`. The desktop ends it as Settings →
Access does, logs the `grant_stopped` line, and sends a new `state`.

**`state_get`**: `{"type":"state_get"}`, the fallback's way to ask for a `state`; on a
WebSocket the phone coming online (§8) does the same.

**`alerts`**: `{"type":"alerts","on":true,"via":"ntfy","server":"https://ntfy.example","topic":"flint-ph-7k2q9xw4"}`,
the phone's alert choice for this machine (B1.2 "Alert me when an agent waits", B8.3).
The desktop publishes to it under Principle 19: one fixed line, "Flint needs your
approval", nothing else. Apple push comes with APNs (roadmap).
**Not built in v22 (D-204 (3)):** the phone shows each machine's ntfy alerts read-only
(set on the desktop, Settings → Alerts) and sends no `alerts`.

**`unpair`**: `{"type":"unpair"}`, before the phone deletes its keys.

## 5. What the phone signs

Principle 3: one canonical encoding, defined once, covered by tests. Spec 2 writes it in
the core (`domain`, pure cfire) and on the phone; both are tested against the vector in
§5.3.

### 5.1 Encoding

- `u32(n)`, `u64(n)`: big-endian, unsigned.
- `lp(bytes)` = `u32(len) ‖ bytes`.
- `text(s)` = `lp(UTF-8 of s)`, with no normalisation: the bytes as shown.
- `flag(b)` = one byte, `0x00` or `0x01`.
- `argv_bytes(argv)` = `u32(count) ‖ lp(arg₁) ‖ … ‖ lp(argₙ)`: each argument whole, so
  `["a b"]` and `["a","b"]` never encode the same.

### 5.2 The approval

```
approval = text("flint/mobile-approve/v1")
         ‖ text(machine)       machine id
         ‖ text(device)        device id: a signature for one phone never counts for another
         ‖ text(request)       Request.id
         ‖ text(kind)          exec | sudo | read
         ‖ lp(command_hash)    BLAKE2b-256("flint/mobile-command/v1" ‖ argv_bytes(argv))
         ‖ text(host)          alias, "" for read
         ‖ text(jump)          "" for none
         ‖ text(user)
         ‖ flag(root)
         ‖ text(duration)      once | 15m | 1h | 4h | lock   (root: once | 2m | 5m | 15m)
         ‖ u64(expires)        Request.expires, the desktop's clock
         ‖ lp(nonce)           Request.nonce, 32 bytes
```

The signature is **ECDSA P-256 with SHA-256** over these bytes (what the Secure Enclave's
`signature(for:)` computes), sent as raw `r ‖ s` (64 bytes). The desktop accepts only a
low-`s` signature or normalises it before verifying, so one approval has one valid
signature encoding.

Why each field (Principle 3: the request id, the command, the host, root, the duration,
an expiry and a nonce):

| Field | Without it |
|---|---|
| `machine`, `device` | an approval for one machine, or by one phone, could be replayed to another |
| `request` | an approval could answer a different request |
| `kind`, `root` | an exec approval could be read as root, or a read as an exec |
| `command_hash` | the command could change on the way; argv, not a string, so quoting cannot change it |
| `host`, `jump`, `user` | the same command could be pointed at another server, path or account |
| `duration` | "once" could become "until locked" |
| `expires` | an approval kept back could arrive after the agent gave up |
| `nonce` | the desktop's one-time challenge: the same approval cannot be used twice, even for a request with the same id |

The phone computes `command_hash` itself from the `argv` it displays; it never takes a hash
from the desktop. What it signs is what it showed.

### 5.3 Worked example

The ticket of B3.2: Claude Code asks to run `git pull --ff-only` on `prod-api-01` through
`bastion` as `luis`, not root; the owner picks 1 h. Machine
`5d1a9e0c7b3f42e8a6c1d0f9b2e4a7c3`, device `c0ffee11d2e34f56a7b8c9d0e1f2a3b4`, request
`9f2c4e81a7d03b56`, expiry 2026-11-26 10:46:00 UTC (`1795689960000`), nonce the bytes
`00 01 … 1f`.

```
argv_bytes   00000003 00000003 676974 00000004 70756c6c 00000009 2d2d66662d6f6e6c79
command_hash ae7280d020f247f2e9bc89c2cdaa15bf662e4361ff217c22613c639db03c665d
```

| Field | Bytes (hex) |
|---|---|
| domain | `00000017` `666c696e742f6d6f62696c652d617070726f76652f7631` |
| machine | `00000020` `3564316139653063376233663432653861366331643066396232653461376333` |
| device | `00000020` `6330666665653131643265333466353661376238633964306531663261336234` |
| request | `00000010` `39663263346538316137643033623536` |
| kind | `00000004` `65786563` |
| command_hash | `00000020` `ae7280d020f247f2e9bc89c2cdaa15bf662e4361ff217c22613c639db03c665d` |
| host | `0000000b` `70726f642d6170692d3031` |
| jump | `00000007` `62617374696f6e` |
| user | `00000004` `6c756973` |
| root | `00` |
| duration | `00000002` `3168` |
| expires | `000001a217765240` |
| nonce | `00000020` `000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f` |

248 bytes in all; their SHA-256, what ECDSA signs:

```
0167bd511e4e3bb4a0a75cb8df5d20bdceaaa96018fab5aed6d9519b01e02013
```

Signed with a **test key, never a real one**: private scalar
`3e3400debb7280f7cb31da6d52981273b72ec2cda933ebabbba6b4119b96632a` (SHA-256 of the
phrase `flint mobile protocol worked example: test key, never real`), public key

```
04ab6b33aac5c5fe5a3440e323c30cdf81eaf4e76d53d8d7f1ddd8440a9a0f2cbe
  908969a835d906bca30cdfa7fafbceee50b4322d5ef2eedec5f49dc021db13e7
```

a deterministic (RFC 6979, low-`s`) signature is

```
r c3bb52a98968a2f6632577c8854d53d1e2bcb0ee370c3591928093ba11be1d69
s 4d60a8de0c7badf1317c807eaea1d95338b2c9378121d0805b2763e8a880c482
```

It verifies with `openssl dgst -sha256 -verify` (checked when this page was written). The
Secure Enclave's signatures are randomised, so spec 2's tests check the bytes and the hash
exactly, and check that a signature *verifies*, not that it equals this one.

For a root request the same layout holds with `kind` `sudo`, `root` `01`, a duration of
`once`, `2m`, `5m` or `15m`, and the argv without `sudo --` (Flint adds it; B4.1 shows it).

## 6. How the desktop checks an answer

An `allow` makes a grant only after every step below, in order; the first that fails sends
`answered` with its `error` and changes nothing.

1. The envelope opens with `k_p2m` and its `seq` is new (§3.2).
2. *Approve from this phone* is on for this machine (DM-010; off by default) → else `not_allowed`.
3. The approval `request` is still pending → else `closed`; the desktop's clock is before
   its deadline → else `expired`.
4. Its kind reaches the phone (DM-011) → else `desk_only`; for `sudo`, Flint has the
   password → else `no_password`; a `2m`/`5m`/`15m` needs *Allow sudo for a while* on →
   else `periods_off`. The duration is one the request offered → else `bad_duration`
   (DM-024).
5. **Rebuild the approval bytes from the desktop's own approval** (its argv, host, jump,
   user, deadline and the nonce it made for this device) plus the answer's `duration`, and
   verify `sig` with this device's `S` → else `bad_signature`.
6. Mark the nonce used. Create the grant, root period or one-time allow exactly as
   `rpc_access_answer` does today, with the verified signature standing for the presence
   check (DM-010), `approved.by = phone`, and the same notices: a root period always
   notifies on the desktop.
7. Send `answered` with the grant, and a new `state`.

A deny skips 5 and 6: it sets the approval to denied, as the window's Deny does.

Spec 2 implements this check in the core: steps 2–4 in `domain.desk_precheck`, step 5 in
`application.desk_check_answer`, which spec 2's fake relay runs (DM-025); a locked vault
is checked right after step 2. Step 1 belongs to the relay.

The vault being locked closes nothing by itself: the approval stays pending and the
`state` says `lock` (D-134), and an answer that arrives then gets `locked`.

## 7. The relay

Additive routes on `flint-vault-server` (DM-006, DM-008), beside `/v1/vault` and
`/v1/vaults`. Nothing existing changes.

**Before the relay is built** (DM-013): the server must run on cfire's `http.Server`
(event loop, worker pool, `ServerLimits`, `Router.ws` with a thread per WebSocket) in
place of its own single-threaded loop, the CF-137 and CF-138 workarounds of milestone 42.
That change is `main`'s milestone 78 (v0.37.0, D-156), merged here: sync is sturdier (a
slow client no longer holds the others), but it serves through a plain handler with no
WebSocket, so the relay adds one (spec 3). A probe on cfire 0.12.7
showed it: two WebSockets open at once, a GET answered in 0 ms meanwhile, and a client
stalled mid-body answered `408` at its deadline.

### 7.1 The WebSocket

`GET /v1/relay/ws` (`wss://` behind the proxy, as the vault routes), one per end: the
desktop with the vault token, the phone with its device token, in `Authorization` at the
upgrade. Frames are JSON text:

| Frame | Direction | Meaning |
|---|---|---|
| an envelope (§3.2) | both | the server checks the pair and forwards it at once if the other end is online, else keeps it in the mailbox |
| `{"ctl":"ack","seq":42}` | to the server | the receiver took everything up to `seq`; the mailbox drops it |
| `{"ctl":"presence","device":"c0ff…","online":true}` | server → desktop | a phone of this machine came online or left (§8) |
| `{"ctl":"machine","machine":"5d1a…","online":false,"last_seen":1795689600000,"now":…}` | server → phone | a paired machine's Flint connected or left; on connect, one per machine |
| `{"ctl":"unpaired"}` | server → phone | this pairing was removed; the socket closes |

On connecting, an end gets its mailbox (queued envelopes, oldest first, and the `state`
slot) before anything new. The server pings every 25 s and drops an end that misses two
pongs. Control frames are in clear: they say only what the server knows anyway.

As built (milestone 13, DM-041):

- **Which end.** The desktop's socket names its machine, registered first:
  `GET /v1/relay/ws?machine=<machine>` with the vault token (`404` for a machine not
  registered). The phone's is known by its device token alone.
- **Acks.** The phone's `{"ctl":"ack","seq":n}` acknowledges its pair's `m2p` mailbox;
  the desktop's names the device, `{"ctl":"ack","device":"c0ff…","seq":n}`. An ack drops
  every queued envelope up to `seq` and the `state` slot if it is not newer. Until then
  the server sends an envelope again on every new socket of its end, so a socket that
  dropped mid-delivery loses nothing; the receiver's `seq` check (§3.2) drops a repeat.
- **On connecting**, after the 101: a phone gets one `machine` frame for its machine; a
  desktop one `presence` frame per phone online; then the mailbox.
- **The server checks the header, never the box:** `v` 1, the sender's own machine (and
  device, for a phone), `dir` its own (`m2p` from the desktop, `p2m` from a phone), `seq`
  ≥ 1, `slot` `queue` or `state`, `nonce` and `box` present. A desktop's envelope to a
  device just unpaired is dropped; anything else wrong closes the socket.
- **Close codes:** 1009 a message over 64 KB; 1008 a frame that is not an envelope or an
  `ack`; 4000 another socket of the same end took over (one socket per end); 4001 after
  `unpaired` (§2.3, also when `flint-vault-server relay remove` took the device away,
  within 5 s); 1001 two pings with nothing back. The server closes after its close frame
  and a read of up to a second (RFC 6455 §7.1.1).
- **The client** (milestone 14, DM-043), the same at both ends: it tries again after a
  drop, 1 s doubling to a minute (a 429 the minute), and stops for good on 401, 403 or
  404 at the upgrade and on 4000, 4001, 1008 or 1009, so a refused token is counted once
  in the gate. It acks what it took and acks a repeat again; frames sent while it is down
  wait, the newest 256, and go first.

### 7.2 The routes

| Route | Who | Does |
|---|---|---|
| `GET /v1/relay/ws` | either (its token) | the WebSocket of §7.1 |
| `POST /v1/relay/machines/<machine>` | desktop (vault token) | registers or refreshes a machine id; idempotent |
| `POST /v1/relay/pairings` | desktop | `{machine, pairing, expires}`: a pending pairing, memory only, ≤ 10 min |
| `POST /v1/relay/pairings/<pairing>/offer` | phone (no token: the pairing id is the capability, once) | stores the sealed offer; returns `{device, token}` inactive; a second offer for the same pairing is refused (`409`) |
| `GET /v1/relay/pairings/<pairing>` | desktop | the sealed offer, or `204` while none |
| `POST /v1/relay/pairings/<pairing>/confirm` | desktop | `{device}`: activates the device token for the machine; forgets the pairing |
| `DELETE /v1/relay/pairings/<pairing>` | desktop | cancels |
| `DELETE /v1/relay/devices/<device>` | either end | unpairs: drops the token, the mailbox and the slot |
| **Fallback** `POST /v1/relay/messages` | either | one envelope, when no WebSocket can be held |
| **Fallback** `GET /v1/relay/messages?machine=&device=&after=<seq>` | either | the mailbox after `after`, up to 64, acknowledging up to `after` |
| **Fallback** `GET /v1/relay/machines` | phone | `[{machine, online, last_seen}]` with the server's `now` |

The fallback is for an end that cannot hold a socket: the phone woken in the background
by a notification, or a proxy that refuses the upgrade. A phone that polls counts as
online for 30 s after each poll.

As built (milestone 13, DM-041; the fallback routes are not built yet):

| Route | Body | Answers |
|---|---|---|
| `POST /v1/relay/machines/<machine>` | none | `200 {machine}`; `507` past 32 machines |
| `POST /v1/relay/pairings` | `{machine, pairing, expires}` (ms) | `201`; `400` an expiry past now + 10 min or gone; `404` a machine not registered; `409` the pairing id taken; `429` 16 pending |
| `POST /v1/relay/pairings/<pairing>/offer` | `{"sealed": "<base64url>"}`, ≤ 4 KB | `201 {device, token}` (shown once); `404` no such pairing or expired (counted as a bad token); `409` offered already; `413`; `429` past 5 offers from a client in 10 min |
| `GET /v1/relay/pairings/<pairing>` | none | `200 {sealed, device}`, `204` while none, `404` |
| `POST /v1/relay/pairings/<pairing>/confirm` | `{device}` | `200 {device, machine}`; `400` another device; `409` no offer yet; `507` past 32 devices |
| `DELETE /v1/relay/pairings/<pairing>` | none | `204`, `404` |
| `DELETE /v1/relay/devices/<device>` | none | `204`; `403` a phone naming another device; `404` |
| `GET /v1/relay/device` (milestone 16) | none; the phone's device token | `200 {device, machine, state}`: `pending` while its offer waits for the desktop's confirm, `active` once confirmed; `401` (counted in the gate) for a token neither, as a cancelled or expired pairing's |

Every route goes through the gate as the vault routes do (`429` and `Retry-After`; ten
bad tokens lock a client out of both). A device token on a desktop's route is `403`, on
a vault route `401`. A 405 names the route's own methods in `Allow`.

### 7.3 What the server keeps and its caps

- **Auth.** The desktop uses the vault token it already has. The phone uses its device
  token, which reaches only the relay of its own pair: it can never fetch or upload a
  vault. Both are compared in constant time through libsodium, as today.
- **On disk**, in the data folder: each machine id, and each device with its machine and
  the BLAKE2b hash of its token. **In memory only:** pending pairings, each pair's mailbox
  and `state` slot, and who is online. A restart loses the mailboxes; the desktop sends
  its `state` again when it reconnects, so nothing is lost but time.
- **Caps** (Principle 8 and 13's rules): a message ≤ 64 KB; a mailbox ≤ 256 messages and
  1 MB, the oldest dropped first; a message lives at most 30 minutes (the longest approval
  wait, D-134); WebSockets per token and pairing offers per client limited; `ServerLimits`
  on every HTTP request.
- **What leaves a mark.** Mostly nothing: with no phone online, the desktop sends only
  approvals (§8), so a day of commands with no phone looking puts none of them on the
  server. The history stays on the machine and travels only when asked (`log_query`,
  `live`).
- **Not logged:** a token, an envelope's `box`, a pairing secret (never sent anyway). The
  log line names the route, the status and the size, as today.

## 8. Presence and a machine's state

Nothing is sent for nobody (DM-013). The server knows which ends are online and tells
the other; each side sends what is worth sending only while someone is there.

| What | When it is sent |
|---|---|
| An approval (`state.pending`, `desk_waits`) | **always**: it waits in the `state` slot until a phone takes it or it closes, and the alert (ntfy, later APNs) wakes the phone |
| The rest of `state` (grants, recent lines, the machine's state) | at once when a phone comes online, then on each change while one is |
| Live lines (`line`) | only while the phone has that live view open (§4) |
| History (`log_page`) | only when the phone asks |
| "Last seen" | nothing: the server sees the desktop's socket open and close |

A phone leaving (the app closed, the socket dropped) ends its live views; the desktop
stops sending until the next `presence` online.

| State | When | Home (B2.1, B2.2, B4.4) |
|---|---|---|
| `wait` | an approval is pending (`pending` or `desk_waits` > 0) | *Waiting for you* |
| `work` | a command runs, or one ended under 60 s ago | *Agent working* |
| `idle` | open, unlocked, nothing of the above | *Idle* |
| `lock` | the vault is locked (`lock_wait_since` when a CLI waits on it) | *Vault locked* |
| `off` | never sent: the machine's socket has been closed for over 30 s (a reconnect inside that is not shown) | *Flint not running* · last seen (B8.1) |

While the vault is locked the desktop keeps its socket open on the pairing book it read
at the last unlock (v22, D-204 (1)), so `lock` reaches the phone; a Flint never unlocked
since it started has no book and reads as `off`. While locked it sends only `state` and
opens nothing the phone sends: those envelopes wait, unacknowledged, until the vault
opens (at most 32 in memory; older ones the relay sends again on the next socket). The
`seq` it seals with then cannot be kept beside the pairing, which only opens with the
vault: it takes them from a reserve of 10,000 above the last one kept, and every unlock
moves each phone's kept `seq` past that reserve before anything else is sealed, so a
restart while locked never reuses one (D-206). A phone online is sent the machine's
`state`, its grants and its lines on each change; one that is not, only when what it may
answer changes. The phone shows a machine whose socket closed under 30 s ago with its last
state (`wait` as `idle`, as nothing is offered while it is away). When several apply, the first in the table wins. Flint quitting closes its socket after
a last `state` with nothing pending; a machine that dies is dropped at the missed pongs
and shows `off` 30 s later.

## 9. The signing key (DM-005)

**Chosen: P-256 in the Secure Enclave, behind the owner's authentication** (DM-005, its
access control revised by DM-012).

- The key is made on the phone at pairing (`SecureEnclave.P256.Signing.PrivateKey` with an
  access control of `.privateKeyUsage` and `.userPresence`, `ThisDeviceOnly`). Its
  private part cannot be read by the app, a backup or another device: the hardware signs
  and asks for the owner itself (Principle 2, by construction rather than by care).
- **How the owner confirms** (DM-012): Face ID or Touch ID first, as the system offers
  it; the device passcode when biometrics fail, are off or were never set up. The page
  names the method the phone has (B3.3: *Face ID*, *Touch ID* or *Passcode*).
- Every signature asks again; there is no reuse window.
- The desktop verifies it with **OpenSSL**, which every desktop build already links
  (libssh and FreeRDP, `scripts/deps-*.sh`). That is the one exception to main's
  Principle 4 (libsodium only): verifying the phone's P-256 signature. Everything else on
  both ends (box keys, session keys, sealing, hashes, tokens) stays libsodium.
- A face added keeps the key working (`.userPresence`); removing the passcode deletes it:
  re-pair (§2.3). Strictest, `.biometryCurrentSet` alone, was the first choice and was
  dropped so that a phone without biometrics can approve too.
- The simulator has no Secure Enclave: spec 2's simulator build uses a software P-256
  key, marked dev-only and refused by a device build.

Weighed and set aside:

| Option | For | Against |
|---|---|---|
| Ed25519 (libsodium), its seed in the Keychain behind Face ID | Principle 4 as it is | the seed is read into the app's memory at each signing; the Keychain item is the key |
| Ed25519 with its seed wrapped by a Secure Enclave key | Principle 4 as it is; at rest, bound to the hardware | two keys and an unwrap step to get right; the seed still passes through memory; no gain over the Secure Enclave signing itself |

## 10. What the design shows, and where it comes from

Every value a screen of the design shows, and its source. **Local** = the phone's own
(chosen or kept on the phone, never sent). Where the design shows something no message
carries, the design is corrected (DM-007) and the row says so.

| Screen | Shows | From |
|---|---|---|
| B1.1 Scan | the path to the QR, the sealed-relay copy | static |
| B1.2 Paired | `MacBook Pro · macOS 15` | `hello.name`, `hello.os` |
| | `4821 7730 9152` | the pairing code (§2.2) |
| | colour on this phone; *Alert me when an agent waits* | local; the toggle sends `alerts` |
| B1.3 Second machine | `forge`, `Fedora 41` | the new machine's `hello` |
| | the other machines and *paired 10:41* | local (pairing time) |
| B2.1, B2.2 Home | the rail's names and icons | `hello.name`, `os_family`, `battery`; colour local |
| | `MacBook Pro · macOS` | `hello` |
| | *Waiting for you* / *Agent working* | `state.state` |
| | `Claude Code asks 4:12`, the command, host, `via bastion`, root | `pending[0]`: `caller`, `expires` − now, `argv`, `host`, `jump`, `root` |
| | `Grant · 1`, `Codex · 52 m left`, `any command on CodeBox`, `Stop` | `grants[]`: `caller`, `expires`, `hosts`, `root`; Stop sends `stop` |
| | the tail: time, ✓/✗, command, host, `exit 1` | `recent[]`: `at`, `outcome`/`exit`, `command`, `host` |
| B3.1 Lock screen | *Flint needs your approval*, nothing else | the push or ntfy line (Principle 19); counts are the OS's |
| B3.2 Ticket | `request 1 of 2` | the phone's queue across machines, from every `state.pending` |
| | `denied at 0:00`, `4:12` | `expires` |
| | `Claude Code wants to run`, `$ git pull --ff-only`, `3 arguments` | `caller`, `argv` (its length) |
| | Host, Through, As `luis` `not root`, Agent | `host`, `jump`, `user`, `root`, `caller` |
| | the five durations and the scope line | `durations`; `host` |
| B3.2a–e | the Allow label | the chosen duration (local) |
| B3.3 Face ID | the ticket's tiles | as B3.2 |
| B3.4, B3.4b Allowed | `MacBook Pro · prod-api-01`, *until 11:41*, time left | `hello.name`, `host`; `answered.grant.expires` |
| | the live line `✓ git pull --ff-only exit 0` | the live view the result opens (`live`, then `line`, DM-014) |
| | *Next request · 1 waiting* | the phone's queue |
| B3.5, B3.6 Later | `4:02 left`, the toast | `expires`; leaving sends nothing |
| B4.1 Root ticket | `ROOT · SUDO`, `1:52`, `request 1 of 1` | `kind`/`root`, `expires`, the queue |
| | `sudo -- systemctl restart nginx`, *added by Flint* | `argv` with `sudo --` drawn by the page |
| | `As luis → root`, *Password typed by Flint, only if asked* | `user`; `has_password` true (false → *Allow it at the computer*, DM-011) |
| | `Once · 2 m · 5 m · 15 m` | `durations` (without the minutes while periods are off) |
| B4.1b Root Face ID | the root tiles | as B4.1 |
| B4.1c Root result | `ROOT · 5 MIN 4:58`, *until 10:47* | `answered.grant` (`root`, `duration`, `expires`) |
| B4.2 Denied | the denied line | `state.recent` (`outcome` denied) |
| B4.3 Expired | `asked 10:41 · expired 10:46`, `Codex waited 5:00`, `approval_timeout`, `Nothing ran on CodeBox`, the command, `not root` | `asked`, `expires`, `caller`, `host`, `argv`, `root` of the request the phone held, closed by a `state` without it past its `expires`; `approval_timeout` is Flint's error code for it |
| B4.4 Vault locked | `win11-vm · Windows 11`, *Agent waits 8:40* | `hello`; `state.state` `lock`, `lock_wait_since` |
| B5.1 Log | the filter line, `today · 14`, each line: time, command, caller, host, `via`, `waited 5:00`, `expired`, `ROOT`, `exit 1`, `denied`, `grant 1 h`, the phone glyph, `■ grant stopped · from this iPhone` | `log_query`; `log_page.total`, `lines[]`: `at`, `command`, `caller`, `host`, `jump`, `waited`, `outcome`, `root`, `exit`, `grant_duration`, `device`, `event` |
| B5.1g Grant's log | `grant: Claude Code · until locked ×`, `this grant · 16` | `log_query` with `grant` |
| | `● live` | `state.recent` while today is shown and a phone is online |
| B5.2 Query | the host and caller choices | `log_page.hosts`, `callers`; the outcomes are fixed |
| | `Show 6 events` | `total` of the narrowed query |
| B5.3 Event | when, host, via, agent, root, `Failed · exit 1`, `Took 2.4 s`, grant `Root · once · this iPhone` | a `Line`: `at`, `host`, `jump`, `caller`, `root`, `exit`, `took`, `grant_duration` (*once* for a `request` with no grant), and its `device` while the grant lives (B5.3b: once ended, the duration alone) |
| B5.3s Grant stopped | when, agent, hosts, `Ran 1 h 25 m`, *Stopped from this iPhone* | the `grant_stopped` line: `at`, `caller`, `host`, `took`, `device` |
| B5.6, B5.6b | *The log lives on forge*, *forge didn't answer* | the machine `off` (no query sent); no `log_page` in 10 s |
| | `db1.lan` (the host's address) | **not carried**, corrected (DM-007): the log keeps the alias, not the address |
| | `claude › zsh › flint` (the caller's chain) | **not carried**, corrected (DM-007): the log does not keep the chain |
| B5.4 Loading | `reaching forge through sync.example.com`, `key 9F3A 51C0 77E2 verified` | local: the server URL, `hello.key_id` checked against the key paired |
| B5.5 Empty | `0`, *Nothing ran today* | `log_page.total` 0 |
| B6.1 Active grant | `Claude Code · running since 09:40`, *until locked*, hosts, root, `Approved this iPhone · Face ID · 09:40`, `Ran under it · 14`, its lines | `Grant`: `caller`, `created`, `expires` 0, `hosts`, `root`, `approved`, `ran`; its lines by `live` on the grant (DM-014) |
| B6.2 Stop | the same | `Grant`; Yes sends `stop` |
| B6.3 Stopped | *Stopped by you at 11:05*, `ran 1 h 25 m`, `■ grant stopped · from iPhone` | the `grant_stopped` line (`at`) and the grant's `created` |
| B7.1–B7.3 Live Activity, Dynamic Island | the machine, the countdown, *Grant active · forge*, *win11-vm also waiting · vault locked 8:40* | `state` of each machine, as home |
| B8.1 Nothing to show | *Last seen … 12 min ago* | the server's `machine` frame → `last_seen` |
| B8.2 Settings | each machine's state, `2 h ago`, its alerts, the language | `state.state`, `last_seen`, `state.alerts`; the language is local (milestone 108) |
| B8.3 ntfy | server, topic, preview | local, sent with `alerts` |
| B8.4 Unpair | `Fedora 41 · Flint 1.4.0`, `Key 9F3A 51C0 77E2`, *Paired 12 Nov 2026*, *ntfy · on* | `hello.os`, `hello.flint`, `hello.key_id`, `state.alerts`; the pairing's date is local; Unpair sends `unpair` (§2.3) |
| B8.5 Language | System (English), English, Español | local, kept in the app's folder; the core reads it for the page and the Face ID prompt |

Two additions the table shows: a `grant` filter on `log_query`, and the live view of a
grant (DM-014), whose separator between what ran before and what arrives now came with
the design's v22 run (milestone 107).

## 11. What the desktop and the server must add

All additive (DM-006, Principle 5). Listed so spec 2 and later can size them; none is
built in spec 1.

**Desktop**

- *Settings → Phone*: pair (the QR, the code), the paired phones, *Approve from this
  phone* per machine (off by default), unpair.
- The machine id and box key `D`, made once; each pairing's `P`, `S`, device id and `seq`
  counters, stored encrypted like the activity file.
- An approval's remote `argv` for a plain `exec`, its jump host and user, and a nonce per
  paired device (`Approval` fields).
- A grant's `approved` (desk or phone, which device, when).
- Activity entries' `jump`, `waited`, `grant_duration` and `request`, and a
  `grant_stopped` entry for a Stop (an appended migration of the activity file).
- The relay client: one WebSocket (polling as the fallback), `state` by presence (§8),
  live views, answers to queries, the checks of §6, with a timeout on every call
  (Principle 8).
- P-256 verification through OpenSSL, in an adapter (DM-005).

**Server**

- Done on `main`: the move onto `http.Server` (milestone 78, D-156; §7, DM-013).
- Then a WebSocket beside its plain handler, the routes of §7, the machine and device records in the data
  folder, the in-memory mailboxes, presence and caps, and a `relay` section in
  `flint-vault-server`'s commands to list and remove paired devices.
