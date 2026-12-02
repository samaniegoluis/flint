#!/usr/bin/env python3
"""A scripted desktop for the phone's pairing (mobile milestone 16, protocol.md §2).

The desktop's side of §2.2 with the Mac's own libsodium (envelope.py's loader), against
a flint-vault-server on loopback, for `sim.sh --check pair`: it makes a machine id and a
box key D, registers both, makes a pairing and prints its `flint-pair:1:` link; then it
waits for the phone's sealed offer, opens it with D, checks its MAC with the link's
secret, and computes the code. The code the app printed is compared with it; on
`match` the desktop confirms and sends the machine's `hello` sealed over the relay's
WebSocket, on `mismatch` it deletes the pairing (They don't match on the desktop).

  pair-desk.py link  <base> <state.json>            → prints the link; keeps D and the secret
  pair-desk.py offer <state.json>                   → waits for the offer; prints its code
  pair-desk.py end   <state.json> match|mismatch    → confirms and sends hello, or deletes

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


def link(base, path):
    pk, sk = buf(32), buf(32)
    assert S.crypto_kx_keypair(pk, sk) == 0
    machine, pairing, secret = os.urandom(16).hex(), os.urandom(16).hex(), os.urandom(32)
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
    st.update(device=got["device"], p_pk=p.hex(), name=o["name"])
    save(path, st)
    print(json.dumps({"code": env.pair_code(d_pk, p, sign, st["pairing"]), "name": o["name"], "device": got["device"]}))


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


def main():
    if len(sys.argv) == 4 and sys.argv[1] == "link":
        return link(sys.argv[2], sys.argv[3])
    if len(sys.argv) == 3 and sys.argv[1] == "offer":
        return offer(sys.argv[2])
    if len(sys.argv) == 4 and sys.argv[1] == "end" and sys.argv[3] in ("match", "mismatch"):
        return end(sys.argv[2], sys.argv[3])
    print(__doc__, file=sys.stderr)
    sys.exit(2)


if __name__ == "__main__":
    main()
