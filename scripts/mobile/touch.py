#!/usr/bin/env python3
"""The page's gestures under iOS WebKit, with real touches (milestone 8).

Run by `scripts/mobile/sim.sh --check touch`, once per theme, while the app runs in its
touch check mode (FLINT_MOBILE_CHECK=touch). The page notes each screen it shows, with
the rectangles of what can be tapped, and what each gesture did, as
`flint-mobile: touch …` lines in the app's console (main.js, `noteScreen`). This script
reads them from the log, touches the simulator's screen with AXe (HID touches, the
same path a finger takes: https://github.com/cameroncooke/AXe) and checks the outcome.

    touch.py <udid> <app log> <out dir> <theme>

The run, B3.5 and B4.1 under a finger:
  1. home → press the Mac's request for 1.1 s, across the clock's once-a-second redraw
     (before milestone 8 the redraw took the node from under the finger and WebKit
     sent no click) → its ticket
  2. a short pull down (60 pt): the ticket springs back, still the ticket
  3. a long pull down (360 pt): Later → home with B3.6's toast
  4. tap the toast → the ticket again; Deny → denied; Back → the Mac's home
  5. tap forge → its root request → the root ticket (screenshot: ticket-root.<theme>.png)
  6. hold 1 s and let go: the fill passed half, nothing else happens
  7. 2 min, then hold 2.5 s: the hold completes → Face ID → root allowed for 2 minutes
     (screenshot: result-root.<theme>.png)
Every step prints a `diag:` line with its time (rule 9).
"""

import json
import re
import subprocess
import sys
import time

udid, log_path, out, theme = sys.argv[1:5]
t0 = time.monotonic()
failures = []


def diag(msg):
    print(f"diag: {time.monotonic() - t0:6.2f}s {msg}", flush=True)


def check(ok, what, detail=""):
    print(f"  {'✓' if ok else '✗'} {what}" + (f"  [{detail}]" if detail and not ok else ""), flush=True)
    if not ok:
        failures.append(what)


def axe(*args):
    r = subprocess.run(["axe", *map(str, args), "--udid", udid], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(f"touch: axe {' '.join(map(str, args))} failed: {r.stderr.strip()}")


def notes():
    """The page's notes so far, in order."""
    with open(log_path, errors="replace") as f:
        return [m.group(1).rstrip("\r") for m in re.finditer(r"^flint-mobile: touch (.*)$", f.read(), re.M)]


seen = 0  # notes already consumed by wait_* calls


def wait_note(pattern, timeout=10.0, what=None):
    """Waits for a note matching `pattern` after the ones already seen; returns it."""
    global seen
    end = time.monotonic() + timeout
    rx = re.compile(pattern)
    while time.monotonic() < end:
        ns = notes()
        for i in range(seen, len(ns)):
            if rx.search(ns[i]):
                seen = i + 1
                return ns[i]
        time.sleep(0.1)
    ns = notes()
    tail = "\n    ".join(ns[-8:]) or "(no notes)"
    raise SystemExit(f"touch: no note /{pattern}/ in {timeout:.0f} s ({what or pattern}); the last ones:\n    {tail}")


def since():
    """The notes after the last one consumed, without consuming them."""
    return notes()[seen:]


def screen(pattern, timeout=10.0):
    """Waits for the screen `pattern` (e.g. 'ticket choose req-1'); returns its targets."""
    line = wait_note(rf"^screen {pattern} \{{", timeout, f"the screen {pattern}")
    return json.loads(line[line.index("{"):])


def centre(r):
    x, y, w, h = r
    return round(x + w / 2), round(y + h / 2)


def tap(targets, name):
    if name not in targets:
        raise SystemExit(f"touch: no target {name} on this screen: {sorted(targets)}")
    x, y = centre(targets[name])
    diag(f"tap {name} at {x},{y}")
    axe("tap", "-x", x, "-y", y)


def shot(name):
    path = f"{out}/{name}.{theme}.png"
    subprocess.run(["xcrun", "simctl", "io", udid, "screenshot", path], capture_output=True)
    diag(f"screenshot {path}")


print(f"touch ({theme}):", flush=True)

# 1. Home → the Mac's ticket.
home = screen(r"home mac", 30)
diag("home on the Mac")
x, y = centre(home["request:req-1"])
diag(f"press request:req-1 1.1 s at {x},{y}")
axe("touch", "-x", x, "-y", y, "--down", "--up", "--delay", 1.1)
ticket = screen(r"ticket choose req-1", 5)
check(True, "a press across the clock's redraw still opens the ticket")
check(any(n == "pointerdown touch" for n in notes()), "WebKit reports the finger as a touch pointer")
x, _ = centre(ticket["view"])
top = ticket["view"][1] + 140

# 2. A short pull springs back.
diag(f"pull 60 pt from {x},{top}")
axe("swipe", "--start-x", x, "--start-y", top, "--end-x", x, "--end-y", top + 60, "--duration", 0.4, "--delta", 10)
got = wait_note(r"^swipe |^pointercancel", 5, "the short pull's end")
check(got.startswith("swipe back"), "a short pull down springs back", got)
time.sleep(0.6)
check(not any(n.startswith("screen ") for n in since()), "still the ticket after the short pull", ", ".join(since()))

# 3. A long pull is Later.
diag(f"pull 360 pt from {x},{top}")
axe("swipe", "--start-x", x, "--start-y", top, "--end-x", x, "--end-y", top + 360, "--duration", 0.6, "--delta", 20)
got = wait_note(r"^swipe |^pointercancel", 5, "the long pull's end")
check(got.startswith("swipe later"), "a long pull down is Later", got)
toast = screen(r"home mac toast")
check("toast:req-1" in toast, "Later: B3.6's toast on the Mac's home", ",".join(toast))

# 4. The toast reopens it; Deny; Back.
tap(toast, "toast:req-1")
ticket = screen(r"ticket choose req-1")
tap(ticket, "action:deny")
denied = screen(r"result denied req-1")
check(True, "tap Deny: denied")
tap(denied, "action:back")
home = screen(r"home mac")

# 5. forge's root ticket.
tap(home, "machine:forge")
forge = screen(r"home forge")
tap(forge, "request:req-2")
root = screen(r"ticket choose req-2 root")
time.sleep(0.8)  # the hatch and the fonts
shot("ticket-root")

# 6. Hold 1 s, let go.
hx, hy = centre(root["action:hold"])
diag(f"hold 1 s at {hx},{hy}")
axe("touch", "-x", hx, "-y", hy, "--down", "--up", "--delay", 1.0)
got = wait_note(r"^hold released|^hold complete|^pointercancel", 5, "the early release")
check(got.startswith("hold released"), "let go at 1 s: the hold stops", got)
fill = re.search(r"fill ([\d.]+)%", got)
check(bool(fill) and 35 < float(fill.group(1)) < 65, "the fill follows the finger (about half at 1 s)", got)
time.sleep(1.0)
check(not any(n.startswith("screen ") or n == "hold complete" for n in since()),
      "nothing happens after an early release (no Face ID)", ", ".join(since()))

# 7. 2 min, then the full hold → Face ID → allowed.
root = {**root}
tap(root, "duration:2m")
time.sleep(0.4)
diag(f"hold 2.5 s at {hx},{hy}")
axe("touch", "-x", hx, "-y", hy, "--down", "--up", "--delay", 2.5)
got = wait_note(r"^hold complete|^pointercancel", 5, "the hold's end")
check(got == "hold complete", "a 2 s hold completes", got)
screen(r"ticket faceid req-2 root", 5)
check(True, "the hold leads to Face ID")
screen(r"result allowed req-2 root", 10)
check(True, "root allowed after Face ID")
time.sleep(0.8)
shot("result-root")

if failures:
    print(f"touch ({theme}): {len(failures)} check(s) failed", flush=True)
    sys.exit(1)
print(f"touch ({theme}): all checks passed", flush=True)
