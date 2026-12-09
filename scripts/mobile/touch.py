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
  7. 2 min, then hold 2.5 s: the hold completes → Face ID. The check ends there: it is
     about gestures. Answering Face ID and root allowed for 2 minutes are the flow
     check's (below), once per run: the first Face ID prompt after a cold boot can take
     iOS more than its own 5 s to bring up (coreauthd: "UI activation timed out"), and
     the touch check runs in two themes (rule 9, 2026-11-27; ROADMAP.md §11)

    touch.py <udid> <app log> <out dir> <theme> flow|flow-tamper

The approval flow on the core (milestone 9), with the app in that check mode: home →
the Mac's request → 1 h → Allow → the system's Face ID, answered with a matching face →
`flow`: allowed, and the command's line arrives (`ran`); then Back, forge's root
request, 2 min, the 2 s hold → Face ID → root allowed for 2 minutes (result-root.<theme>.png),
its Stop → Stop it now? → Stopped (grant-stopped.<theme>.png, milestone 105);
`flow-tamper`: the fake relay
changes the duration on the way, the desktop refuses it (bad_signature), the ticket is
still there and nothing ran. → result-flow.<theme>.png, ticket-refused.<theme>.png.
Both check the words the core gives Face ID's prompt, in the page's language.
The desktop's side of the check is in the log for verify-flow.py.

Every step prints a `diag:` line with its time (rule 9).
"""

import json
import os
import re
import subprocess
import sys
import time

udid, log_path, out, theme = sys.argv[1:5]
mode = sys.argv[5] if len(sys.argv) > 5 else "touch"

# The fake relay's scenario (src/adapters/relay/fake.cf): the Mac and its request are
# protocol §5.3's ids.
MAC = "5d1a9e0c7b3f42e8a6c1d0f9b2e4a7c3"
FORGE = "a3c94f1e0b2d47c6958e1f0a7b3d2c64"
REQ = "9f2c4e81a7d03b56"
ROOT_REQ = "4b7a19c2e05d83f1"
t0 = time.monotonic()
failures = []


def diag(msg):
    print(f"diag: {time.monotonic() - t0:6.2f}s {msg}", flush=True)


def check(ok, what, detail=""):
    print(f"  {'✓' if ok else '✗'} {what}" + (f"  [{detail}]" if detail and not ok else ""), flush=True)
    if not ok:
        failures.append(what)


def axe(*args):
    t0 = time.monotonic()
    r = subprocess.run(["axe", *map(str, args), "--udid", udid], capture_output=True, text=True)
    # AXe's own exit and timing for each gesture (rule 9, milestone 105: a release lost).
    diag(f"axe {args[0]} exit {r.returncode} in {round((time.monotonic() - t0) * 1000)} ms")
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
    """Waits for the screen `pattern` (e.g. 'ticket choose <id>'); returns its targets."""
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


def app_lines(pattern):
    """The app's own `flint-mobile: <pattern>` lines (not the page's notes)."""
    with open(log_path, errors="replace") as f:
        return [m.group(1).rstrip("\r") for m in re.finditer(rf"^flint-mobile: ({pattern}.*)$", f.read(), re.M)]


def face_until(pattern, tries=20):
    """Answers the system's Face ID prompt with the enrolled face until the page notes
    `pattern`. A face sent before the prompt scans is lost (milestone 8), so it is sent
    again each second; one sent with no prompt up does nothing."""
    global seen
    rx = re.compile(pattern)
    for i in range(tries):
        subprocess.run(["xcrun", "simctl", "spawn", udid, "notifyutil", "-p", "com.apple.BiometricKit_Sim.pearl.match"],
                       capture_output=True)
        end = time.monotonic() + 1.0
        while time.monotonic() < end:
            for n in since():
                if rx.search(n):
                    diag(f"Face ID answered after {i + 1} face(s)")
                    return
            time.sleep(0.1)
    raise SystemExit(f"touch: no /{pattern}/ after {tries} faces; the last notes:\n    " + "\n    ".join(notes()[-8:]))


def shot(name):
    path = f"{out}/{name}.{theme}.png"
    subprocess.run(["xcrun", "simctl", "io", udid, "screenshot", path], capture_output=True)
    diag(f"screenshot {path}")


print(f"{mode} ({theme}):", flush=True)

def scans():
    """How many times coreauthd has started matching a face: one per Face ID prompt (and
    per Try Face ID Again). sim.sh streams it into <out>/<mode>.coreauthd.log."""
    try:
        with open(f"{out}/{mode}.coreauthd.log", errors="replace") as f:
            return len(re.findall(r"MechanismPearl.*will start matching", f.read()))
    except FileNotFoundError:
        return 0


def wait_scans(more_than, timeout):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if scans() > more_than:
            return True
        time.sleep(0.2)
    return False


def bio(name):
    subprocess.run(["xcrun", "simctl", "spawn", udid, "notifyutil", "-p", f"com.apple.BiometricKit_Sim.pearl.{name}"],
                   capture_output=True)


def find_label(label, seconds):
    r = subprocess.run([sys.executable, "-I", f"{os.path.dirname(os.path.abspath(__file__))}/find-label.py", udid, label, str(seconds)],
                       capture_output=True, text=True)
    return tuple(map(int, r.stdout.split())) if r.returncode == 0 and r.stdout.strip() else None


if mode == "flow-cancel":
    # Milestone 12: Allow → Face ID → the system alert's Cancel → the ticket back to its
    # choice → Allow again → Face ID asked again → allowed. Every step a diag: line.
    home = screen(rf"home {MAC}", 30)
    diag("home on the Mac")
    tap(home, f"request:{REQ}")
    ticket = screen(rf"ticket choose {REQ}", 5)
    tap(ticket, "duration:1h")
    time.sleep(0.4)
    tap(ticket, "action:allow")
    screen(rf"ticket faceid {REQ}", 5)
    end = time.monotonic() + 5
    while time.monotonic() < end and not app_lines(f"flow answer start {REQ} allow"):
        time.sleep(0.1)
    check(len(app_lines(f"flow answer start {REQ} allow")) == 1, "Allow calls the core")
    calls = 1
    # sim.sh warms Face ID's prompt once per boot before this check (milestone 102), so
    # the first prompt comes up at once; a refusal before it scans fails the check.
    check(wait_scans(0, 30), "Face ID scans (the first prompt)", f"scans {scans()}")
    diag(f"Face ID scanning ({scans()} scan(s)); a face not recognised until the alert's Cancel shows")
    at = None
    for sent in range(1, 5):
        bio("nomatch")
        at = find_label("Cancel", 3)
        if at:
            break
    if not at:
        shot("cancel-missing")
        raise SystemExit("touch: no Cancel on the screen after a face not recognised")
    diag(f"the alert came after {sent} face(s) not recognised; Cancel at {at[0]},{at[1]}")
    shot("faceid-alert")
    axe("tap", "-x", at[0], "-y", at[1])
    diag("tapped Cancel")
    got = wait_note(rf"^answer refused {REQ}", 10, "the cancel's refusal")
    check(" cancelled " in got, "the cancel reaches the page as 'cancelled'", got)
    back = screen(rf"ticket choose {REQ}", 5)
    check(True, "the ticket is back to its choice")
    check(not any(n.startswith("notice ") for n in since()), "a cancel says nothing (no notice)")
    check(any(l.startswith(f"flow answered {REQ} refused") for l in app_lines("flow answered")),
          "the core refused it (cancelled)", ", ".join(app_lines("flow answered")))
    diag(f"after the cancel: {since()[-4:]} scans {scans()}")
    time.sleep(0.8)
    shot("ticket-cancelled")
    # Allow again: the same ticket, a new prompt.
    first = scans()
    tap(back, "action:allow")
    try:
        screen(rf"ticket faceid {REQ}", 5)
        check(True, "Allow again leads to Face ID")
    except SystemExit as e:
        check(False, "Allow again leads to Face ID", str(e))
    diag(f"page after the second Allow: {since()[-4:]}")
    end = time.monotonic() + 5
    while time.monotonic() < end and len(app_lines(f"flow answer start {REQ} allow")) < calls + 1:
        time.sleep(0.1)
    check(len(app_lines(f"flow answer start {REQ} allow")) == calls + 1, "the second Allow calls the core",
          f"{len(app_lines(f'flow answer start {REQ} allow'))} call(s)")
    asked = wait_scans(first, 30)
    check(asked, "Face ID is asked again", f"scans {first} → {scans()}")
    diag(f"scans {first} → {scans()}")
    if asked:
        face_until(rf"^answer (allowed|refused) {REQ}")
        got = wait_note(rf"^answer allowed {REQ}", 5)
        check(True, "allowed after the second Face ID")
        screen(rf"result allowed {REQ}", 10)
        time.sleep(0.8)
        shot("result-cancel")
        end = time.monotonic() + 3
        while time.monotonic() < end and not app_lines("flow desk verdict"):
            time.sleep(0.1)
        check(app_lines("flow desk verdict") == ["flow desk verdict ok"], "the desktop's verdict: ok, once",
              ", ".join(app_lines("flow desk verdict")))
    else:
        shot("ticket-again")
    if failures:
        print(f"{mode} ({theme}): {len(failures)} check(s) failed", flush=True)
        sys.exit(1)
    print(f"{mode} ({theme}): all checks passed", flush=True)
    sys.exit(0)

if mode in ("flow", "flow-tamper"):
    home = screen(rf"home {MAC}", 30)
    diag("home on the Mac")
    tap(home, f"request:{REQ}")
    ticket = screen(rf"ticket choose {REQ}", 5)
    tap(ticket, "duration:1h")
    time.sleep(0.4)
    tap(ticket, "action:allow")
    step = screen(rf"ticket faceid {REQ}", 5)
    check(True, "Allow leads to Face ID")
    check("sheet" not in step, "only iOS's Face ID prompt shows, not the page's sheet", step.get("sheet"))
    # The words the core gives the system's prompt, in the language the page chose
    # (milestone 10): the simulator's prompt shows only "Face ID", so the app logs them.
    lang = next((n.split()[1] for n in notes() if n.startswith("language ")), "?")
    end = time.monotonic() + 3
    while time.monotonic() < end and not app_lines("flow reason"):
        time.sleep(0.1)
    reason = next(iter(app_lines("flow reason")), "")
    want = "Permitir git pull --ff-only en prod-api-01 por 1 hora" if lang == "es" else "Allow git pull --ff-only on prod-api-01 for 1 hour"
    check(reason == f"flow reason {want}", f"the Face ID prompt's words, in the page's language ({lang})", reason)
    face_until(rf"^answer (allowed|refused) {REQ}")
    if mode == "flow":
        got = wait_note(rf"^answer allowed {REQ}", 5)
        mins = re.search(r"grant (-?\d+)m", got)
        check(bool(mins) and 58 <= int(mins.group(1)) <= 60, "the grant ends in an hour, on the phone's clock", got)
        result = screen(rf"result allowed {REQ}", 10)
        check(True, "allowed after Face ID: the desktop accepted the signature")
        time.sleep(0.8)
        shot("result-flow")
        end = time.monotonic() + 5
        while time.monotonic() < end and not app_lines(f"flow ran {REQ}"):
            time.sleep(0.1)
        check(bool(app_lines(f"flow ran {REQ}")), "the command's line arrives (ran)")
        check(app_lines("flow desk verdict") == ["flow desk verdict ok"], "the desktop's verdict: ok",
              ", ".join(app_lines("flow desk verdict")))
        # Root: Back, forge's request, 2 min, the 2 s hold → Face ID → root for 2 minutes.
        tap(result, "action:back")
        home = screen(rf"home {MAC}")
        tap(home, f"machine:{FORGE}")
        forge = screen(rf"home {FORGE}")
        tap(forge, f"request:{ROOT_REQ}")
        root = screen(rf"ticket choose {ROOT_REQ} root")
        tap(root, "duration:2m")
        time.sleep(0.4)
        hx, hy = centre(root["action:hold"])
        diag(f"hold 2.5 s at {hx},{hy}")
        axe("touch", "-x", hx, "-y", hy, "--down", "--up", "--delay", 2.5)
        got = wait_note(r"^hold complete|^pointercancel", 5, "the hold's end")
        check(got == "hold complete", "root: a 2 s hold completes", got)
        screen(rf"ticket faceid {ROOT_REQ} root", 5)
        face_until(rf"^answer (allowed|refused) {ROOT_REQ}")
        got = wait_note(rf"^answer allowed {ROOT_REQ}", 5)
        mins = re.search(r"grant (-?\d+)m", got)
        check(bool(mins) and 1 <= int(mins.group(1)) <= 2, "root allowed for 2 minutes after Face ID", got)
        rootres = screen(rf"result allowed {ROOT_REQ} root", 10)
        time.sleep(0.8)
        shot("result-root")
        check(app_lines("flow desk verdict") == ["flow desk verdict ok"] * 2, "the desktop's verdict on root: ok",
              ", ".join(app_lines("flow desk verdict")))
        # Milestone 105: the root period's Stop (B4.1c) → Stop it now? (B6.2) → Stopped (B6.3).
        tap(rootres, "action:grantStop")
        ask = screen(r"grant confirm \S+", 5)
        check(True, "the result's Stop asks first (B6.2), no Face ID")
        tap(ask, "action:grantStopYes")
        end = time.monotonic() + 15
        while time.monotonic() < end and not app_lines("flow stopped"):
            time.sleep(0.1)
        check(bool(app_lines("flow stopped")), "the core sent the stop and the machine ended it", ", ".join(app_lines("flow stopped")))
        screen(r"grant stopped \S+", 10)
        check(True, "Stopped (B6.3)")
        time.sleep(0.8)
        shot("grant-stopped")
    else:
        got = wait_note(rf"^answer refused {REQ}", 5)
        check(" bad_signature " in got, "a tampered answer is refused: bad_signature", got)
        left = re.search(r"left (-?\d+)s", got)
        check(bool(left) and 0 < int(left.group(1)) <= 252, "the ticket still has its time left (under 4:12)", got)
        got = wait_note(r"^notice ", 5, "the refusal's words")
        words = {"es": "La computadora no pudo verificar la firma, así que nada cambió."}.get(
            lang, "The computer could not verify the signature, so nothing changed.")
        check(got == f"notice bad_signature {words}", f"the refusal says why, in the page's language ({lang})", got)
        screen(rf"ticket choose {REQ}", 5)
        check(True, "the ticket is still there to answer")
        time.sleep(0.8)
        shot("ticket-refused")
        time.sleep(1.0)
        check(not app_lines("flow ran"), "nothing ran", ", ".join(app_lines("flow ran")))
        check(app_lines("flow desk verdict") == ["flow desk verdict bad_signature"],
              "the desktop's verdict: bad_signature", ", ".join(app_lines("flow desk verdict")))
    if failures:
        print(f"{mode} ({theme}): {len(failures)} check(s) failed", flush=True)
        sys.exit(1)
    print(f"{mode} ({theme}): all checks passed", flush=True)
    sys.exit(0)

# 1. Home → the Mac's ticket.
home = screen(rf"home {MAC}", 30)
diag("home on the Mac")
x, y = centre(home[f"request:{REQ}"])
diag(f"press request:{REQ} 1.1 s at {x},{y}")
axe("touch", "-x", x, "-y", y, "--down", "--up", "--delay", 1.1)
ticket = screen(rf"ticket choose {REQ}", 5)
check(True, "a press across the clock's redraw still opens the ticket")
check(any(n.startswith("pointerdown touch ") for n in notes()), "WebKit reports the finger as a touch pointer")
# The pull starts just under Later, the ticket's top row, as the page measured it: a
# fixed point lands on whatever the layout put there.
x, _ = centre(ticket["view"])
later = ticket["action:later"]
top = later[1] + later[3] + 22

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
toast = screen(rf"home {MAC} toast")
check(f"toast:{REQ}" in toast, "Later: B3.6's toast on the Mac's home", ",".join(toast))

# 4. The toast reopens it; Deny; Back.
tap(toast, f"toast:{REQ}")
ticket = screen(rf"ticket choose {REQ}")
tap(ticket, "action:deny")
denied = screen(rf"result denied {REQ}")
check(True, "tap Deny: denied")
tap(denied, "action:back")
home = screen(rf"home {MAC}")

# 5. forge's root ticket.
tap(home, f"machine:{FORGE}")
forge = screen(rf"home {FORGE}")
tap(forge, f"request:{ROOT_REQ}")
root = screen(rf"ticket choose {ROOT_REQ} root")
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
step = screen(rf"ticket faceid {ROOT_REQ} root", 5)
check(True, "the hold leads to Face ID")
check("sheet" not in step, "only iOS's Face ID prompt shows, not the page's sheet", step.get("sheet"))

if failures:
    print(f"touch ({theme}): {len(failures)} check(s) failed", flush=True)
    sys.exit(1)
print(f"touch ({theme}): all checks passed", flush=True)
