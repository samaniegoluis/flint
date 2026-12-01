// CFIRE-UPSTREAM: CF-239, CF-126, CF-031
//
// The main window's frame and the screens' work areas (milestone 76, D-179).
// `ext:webui` sizes its window (`set_size`) and can `maximize` or `center` it, but it
// cannot read the window's frame, move it, say whether it is maximized, or hear it move
// or resize, and it lists no screens (CF-126). So this header:
//
// - lists each screen's work area (without the menu bar and Dock, or the taskbar), the
//   main screen first, in one coordinate space with the main screen's top-left at 0,0
//   and y growing down: points on macOS, the GTK's logical pixels on Linux, physical
//   pixels on Windows (per-monitor DPI aware, flint_monitors.hpp's CF-127);
// - names the screen a new window opens on: the one holding the pointer;
// - places the window once it is shown (a frame, then filling its screen: macOS's zoom,
//   GTK's and Windows' maximize, the frame kept as the one it comes back to);
// - keeps, on the UI thread, a snapshot of the window each time it moves, resizes,
//   maximizes or goes full screen, read when it closes. Read from the cache, it is
//   still there after webui's loop has ended and the window is gone.
//
// Coordinates on the wire are lines of tab-separated integers, read by window_frame.cf.
#pragma once
#include <atomic>
#include <cstdio>
#include <mutex>
#include <string>
#include <vector>

#if defined(__APPLE__)
#if defined(__OBJC__)
#import <AppKit/AppKit.h>
#endif
#elif defined(_WIN32)
#include <windows.h>
#else
#include <gtk/gtk.h>
#endif

namespace flint_window_frame {

struct Rect {
    long x = 0, y = 0, w = 0, h = 0;
};

struct Snapshot {
    bool seen = false;
    Rect frame;
    Rect work;
    bool maximized = false;
    bool fullscreen = false;
    Rect normal;  // the frame it comes back to from maximized or full screen (w 0: unknown)
};

inline std::mutex& snap_mtx() {
    static std::mutex m;
    return m;
}

inline Snapshot& snap() {
    static Snapshot s;
    return s;
}

// The last frame seen that was neither maximized nor full screen.
inline Rect& last_normal() {
    static Rect r;
    return r;
}

inline void store(const Snapshot& s) {
    std::lock_guard<std::mutex> g(snap_mtx());
    snap() = s;
}

inline std::string rect_text(const Rect& r) {
    return std::to_string(r.x) + "\t" + std::to_string(r.y) + "\t" + std::to_string(r.w) + "\t" + std::to_string(r.h);
}

// What the window does once shown: set by place(), applied on the UI thread.
struct Pending {
    bool apply = false;
    bool fill = false;
    Rect frame;
};

inline Pending& pending() {
    static Pending p;
    return p;
}

#if defined(__APPLE__) && defined(__OBJC__)

// The main screen's top edge in Cocoa's coordinates (y up from the main screen's bottom).
inline CGFloat mac_top() {
    NSArray<NSScreen*>* screens = [NSScreen screens];
    if ([screens count] == 0) return 0;
    return NSMaxY([screens[0] frame]);
}

inline Rect mac_rect(NSRect r) {
    CGFloat top = mac_top();
    return Rect{ static_cast<long>(NSMinX(r)), static_cast<long>(top - NSMaxY(r)), static_cast<long>(NSWidth(r)), static_cast<long>(NSHeight(r)) };
}

inline NSRect cocoa_rect(const Rect& r) {
    CGFloat top = mac_top();
    return NSMakeRect(r.x, top - (r.y + r.h), r.w, r.h);
}

inline bool mac_extra(NSWindow* w) {
    Class c = NSClassFromString(@"FlintMonitorWindow");
    return w && c && [w isKindOfClass:c];
}

// Flint's main window: webui's, the first one that is neither an extra monitor's nor
// a panel.
inline NSWindow* mac_main() {
    for (NSWindow* w in [NSApp windows]) {
        if (!mac_extra(w) && [w canBecomeMainWindow] && ![w isKindOfClass:[NSPanel class]]) return w;
    }
    return nil;
}

inline void mac_snapshot(NSWindow* w) {
    if (!w) return;
    Snapshot s;
    s.seen = true;
    s.frame = mac_rect([w frame]);
    NSScreen* sc = [w screen] ? [w screen] : [NSScreen mainScreen];
    if (sc) s.work = mac_rect([sc visibleFrame]);
    s.fullscreen = ([w styleMask] & NSWindowStyleMaskFullScreen) != 0;
    s.maximized = !s.fullscreen && [w isZoomed];
    if ([w isMiniaturized]) return;
    if (!s.fullscreen && !s.maximized) {
        // The zoom's animation resizes the window through frames that are neither: a
        // frame is the one to come back to only once it has held still for a moment
        // and the window is still not zoomed.
        Rect cand = s.frame;
        __weak NSWindow* weak = w;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(400 * NSEC_PER_MSEC)), dispatch_get_main_queue(), ^{
            NSWindow* x = weak;
            if (!x || [x isZoomed] || ([x styleMask] & NSWindowStyleMaskFullScreen) != 0) return;
            Rect now = mac_rect([x frame]);
            if (now.x == cand.x && now.y == cand.y && now.w == cand.w && now.h == cand.h) {
                last_normal() = cand;
                std::lock_guard<std::mutex> g(snap_mtx());
                if (snap().seen && !snap().maximized && !snap().fullscreen) snap().normal = cand;
            }
        });
    }
    s.normal = last_normal();
    store(s);
}

inline std::vector<Rect> work_areas() {
    __block std::vector<Rect> out;
    auto body = ^{
        [NSApplication sharedApplication];
        for (NSScreen* s in [NSScreen screens]) out.push_back(mac_rect([s visibleFrame]));
    };
    if ([NSThread isMainThread]) body(); else dispatch_sync(dispatch_get_main_queue(), body);
    return out;
}

inline long landing() {
    __block long at = -1;
    auto body = ^{
        [NSApplication sharedApplication];
        NSPoint p = [NSEvent mouseLocation];
        NSArray<NSScreen*>* screens = [NSScreen screens];
        for (NSUInteger i = 0; i < [screens count]; i++) {
            if (NSPointInRect(p, [screens[i] frame])) { at = static_cast<long>(i); break; }
        }
    };
    if ([NSThread isMainThread]) body(); else dispatch_sync(dispatch_get_main_queue(), body);
    return at;
}

inline void mac_apply(NSWindow* w) {
    Pending p = pending();
    if (!p.apply || p.frame.w <= 0 || p.frame.h <= 0) return;
    [w setFrame:cocoa_rect(p.frame) display:YES];
    last_normal() = p.frame;
    if (p.fill && ![w isZoomed]) [w zoom:nil];
    fprintf(stderr, "flint-gui: window: %s at %ld,%ld %ldx%ld\n", p.fill ? "fills its screen, from" : "placed", p.frame.x, p.frame.y, p.frame.w, p.frame.h);
}

// Hears the main window once webui's loop runs: places it, then keeps its snapshot.
inline void install() {
    dispatch_async(dispatch_get_main_queue(), ^{ @autoreleasepool {
        NSWindow* w = mac_main();
        if (!w) { fprintf(stderr, "flint-gui: window: no main window to place\n"); return; }
        mac_apply(w);
        mac_snapshot(w);
        NSNotificationCenter* nc = [NSNotificationCenter defaultCenter];
        __weak NSWindow* weak = w;
        auto seen = ^(NSNotification*) { NSWindow* s = weak; if (s) mac_snapshot(s); };
        for (NSNotificationName n in @[ NSWindowDidMoveNotification, NSWindowDidResizeNotification,
                                        NSWindowDidEnterFullScreenNotification, NSWindowDidExitFullScreenNotification,
                                        NSWindowDidChangeScreenNotification, NSWindowDidDeminiaturizeNotification ]) {
            [nc addObserverForName:n object:w queue:nil usingBlock:seen];
        }
    }});
}

// As a person would (the gui-e2e run): fill the screen, or set a frame by hand.
inline void act(bool fill, Rect r) {
    dispatch_async(dispatch_get_main_queue(), ^{ @autoreleasepool {
        NSWindow* w = mac_main();
        if (!w) return;
        if (fill) {
            if (![w isZoomed]) [w zoom:nil];
        } else {
            if ([w isZoomed]) [w zoom:nil];
            [w setFrame:cocoa_rect(r) display:YES];
        }
        mac_snapshot(w);
    }});
}

#elif defined(__APPLE__)
inline std::vector<Rect> work_areas() { return {}; }
inline long landing() { return -1; }
inline void install() {}
inline void act(bool, Rect) {}

#elif defined(_WIN32)

inline bool win_is_main(HWND h) {
    wchar_t cls[64] = {0};
    ::GetClassNameW(h, cls, 63);
    return std::wstring(cls) == L"CfireWebUIWindowClass";
}

inline HWND win_main() {
    struct Find { HWND hwnd = nullptr; DWORD pid = 0; } f{ nullptr, ::GetCurrentProcessId() };
    ::EnumWindows([](HWND h, LPARAM lp) -> BOOL {
        auto* f = reinterpret_cast<Find*>(lp);
        DWORD pid = 0;
        ::GetWindowThreadProcessId(h, &pid);
        if (pid == f->pid && win_is_main(h)) { f->hwnd = h; return FALSE; }
        return TRUE;
    }, reinterpret_cast<LPARAM>(&f));
    return f.hwnd;
}

inline Rect win_rect(const RECT& r) {
    return Rect{ r.left, r.top, r.right - r.left, r.bottom - r.top };
}

// rcNormalPosition is in workspace coordinates: the primary monitor's work area's
// top-left is their origin.
inline POINT workspace_origin() {
    MONITORINFO mi{ sizeof(MONITORINFO) };
    POINT zero{ 0, 0 };
    ::GetMonitorInfoW(::MonitorFromPoint(zero, MONITOR_DEFAULTTOPRIMARY), &mi);
    return POINT{ mi.rcWork.left - mi.rcMonitor.left, mi.rcWork.top - mi.rcMonitor.top };
}

inline bool& win_fullscreen_style() {
    static bool on = false;
    return on;
}

inline void win_snapshot(HWND h) {
    if (!h || ::IsIconic(h)) return;
    Snapshot s;
    s.seen = true;
    RECT r{};
    ::GetWindowRect(h, &r);
    s.frame = win_rect(r);
    MONITORINFO mi{ sizeof(MONITORINFO) };
    ::GetMonitorInfoW(::MonitorFromWindow(h, MONITOR_DEFAULTTONEAREST), &mi);
    s.work = win_rect(mi.rcWork);
    s.maximized = ::IsZoomed(h) != 0;
    // Flint's own full screen (flint_window.hpp) makes the window a popup over its monitor.
    LONG_PTR style = ::GetWindowLongPtrW(h, GWL_STYLE);
    s.fullscreen = (style & WS_POPUP) != 0 && (style & WS_CAPTION) == 0;
    WINDOWPLACEMENT wp{ sizeof(WINDOWPLACEMENT) };
    if (!s.fullscreen && ::GetWindowPlacement(h, &wp)) {
        POINT o = workspace_origin();
        Rect n = win_rect(wp.rcNormalPosition);
        n.x += o.x;
        n.y += o.y;
        last_normal() = n;
    }
    s.normal = last_normal();
    store(s);
}

struct EnumWorks { std::vector<Rect> list; };

inline std::vector<Rect> work_areas() {
    EnumWorks acc;
    ::EnumDisplayMonitors(nullptr, nullptr, [](HMONITOR hm, HDC, LPRECT, LPARAM lp) -> BOOL {
        auto* a = reinterpret_cast<EnumWorks*>(lp);
        MONITORINFO mi{ sizeof(MONITORINFO) };
        ::GetMonitorInfoW(hm, &mi);
        if (mi.dwFlags & MONITORINFOF_PRIMARY) a->list.insert(a->list.begin(), win_rect(mi.rcWork));
        else a->list.push_back(win_rect(mi.rcWork));
        return TRUE;
    }, reinterpret_cast<LPARAM>(&acc));
    return acc.list;
}

inline long landing() {
    POINT p{};
    if (!::GetCursorPos(&p)) return -1;
    MONITORINFO mi{ sizeof(MONITORINFO) };
    ::GetMonitorInfoW(::MonitorFromPoint(p, MONITOR_DEFAULTTOPRIMARY), &mi);
    Rect w = win_rect(mi.rcWork);
    auto works = work_areas();
    for (size_t i = 0; i < works.size(); i++) {
        if (works[i].x == w.x && works[i].y == w.y && works[i].w == w.w && works[i].h == w.h) return static_cast<long>(i);
    }
    return -1;
}

inline void win_apply(HWND h) {
    Pending p = pending();
    if (!p.apply || p.frame.w <= 0 || p.frame.h <= 0) return;
    if (p.fill) {
        // Maximized on the monitor of the frame it comes back to.
        WINDOWPLACEMENT wp{ sizeof(WINDOWPLACEMENT) };
        ::GetWindowPlacement(h, &wp);
        POINT o = workspace_origin();
        wp.rcNormalPosition = RECT{ p.frame.x - o.x, p.frame.y - o.y, p.frame.x - o.x + p.frame.w, p.frame.y - o.y + p.frame.h };
        wp.showCmd = SW_MAXIMIZE;
        wp.flags = 0;
        ::SetWindowPlacement(h, &wp);
    } else {
        ::SetWindowPos(h, nullptr, p.frame.x, p.frame.y, p.frame.w, p.frame.h, SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_NOACTIVATE);
    }
    last_normal() = p.frame;
    fprintf(stderr, "flint-gui: window: %s at %ld,%ld %ldx%ld\n", p.fill ? "fills its screen, from" : "placed", p.frame.x, p.frame.y, p.frame.w, p.frame.h);
}

inline void CALLBACK win_event(HWINEVENTHOOK, DWORD, HWND h, LONG obj, LONG, DWORD, DWORD) {
    if (obj != OBJID_WINDOW || !h || !win_is_main(h)) return;
    win_snapshot(h);
}

inline UINT_PTR& win_timer() {
    static UINT_PTR t = 0;
    return t;
}

inline int& win_tries() {
    static int n = 0;
    return n;
}

// webui's window does not exist before its loop runs: a thread timer, dispatched by
// that loop, waits for it (up to 10 s), places it and starts hearing it.
inline void CALLBACK win_tick(HWND, UINT, UINT_PTR, DWORD) {
    HWND h = win_main();
    if ((!h || !::IsWindowVisible(h)) && ++win_tries() < 200) return;
    ::KillTimer(nullptr, win_timer());
    if (!h) { fprintf(stderr, "flint-gui: window: no main window to place\n"); return; }
    win_apply(h);
    win_snapshot(h);
    ::SetWinEventHook(EVENT_OBJECT_LOCATIONCHANGE, EVENT_OBJECT_LOCATIONCHANGE, nullptr, win_event,
                      ::GetCurrentProcessId(), ::GetCurrentThreadId(), WINEVENT_OUTOFCONTEXT);
}

inline void install() {
    win_timer() = ::SetTimer(nullptr, 0, 50, win_tick);
}

inline void act(bool fill, Rect r) {
    HWND h = win_main();
    if (!h) return;
    // Posted, as a person's click would be: the window's own thread acts.
    if (fill) {
        ::PostMessageW(h, WM_SYSCOMMAND, SC_MAXIMIZE, 0);
    } else {
        if (::IsZoomed(h)) ::ShowWindow(h, SW_RESTORE);
        ::SetWindowPos(h, nullptr, r.x, r.y, r.w, r.h, SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS);
    }
}

#else  // Linux, GTK 3

inline GtkWindow* gtk_main_window() {
    GtkWindow* found = nullptr;
    GList* tops = gtk_window_list_toplevels();
    for (GList* l = tops; l; l = l->next) {
        GtkWidget* w = GTK_WIDGET(l->data);
        if (gtk_window_get_window_type(GTK_WINDOW(w)) != GTK_WINDOW_TOPLEVEL) continue;
        if (g_object_get_data(G_OBJECT(w), "flint-monitor")) continue;
        if (!gtk_widget_get_visible(w)) continue;
        found = GTK_WINDOW(w);
        break;
    }
    g_list_free(tops);
    return found;
}

inline Rect gdk_rect(const GdkRectangle& r) {
    return Rect{ r.x, r.y, r.width, r.height };
}

inline void gtk_snapshot(GtkWindow* w) {
    GdkWindow* gw = gtk_widget_get_window(GTK_WIDGET(w));
    if (!gw) return;
    GdkWindowState st = gdk_window_get_state(gw);
    if (st & GDK_WINDOW_STATE_ICONIFIED) return;
    Snapshot s;
    s.seen = true;
    int x = 0, y = 0, cw = 0, ch = 0;
    gtk_window_get_position(w, &x, &y);
    gtk_window_get_size(w, &cw, &ch);
    s.frame = Rect{ x, y, cw, ch };
    GdkMonitor* m = gdk_display_get_monitor_at_window(gdk_window_get_display(gw), gw);
    if (m) {
        GdkRectangle wa;
        gdk_monitor_get_workarea(m, &wa);
        s.work = gdk_rect(wa);
    }
    s.maximized = (st & GDK_WINDOW_STATE_MAXIMIZED) != 0;
    s.fullscreen = (st & GDK_WINDOW_STATE_FULLSCREEN) != 0;
    if (!s.maximized && !s.fullscreen) last_normal() = s.frame;
    s.normal = last_normal();
    store(s);
}

inline std::vector<Rect> work_areas() {
    std::vector<Rect> out;
    if (!gtk_init_check(nullptr, nullptr)) return out;
    GdkDisplay* d = gdk_display_get_default();
    if (!d) return out;
    GdkMonitor* primary = gdk_display_get_primary_monitor(d);
    int n = gdk_display_get_n_monitors(d);
    for (int i = 0; i < n; i++) {
        GdkMonitor* m = gdk_display_get_monitor(d, i);
        GdkRectangle wa;
        gdk_monitor_get_workarea(m, &wa);
        if (m == primary) out.insert(out.begin(), gdk_rect(wa));
        else out.push_back(gdk_rect(wa));
    }
    return out;
}

inline long landing() {
    if (!gtk_init_check(nullptr, nullptr)) return -1;
    GdkDisplay* d = gdk_display_get_default();
    if (!d) return -1;
    GdkSeat* seat = gdk_display_get_default_seat(d);
    GdkDevice* ptr = seat ? gdk_seat_get_pointer(seat) : nullptr;
    if (!ptr) return -1;
    int px = 0, py = 0;
    gdk_device_get_position(ptr, nullptr, &px, &py);
    auto works = work_areas();
    for (size_t i = 0; i < works.size(); i++) {
        const Rect& r = works[i];
        if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return static_cast<long>(i);
    }
    return -1;
}

inline gboolean on_configure(GtkWidget* w, GdkEvent*, gpointer) {
    gtk_snapshot(GTK_WINDOW(w));
    return FALSE;
}

inline gboolean on_state(GtkWidget* w, GdkEventWindowState*, gpointer) {
    gtk_snapshot(GTK_WINDOW(w));
    return FALSE;
}

inline void gtk_apply(GtkWindow* w) {
    Pending p = pending();
    if (!p.apply || p.frame.w <= 0 || p.frame.h <= 0) return;
    gtk_window_move(w, p.frame.x, p.frame.y);
    gtk_window_resize(w, p.frame.w, p.frame.h);
    last_normal() = p.frame;
    if (p.fill) gtk_window_maximize(w);
    fprintf(stderr, "flint-gui: window: %s at %ld,%ld %ldx%ld\n", p.fill ? "fills its screen, from" : "placed", p.frame.x, p.frame.y, p.frame.w, p.frame.h);
}

inline void install() {
    g_idle_add(+[](gpointer) -> gboolean {
        GtkWindow* w = gtk_main_window();
        if (!w) { fprintf(stderr, "flint-gui: window: no main window to place\n"); return G_SOURCE_REMOVE; }
        gtk_apply(w);
        g_signal_connect(w, "configure-event", G_CALLBACK(on_configure), nullptr);
        g_signal_connect(w, "window-state-event", G_CALLBACK(on_state), nullptr);
        gtk_snapshot(w);
        return G_SOURCE_REMOVE;
    }, nullptr);
}

struct GtkAct { bool fill; Rect r; };

inline void act(bool fill, Rect r) {
    g_idle_add(+[](gpointer data) -> gboolean {
        auto* a = static_cast<GtkAct*>(data);
        GtkWindow* w = gtk_main_window();
        if (w) {
            if (a->fill) {
                gtk_window_maximize(w);
            } else {
                gtk_window_unmaximize(w);
                gtk_window_move(w, a->r.x, a->r.y);
                gtk_window_resize(w, a->r.w, a->r.h);
            }
        }
        delete a;
        return G_SOURCE_REMOVE;
    }, new GtkAct{ fill, r });
}

#endif

// The work areas as lines "x\ty\tw\th", the main screen first. Call on the main thread
// before the window runs, or from any thread after.
inline std::string work_areas_text() {
    std::string out;
    for (const auto& r : work_areas()) out += rect_text(r) + "\n";
    return out;
}

// Where the window goes once shown; nothing when `apply` is false. Call before the
// window runs, then install().
inline void place(bool apply, bool fill, long x, long y, long w, long h) {
    pending() = Pending{ apply, fill, Rect{ x, y, w, h } };
}

// One line: seen, the frame, the work area, maximized, full screen, the normal frame.
inline std::string snapshot_text() {
    Snapshot s;
    {
        std::lock_guard<std::mutex> g(snap_mtx());
        s = snap();
    }
    return std::string(s.seen ? "1" : "0") + "\t" + rect_text(s.frame) + "\t" + rect_text(s.work) + "\t" +
           (s.maximized ? "1" : "0") + "\t" + (s.fullscreen ? "1" : "0") + "\t" + rect_text(s.normal);
}

inline void act_fill() { act(true, Rect{}); }
inline void act_frame(long x, long y, long w, long h) { act(false, Rect{ x, y, w, h }); }

} // namespace flint_window_frame
