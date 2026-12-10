#!/usr/bin/env python3
"""A scripted desktop for the phone's pairing (mobile milestone 16, protocol.md §2).

The desktop's side of §2.2 with the Mac's own libsodium (envelope.py's loader), against
a flint-vault-server on loopback, for `sim.sh --check pair`: it makes a machine id and a
box key D, registers both, makes a pairing and prints its `flint-pair:1:` link; then it
waits for the phone's sealed offer, opens it with D, checks its MAC with the link's
secret, and computes the code. The code the app printed is compared with it; on
`match` the desktop confirms and sends the machine's `hello` sealed over the relay's
WebSocket, on `mismatch` it deletes the pairing (They don't match on the desktop).

  pair-desk.py link  <base> <state.json> [<old.json>] → prints the link; keeps D and the secret;
      with <old.json>, a link for that pairing's machine again (pairing again, D-205)
  pair-desk.py offer <state.json>                   → waits for the offer; prints its code
  pair-desk.py end   <state.json> match|mismatch    → confirms and sends hello, or deletes
  pair-desk.py approve <state.json>                 → mobile milestone 17: confirms, sends
      hello and stays online; sends a state with one exec request, takes the phone's
      allow and checks its signature with openssl over protocol §5.2's bytes rebuilt
      from its own request (as the desktop does, §6 step 5), answers it; a second
      request, denied; then a state with nothing pending, and goes offline
  pair-desk.py again <old.json> <new.json> <app.log> → milestone 105's fix: the old
      pairing's machine online on one socket that stays up; the phone's offer on the new
      link, its code compared with the app's line, confirmed, `hello` sent on that socket;
      then the old pairing's `unpair` awaited on the same socket (no reconnect), its
      device removed on the server (as the desktop does), and the phone's end awaited

The vault token comes from $FLINT_RELAY_TOKEN, never an argument. The state file holds
throwaway keys of this run only (0600, in the run's temp folder).
"""
import base64, importlib.util, json, os, sys, time, urllib.error, urllib.request
import ctypes

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


env = load("envelope", "envelope.py")
ws = load("ws_client", "ws-client.py")
S = env.S
buf = ctypes.create_string_buffer
TOKEN = os.environ.get("FLINT_RELAY_TOKEN", "")


def b64u(b):
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def unb64u(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def api(method, base, path, body=None, token=True):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + TOKEN
    rq = urllib.request.Request(base.rstrip("/") + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(rq, timeout=10) as r:
            raw = r.read()
            return r.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        return e.code, {}


def save(path, st):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(st, f)


def link(base, path, old=None):
    pk, sk = buf(32), buf(32)
    assert S.crypto_kx_keypair(pk, sk) == 0
    machine, pairing, secret = os.urandom(16).hex(), os.urandom(16).hex(), os.urandom(32)
    if old:
        machine = json.load(open(old))["machine"]
    status, _ = api("POST", base, f"/v1/relay/machines/{machine}")
    assert status == 200, f"register: {status}"
    expires = int(time.time() * 1000) + 600000
    status, _ = api("POST", base, "/v1/relay/pairings", {"machine": machine, "pairing": pairing, "expires": expires})
    assert status == 201, f"pairing: {status}"
    payload = {"u": base, "m": machine, "p": pairing, "s": b64u(secret), "k": b64u(pk.raw), "e": expires}
    save(path, {"base": base, "machine": machine, "pairing": pairing, "secret": secret.hex(),
                "d_pk": pk.raw.hex(), "d_sk": sk.raw.hex()})
    print("flint-pair:1:" + b64u(json.dumps(payload).encode()))


def offer(path):
    print(json.dumps(take_offer(path)))


def take_offer(path):
    st = json.load(open(path))
    deadline = time.time() + 60
    while time.time() < deadline:
        status, got = api("GET", st["base"], f"/v1/relay/pairings/{st['pairing']}")
        if status == 200:
            break
        assert status in (204, 429), f"fetch: {status}"
        # The gate counts every request from loopback, the phone's too: once a second.
        time.sleep(2 if status == 429 else 1)
    else:
        raise TimeoutError("no offer within 60 s")
    d_pk, d_sk = bytes.fromhex(st["d_pk"]), bytes.fromhex(st["d_sk"])
    sealed = unb64u(got["sealed"])
    out = buf(len(sealed) - 48)
    assert S.crypto_box_seal_open(out, sealed, ctypes.c_ulonglong(len(sealed)), d_pk, d_sk) == 0, "the offer does not open with D"
    o = json.loads(out.raw)
    p, sign = unb64u(o["box"]), unb64u(o["sign"])
    assert o["v"] == 1 and o["pairing"] == st["pairing"], "another pairing"
    assert len(p) == 32 and len(sign) == 65 and sign[0] == 4, "the offer's keys"
    want = env.pair_mac(d_pk, p, sign, st["pairing"], st["machine"], bytes.fromhex(st["secret"]))
    assert unb64u(o["mac"]) == want, "the offer's MAC is not the link's"
    st.update(device=got["device"], p_pk=p.hex(), name=o["name"], sign=sign.hex())
    save(path, st)
    return {"code": env.pair_code(d_pk, p, sign, st["pairing"]), "name": o["name"], "device": got["device"]}


def end(path, how):
    st = json.load(open(path))
    if how == "mismatch":
        status, _ = api("DELETE", st["base"], f"/v1/relay/pairings/{st['pairing']}")
        assert status == 204, f"delete: {status}"
        print(json.dumps({"ended": True}))
        return
    status, _ = api("POST", st["base"], f"/v1/relay/pairings/{st['pairing']}/confirm", {"device": st["device"]})
    assert status == 200, f"confirm: {status}"
    d_pk, d_sk, p_pk = bytes.fromhex(st["d_pk"]), bytes.fromhex(st["d_sk"]), bytes.fromhex(st["p_pk"])
    _rx, tx = env.session_keys(False, d_pk, d_sk, p_pk)
    hello = {"type": "hello", "name": "pair-desk " + st["machine"][:4], "os": "macOS 27", "os_family": "macos",
             "battery": True, "flint": "0.42.0", "key_id": env.key_id(d_pk), "now": int(time.time() * 1000)}
    nonce = os.urandom(24)
    add = (env.text("flint/mobile-msg/v1") + env.text(st["machine"]) + env.text(st["device"]) + env.text("m2p")
           + (1).to_bytes(8, "big") + env.text("queue"))
    box = env.seal(tx, nonce, env.pad(json.dumps(hello).encode()), add)
    base = st["base"].rstrip("/")
    url = "ws" + base[len("http"):] + f"/v1/relay/ws?machine={st['machine']}"
    s, status_line, _ahead = ws.connect(url, TOKEN)
    assert " 101 " in status_line + " ", status_line
    frame = {"v": 1, "machine": st["machine"], "device": st["device"], "dir": "m2p", "seq": 1, "slot": "queue",
             "nonce": b64u(nonce), "box": b64u(box)}
    ws.send_text(s, json.dumps(frame))
    # The relay keeps it in the mailbox until the phone takes it; a moment for it to land.
    time.sleep(1)
    s.close()
    print(json.dumps({"hello": hello["name"], "key_id": hello["key_id"]}))


N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551


class Desk:
    """The machine's end of one pairing on the relay's WebSocket (§3.2, §7.1)."""

    def __init__(self, st, share=None):
        self.st = st
        d_pk, d_sk, p_pk = bytes.fromhex(st["d_pk"]), bytes.fromhex(st["d_sk"]), bytes.fromhex(st["p_pk"])
        self.rx, self.tx = env.session_keys(False, d_pk, d_sk, p_pk)
        self.seq = 0
        if share is not None:
            # Another pairing of the same machine: its one socket (a second replaces it).
            self.s, self.r = share.s, share.r
            return
        base = st["base"].rstrip("/")
        url = "ws" + base[len("http"):] + f"/v1/relay/ws?machine={st['machine']}"
        self.s, status_line, ahead = ws.connect(url, TOKEN)
        assert " 101 " in status_line + " ", status_line
        self.r = ws.Reader(self.s, ahead)

    def ad(self, direction, seq, slot):
        return (env.text("flint/mobile-msg/v1") + env.text(self.st["machine"]) + env.text(self.st["device"])
                + env.text(direction) + seq.to_bytes(8, "big") + env.text(slot))

    def send(self, msg, slot="queue"):
        self.seq += 1
        nonce = os.urandom(24)
        box = env.seal(self.tx, nonce, env.pad(json.dumps(msg).encode()), self.ad("m2p", self.seq, slot))
        ws.send_text(self.s, json.dumps({"v": 1, "machine": self.st["machine"], "device": self.st["device"], "dir": "m2p",
                                         "seq": self.seq, "slot": slot, "nonce": b64u(nonce), "box": b64u(box)}))

    def linger(self, secs):
        """Waits `secs` with the socket up: the relay's pings answered (it drops a socket
        silent for two), anything else left (milestone 106: a 3 s sleep was dropped)."""
        import socket as socket_
        deadline = time.monotonic() + secs
        while True:
            left = deadline - time.monotonic()
            if left <= 0:
                return
            self.s.settimeout(left)
            try:
                op, data = self.r.frame()
            except (socket_.timeout, TimeoutError):
                return
            if op == 9:
                mask = os.urandom(4)
                self.s.sendall(bytes([0x8A, 0x80 | len(data)]) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def take(self, within):
        """The next message from the phone, opened (pings answered, control frames skipped).

        `within` bounds the whole wait: the relay's pings come every second, so a timeout
        on each read alone never fires (mobile milestone 17: a check hung for 85 min)."""
        deadline = time.monotonic() + within
        while True:
            left = deadline - time.monotonic()
            if left <= 0:
                raise TimeoutError(f"no message from the phone within {within} s")
            self.s.settimeout(left)
            op, data = self.r.frame()
            if op == 9:
                mask = os.urandom(4)
                self.s.sendall(bytes([0x8A, 0x80 | len(data)]) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))
                continue
            if op != 1:
                continue
            f = json.loads(data)
            if f.get("ctl") or "box" not in f:
                continue
            plain = env.unseal(self.rx, unb64u(f["nonce"]), unb64u(f["box"]), self.ad(f["dir"], f["seq"], f["slot"]))
            assert plain is not None, "the phone's message does not open"
            ws.send_text(self.s, json.dumps({"ctl": "ack", "device": self.st["device"], "seq": f["seq"]}))
            return json.loads(env.unpad(plain))


def request(rid, argv, now):
    return {"id": rid, "kind": "exec", "caller": "Claude Code", "argv": argv, "host": "prod-api-01", "jump": "bastion",
            "user": "luis", "root": False, "has_password": False, "asked": now, "expires": now + 120000,
            "nonce": b64u(os.urandom(32)), "durations": ["once", "15m", "1h", "4h", "lock"]}


def state(pending, now):
    return {"type": "state", "now": now, "state": "wait" if pending else "idle", "lock_wait_since": 0, "pending": pending,
            "desk_waits": 0, "approve": True, "grants": [], "recent": []}


def verify(st, req, ans, out_dir):
    """§6 step 5 with openssl: the bytes rebuilt from the desktop's own request."""
    argv = len(req["argv"]).to_bytes(4, "big") + b"".join(env.text(a) for a in req["argv"])
    h = env.blake(b"flint/mobile-command/v1" + argv)
    msg = (env.text("flint/mobile-approve/v1") + env.text(st["machine"]) + env.text(st["device"]) + env.text(req["id"])
           + env.text(req["kind"]) + env.lp(h) + env.text(req["host"]) + env.text(req["jump"]) + env.text(req["user"])
           + b"\x00" + env.text(ans["duration"]) + req["expires"].to_bytes(8, "big") + env.lp(unb64u(req["nonce"])))
    sig = unb64u(ans["sig"])
    r, s_ = int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big")
    if len(sig) != 64 or s_ > N // 2:
        return False
    def der_int(v):
        b = v.to_bytes(32, "big").lstrip(b"\x00") or b"\x00"
        if b[0] & 0x80:
            b = b"\x00" + b
        return b"\x02" + bytes([len(b)]) + b
    body = der_int(r) + der_int(s_)
    der = b"\x30" + bytes([len(body)]) + body
    spki = bytes.fromhex("3059301306072a8648ce3d020106082a8648ce3d030107034200") + bytes.fromhex(st["sign"])
    paths = {k: os.path.join(out_dir, f"approve-{k}") for k in ("pub.der", "pub.pem", "msg", "sig")}
    open(paths["pub.der"], "wb").write(spki)
    open(paths["msg"], "wb").write(msg)
    open(paths["sig"], "wb").write(der)
    import subprocess
    subprocess.run(["openssl", "pkey", "-pubin", "-inform", "DER", "-in", paths["pub.der"], "-out", paths["pub.pem"]], check=True, capture_output=True)
    v = subprocess.run(["openssl", "dgst", "-sha256", "-verify", paths["pub.pem"], "-signature", paths["sig"], paths["msg"]], capture_output=True)
    return v.returncode == 0


def approve(path):
    st = json.load(open(path))
    status, _ = api("POST", st["base"], f"/v1/relay/pairings/{st['pairing']}/confirm", {"device": st["device"]})
    assert status == 200, f"confirm: {status}"
    out_dir = os.path.dirname(os.path.abspath(path))
    d = Desk(st)
    d.send({"type": "hello", "name": "pair-desk " + st["machine"][:4], "os": "macOS 27", "os_family": "macos",
            "battery": True, "flint": "0.42.0", "key_id": env.key_id(bytes.fromhex(st["d_pk"])), "now": int(time.time() * 1000)})
    now = int(time.time() * 1000)
    r1 = request("a1a1a1a1a1a1a1a1", ["ls", "-la", "/srv/app logs"], now)
    d.send(state([r1], now), "state")
    print("desk: sent a request", flush=True)
    a1 = d.take(90)
    assert a1.get("type") == "answer" and a1["request"] == r1["id"], f"not an answer to r1: {a1}"
    ok = a1["allow"] and a1["duration"] == "1h" and verify(st, r1, a1, out_dir)
    print(f"desk: answer allow={a1['allow']} duration={a1.get('duration')} signature={'verifies' if ok else 'REFUSED'}", flush=True)
    # The same signature does not verify for another duration (what the desktop refuses).
    print(f"desk: the signature over until locked {'VERIFIES' if verify(st, r1, dict(a1, duration='lock'), out_dir) else 'does not verify'}", flush=True)
    grant = {"id": "g1", "caller": "Claude Code", "hosts": ["prod-api-01"], "root": False, "duration": "1h", "created": now,
             "expires": int(time.time() * 1000) + 3600000, "approved": {"by": "phone", "device": st["device"], "at": now}, "ran": 0}
    d.send({"type": "answered", "request": r1["id"], "ok": ok, "grant": grant if ok else None, "error": "" if ok else "bad_signature"})
    now = int(time.time() * 1000)
    r2 = request("b2b2b2b2b2b2b2b2", ["git", "push", "--force"], now)
    d.send(state([r2], now), "state")
    a2 = d.take(60)
    assert a2.get("type") == "answer" and a2["request"] == r2["id"], f"not an answer to r2: {a2}"
    print(f"desk: second answer allow={a2['allow']} sig={'none' if not a2.get('sig') else 'present'}", flush=True)
    d.send({"type": "answered", "request": r2["id"], "ok": True, "grant": None, "error": ""})
    d.send(state([], int(time.time() * 1000)), "state")
    # Milestone 106: the machine works (a command running), locks with an agent waiting
    # for a minute, then opens again idle.
    d.linger(2)
    now = int(time.time() * 1000)
    line = {"id": 7, "at": now, "caller": "Claude Code", "host": "prod-api-01", "jump": "", "command": "uptime", "root": False,
            "outcome": "allowed", "running": True, "exit": 0, "took": 0, "waited": 0, "grant": "", "grant_duration": "", "request": "", "event": ""}
    d.send(dict(state([], now), state="work", recent=[line]), "state")
    d.linger(3)
    now = int(time.time() * 1000)
    d.send(dict(state([], now), state="lock", lock_wait_since=now - 60000), "state")
    d.linger(3)
    d.send(state([], int(time.time() * 1000)), "state")
    print("desk: work, lock, idle", flush=True)
    # Milestone 107: the phone asks for the log, then opens the grant's live view.
    q = d.take(30)
    assert q.get("type") == "log_query", f"not a log query: {q}"
    print(f"desk: log query from={q['from'] > 0} outcomes={','.join(q['outcomes']) or 'any'} limit={q['limit']}", flush=True)
    done = dict(line, id=6, running=False, took=900, command="git status", grant="g1", grant_duration="1h", device=st["device"])
    d.send({"type": "log_page", "query": q["query"], "lines": [done], "more": False, "total": 1, "hosts": ["prod-api-01"], "callers": ["Claude Code"]})
    lv = d.take(30)
    assert lv.get("type") == "live" and lv.get("grant") == "g1", f"not a live view of g1: {lv}"
    d.send({"type": "log_page", "query": "live:g1", "lines": [done], "more": False, "total": 1, "hosts": [], "callers": []})
    d.linger(1)
    d.send({"type": "line", "live": "g1", "line": dict(done, id=8, command="git pull --ff-only", running=True)})
    stop = d.take(30)
    print(f"desk: live view {lv['grant']}, then {stop.get('type')}", flush=True)
    # A third request, then the desktop goes offline: the phone stops showing it.
    d.linger(3)
    d.send(state([request("c3c3c3c3c3c3c3c3", ["uptime"], int(time.time() * 1000))], int(time.time() * 1000)), "state")
    d.linger(4)
    d.s.close()
    print("desk: offline", flush=True)
    # The phone reads it off 30 s after it left (milestone 106).
    time.sleep(45)
    print(json.dumps({"ok": ok, "denied": not a2["allow"]}), flush=True)


class Pump:
    """Keeps one Desk's socket up while the script waits on HTTP: a thread answers the
    relay's pings (a socket silent for two is dropped) and keeps the phone's frames."""

    def __init__(self, desk):
        import queue, threading
        self.d, self.q, self.lock = desk, queue.Queue(), threading.Lock()
        self.d.s.settimeout(None)
        self.t = threading.Thread(target=self.run, daemon=True)
        self.t.start()

    def run(self):
        while True:
            try:
                op, data = self.d.r.frame()
            except Exception as e:
                self.q.put(("gone", repr(e)))
                return
            if op == 9:
                mask = os.urandom(4)
                with self.lock:
                    self.d.s.sendall(bytes([0x8A, 0x80 | len(data)]) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))
            elif op == 8:
                self.q.put(("gone", "closed"))
                return
            elif op == 1:
                self.q.put(("text", data))

    def send(self, desk, msg):
        with self.lock:
            desk.send(msg)

    def take(self, desk, within):
        """The next message from the phone to `desk`'s device, opened and acknowledged."""
        import queue
        deadline = time.monotonic() + within
        while True:
            left = deadline - time.monotonic()
            if left <= 0:
                raise TimeoutError(f"no message from the phone within {within} s")
            try:
                kind, data = self.q.get(timeout=left)
            except queue.Empty:
                continue
            if kind == "gone":
                raise EOFError(f"the machine's socket ended: {data}")
            f = json.loads(data)
            if f.get("ctl") or "box" not in f or f.get("device") != desk.st["device"]:
                continue
            plain = env.unseal(desk.rx, unb64u(f["nonce"]), unb64u(f["box"]), desk.ad(f["dir"], f["seq"], f["slot"]))
            assert plain is not None, "the phone's message does not open"
            with self.lock:
                ws.send_text(desk.s, json.dumps({"ctl": "ack", "device": desk.st["device"], "seq": f["seq"]}))
            return json.loads(env.unpad(plain))


def again(old_path, new_path, app_log):
    old = json.load(open(old_path))
    d = Desk(old)
    pump = Pump(d)
    print("desk: the first machine online, its socket kept up", flush=True)
    got = take_offer(new_path)
    app_code = ""
    deadline = time.time() + 10
    while time.time() < deadline and not app_code:
        for line in open(app_log, errors="replace"):
            if "flint-mobile: pair again code: " in line:
                app_code = line.strip().split("code: ", 1)[1]
        time.sleep(0.25)
    print(f"desk: again code {got['code']}, the phone's {app_code}", flush=True)
    assert got["code"] == app_code, "the codes differ"
    new = json.load(open(new_path))
    status, _ = api("POST", new["base"], f"/v1/relay/pairings/{new['pairing']}/confirm", {"device": new["device"]})
    assert status == 200, f"confirm: {status}"
    n = Desk(new, share=d)
    pump.send(n, {"type": "hello", "name": "pair-desk " + new["machine"][:4], "os": "macOS 27", "os_family": "macos",
                  "battery": True, "flint": "0.42.0", "key_id": env.key_id(bytes.fromhex(new["d_pk"])), "now": int(time.time() * 1000)})
    print("desk: confirmed the new pairing, hello sent on the same socket", flush=True)
    msg = pump.take(d, 30)
    assert msg.get("type") == "unpair", f"not an unpair: {msg}"
    print("desk: the old pairing asked to be unpaired, on the socket that stayed up", flush=True)
    status, _ = api("DELETE", old["base"], f"/v1/relay/devices/{old['device']}")
    assert status == 204, f"unpair: {status}"
    print("desk: the old device removed on the server", flush=True)
    # The phone takes `unpaired` on its old socket and forgets that pairing.
    time.sleep(8)
    d.s.close()
    print(json.dumps({"unpaired": True}), flush=True)


def main():
    if len(sys.argv) in (4, 5) and sys.argv[1] == "link":
        return link(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) == 5 else None)
    if len(sys.argv) == 5 and sys.argv[1] == "again":
        return again(sys.argv[2], sys.argv[3], sys.argv[4])
    if len(sys.argv) == 3 and sys.argv[1] == "offer":
        return offer(sys.argv[2])
    if len(sys.argv) == 4 and sys.argv[1] == "end" and sys.argv[3] in ("match", "mismatch"):
        return end(sys.argv[2], sys.argv[3])
    if len(sys.argv) == 3 and sys.argv[1] == "approve":
        return approve(sys.argv[2])
    print(__doc__, file=sys.stderr)
    sys.exit(2)


if __name__ == "__main__":
    main()
