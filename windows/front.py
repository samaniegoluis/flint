# Brings the Flint window that a gui-e2e run starts to the front, on Windows.
#
#   python3 -I windows/front.py <path of the .exe> [seconds]
#
# The runs start from a scheduled task in the desktop session (windows/desktop.sh), and
# Windows lets no background process take the foreground: the app's window opened
# behind, document.hasFocus() was false, and the page got no focus events. This waits
# for a visible top-level window of that .exe, makes it the foreground window (an Alt
# key press first: Windows allows SetForegroundWindow after input), then clicks Flint's
# own title bar, as a person would, once WebView2's own window exists. The click stays (milestone 90): a webui window gets
# the focus before its WebView2 exists, and no activation after that gives the page the
# keyboard focus (CF-244; a person opening Flint from the Start menu meets it too).
# CF-186, the focus after Alt+Tab back, is resolved in cfire v0.13.3. Each step prints
# its time, and a watchdog ends it at its deadline whatever it waits on (milestone 97 saw
# one left running for over 20 minutes). Test-only.
import ctypes, os, sys, threading, time
from ctypes import wintypes

exe = os.path.normcase(os.path.abspath(sys.argv[1]))
limit = float(sys.argv[2]) if len(sys.argv) > 2 else 60
deadline = time.time() + limit
start = time.time()

def say(m):
    print("front: %5.1f s %s" % (time.time() - start, m), flush=True)

def watchdog():
    say("deadline passed, ended by the watchdog")
    os._exit(2)

threading.Timer(limit + 10, watchdog).start()
user32, kernel32 = ctypes.windll.user32, ctypes.windll.kernel32
EnumProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

def image(pid):
    h = kernel32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not h:
        return ""
    buf = ctypes.create_unicode_buffer(1024)
    n = wintypes.DWORD(1024)
    ok = kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(n))
    kernel32.CloseHandle(h)
    return os.path.normcase(buf.value) if ok else ""

def find():
    found = []
    def cb(hwnd, _):
        if user32.IsWindowVisible(hwnd) and not user32.GetWindow(hwnd, 4):  # GW_OWNER
            pid = wintypes.DWORD()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            if image(pid.value) == exe:
                found.append(hwnd)
                return False
        return True
    user32.EnumWindows(EnumProc(cb), 0)
    return found[0] if found else None

class GUITHREADINFO(ctypes.Structure):
    _fields_ = [("cbSize", wintypes.DWORD), ("flags", wintypes.DWORD), ("hwndActive", wintypes.HWND),
                ("hwndFocus", wintypes.HWND), ("hwndCapture", wintypes.HWND), ("hwndMenuOwner", wintypes.HWND),
                ("hwndMoveSize", wintypes.HWND), ("hwndCaret", wintypes.HWND), ("rcCaret", wintypes.RECT)]

def focused(hwnd):
    gi = GUITHREADINFO(cbSize=ctypes.sizeof(GUITHREADINFO))
    tid = user32.GetWindowThreadProcessId(hwnd, None)
    if not user32.GetGUIThreadInfo(tid, ctypes.byref(gi)) or not gi.hwndFocus:
        return "nothing"
    cls = ctypes.create_unicode_buffer(128)
    user32.GetClassNameW(gi.hwndFocus, cls, 127)
    return "the window itself" if gi.hwndFocus == hwnd else cls.value

def has_webview(hwnd):
    found = [False]
    def cb(child, _):
        cls = ctypes.create_unicode_buffer(64)
        user32.GetClassNameW(child, cls, 63)
        if cls.value == "Chrome_WidgetWin_1" and user32.IsWindowVisible(child):
            found[0] = True
            return False
        return True
    user32.EnumChildWindows(hwnd, EnumProc(cb), 0)
    return found[0]

# A Start menu or its search left open on the desktop (after a noVNC session, milestones
# 90 and 113) keeps the foreground from every window: Escape closes it.
def shell_menu():
    user32.GetForegroundWindow.restype = wintypes.HWND
    hwnd = user32.GetForegroundWindow()
    pid = wintypes.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    return os.path.basename(image(pid.value)) in ("searchhost.exe", "startmenuexperiencehost.exe")

for _ in range(3):
    if not shell_menu():
        break
    user32.keybd_event(0x1B, 0, 0, 0)           # VK_ESCAPE down, up
    user32.keybd_event(0x1B, 0, 2, 0)
    time.sleep(0.7)
    say("the Start menu was open: Escape, " + ("still open" if shell_menu() else "closed"))

say("waiting for a window of " + exe)
while time.time() < deadline:
    hwnd = find()
    if hwnd:
        time.sleep(0.3)
        user32.keybd_event(0x12, 0, 0, 0)       # VK_MENU down
        user32.SetForegroundWindow(hwnd)
        user32.keybd_event(0x12, 0, 2, 0)       # KEYEVENTF_KEYUP
        say("in front" if user32.GetForegroundWindow() == hwnd else "not in front")
        # The click waits for WebView2's own window (a Chrome_WidgetWin_1 child): one made
        # before it keeps the focus on the top-level window, and the page never gets it
        # (milestone 96: a cold start showed the window at 5 s, its WebView2 later than
        # the fixed 1.5 s wait). Then a click in the page's title bar (the top 38 px of the
        # client area, Flint's own, with nothing to press at its middle), in screen
        # coordinates.
        while not has_webview(hwnd) and time.time() < deadline:
            time.sleep(0.2)
        say("webview ready" if has_webview(hwnd) else "no webview window before the deadline")
        time.sleep(0.5)
        rc = wintypes.RECT()
        user32.GetClientRect(hwnd, ctypes.byref(rc))
        pt = wintypes.POINT(rc.right // 2, 19)
        user32.ClientToScreen(hwnd, ctypes.byref(pt))
        user32.SetCursorPos(pt.x, pt.y)
        user32.mouse_event(0x0002, 0, 0, 0, 0)  # MOUSEEVENTF_LEFTDOWN
        user32.mouse_event(0x0004, 0, 0, 0, 0)  # MOUSEEVENTF_LEFTUP
        say("title bar clicked at %d,%d" % (pt.x, pt.y))
        # diag (milestone 96): where the keyboard focus is after the click, so a run whose
        # page never gets it says whether WebView2's child window took it.
        for wait in (0.5, 2.0):
            time.sleep(wait)
            say("diag: focus on %s, foreground %s" % (focused(hwnd), "Flint" if user32.GetForegroundWindow() == hwnd else "other"))
        os._exit(0)
    time.sleep(0.2)
say("no window of " + exe)
os._exit(1)
