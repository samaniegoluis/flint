# Brings the Flint window that a gui-e2e run starts to the front, on Windows.
#
#   python3 -I windows/front.py <path of the .exe> [seconds]
#
# The runs start from a scheduled task in the desktop session (windows/desktop.sh), and
# Windows lets no background process take the foreground: the app's window opened
# behind, document.hasFocus() was false, and the page got no focus events. This waits
# for a visible top-level window of that .exe and makes it the foreground window (an Alt
# key press first: Windows allows SetForegroundWindow after input). Until milestone 90 it
# then clicked Flint's title bar, because activation alone left the page without the
# keyboard focus (CF-186, W-16); cfire v0.13.3 moves WebView2's focus on WM_SETFOCUS, so
# no click is needed (windows/probes/webui_focus/drive.py), as long as WebView2 is ready
# when the window is activated (CF-244): so it waits 3 s after the window shows. Each step prints its time,
# and a watchdog ends it at its deadline whatever it waits on (milestone 97 saw one run
# for over 20 minutes). Test-only.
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

say("waiting for a window of " + exe)
while time.time() < deadline:
    hwnd = find()
    if hwnd:
        say("window shown; activating it in 3 s, once WebView2 is ready (CF-244)")
        time.sleep(3)
        user32.keybd_event(0x12, 0, 0, 0)       # VK_MENU down
        user32.SetForegroundWindow(hwnd)
        user32.keybd_event(0x12, 0, 2, 0)       # KEYEVENTF_KEYUP
        say("in front" if user32.GetForegroundWindow() == hwnd else "not in front")
        os._exit(0)
    time.sleep(0.2)
say("no window of " + exe)
os._exit(1)
