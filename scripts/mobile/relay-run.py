#!/usr/bin/env python3
"""The relay on a real flint-vault-server, driven as a desktop and phones would
(mobile milestone 13, protocol §7). Python's standard library only.

  relay-run.py <http-base-url>

The vault token comes from $FLINT_RELAY_TOKEN, never the command line. The server is
expected fresh (no machine registered) with a ping interval of a second or so
($FLINT_VAULT_RELAY_PING_MS), so a silent end is dropped within seconds. Each check
prints one line, `ok   <name>` or `FAIL <name>: ...`; the last line counts them, and the
exit status is 1 when one failed.

Steps: a phone paired through the routes; two sockets with a message both ways at once;
the mailbox after a reconnect, acknowledged; the state slot; the caps (a message over
64 KB, a mailbox over 256, offers per client); a wrong token; an expired pairing; an
unpaired socket closed; a silent end dropped after two pings.
"""
import importlib.util, json, os, queue, socket, struct, sys, threading, time, urllib.error, urllib.request

# No __pycache__ beside the scripts for ws-client.py's import.
sys.dont_write_bytecode = True
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ws_client", os.path.join(here, "ws-client.py"))
wsc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wsc)

BASE = sys.argv[1].rstrip("/")
WS = BASE.replace("http://", "ws://", 1) + "/v1/relay/ws"
TOKEN = os.environ.get("FLINT_RELAY_TOKEN", "")
MACHINE = "5d1a9e0c7b3f42e8a6c1d0f9b2e4a7c3"
passed, failed = 0, 0


def check(name, expected, actual):
    global passed, failed
    if expected == actual:
        passed += 1
        print(f"ok   {name}")
    else:
        failed += 1
        print(f"FAIL {name}: expected [{expected}], got [{actual}]")


def http(method, path, token="", body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            text = r.read().decode()
            return r.status, (json.loads(text) if text else None)
    except urllib.error.HTTPError as e:
        text = e.read().decode()
        try:
            return e.code, json.loads(text)
        except ValueError:
            return e.code, None


class End:
    """One end's socket: a reader thread answers pings and queues the text frames."""

    def __init__(self, token, query=""):
        self.sock, self.status, ahead = wsc.connect(WS + query, token)
        self.frames = queue.Queue()
        self.close_code = None
        self.lock = threading.Lock()
        self.t0 = time.time()
        self.timeline = []  # diag: what this end got and sent, and when
        if " 101 " in self.status + " ":
            self.reader = wsc.Reader(self.sock, ahead)
            threading.Thread(target=self.read, daemon=True).start()

    def read(self):
        try:
            while True:
                op, payload = self.reader.frame()
                self.timeline.append(f"{time.time() - self.t0:.3f} got op{op} {len(payload)}B")
                if op == 9:
                    with self.lock:
                        mask = os.urandom(4)
                        self.sock.sendall(struct.pack("!BB", 0x8A, 0x80 | len(payload)) + mask
                                          + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))
                    self.timeline.append(f"{time.time() - self.t0:.3f} sent pong")
                elif op == 1:
                    self.frames.put(json.loads(payload.decode()))
                elif op == 8:
                    self.close_code = struct.unpack("!H", payload[:2])[0] if len(payload) >= 2 else 0
                    self.frames.put({"closed": self.close_code})
                    return
        except (EOFError, OSError, ValueError) as e:
            # diag: what ended the read, when no close frame came
            self.timeline.append(f"{time.time() - self.t0:.3f} read ended: {type(e).__name__}")
            self.frames.put({"closed": self.close_code, "why": type(e).__name__ + (f" {e}" if str(e) else "")})

    def send(self, obj):
        text = obj if isinstance(obj, str) else json.dumps(obj)
        with self.lock:
            wsc.send_text(self.sock, text)

    def next(self, timeout=5):
        try:
            return self.frames.get(timeout=timeout)
        except queue.Empty:
            return {"timeout": True}

    def name(self, timeout=5):
        f = self.next(timeout)
        if "ctl" in f:
            return f["ctl"] + ("" if "online" not in f else (":on" if f["online"] else ":off"))
        if "dir" in f:
            return f"{f['dir']}{f['seq']}"
        if "closed" in f:
            if f["closed"] is None:
                return f"closed:None ({f.get('why', '')})"
            return f"closed:{f['closed']}"
        return "timeout"

    def drain(self):
        while True:
            try:
                self.frames.get_nowait()
            except queue.Empty:
                return

    def close(self):
        try:
            self.sock.close()
        except OSError:
            pass


def envelope(device, direction, seq, slot="queue", box="Ym94"):
    return {"v": 1, "machine": MACHINE, "device": device, "dir": direction, "seq": seq,
            "slot": slot, "nonce": "bm9uY2U", "box": box}


def pair(pairing, expires_in_ms=60000):
    now = int(time.time() * 1000)
    st, _ = http("POST", "/v1/relay/pairings", TOKEN, {"machine": MACHINE, "pairing": pairing, "expires": now + expires_in_ms})
    if st != 201:
        return st, None
    st, offer = http("POST", f"/v1/relay/pairings/{pairing}/offer", body={"sealed": "c2VhbGVkLW9mZmVy"})
    if st != 201:
        return st, None
    st, _ = http("POST", f"/v1/relay/pairings/{pairing}/confirm", TOKEN, {"device": offer["device"]})
    return st, offer


def main():
    # --- pairing ---
    check("register the machine", 200, http("POST", f"/v1/relay/machines/{MACHINE}", TOKEN)[0])
    p1 = "7e3b0d9c4a5f4e21b8c6d1a0f3e2b5c4"
    now = int(time.time() * 1000)
    check("a pending pairing", 201, http("POST", "/v1/relay/pairings", TOKEN, {"machine": MACHINE, "pairing": p1, "expires": now + 60000})[0])
    check("no offer yet: 204", 204, http("GET", f"/v1/relay/pairings/{p1}", TOKEN)[0])
    st, offer = http("POST", f"/v1/relay/pairings/{p1}/offer", body={"sealed": "c2VhbGVkLW9mZmVy"})
    check("the phone's offer, no token", 201, st)
    device, dtoken = offer["device"], offer["token"]
    check("a second offer: 409", 409, http("POST", f"/v1/relay/pairings/{p1}/offer", body={"sealed": "b3RoZXI"})[0])
    st, fetched = http("GET", f"/v1/relay/pairings/{p1}", TOKEN)
    check("the desktop fetches the sealed offer", (200, "c2VhbGVkLW9mZmVy", device), (st, fetched["sealed"], fetched["device"]))
    check("confirm activates the device", 200, http("POST", f"/v1/relay/pairings/{p1}/confirm", TOKEN, {"device": device})[0])
    check("the pairing is forgotten", 404, http("GET", f"/v1/relay/pairings/{p1}", TOKEN)[0])

    # --- two sockets, a message each way at once ---
    desk = End(TOKEN, f"?machine={MACHINE}")
    phone = End(dtoken)
    check("the desktop's upgrade", "HTTP/1.1 101 Switching Protocols", desk.status)
    check("the phone's upgrade", "HTTP/1.1 101 Switching Protocols", phone.status)
    check("the phone sees the machine online", "machine:on", phone.name())
    check("the desktop sees the phone online", "presence:on", desk.name())
    both = [threading.Thread(target=desk.send, args=(envelope(device, "m2p", 1),)),
            threading.Thread(target=phone.send, args=(envelope(device, "p2m", 1),))]
    for t in both:
        t.start()
    for t in both:
        t.join()
    check("both ways at once: the phone gets m2p1", "m2p1", phone.name())
    check("both ways at once: the desktop gets p2m1", "p2m1", desk.name())
    phone.send({"ctl": "ack", "seq": 1})
    desk.send({"ctl": "ack", "device": device, "seq": 1})

    # --- the mailbox ---
    phone.close()
    check("the desktop sees the phone leave", "presence:off", desk.name())
    desk.send(envelope(device, "m2p", 2))
    desk.send(envelope(device, "m2p", 3, slot="state"))
    desk.send(envelope(device, "m2p", 4))
    desk.send(envelope(device, "m2p", 5, slot="state"))
    time.sleep(0.4)
    phone = End(dtoken)
    got = [phone.name() for _ in range(4)]
    check("on reconnecting: the machine, the queue oldest first, the newest state", ["machine:on", "m2p2", "m2p4", "m2p5"], got)
    phone.send({"ctl": "ack", "seq": 4})
    phone.close()
    desk.name()
    time.sleep(0.3)
    phone = End(dtoken)
    got = [phone.name(), phone.name()]
    check("acknowledged up to 4: only the state (5) again", ["machine:on", "m2p5"], got)
    phone.send({"ctl": "ack", "seq": 5})
    desk.name()

    # --- caps ---
    phone.close()
    desk.name()
    for seq in range(6, 306):
        desk.send(envelope(device, "m2p", seq))
    time.sleep(0.8)
    phone = End(dtoken)
    names = [phone.name() for _ in range(257)]
    check("a mailbox keeps the newest 256", ("machine:on", "m2p50", "m2p305"), (names[0], names[1], names[-1]))
    check("and nothing more", "timeout", phone.name(timeout=0.5))
    phone.send({"ctl": "ack", "seq": 305})
    desk.name()
    time.sleep(0.3)
    desk.drain()  # the phone's comings and goings above
    big = End(TOKEN, f"?machine={MACHINE}")
    check("a second desktop socket replaces the first", "closed:4000", desk.name())
    desk.close()
    desk = big
    desk.name()  # the phone's presence, for the new socket
    desk.send("z" * 65537)
    check("a message over 64 KB closes with 1009", "closed:1009", desk.name())
    desk.close()
    desk = End(TOKEN, f"?machine={MACHINE}")
    desk.name()
    desk.send("not an envelope")
    check("a frame not the protocol's closes with 1008", "closed:1008", desk.name())
    desk.close()

    # --- tokens ---
    check("a wrong device token: 401", "401", End("f" * 64).status.split(" ")[1])
    check("the desktop for no machine: 404", "404", End(TOKEN, "?machine=" + "0" * 32).status.split(" ")[1])
    check("a device token on the vault routes: 401", 401, http("GET", "/v1/vaults", dtoken)[0])
    check("a device token on the desktop's routes: 403", 403, http("POST", f"/v1/relay/machines/{MACHINE}", dtoken)[0])

    # --- an expired pairing ---
    p2 = "11" + p1[2:]
    now = int(time.time() * 1000)
    check("a pairing that expires in a second", 201, http("POST", "/v1/relay/pairings", TOKEN, {"machine": MACHINE, "pairing": p2, "expires": now + 1000})[0])
    time.sleep(1.3)
    check("an offer after it expired: 404", 404, http("POST", f"/v1/relay/pairings/{p2}/offer", body={"sealed": "c2VhbGVk"})[0])
    check("more than ten minutes: 400", 400, http("POST", "/v1/relay/pairings", TOKEN, {"machine": MACHINE, "pairing": p2, "expires": now + 700000})[0])

    # --- unpaired: by the desktop's route, then by the server's command ---
    desk = End(TOKEN, f"?machine={MACHINE}")
    desk.name()
    time.sleep(0.3)
    phone.drain()  # the machine's comings and goings above
    check("unpair by the desktop", 204, http("DELETE", f"/v1/relay/devices/{device}", TOKEN)[0])
    got = [phone.name(), phone.name()]
    check("the phone's socket: unpaired, then 4001", ["unpaired", "closed:4001"], got)
    check("the desktop sees it leave", "presence:off", desk.name())
    check("its token reaches nothing now", "401", End(dtoken).status.split(" ")[1])
    st, second = pair("22" + p1[2:])
    check("a second phone pairs", 200, st)
    phone2 = End(second["token"])
    phone2.name()
    desk.name()
    with open(os.environ["FLINT_RELAY_RUN_HANDOFF"], "w") as f:
        f.write(second["device"])
    # relay-e2e.sh runs `relay remove` now, then writes "done"
    for _ in range(100):
        if open(os.environ["FLINT_RELAY_RUN_HANDOFF"]).read() == "done":
            break
        time.sleep(0.1)
    got = [phone2.name(timeout=8), phone2.name()]
    check("removed by the command: its socket told and closed within seconds", ["unpaired", "closed:4001"], got)
    if got != ["unpaired", "closed:4001"]:
        for line in phone2.timeline:
            print(f"diag: phone2 {line}")

    # --- a silent end ---
    st, third = pair("33" + p1[2:])
    desk.name()
    silent, status, _ = wsc.connect(WS, third["token"])  # never reads: answers no ping
    check("a silent phone's upgrade", "HTTP/1.1 101 Switching Protocols", status)
    check("the desktop sees it online", "presence:on", desk.name())
    started = time.time()
    check("dropped after two pings unanswered", "presence:off", desk.name(timeout=10))
    took = time.time() - started
    ping_s = int(os.environ.get("FLINT_VAULT_RELAY_PING_MS", "25000")) / 1000
    check(f"within two to four pings ({took:.1f} s, a ping every {ping_s:.1f} s)", True, 1.5 * ping_s <= took <= 4.0 * ping_s)
    silent.close()

    # --- offers per client (last: unknown pairings count as bad tokens in the gate) ---
    codes = [http("POST", f"/v1/relay/pairings/{i:02x}{p1[2:]}/offer", body={"sealed": "eA"})[0] for i in range(0x40, 0x48)]
    check("offers from one client are capped", 429, codes[-1])
    desk.close()

    print(f"{passed} passed, {failed} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
