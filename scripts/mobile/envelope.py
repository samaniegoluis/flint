"""The Mac's side of the app's crypto check (milestone 7, docs/mobile/protocol.md §3).

Computes the values the app must agree with through the Mac's own libsodium (Homebrew's,
reached with ctypes; never the app's build of it), so a libsodium built wrong for iOS, or
an adapter that calls it wrong, shows up as a mismatch.

  python3 -I scripts/mobile/envelope.py vectors        # the keys, and a fresh m2p envelope
                                                       # sealed on the Mac (for check.cf)
  python3 -I scripts/mobile/envelope.py verify <log>   # the app's `flint-mobile: crypto …`
                                                       # lines against the Mac's values
  python3 -I scripts/mobile/envelope.py pair           # §2's MAC, code and key id for the
                                                       # fixed keys (the core's pairing tests)

The seeds are fixed test values, public on purpose: no real key is ever printed.
$FLINT_LIBSODIUM names the dylib (default: Homebrew's).
"""
import ctypes
import ctypes.util as ctypes_util
import json
import os
import subprocess
import sys

PHONE_SEED = bytes(range(0, 32))
DESKTOP_SEED = bytes(range(32, 64))
MACHINE = "5d1a9e0c7b3f42e8a6c1d0f9b2e4a7c3"   # protocol §5.3's worked example
DEVICE = "c0ffee11d2e34f56a7b8c9d0e1f2a3b4"
BLOCK = 512
M2P = {"seq": 42, "slot": "queue",
       "msg": '{"type":"hello","name":"MacBook Pro","os":"macOS 15","os_family":"macos"}'}
P2M = {"seq": 7, "slot": "queue", "msg": '{"type":"state_get"}'}


def load():
    path = os.environ.get("FLINT_LIBSODIUM")
    if not path and sys.platform == "darwin":
        prefix = subprocess.run(["brew", "--prefix", "libsodium"], capture_output=True,
                                text=True).stdout.strip() or "/opt/homebrew"
        path = os.path.join(prefix, "lib", "libsodium.dylib")
    if not path:
        # Linux and MSYS2 (mobile milestone 15: gui-e2e's phone run there).
        path = ctypes_util.find_library("sodium") or ctypes_util.find_library("libsodium")
    if not path and os.environ.get("MSYSTEM_PREFIX"):
        # MSYS2 (the Windows VM): find_library does not look in its bin.
        import glob
        found = sorted(glob.glob(os.path.join(os.environ["MSYSTEM_PREFIX"], "bin", "libsodium*.dll")))
        path = found[-1] if found else None
    if not path:
        path = "libsodium.so.23"
    lib = ctypes.CDLL(path)
    if lib.sodium_init() < 0:
        sys.exit("envelope: sodium_init failed")
    return lib


S = load()
buf = ctypes.create_string_buffer


def seed_keypair(seed):
    pk, sk = buf(32), buf(32)
    assert S.crypto_kx_seed_keypair(pk, sk, seed) == 0
    return pk.raw, sk.raw


def session_keys(client, pk, sk, other):
    rx, tx = buf(32), buf(32)
    f = S.crypto_kx_client_session_keys if client else S.crypto_kx_server_session_keys
    assert f(rx, tx, pk, sk, other) == 0
    return rx.raw, tx.raw


def text(s):
    b = s.encode()
    return len(b).to_bytes(4, "big") + b


def ad(direction, seq, slot):
    return (text("flint/mobile-msg/v1") + text(MACHINE) + text(DEVICE) + text(direction)
            + seq.to_bytes(8, "big") + text(slot))


def pad(msg):
    n = len(msg)
    total = (n // BLOCK + 1) * BLOCK
    b = buf(msg, total)
    out = ctypes.c_size_t()
    assert S.sodium_pad(ctypes.byref(out), b, ctypes.c_size_t(n), ctypes.c_size_t(BLOCK),
                        ctypes.c_size_t(total)) == 0
    return b.raw[:out.value]


def unpad(padded):
    out = ctypes.c_size_t()
    if S.sodium_unpad(ctypes.byref(out), padded, ctypes.c_size_t(len(padded)),
                      ctypes.c_size_t(BLOCK)) != 0:
        return None
    return padded[:out.value]


def seal(key, nonce, plain, add):
    c = buf(len(plain) + 16)
    clen = ctypes.c_ulonglong()
    assert S.crypto_aead_xchacha20poly1305_ietf_encrypt(
        c, ctypes.byref(clen), plain, ctypes.c_ulonglong(len(plain)), add,
        ctypes.c_ulonglong(len(add)), None, nonce, key) == 0
    return c.raw[:clen.value]


def unseal(key, nonce, box, add):
    m = buf(max(len(box) - 16, 1))
    mlen = ctypes.c_ulonglong()
    if S.crypto_aead_xchacha20poly1305_ietf_decrypt(
            m, ctypes.byref(mlen), None, box, ctypes.c_ulonglong(len(box)), add,
            ctypes.c_ulonglong(len(add)), nonce, key) != 0:
        return None
    return m.raw[:mlen.value]


def keys():
    p_pk, p_sk = seed_keypair(PHONE_SEED)
    d_pk, d_sk = seed_keypair(DESKTOP_SEED)
    p_rx, p_tx = session_keys(True, p_pk, p_sk, d_pk)
    d_rx, d_tx = session_keys(False, d_pk, d_sk, p_pk)
    assert p_rx == d_tx and p_tx == d_rx
    return {"phone public": p_pk, "desktop public": d_pk, "phone rx": p_rx, "phone tx": p_tx,
            "desktop rx": d_rx, "desktop tx": d_tx}


def vectors():
    k = keys()
    for name in ("phone public", "desktop public", "phone rx", "phone tx"):
        print(f"{name}: {k[name].hex()}")
    nonce = buf(24)
    S.randombytes_buf(nonce, ctypes.c_size_t(24))
    box = seal(k["desktop tx"], nonce.raw, pad(M2P["msg"].encode()), ad("m2p", M2P["seq"], M2P["slot"]))
    print(f"m2p nonce: {nonce.raw.hex()}")
    print(f"m2p box: {box.hex()}")


PAIRING = "7e3b0d9c4a5f4e21b8c6d1a0f3e2b5c4"   # protocol §2.1's example
PAIR_SECRET = bytes(range(64, 96))
SIGN_PUBLIC = bytes([4]) + bytes(range(100, 164))


def lp(b):
    return len(b).to_bytes(4, "big") + b


def blake(data, key=None):
    out = buf(32)
    k, klen = (key, len(key)) if key else (None, 0)
    assert S.crypto_generichash(out, ctypes.c_size_t(32), data, ctypes.c_ulonglong(len(data)),
                                k, ctypes.c_size_t(klen)) == 0
    return out.raw


def pair_mac(d, p, sign, pairing, machine, secret):
    return blake(b"flint/mobile-pair-offer/v1" + lp(d) + lp(p) + lp(sign) + text(pairing)
                 + text(machine), secret)


def pair_code(d, p, sign, pairing):
    n = int.from_bytes(blake(b"flint/mobile-pair-code/v1" + lp(d) + lp(p) + lp(sign)
                             + text(pairing))[:8], "big") % 10**12
    s = f"{n:012d}"
    return f"{s[0:4]} {s[4:8]} {s[8:12]}"


def key_id(d):
    return blake(b"flint/mobile-key-id/v1" + d)[:6].hex()


def pair_vectors():
    k = keys()
    d, p = k["desktop public"], k["phone public"]
    print(f"mac: {pair_mac(d, p, SIGN_PUBLIC, PAIRING, MACHINE, PAIR_SECRET).hex()}")
    print(f"code: {pair_code(d, p, SIGN_PUBLIC, PAIRING)}")
    print(f"key id: {key_id(d)}")


def verify(log):
    got, done = {}, False
    for raw in open(log, encoding="utf-8", errors="replace"):
        line = raw.strip().replace("\r", "")
        done = done or line == "flint-mobile: crypto check done"
        if line.startswith("flint-mobile: crypto "):
            key, _, value = line[len("flint-mobile: crypto "):].partition(": ")
            got[key] = value
    fails = [] if done else ["the app's check did not finish"]
    k = keys()
    for name in ("phone public", "desktop public", "phone rx", "phone tx"):
        if got.get(name) != k[name].hex():
            fails.append(f"{name}: app {got.get(name)!r}, Mac {k[name].hex()}")
    if got.get("opened m2p") != M2P["msg"]:
        fails.append(f"the app opened the Mac's m2p envelope as {got.get('opened m2p')!r}")
    try:
        nonce, box = bytes.fromhex(got["sealed p2m nonce"]), bytes.fromhex(got["sealed p2m box"])
    except (KeyError, ValueError):
        fails.append("no sealed p2m envelope in the log")
    else:
        add = ad("p2m", P2M["seq"], P2M["slot"])
        plain = unseal(k["desktop rx"], nonce, box, add)
        if plain is None:
            fails.append("the Mac could not open the app's p2m envelope")
        else:
            if len(plain) % BLOCK:
                fails.append(f"the app's plaintext is {len(plain)} bytes, not a multiple of {BLOCK}")
            msg = unpad(plain)
            if msg is None or msg.decode() != P2M["msg"]:
                fails.append(f"the app's p2m message reads {msg!r}")
            else:
                json.loads(msg)
        bad = bytearray(box)
        bad[len(bad) // 2] ^= 1
        if unseal(k["desktop rx"], nonce, bytes(bad), add) is not None:
            fails.append("a changed byte of the app's box still opened")
        if unseal(k["desktop rx"], nonce, box, ad("p2m", P2M["seq"] + 1, P2M["slot"])) is not None:
            fails.append("the app's box opened under another seq")
        if unseal(k["desktop rx"], nonce, box, ad("m2p", P2M["seq"], P2M["slot"])) is not None:
            fails.append("the app's box opened in the other direction")
    for name in ("refused changed box", "refused other seq", "refused repeat"):
        if name not in got:
            fails.append(f"the app did not log '{name}'")
    for f in fails:
        print(f"envelope: {f}", file=sys.stderr)
    if fails:
        return 1
    print("envelope: keys match the Mac's; the Mac's m2p envelope opened in the app; "
          "the app's p2m envelope opened on the Mac, refused when changed, renumbered or turned around")
    return 0


if __name__ == "__main__":
    if len(sys.argv) == 2 and sys.argv[1] == "vectors":
        vectors()
    elif len(sys.argv) == 2 and sys.argv[1] == "pair":
        pair_vectors()
    elif len(sys.argv) == 3 and sys.argv[1] == "verify":
        sys.exit(verify(sys.argv[2]))
    else:
        sys.exit(__doc__)
