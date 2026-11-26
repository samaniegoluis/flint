# Flint mobile — the protocol

How the phone, the open vault server and the desktop talk: pairing, the sealed messages,
the exact bytes the phone signs, the relay routes the server adds, and the heartbeat.
Written in milestone 4 of [spec 1](spec.md), before any code. Spec 2 builds it; this page
is what the code and its tests are checked against.

What the app is and why: `../flint-cloud/docs/mobile-approver.md`. The decisions this page
rests on: DM-005 (the signing key), DM-008 (what the server carries), DM-009 (what the
phone may see), DM-010 (the phone's approval as presence), DM-011 (what reaches the phone),
all in [`decisions.md`](decisions.md).

## In one picture

```
 desktop Flint                    flint-vault-server                    iPhone
 ─────────────                    ──────────────────                    ──────
 Approval waits ── seal(request) ─▶ queue (memory) ◀── poll ─────────── shows the ticket
                                                                        Face ID → P-256 sig
 verify sig    ◀────── poll ────── queue (memory) ◀── seal(answer) ──── 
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
7. [The relay routes](#7-the-relay-routes)
8. [The heartbeat and a machine's state](#8-the-heartbeat-and-a-machines-state)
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
| Phone signing key `S` | **P-256 in the Secure Enclave** (DM-005), one per paired machine | the Secure Enclave, `.biometryCurrentSet` | signing an Allow, behind Face ID |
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
   **Codes match, on the phone** only shows the next step; it waits for `hello`.
   **They don't match**, on either side: the desktop deletes the pairing
   (`DELETE /v1/relay/pairings/<pairing>`) and the phone deletes `P` and `S`.

The **machine's key fingerprint** shown later (B5.4, B8.4: `9F3A 51C0 77E2`) is the first
6 bytes of BLAKE2b-256(`"flint/mobile-key-id/v1" ‖ D`), in hex groups of four.

### 2.3 Unpairing and a changed face

- **Unpair on the phone** (B8.4): sends `unpair` sealed, then
  `DELETE /v1/relay/devices/<device>` with its own token, then deletes `P` and `S`.
  Grants already running keep going until they end (B8.4's copy); the desktop stops
  sending to that device.
- **Unpair on the desktop:** `DELETE /v1/relay/devices/<device>` with the vault token;
  the phone learns it from a `410` on its next poll and shows the machine as unpaired.
- **A face added or removed on the iPhone** invalidates `S` (`.biometryCurrentSet`). The
  phone notices when it next signs, says so, and the machine must be paired again. This is
  meant: someone who adds their face to the phone must not inherit the right to approve.

## 3. Sealed messages

### 3.1 Session keys

`crypto_kx`: the phone is the client, the desktop the server.

- Phone: `crypto_kx_client_session_keys(P, P_secret, D)` → `rx = k_m2p`, `tx = k_p2m`.
- Desktop: `crypto_kx_server_session_keys(D, D_secret, P)` → `rx = k_p2m`, `tx = k_m2p`.

The keys are static for the pairing: there is no forward secrecy. A stolen `P` or `D`
would open messages recorded before; they carry metadata, never a secret, and re-pairing
makes new keys. A ratchet is in [`roadmap.md`](roadmap.md), not here.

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
| `seq` | per direction, starts at 1 and only grows; the receiver refuses a `seq` at or below the last it took |
| `slot` | `queue` (kept in order until fetched) or `state` (replaces the previous `state` message of this pair: a heartbeat never piles up) |
| `nonce` | 24 random bytes |
| `box` | XChaCha20-Poly1305 (`crypto_aead_xchacha20poly1305_ietf`) of the padded message, with the header as additional data |

Additional data = `text("flint/mobile-msg/v1") ‖ text(machine) ‖ text(device) ‖ text(dir)
‖ u64(seq) ‖ text(slot)`: the server cannot move a message to another pair, flip its
direction, renumber it or change its slot.

Plaintext = the message's JSON (§4), padded with `sodium_pad` to a multiple of 512 bytes,
so the server cannot tell a short command from a long one by size.

Each end keeps the last `seq` it sent and took per direction, in its own storage (the
desktop beside the pairing, the phone in the Keychain item), so a restart never reuses
or accepts an old one.

### 3.3 What a message cannot prove

The seal proves a message came from the paired other end and was not changed. It does
**not** prove a person was there: `P` opens without Face ID. So:

- **An Allow is signed** with `S`, behind Face ID (§5). Only that signature makes a grant.
- **A Deny, a Stop and a log query are only sealed.** The design lets Deny go without
  Face ID (B8.2: "Deny from the Lock Screen"), and none of them can give anything: a
  forged one is no worse than a dropped message, which the server can always do.

## 4. The messages

Every message is a JSON object with a `type`. Fields marked † are additive to the
desktop's types today (§11).

### Machine → phone

**`hello`**: after pairing, and again whenever any of it changes.

```json
{"type":"hello","name":"MacBook Pro","os":"macOS 15","os_family":"macos",
 "battery":true,"flint":"0.37.0","key_id":"9f3a51c077e2","now":1795689660000}
```

`os_family` is `macos`, `linux` or `windows`; with `battery` it picks the icon (window
for Windows, laptop with a battery, server without one). `name` is the computer's name
as the OS gives it.

**`state`** (slot `state`): the heartbeat (§8), sent every 30 s and at once on any change
(a request arrives or closes, a grant opens or ends, the vault locks or opens, a command
starts or ends).

```json
{"type":"state","now":1795689660000,"state":"wait","lock_wait_since":0,
 "pending":[<Request>],"desk_waits":0,"grants":[<Grant>],"recent":[<Line>, …]}
```

| Field | Meaning |
|---|---|
| `now` | the desktop's wall clock when sent; the phone keeps `phone_now − now` as the offset it shows times with |
| `state` | `wait`, `work`, `idle` or `lock` (§8). `off` is never sent: the phone derives it |
| `lock_wait_since` | with `lock`: when the oldest CLI started waiting for the vault to open (B4.4, B7.3: "Agent waits 8:40"); 0 for none |
| `pending` | every approval the phone may answer, oldest first, in full (below). The list is the truth: a request missing from it is closed |
| `desk_waits` | approvals waiting that only the desk can answer (DM-011): the phone says *waiting at the computer* |
| `grants` | the live grants and root periods, in full (below) |
| `recent` | the newest 5 activity lines, newest first (home's tail) |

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

A **Grant** (one live grant or root period):

```json
{"id":"a41c…","caller":"Codex","hosts":["CodeBox"],"root":false,"duration":"1h",
 "created":1795689180000,"expires":1795692780000,
 "approved":{"by":"phone","device":"c0ff…","at":1795689180000},"ran":14}
```

`expires` 0 = until the vault locks. `hosts` are aliases (`grant_view`). `approved.by` is
`phone` (with the device that signed) or `desk` †. `ran` is how many activity lines carry
this grant's id.

A **Line** (one activity entry):

```json
{"id":1832,"at":1795689540000,"caller":"Claude Code","host":"prod-api-01",
 "jump":"bastion","command":"git pull --ff-only","root":false,"outcome":"allowed",
 "running":false,"exit":0,"took":2400,"waited":0,"grant":"a41c…","grant_duration":"1h",
 "request":"9f2c4e81a7d03b56","event":""}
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

**`answered`**: the desktop's reply to an `answer`, sent once it acted.

```json
{"type":"answered","request":"9f2c…","ok":true,"grant":<Grant or null>,"error":""}
```

`error` is one of `closed` (answered at the desk, withdrawn or already answered),
`expired`, `desk_only`, `no_password`, `periods_off`, `not_allowed` (phone approvals off on
this machine), `bad_signature`, `locked`. The phone shows the result screen from this
reply, not from its own guess: the end time it shows is the grant's real `expires`.

**`log_page`**: the answer to a `log_query`.

```json
{"type":"log_page","query":"q-7","lines":[<Line>, …],"more":true,"total":14,
 "hosts":["prod-api-01","db1","CodeBox"],"callers":["Claude Code","Codex"]}
```

`hosts` and `callers` are the values found in the queried period, for the filter's
choices (B5.2). `total` counts what matches. `error: "locked"` when the vault is locked.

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
is the last line id of the previous page (0 for the first). `limit` ≤ 100.

**`stop`**: B6.2. `{"type":"stop","grant":"a41c…"}`. The desktop ends it as Settings →
Access does, logs the `grant_stopped` line, and sends a new `state`.

**`state_get`**: `{"type":"state_get"}` when the phone opens or comes to the foreground;
the desktop answers with `hello` (if it changed) and `state`.

**`alerts`**: `{"type":"alerts","on":true,"via":"ntfy","server":"https://ntfy.example","topic":"flint-ph-7k2q9xw4"}`,
the phone's alert choice for this machine (B1.2 "Alert me when an agent waits", B8.3).
The desktop publishes to it under Principle 19: one fixed line, "Flint needs your
approval", nothing else. Apple push comes with APNs (roadmap).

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
   else `periods_off`. The duration is one the request offered.
5. **Rebuild the approval bytes from the desktop's own approval** (its argv, host, jump,
   user, deadline and the nonce it made for this device) plus the answer's `duration`, and
   verify `sig` with this device's `S` → else `bad_signature`.
6. Mark the nonce used. Create the grant, root period or one-time allow exactly as
   `rpc_access_answer` does today, with the verified signature standing for the presence
   check (DM-010), `approved.by = phone`, and the same notices: a root period always
   notifies on the desktop.
7. Send `answered` with the grant, and a new `state`.

A deny skips 5 and 6: it sets the approval to denied, as the window's Deny does.

The vault being locked closes nothing by itself: the approval stays pending and the
`state` says `lock` (D-134), and an answer that arrives then gets `locked`.

## 7. The relay routes

Additive routes on `flint-vault-server` (DM-006, DM-008), beside `/v1/vault` and
`/v1/vaults`. Nothing existing changes.

| Route | Who | Does |
|---|---|---|
| `POST /v1/relay/machines/<machine>` | desktop (vault token) | registers or refreshes a machine id; idempotent |
| `POST /v1/relay/pairings` | desktop | `{machine, pairing, expires}`: a pending pairing, memory only, ≤ 10 min |
| `POST /v1/relay/pairings/<pairing>/offer` | phone (no token: the pairing id is the capability, once) | stores the sealed offer; returns `{device, token}` inactive; a second offer for the same pairing is refused (`409`) |
| `GET /v1/relay/pairings/<pairing>` | desktop | the sealed offer, or `204` while none |
| `POST /v1/relay/pairings/<pairing>/confirm` | desktop | `{device}`: activates the device token for the machine; forgets the pairing |
| `DELETE /v1/relay/pairings/<pairing>` | desktop | cancels |
| `POST /v1/relay/messages` | either (its token) | one envelope (§3.2); the server checks the pair exists and the sender is one end of it |
| `GET /v1/relay/messages?machine=&device=&after=<seq>&wait=0` | either | the envelopes for the caller after `after`, oldest first, up to 64; the `state` slot's last message included. Fetching acknowledges everything up to `after` |
| `GET /v1/relay/machines` | phone | its paired machines: `[{machine, last_seen}]`, with the server's `now` |
| `DELETE /v1/relay/devices/<device>` | either end | unpairs: drops the token, queues and slot |

- **Auth.** The desktop uses the vault token it already has. The phone uses its device
  token, which reaches only the relay routes of its own pair: it can never fetch or upload
  a vault. Both are compared in constant time through libsodium, as today.
- **What is kept.** On disk, in the data folder: each machine id, and each device with its
  machine and the BLAKE2b hash of its token. In memory only: pending pairings, the queues
  and each pair's `state` slot. A server restart loses the queues; the desktop's next
  `state` carries every pending request in full again, so nothing is lost but time.
- **Caps** (Principle 8 and 13's rules): a message ≤ 64 KB; a queue ≤ 256 messages and
  1 MB, the oldest dropped first; a message lives at most 30 minutes (the longest approval
  wait, D-134); pairing offers rate-limited per client. Every request keeps the server's
  existing header and request deadlines.
- **Polling, not a socket.** The server takes one request at a time (CF-138: no threads),
  so a held connection would stop it for everyone. Both ends poll with `wait=0`: the phone
  every 2 s in the foreground, the desktop every 2 s while an approval waits on a phone
  and every 10 s otherwise. `wait` is kept in the route so a server that can hold
  connections later answers it as a long poll with no change to the clients.
- **`last_seen`.** Any authenticated request from a machine sets it, from the server's
  clock. It is the only thing the server knows about a machine's life.
- **Not logged:** a token, an envelope's `box`, a pairing secret (never sent anyway). The
  log line names the route, the status and the size, as today.

## 8. The heartbeat and a machine's state

The desktop sends `state` every 30 s while Flint is open and paired, and at once on any
change (§4). It goes in the `state` slot, so only the newest waits on the server.

| State | Sent when | Home (B2.1, B2.2, B4.4) |
|---|---|---|
| `wait` | an approval is pending (`pending` or `desk_waits` > 0) | *Waiting for you* |
| `work` | a command runs, or one ended under 60 s ago | *Agent working* |
| `idle` | open, unlocked, nothing of the above | *Idle* |
| `lock` | the vault is locked (`lock_wait_since` when a CLI waits on it) | *Vault locked* |
| `off` | never sent: the phone shows it when the machine's `last_seen` is over 90 s old, or the last `state` is | *Flint not running* · last seen (B8.1) |

When several apply, the first in the table wins. Flint quitting sends a last `state`
with nothing pending; a machine that dies sends nothing and turns `off` 90 s later.

## 9. The signing key (DM-005)

**Chosen: P-256 in the Secure Enclave, behind Face ID.**

- The key is made on the phone at pairing (`SecureEnclave.P256.Signing.PrivateKey` with an
  access control of `.privateKeyUsage` and `.biometryCurrentSet`, `ThisDeviceOnly`). Its
  private part cannot be read by the app, a backup or another device: the hardware signs
  and asks for Face ID itself (Principle 2, by construction rather than by care).
- Every signature needs Face ID; there is no reuse window.
- The desktop verifies it with **OpenSSL**, which every desktop build already links
  (libssh and FreeRDP, `scripts/deps-*.sh`). That is the one exception to main's
  Principle 4 (libsodium only): verifying the phone's P-256 signature. Everything else on
  both ends (box keys, session keys, sealing, hashes, tokens) stays libsodium.
- A face added or removed invalidates the key: re-pair (§2.3).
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
| | the live line `✓ git pull --ff-only exit 0` | the next `state.recent` line whose `request` is this one |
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
| B5.1 Log | the filter line, `today · 14`, each line: time, command, caller, host, `via`, `waited 5:00`, `expired`, `ROOT`, `exit 1`, `denied`, `grant 1 h` | `log_query`; `log_page.total`, `lines[]`: `at`, `command`, `caller`, `host`, `jump`, `waited`, `outcome`, `root`, `exit`, `grant_duration` |
| | `● live` | lines arriving in `state.recent` while today is shown |
| B5.2 Query | the host and caller choices | `log_page.hosts`, `callers`; the outcomes are fixed |
| | `Show 6 events` | `total` of the narrowed query |
| B5.3 Event | when, host, via, agent, root, `Failed · exit 1`, `Took 2.4 s`, grant `Root · once · this iPhone` | a `Line`: `at`, `host`, `jump`, `caller`, `root`, `exit`, `took`, `grant_duration`, and the grant's `approved` while it lives |
| | `db1.lan` (the host's address) | **not carried**, corrected (DM-007): the log keeps the alias, not the address |
| | `claude › zsh › flint` (the caller's chain) | **not carried**, corrected (DM-007): the log does not keep the chain |
| B5.4 Loading | `reaching forge through sync.luis.dev`, `key 9F3A 51C0 77E2 verified` | local: the server URL, `hello.key_id` checked against the key paired |
| B5.5 Empty | `0`, *Nothing ran today* | `log_page.total` 0 |
| B6.1 Active grant | `Claude Code · running since 09:40`, *until locked*, hosts, root, `Approved this iPhone · Face ID · 09:40`, `Ran under it · 14`, its lines | `Grant`: `caller`, `created`, `expires` 0, `hosts`, `root`, `approved`, `ran`; lines by `log_query` for the grant † (a `grant` filter on the query) |
| B6.2 Stop | the same | `Grant`; Yes sends `stop` |
| B6.3 Stopped | *Stopped by you at 11:05*, `ran 1 h 25 m`, `■ grant stopped · from iPhone` | the `grant_stopped` line (`at`) and the grant's `created` |
| B7.1–B7.3 Live Activity, Dynamic Island | the machine, the countdown, *Grant active · forge*, *win11-vm also waiting · vault locked 8:40* | `state` of each machine, as home |
| B8.1 Nothing to show | *Last seen … 12 min ago* | `GET /v1/relay/machines` → `last_seen` |
| B8.2 Settings | each machine's state, `2 h ago` | `state.state`, `last_seen`; the alert and Live Activity choices are local |
| B8.3 ntfy | server, topic, preview | local, sent with `alerts` |
| B8.4 Unpair | `Fedora 41 · Flint 1.4.0`, `Key 9F3A 51C0 77E2`, *Paired 12 Nov 2026*, *Alerts On* | `hello.os`, `hello.flint`, `hello.key_id`; local |

One addition the table shows: B6.1's lines under a grant need a `grant` filter on
`log_query` (`"grant":"a41c…"`, optional, alongside `hosts` and `callers`).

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
- The relay client: poll, send `state`, answer queries, check answers (§6), with a timeout
  on every call (Principle 8).
- P-256 verification through OpenSSL, in an adapter (DM-005).

**Server**

- The routes of §7, the machine and device records in the data folder, the in-memory
  queues and caps, and a `relay` section in `flint-vault-server`'s commands to list and
  remove paired devices.
