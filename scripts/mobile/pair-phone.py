#!/usr/bin/env python3
"""A scripted phone for the desktop's pairing and approvals (mobile milestones 15 and 17).

The phone's side of §2.2 with the Mac's own libsodium (envelope.py's loader): it reads a
`flint-pair:1:` link, makes its box key P and a P-256 signing key S with the `openssl`
command (milestone 17: the desktop verifies the phone's signatures with it), MACs the
offer with the link's secret, seals it to D and sends it to the relay; then, once the
desktop confirmed, opens the relay's WebSocket with its device token and opens the
machine's `hello`, and keeps reading: each `state` and `answered` is opened and kept.
scripts/gui-e2e.sh's `phone` run drives it from the page over a small HTTP control
server on loopback:

  pair-phone.py serve <port>

  POST /pair    {"link": "...", "forge": false}  → {"code", "device", "name"}
                `forge`: the MAC under a key that is not the link's (29b4b's refusal)
  POST /hello   → {"hello": {...}} the first envelope from the machine, opened
  GET  /closed  → {"code": n} how the phone's socket ended (0 while open)
  POST /state   {"pending": n, "within": ms} → the newest `state` once it has n pending
  POST /until   {"state": "lock", "waiting": true, "within": ms} → the newest `state`
                once its machine state is that one (milestone 106); `waiting`: with
                `lock_wait_since` set (true) or 0 (false)
  POST /answer  {"request", "allow", "duration", "tamper"} → the machine's `answered`.
                An allow signs protocol §5.2's bytes rebuilt from the request as the
                state showed it; `tamper` sends another `duration` than the one signed
  POST /exec    {"args": [...]} → {"id"}: runs `flint <args>` against the run's app
                ($FLINT_E2E_FLINT, $FLINT_E2E_CONFIG) in the background
  POST /exec_wait {"id", "within": ms} → {"done", "code", "out"}

No real key: P and S are fresh per run, in a temp folder of the run's own.
"""
import base64, importlib.util, json, os, socket, struct, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request
import ctypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
# envelope.py and ws-client.py are loaded by path: no __pycache__ beside them.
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


def b64u(b):
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def unb64u(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def kx_keypair():
    pk, sk = buf(32), buf(32)
    assert S.crypto_kx_keypair(pk, sk) == 0
    return pk.raw, sk.raw


def box_seal(msg, pk):
    out = buf(len(msg) + 48)
    assert S.crypto_box_seal(out, msg, ctypes.c_ulonglong(len(msg)), pk) == 0
    return out.raw


def text(s):
    return env.text(s)


def ad(machine, device, direction, seq, slot):
    return (text("flint/mobile-msg/v1") + text(machine) + text(device) + text(direction)
            + seq.to_bytes(8, "big") + text(slot))


STATE = {"closed": 0, "states": [], "answered": [], "tx_seq": 0}
LOCK = threading.Lock()
KEYDIR = tempfile.mkdtemp(prefix="pair-phone-")
EXECS = {}
# P-256's order, for a low s (protocol §5.2).
N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551


def p256_key():
    """A fresh P-256 key in KEYDIR; its public point, X9.63 uncompressed (65 bytes)."""
    pem = os.path.join(KEYDIR, f"s-{time.time_ns()}.pem")
    subprocess.run(["openssl", "ecparam", "-name", "prime256v1", "-genkey", "-noout", "-out", pem], check=True, capture_output=True)
    der = subprocess.run(["openssl", "ec", "-in", pem, "-pubout", "-outform", "DER"], check=True, capture_output=True).stdout
    STATE["sign_pem"] = pem
    return der[-65:]


def der_int(b, i):
    assert b[i] == 2
    n = b[i + 1]
    return int.from_bytes(b[i + 2:i + 2 + n], "big"), i + 2 + n


def p256_sign(msg):
    """ECDSA P-256 with SHA-256 over msg, as raw r || s with a low s."""
    der = subprocess.run(["openssl", "dgst", "-sha256", "-sign", STATE["sign_pem"]], input=msg, check=True,
                         capture_output=True).stdout
    assert der[0] == 0x30
    r, i = der_int(der, 2)
    s_, _ = der_int(der, i)
    if s_ > N // 2:
        s_ = N - s_
    return r.to_bytes(32, "big") + s_.to_bytes(32, "big")


def approval_bytes(req, duration):
    argv = len(req["argv"]).to_bytes(4, "big") + b"".join(text(a) for a in req["argv"])
    command_hash = env.blake(b"flint/mobile-command/v1" + argv)
    return (text("flint/mobile-approve/v1") + text(STATE["machine"]) + text(STATE["device"]) + text(req["id"])
            + text(req["kind"]) + env.lp(command_hash) + text(req["host"]) + text(req["jump"]) + text(req["user"])
            + (b"\x01" if req["root"] else b"\x00") + text(duration) + req["expires"].to_bytes(8, "big")
            + env.lp(unb64u(req["nonce"])))


def http_json(method, url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    rq = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(rq, timeout=10) as r:
        return r.status, json.loads(r.read() or b"{}")


def pair(link, forge):
    assert link.startswith("flint-pair:1:"), link[:20]
    pl = json.loads(unb64u(link[len("flint-pair:1:"):]))
    d = unb64u(pl["k"])
    secret = unb64u(pl["s"])
    p_pk, p_sk = kx_keypair()
    sign = p256_key()
    name = "Test iPhone"
    key = os.urandom(32) if forge else secret
    mac = env.blake(b"flint/mobile-pair-offer/v1" + env.lp(d) + env.lp(p_pk) + env.lp(sign)
                    + text(pl["p"]) + text(pl["m"]), key)
    offer = {"v": 1, "pairing": pl["p"], "box": b64u(p_pk), "sign": b64u(sign), "name": name, "mac": b64u(mac)}
    sealed = box_seal(json.dumps(offer).encode(), d)
    status, got = http_json("POST", pl["u"].rstrip("/") + f"/v1/relay/pairings/{pl['p']}/offer", {"sealed": b64u(sealed)})
    assert status == 201, status
    # Kept apart until /hello takes it (milestone 108): a forged or cancelled pairing
    # never replaces the one in use.
    STATE["next"] = dict(base=pl["u"], machine=pl["m"], device=got["device"], token=got["token"], d=d, p_pk=p_pk, p_sk=p_sk)
    return {"code": env.pair_code(d, p_pk, sign, pl["p"]), "device": got["device"], "name": name,
            "key_id": env.key_id(d)}


def hello():
    # The last pairing offered becomes the one in use, its socket and counters new.
    STATE.update(**STATE.pop("next", {}))
    STATE.update(closed=0, tx_seq=0, states=[])
    base = STATE["base"].rstrip("/")
    url = "ws" + base[len("http"):] + "/v1/relay/ws"
    s, status, ahead = ws.connect(url, STATE["token"])
    assert " 101 " in status + " ", status
    r = ws.Reader(s, ahead)
    rx, tx = env.session_keys(True, STATE["p_pk"], STATE["p_sk"], STATE["d"])
    STATE.update(sock=s, rx=rx, tx=tx, hello=None)
    threading.Thread(target=watch, args=(s, r, rx), daemon=True).start()
    deadline = time.time() + 20
    while time.time() < deadline:
        with LOCK:
            h = STATE["hello"]
        if h is not None:
            return h
        time.sleep(0.1)
    raise TimeoutError("no hello within 20 s")


def pong(s, data):
    mask = os.urandom(4)
    with LOCK:
        s.sendall(struct.pack("!BB", 0x8A, 0x80 | len(data)) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))



def take(s, rx, data):
    """An envelope from the machine, opened and acknowledged; a state or answered kept."""
    f = json.loads(data)
    if f.get("ctl") or "box" not in f:
        return
    plain = env.unseal(rx, unb64u(f["nonce"]), unb64u(f["box"]), ad(f["machine"], f["device"], f["dir"], f["seq"], f["slot"]))
    if plain is None:
        print(f"pair-phone: an envelope that does not open (seq {f['seq']})", file=sys.stderr, flush=True)
        return
    send_text(s, json.dumps({"ctl": "ack", "seq": f["seq"]}))
    padded = len(plain)
    msg = json.loads(env.unpad(plain))
    print(f"pair-phone: took {msg.get('type')} seq {f['seq']}" + (f" {msg.get('state')} pending {len(msg.get('pending', []))} desk {msg.get('desk_waits')} grants {len(msg.get('grants', []))} recent {len(msg.get('recent', []))}" if msg.get("type") == "state" else ""), file=sys.stderr, flush=True)
    with LOCK:
        if msg.get("type") == "hello" and STATE.get("hello") is None:
            STATE["hello"] = {"hello": msg, "seq": f["seq"], "padded": padded}
        elif msg.get("type") == "state":
            STATE["states"].append(msg)
        elif msg.get("type") == "answered":
            STATE["answered"].append(msg)
        elif msg.get("type") == "log_page":
            STATE.setdefault("pages", []).append(msg)
        elif msg.get("type") == "line":
            STATE.setdefault("lines", []).append(msg)


def send_text(s, text_):
    with LOCK:
        ws.send_text(s, text_)


def send_message(msg):
    with LOCK:
        STATE["tx_seq"] += 1
        seq = STATE["tx_seq"]
    nonce = os.urandom(24)
    add = ad(STATE["machine"], STATE["device"], "p2m", seq, "queue")
    box = env.seal(STATE["tx"], nonce, env.pad(json.dumps(msg).encode()), add)
    frame = {"v": 1, "machine": STATE["machine"], "device": STATE["device"], "dir": "p2m", "seq": seq, "slot": "queue",
             "nonce": b64u(nonce), "box": b64u(box)}
    send_text(STATE["sock"], json.dumps(frame))


def wait_state(pending, within):
    deadline = time.time() + within / 1000
    while time.time() < deadline:
        with LOCK:
            last = STATE["states"][-1] if STATE["states"] else None
        if last is not None and len(last["pending"]) == pending:
            return last
        time.sleep(0.1)
    raise TimeoutError(f"no state with {pending} pending within {within} ms (last: {last and len(last['pending'])})")


def wait_grants(count, within):
    # The newest state with `count` grants (milestone 105).
    deadline = time.time() + within / 1000
    last = None
    while time.time() < deadline:
        with LOCK:
            last = STATE["states"][-1] if STATE["states"] else None
        if last is not None and len(last.get("grants", [])) == count:
            return last
        time.sleep(0.1)
    raise TimeoutError(f"no state with {count} grants within {within} ms (last: {last and len(last.get('grants', []))})")


def wait_until(want, waiting, within):
    # The newest state whose machine state is `want` (milestone 106).
    deadline = time.time() + within / 1000
    last = None
    while time.time() < deadline:
        with LOCK:
            last = STATE["states"][-1] if STATE["states"] else None
        if last is not None and last.get("state") == want and (waiting is None or (last.get("lock_wait_since", 0) > 0) == waiting):
            return last
        time.sleep(0.1)
    raise TimeoutError(f"no state {want} (waiting {waiting}) within {within} ms (last: {last and last.get('state')}, {last and last.get('lock_wait_since')})")


def stop(body):
    # B6.2 (milestone 105): only sealed, nothing signed.
    send_message({"type": "stop", "grant": body["grant"]})
    return {"sent": True}


def wait_page(query, within):
    # The log_page whose `query` is `query` (milestone 107).
    deadline = time.time() + within / 1000
    while time.time() < deadline:
        with LOCK:
            got = [p for p in STATE.get("pages", []) if p["query"] == query]
        if got:
            return got[-1]
        time.sleep(0.1)
    raise TimeoutError(f"no log_page {query} within {within} ms")


def log_query(body):
    q = {"type": "log_query", "query": body.get("query", f"q-{time.time_ns()}"), "from": body.get("from", 0), "to": body.get("to", 0),
         "hosts": body.get("hosts", []), "callers": body.get("callers", []), "outcomes": body.get("outcomes", []),
         "grant": body.get("grant", ""), "before": body.get("before", 0), "limit": body.get("limit", 50)}
    send_message(q)
    return wait_page(q["query"], int(body.get("within", 10000)))


def live(body):
    with LOCK:
        STATE["lines"] = []
    send_message({"type": "live", "grant": body.get("grant", ""), "request": body.get("request", "")})
    return wait_page("live:" + (body.get("grant") or body.get("request")), int(body.get("within", 10000)))


def wait_lines(body):
    deadline = time.time() + int(body.get("within", 10000)) / 1000
    while time.time() < deadline:
        with LOCK:
            got = list(STATE.get("lines", []))
        if len(got) >= int(body["count"]):
            return {"lines": got}
        time.sleep(0.1)
    raise TimeoutError(f"{len(got)} of {body['count']} live lines")


def answer(body):
    with LOCK:
        last = STATE["states"][-1] if STATE["states"] else {"pending": []}
    req = next((r for r in last["pending"] if r["id"] == body["request"]), None)
    assert req is not None, f"request {body['request']} is not in the newest state"
    msg = {"type": "answer", "request": req["id"], "allow": bool(body["allow"])}
    if body["allow"]:
        msg["duration"] = body["duration"]
        msg["sig"] = b64u(p256_sign(approval_bytes(req, body["duration"])))
        if body.get("tamper"):
            msg["duration"] = body["tamper"]
    with LOCK:
        STATE["answered"] = []
    send_message(msg)
    deadline = time.time() + 15
    while time.time() < deadline:
        with LOCK:
            got = [a for a in STATE["answered"] if a["request"] == req["id"]]
        if got:
            return got[0]
        time.sleep(0.1)
    raise TimeoutError("no answered within 15 s")


def run_flint(body):
    eid = f"e{len(EXECS) + 1}"
    cmd = [os.environ["FLINT_E2E_FLINT"]] + body["args"]
    e = dict(os.environ, FLINT_CONFIG_DIR=os.environ["FLINT_E2E_CONFIG"])
    # No terminal and a session of its own, as a coding agent's call (serve-e2e's no_tty).
    proc = subprocess.Popen(cmd, env=e, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            start_new_session=True)
    EXECS[eid] = {"proc": proc, "out": b""}
    threading.Thread(target=lambda: EXECS[eid].update(out=proc.stdout.read()), daemon=True).start()
    return {"id": eid}


def exec_wait(body):
    x = EXECS[body["id"]]
    deadline = time.time() + body.get("within", 10000) / 1000
    while time.time() < deadline and x["proc"].poll() is None:
        time.sleep(0.1)
    code = x["proc"].poll()
    time.sleep(0.2)
    return {"done": code is not None, "code": code if code is not None else -1, "out": x["out"].decode(errors="replace")}


def watch(s, r, rx):
    s.settimeout(None)
    try:
        while True:
            op, data = r.frame()
            if op == 9:
                pong(s, data)
            elif op == 1:
                try:
                    take(s, rx, data)
                except Exception as e:  # a message that does not read is logged, not fatal
                    print(f"pair-phone: a frame not taken: {e!r}", file=sys.stderr, flush=True)
            elif op == 8:
                STATE["closed"] = struct.unpack("!H", data[:2])[0] if len(data) >= 2 else 1005
                return
    except (EOFError, OSError):
        STATE["closed"] = STATE["closed"] or 1006


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.reply(204, {})

    def do_GET(self):
        if self.path == "/closed":
            return self.reply(200, {"code": STATE["closed"]})
        self.reply(404, {})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(n) or b"{}")
        try:
            if self.path == "/pair":
                return self.reply(200, pair(body["link"], bool(body.get("forge"))))
            if self.path == "/hello":
                return self.reply(200, hello())
            if self.path == "/state":
                return self.reply(200, wait_state(int(body["pending"]), int(body.get("within", 10000))))
            if self.path == "/until":
                return self.reply(200, wait_until(body["state"], body.get("waiting"), int(body.get("within", 10000))))
            if self.path == "/answer":
                return self.reply(200, answer(body))
            if self.path == "/grants":
                return self.reply(200, wait_grants(int(body["count"]), int(body.get("within", 10000))))
            if self.path == "/stop":
                return self.reply(200, stop(body))
            if self.path == "/unpair":
                # B8.4 (milestone 108): only sealed; the computer unpairs it on the server.
                send_message({"type": "unpair"})
                return self.reply(200, {"sent": True})
            if self.path == "/log":
                return self.reply(200, log_query(body))
            if self.path == "/live":
                return self.reply(200, live(body))
            if self.path == "/lines":
                return self.reply(200, wait_lines(body))
            if self.path == "/live_stop":
                send_message({"type": "live_stop"})
                return self.reply(200, {"sent": True})
            if self.path == "/exec":
                return self.reply(200, run_flint(body))
            if self.path == "/exec_wait":
                return self.reply(200, exec_wait(body))
        except Exception as e:  # the page prints it as the check's failure
            print(f"pair-phone: {self.path}: {e!r}", file=sys.stderr)
            return self.reply(500, {"error": repr(e)})
        self.reply(404, {})


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "serve":
        srv = ThreadingHTTPServer(("127.0.0.1", int(sys.argv[2])), Handler)
        print(f"pair-phone: listening on {sys.argv[2]}", flush=True)
        srv.serve_forever()
    else:
        sys.exit(__doc__)
