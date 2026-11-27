#!/usr/bin/env bash
# Verifies the `signer` check's signature from an app log (milestone 6), with openssl,
# outside the app: the public key and the signature the app logged, over the approval
# bytes of docs/mobile/protocol.md §5.3 (APPROVAL_5_3_HEX in src/drivers/mobile/check.cf,
# the one copy). Checks that it verifies, that it fails over a changed byte, and that
# its s is low (protocol §5.2). Used by sim.sh and device.sh.
#
#   scripts/mobile/verify-signature.sh <app log> [<out dir>]
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
log="$1"
out="${2:-$(mktemp -d "${TMPDIR:-/tmp}/flint-sig.XXXXXX")}"
mkdir -p "$out"
fail() { echo "verify: $*" >&2; exit 1; }

pub="$(sed -n 's/^flint-mobile: signer public key \([0-9a-f]*\).*$/\1/p' "$log" | tail -1)"
sig="$(sed -n 's/^flint-mobile: signer signature \([0-9a-f]*\).*$/\1/p' "$log" | tail -1)"
[[ ${#pub} -eq 130 ]] || fail "no 65-byte public key in $log"
[[ ${#sig} -eq 128 ]] || fail "no 64-byte r ‖ s signature in $log"
msg_hex="$(python3 -I -c '
import re, sys
src = open(sys.argv[1]).read()
m = re.search(r"^APPROVAL_5_3_HEX: str = (.*)$", src, re.M)
print("".join(re.findall(r"\"([0-9a-f]*)\"", m.group(1))))' "$root/src/drivers/mobile/check.cf")"

python3 -I - "$pub" "$sig" "$msg_hex" "$out" <<'PY'
import hashlib, sys
pub, sig, msg, out = sys.argv[1:5]
msg = bytes.fromhex(msg)
assert len(msg) == 248, len(msg)
assert hashlib.sha256(msg).hexdigest() == "0167bd511e4e3bb4a0a75cb8df5d20bdceaaa96018fab5aed6d9519b01e02013", "not §5.3's bytes"
# SubjectPublicKeyInfo for a P-256 point, and the DER signature from r ‖ s.
spki = bytes.fromhex("3059301306072a8648ce3d020106082a8648ce3d030107034200") + bytes.fromhex(pub)
def der_int(b):
    b = b.lstrip(b"\0") or b"\0"
    if b[0] & 0x80: b = b"\0" + b
    return bytes([2, len(b)]) + b
raw = bytes.fromhex(sig)
body = der_int(raw[:32]) + der_int(raw[32:])
n = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
s = int.from_bytes(raw[32:], "big")
open(f"{out}/pub.der", "wb").write(spki)
open(f"{out}/sig.der", "wb").write(bytes([0x30, len(body)]) + body)
open(f"{out}/msg.bin", "wb").write(msg)
tampered = bytearray(msg); tampered[-1] ^= 1
open(f"{out}/tampered.bin", "wb").write(bytes(tampered))
if not 0 < s <= n // 2:
    sys.exit("verify: the signature's s is high")
PY
openssl pkey -pubin -inform DER -in "$out/pub.der" -out "$out/pub.pem" 2>/dev/null || fail "openssl does not read the public key"
openssl dgst -sha256 -verify "$out/pub.pem" -signature "$out/sig.der" "$out/msg.bin" >/dev/null \
  || fail "the signature does not verify over §5.3's bytes"
if openssl dgst -sha256 -verify "$out/pub.pem" -signature "$out/sig.der" "$out/tampered.bin" >/dev/null 2>&1; then
  fail "the signature also verifies over changed bytes"
fi
echo "verify: openssl verifies the signature over §5.3's 248 bytes, refuses it over a changed byte; s is low"
