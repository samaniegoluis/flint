#!/usr/bin/env python3
"""Where a system alert's button is, by its label (milestone 8).

    find-label.py <udid> <label> [<seconds>]   → prints "<x> <y>" (points), or exits 1

The Face ID alert (Try Face ID Again / Cancel) is drawn by the system, not the app:
`axe describe-ui` leaves it out of the app's tree and `axe tap --label` cannot find it,
but `axe describe-ui --point` reports it. So this asks along the screen's middle column,
top to bottom, for a Button with exactly that label, and prints its frame's centre;
sim.sh taps there. The button is found by its label, never at a fixed place.
"""

import json
import subprocess
import sys
import time

udid, label = sys.argv[1], sys.argv[2]
seconds = float(sys.argv[3]) if len(sys.argv) > 3 else 10.0


def at(x, y):
    r = subprocess.run(["axe", "describe-ui", "--point", f"{x},{y}", "--minimal-keys", "--udid", udid],
                       capture_output=True, text=True)
    if r.returncode != 0:
        return None
    try:
        return json.loads(r.stdout)
    except json.JSONDecodeError:
        return None


def find(node):
    if not isinstance(node, dict):
        return None
    if node.get("type") == "Button" and node.get("AXLabel") == label:
        return node["frame"]
    for c in node.get("children") or []:
        f = find(c)
        if f:
            return f
    return None


# The screen's size, from the front app's frame (402 × 874 on an iPhone 17).
r = subprocess.run(["axe", "describe-ui", "--minimal-keys", "--udid", udid], capture_output=True, text=True)
tree = json.loads(r.stdout) if r.returncode == 0 else []
screen = (tree[0] if isinstance(tree, list) and tree else tree or {}).get("frame") or {"width": 402, "height": 874}
w, h = int(screen["width"]), int(screen["height"])

end = time.monotonic() + seconds
while time.monotonic() < end:
    # Alerts sit in the screen's middle; step less than a button's height (~44 pt).
    for y in range(h // 3, h * 7 // 8, 24):
        frame = find(at(w // 2, y))
        if frame:
            print(round(frame["x"] + frame["width"] / 2), round(frame["y"] + frame["height"] / 2))
            sys.exit(0)
    time.sleep(0.3)
print(f"find-label: no Button '{label}' on the screen in {seconds:.0f} s", file=sys.stderr)
sys.exit(1)
