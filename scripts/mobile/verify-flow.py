#!/usr/bin/env python3
"""Checks the `flow` and `flow-tamper` runs' signatures outside the app (milestone 9).

    verify-flow.py flow|flow-tamper|flow-cancel <app log> <out dir>

The app's fake relay logs the desktop's side of the allow (`flint-mobile: flow desk …`):
the approval bytes it rebuilt from its own request, the phone's public key, the
signature and its verdict. This script shares no code with the app: it checks with
openssl (as the desktop will, DM-005) and against protocol §5.3's bytes
(APPROVAL_5_3_HEX in src/drivers/mobile/check.cf, the one copy).

- flow: the Mac's allow, the first logged (sim.sh's run allows root after it): the bytes are §5.3's but for the expiry (the scenario's request expires
  minutes after launch); the signature verifies over them, and not over a changed
  byte; its s is low; the verdict was ok.
- flow-tamper: the desktop saw 4 h; the signature does not verify over those bytes
  (bad_signature), and does verify over the same bytes with the 1 h the phone signed.
"""

import hashlib
import re
import subprocess
import sys

mode, log_path, out = sys.argv[1:4]
root = __file__.rsplit("/scripts/", 1)[0]
N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
failed = []


def check(ok, what):
    print(f"  {'✓' if ok else '✗'} {what}", flush=True)
    if not ok:
        failed.append(what)


def line(name):
    with open(log_path, errors="replace") as f:
        found = re.findall(rf"^flint-mobile: flow desk {name} (\S+)", f.read(), re.M)
    # sim.sh's flow allows root after the Mac's request (device.sh's may stop at the
    # Mac's): the first line is always the Mac's, §5.3's; flow-tamper has only that one.
    if not found or (mode == "flow-tamper" and len(found) != 1):
        sys.exit(f"verify-flow: want the Mac's 'flow desk {name}' line in {log_path}, found {len(found)}")
    return found[0].strip()


msg = bytes.fromhex(line("message"))
pub = bytes.fromhex(line("public key"))
sig = bytes.fromhex(line("signature"))
duration = line("duration")
verdict = line("verdict")

src = open(f"{root}/src/drivers/mobile/check.cf").read()
m = re.search(r"^APPROVAL_5_3_HEX: str = (.*)$", src, re.M)
ref = bytes.fromhex("".join(re.findall(r"\"([0-9a-f]*)\"", m.group(1))))
assert hashlib.sha256(ref).hexdigest() == "0167bd511e4e3bb4a0a75cb8df5d20bdceaaa96018fab5aed6d9519b01e02013"

spki = bytes.fromhex("3059301306072a8648ce3d020106082a8648ce3d030107034200") + pub
open(f"{out}/flow-pub.der", "wb").write(spki)
subprocess.run(["openssl", "pkey", "-pubin", "-inform", "DER", "-in", f"{out}/flow-pub.der", "-out", f"{out}/flow-pub.pem"],
               check=True, capture_output=True)


def der_int(b):
    b = b.lstrip(b"\0") or b"\0"
    if b[0] & 0x80:
        b = b"\0" + b
    return bytes([2, len(b)]) + b


body = der_int(sig[:32]) + der_int(sig[32:])
open(f"{out}/flow-sig.der", "wb").write(bytes([0x30, len(body)]) + body)


def verifies(data, name):
    open(f"{out}/{name}", "wb").write(data)
    r = subprocess.run(["openssl", "dgst", "-sha256", "-verify", f"{out}/flow-pub.pem", "-signature", f"{out}/flow-sig.der",
                        f"{out}/{name}"], capture_output=True)
    return r.returncode == 0


# The expiry: u64 before the nonce's lp (4 + 32 bytes) at the end.
EXP = slice(len(ref) - 36 - 8, len(ref) - 36)
print(f"verify-flow ({mode}):", flush=True)
check(len(pub) == 65 and len(sig) == 64, "a 65-byte public key and a 64-byte r ‖ s")
check(0 < int.from_bytes(sig[32:], "big") <= N // 2, "s is low")
if mode in ("flow", "flow-cancel"):
    check(duration == "1h" and verdict == "ok", f"the desktop saw 1h and said ok (saw {duration}, said {verdict})")
    check(len(msg) == 248 and msg[:EXP.start] == ref[:EXP.start] and msg[EXP.stop:] == ref[EXP.stop:],
          "the bytes are §5.3's, field by field, but for the expiry")
    check(verifies(msg, "flow-msg.bin"), "openssl verifies the signature over the desktop's bytes")
    changed = bytearray(msg)
    changed[-1] ^= 1
    check(not verifies(bytes(changed), "flow-changed.bin"), "and refuses it over a changed byte")
else:
    check(duration == "4h" and verdict == "bad_signature",
          f"the desktop saw the tampered 4h and said bad_signature (saw {duration}, said {verdict})")
    check(not verifies(msg, "flow-msg.bin"), "openssl refuses the signature over the tampered bytes")
    signed = msg.replace(bytes.fromhex("00000002") + b"4h", bytes.fromhex("00000002") + b"1h")
    check(signed != msg and verifies(signed, "flow-signed.bin"), "it verifies over the 1h the phone signed")
if failed:
    sys.exit(f"verify-flow ({mode}): {len(failed)} check(s) failed")
print(f"verify-flow ({mode}): all checks passed", flush=True)
