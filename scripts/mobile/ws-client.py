#!/usr/bin/env python3
"""A small WebSocket client for the relay's scripted checks (mobile milestone 11).

Python's standard library only. It sends the token in `Authorization` at the upgrade,
which cfire's own client cannot (CF-213) and a browser's cannot either. The token comes
from $FLINT_RELAY_TOKEN, never from the command line.

  ws-client.py <ws-url> echo <message>...  # one socket: each message sent, its echo printed
  ws-client.py <ws-url> pair <a> <b>       # two sockets at once, each sends, each gets its own back
  ws-client.py <ws-url> status             # the upgrade's status line only (101, 401, ...)
  ws-client.py <ws-url> big <n>            # sends an n-byte message, prints the close code

Prints one JSON object. Exits 0 when it ran, whatever the server answered.
"""
import base64, json, os, socket, ssl, struct, sys, urllib.parse


def connect(url, token):
    u = urllib.parse.urlsplit(url)
    port = u.port or (443 if u.scheme == "wss" else 80)
    s = socket.create_connection((u.hostname, port), timeout=5)
    if u.scheme == "wss":
        s = ssl.create_default_context().wrap_socket(s, server_hostname=u.hostname)
    key = base64.b64encode(os.urandom(16)).decode()
    auth = f"Authorization: Bearer {token}\r\n" if token else ""
    path = (u.path or "/") + (f"?{u.query}" if u.query else "")
    s.sendall((f"GET {path} HTTP/1.1\r\nHost: {u.netloc}\r\n{auth}Upgrade: websocket\r\n"
               f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
    head = b""
    while b"\r\n\r\n" not in head:
        chunk = s.recv(4096)
        if not chunk:
            break
        head += chunk
    status = head.split(b"\r\n", 1)[0].decode(errors="replace")
    return s, status, head.split(b"\r\n\r\n", 1)[1] if b"\r\n\r\n" in head else b""


def send_text(s, text):
    data = text.encode()
    mask = os.urandom(4)
    n = len(data)
    if n < 126:
        hdr = struct.pack("!BB", 0x81, 0x80 | n)
    elif n < 65536:
        hdr = struct.pack("!BBH", 0x81, 0xFE, n)
    else:
        hdr = struct.pack("!BBQ", 0x81, 0xFF, n)
    s.sendall(hdr + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))


class Reader:
    def __init__(self, s, ahead):
        self.s, self.buf = s, ahead

    def take(self, n):
        while len(self.buf) < n:
            chunk = self.s.recv(65536)
            if not chunk:
                raise EOFError
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def frame(self):
        b0, b1 = self.take(2)
        n = b1 & 0x7F
        if n == 126:
            n = struct.unpack("!H", self.take(2))[0]
        elif n == 127:
            n = struct.unpack("!Q", self.take(8))[0]
        return b0 & 0x0F, self.take(n)


def main():
    url, mode, args = sys.argv[1], sys.argv[2], sys.argv[3:]
    token = os.environ.get("FLINT_RELAY_TOKEN", "")
    out = {}
    s, status, ahead = connect(url, token)
    out["status"] = status
    if mode == "status" or " 101 " not in status + " ":
        print(json.dumps(out))
        return
    if mode == "echo":
        r = Reader(s, ahead)
        out["echo"] = []
        for m in args:
            send_text(s, m)
            out["echo"].append(r.frame()[1].decode())
    elif mode == "pair":
        t, st2, ahead2 = connect(url, token)
        out["status2"] = st2
        send_text(s, args[0])
        send_text(t, args[1])
        out["echo"] = [Reader(t, ahead2).frame()[1].decode(), Reader(s, ahead).frame()[1].decode()]
        t.close()
    elif mode == "big":
        send_text(s, "z" * int(args[0]))
        op, payload = Reader(s, ahead).frame()
        out["opcode"] = op
        out["close_code"] = struct.unpack("!H", payload[:2])[0] if op == 8 and len(payload) >= 2 else None
    s.close()
    print(json.dumps(out))


if __name__ == "__main__":
    main()
