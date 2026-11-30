#!/usr/bin/env python3
"""A scripted phone for the desktop's pairing (mobile milestone 15, protocol.md §2).

The phone's side of §2.2 with the Mac's own libsodium (envelope.py's loader): it reads a
`flint-pair:1:` link, makes its box key P, a stand-in signing key S (65 bytes, 0x04 first:
the desktop keeps it and checks only its shape until milestone 17), MACs the offer with
the link's secret, seals it to D and sends it to the relay; then, once the desktop
confirmed, opens the relay's WebSocket with its device token and opens the machine's
`hello`. scripts/gui-e2e.sh's `phone` run drives it from the page over a small HTTP
control server on loopback:

  pair-phone.py serve <port>

  POST /pair    {"link": "...", "forge": false}  → {"code", "device", "name"}
                `forge`: the MAC under a key that is not the link's (29b4b's refusal)
  POST /hello   → {"hello": {...}} the first envelope from the machine, opened
  GET  /closed  → {"code": n} how the phone's socket ended (0 while open)

No real key: P and S are fresh per run, and nothing is written to disk.
"""
import base64, importlib.util, json, os, socket, struct, sys, threading, time, urllib.parse, urllib.request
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


STATE = {"closed": 0}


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
    sign = bytes([4]) + os.urandom(64)
    name = "Test iPhone"
    key = os.urandom(32) if forge else secret
    mac = env.blake(b"flint/mobile-pair-offer/v1" + env.lp(d) + env.lp(p_pk) + env.lp(sign)
                    + text(pl["p"]) + text(pl["m"]), key)
    offer = {"v": 1, "pairing": pl["p"], "box": b64u(p_pk), "sign": b64u(sign), "name": name, "mac": b64u(mac)}
    sealed = box_seal(json.dumps(offer).encode(), d)
    status, got = http_json("POST", pl["u"].rstrip("/") + f"/v1/relay/pairings/{pl['p']}/offer", {"sealed": b64u(sealed)})
    assert status == 201, status
    STATE.update(base=pl["u"], machine=pl["m"], device=got["device"], token=got["token"], d=d, p_pk=p_pk, p_sk=p_sk)
    return {"code": env.pair_code(d, p_pk, sign, pl["p"]), "device": got["device"], "name": name,
            "key_id": env.key_id(d)}


def hello():
    base = STATE["base"].rstrip("/")
    url = "ws" + base[len("http"):] + "/v1/relay/ws"
    s, status, ahead = ws.connect(url, STATE["token"])
    assert " 101 " in status + " ", status
    s.settimeout(20)
    r = ws.Reader(s, ahead)
    rx, _tx = env.session_keys(True, STATE["p_pk"], STATE["p_sk"], STATE["d"])
    deadline = time.time() + 20
    while time.time() < deadline:
        op, data = r.frame()
        if op == 9:
            pong(s, data)
        if op != 1:
            continue
        f = json.loads(data)
        if f.get("ctl"):
            continue
        box = unb64u(f["box"])
        nonce = unb64u(f["nonce"])
        plain = env.unseal(rx, nonce, box, ad(f["machine"], f["device"], f["dir"], f["seq"], f["slot"]))
        assert plain is not None, "the hello does not open"
        msg = env.unpad(plain)
        ws.send_text(s, json.dumps({"ctl": "ack", "seq": f["seq"]}))
        threading.Thread(target=watch, args=(s, r), daemon=True).start()
        return {"hello": json.loads(msg), "seq": f["seq"], "padded": len(plain)}
    raise TimeoutError("no hello within 20 s")


def pong(s, data):
    mask = os.urandom(4)
    s.sendall(struct.pack("!BB", 0x8A, 0x80 | len(data)) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))


def watch(s, r):
    s.settimeout(None)
    try:
        while True:
            op, data = r.frame()
            if op == 9:
                pong(s, data)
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
