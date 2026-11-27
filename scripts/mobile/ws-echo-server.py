#!/usr/bin/env python3
"""A WebSocket echo server with no token, for `sim.sh --check ws` (mobile milestone 11).

Python's standard library only. It answers any upgrade with a 101 and echoes each text
frame, so a client that cannot send `Authorization` (cfire's, CF-213) can still show
it holds a connection. With --cert and --key it serves TLS (wss://).

  ws-echo-server.py <port> [--cert <pem> --key <pem>]
Prints `listening <port>` once ready; one line per connection and per message length.
"""
import base64, hashlib, socket, ssl, struct, sys, threading

GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


def take(c, buf, n):
    while len(buf) < n:
        chunk = c.recv(65536)
        if not chunk:
            raise EOFError
        buf += chunk
    return buf[:n], buf[n:]


def serve(c, addr):
    try:
        head = b""
        while b"\r\n\r\n" not in head:
            chunk = c.recv(4096)
            if not chunk:
                return
            head += chunk
        head, buf = head.split(b"\r\n\r\n", 1)
        key = ""
        for line in head.decode(errors="replace").split("\r\n")[1:]:
            k, _, v = line.partition(":")
            if k.strip().lower() == "sec-websocket-key":
                key = v.strip()
        accept = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
        c.sendall(f"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                  f"Sec-WebSocket-Accept: {accept}\r\n\r\n".encode())
        print(f"upgraded {addr[0]}", flush=True)
        while True:
            h, buf = take(c, buf, 2)
            op, n = h[0] & 0x0F, h[1] & 0x7F
            if n == 126:
                x, buf = take(c, buf, 2); n = struct.unpack("!H", x)[0]
            elif n == 127:
                x, buf = take(c, buf, 8); n = struct.unpack("!Q", x)[0]
            mask = b""
            if h[1] & 0x80:
                mask, buf = take(c, buf, 4)
            data, buf = take(c, buf, n)
            if mask:
                data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
            if op == 8:
                c.sendall(b"\x88\x00")
                break
            if op == 9:
                c.sendall(bytes([0x8A, len(data)]) + data)
                continue
            if op == 1:
                print(f"message {len(data)} bytes", flush=True)
                out = bytes([0x81]) + (bytes([len(data)]) if len(data) < 126 else b"\x7e" + struct.pack("!H", len(data)))
                c.sendall(out + data)
    except (EOFError, OSError, ssl.SSLError) as e:
        print(f"connection ended: {type(e).__name__}", flush=True)
    finally:
        c.close()


def main():
    port = int(sys.argv[1])
    args = sys.argv[2:]
    ctx = None
    if "--cert" in args:
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(args[args.index("--cert") + 1], args[args.index("--key") + 1])
    s = socket.socket()
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("127.0.0.1", port))
    s.listen(16)
    print(f"listening {port}", flush=True)
    while True:
        c, addr = s.accept()
        if ctx:
            try:
                c = ctx.wrap_socket(c, server_side=True)
            except (ssl.SSLError, OSError) as e:
                print(f"tls handshake failed: {e}", flush=True)
                c.close()
                continue
        threading.Thread(target=serve, args=(c, addr), daemon=True).start()


if __name__ == "__main__":
    main()
