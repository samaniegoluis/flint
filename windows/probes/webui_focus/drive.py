# Drives the CF-186 probe (main.cf) on the Windows desktop, as a person would with
# Alt+Tab: the probe to the front and one click in its box, keys typed, another window
# (Notepad) to the front, the probe back with no click, keys typed again; then a
# screenshot of the screen. The probe's "keys: N" in the screenshot answers it: 7 when
# the keys reach the page after the switch back, 3 when they do not (milestone 90).
#
#   python3 -I windows/probes/webui_focus/drive.py <focus.exe> <screenshot.png>
#   python3 -I windows/probes/webui_focus/drive.py <focus.exe> <screenshot.png> --start
#       the start instead: the probe to the front as soon as its window shows (before
#       WebView2 is ready), no click, 3 keys typed after 3 s: "keys: 3" when the page got
#       the focus WebView2 was given before it existed
import ctypes, os, subprocess, sys, time
from ctypes import wintypes

user32, kernel32 = ctypes.windll.user32, ctypes.windll.kernel32
EnumProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)


def image(pid):
    h = kernel32.OpenProcess(0x1000, False, pid)
    if not h:
        return ""
    buf = ctypes.create_unicode_buffer(1024)
    n = wintypes.DWORD(1024)
    ok = kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(n))
    kernel32.CloseHandle(h)
    return os.path.normcase(buf.value) if ok else ""


def window_of(exe_name, timeout=30):
    end = time.time() + timeout
    while time.time() < end:
        found = []

        def cb(hwnd, _):
            if user32.IsWindowVisible(hwnd) and not user32.GetWindow(hwnd, 4):
                pid = wintypes.DWORD()
                user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
                if image(pid.value).endswith(exe_name):
                    found.append(hwnd)
                    return False
            return True

        user32.EnumWindows(EnumProc(cb), 0)
        if found:
            return found[0]
        time.sleep(0.2)
    sys.exit("drive: no window of " + exe_name)


def to_front(hwnd):
    user32.keybd_event(0x12, 0, 0, 0)  # an Alt press lets SetForegroundWindow work
    user32.SetForegroundWindow(hwnd)
    user32.keybd_event(0x12, 0, 2, 0)
    time.sleep(0.8)
    return user32.GetForegroundWindow() == hwnd


def click_client(hwnd, x, y):
    pt = wintypes.POINT(x, y)
    user32.ClientToScreen(hwnd, ctypes.byref(pt))
    user32.SetCursorPos(pt.x, pt.y)
    user32.mouse_event(0x0002, 0, 0, 0, 0)
    user32.mouse_event(0x0004, 0, 0, 0, 0)
    time.sleep(0.3)


def type_keys(n):
    for _ in range(n):
        user32.keybd_event(0x41, 0, 0, 0)  # 'A'
        user32.keybd_event(0x41, 0, 2, 0)
        time.sleep(0.1)
    time.sleep(0.5)


def shoot(shot):
    ps = ("Add-Type -AssemblyName System.Windows.Forms,System.Drawing; "
          "$b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; "
          "$i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; "
          "$g=[System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); "
          "$i.Save('%s')" % shot)
    subprocess.run(["powershell.exe", "-NoProfile", "-Command", ps], check=False)
    print("screenshot:", shot, os.path.exists(shot))


probe = subprocess.Popen([sys.argv[1]])
hwnd = window_of(os.path.normcase(os.path.basename(sys.argv[1])))
if "--start" in sys.argv:
    print("probe in front at once:", to_front(hwnd))
    time.sleep(3)
    type_keys(3)
    shoot(sys.argv[2])
    probe.kill()
    sys.exit(0)
time.sleep(2)
print("probe in front:", to_front(hwnd))
click_client(hwnd, 200, 150)  # into the text box, below the heading
type_keys(3)
note = subprocess.Popen(["notepad.exe"])
other = window_of("notepad.exe")
time.sleep(2)
print("notepad in front:", to_front(other) or to_front(other))
time.sleep(1)
print("probe back in front, no click:", to_front(hwnd))
type_keys(4)
shoot(sys.argv[2])
probe.kill()
note.kill()
