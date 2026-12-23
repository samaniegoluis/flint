// The system clipboard for the desktop app (src/adapters/uievents/clipboard.cf).
// ext:webui has no clipboard API (CF-053), so this shim talks to AppKit on macOS
// (through the Objective-C runtime, so it also builds as plain C++ for the tests) and
// to GTK 3 on Linux (the toolkit WebKitGTK already runs on).
//
// A copied secret is marked so clipboard managers skip it where the OS has a
// convention for that (org.nspasteboard.ConcealedType on macOS, the
// x-kde-passwordManagerHint target on Linux), and cleared after a delay unless
// something else was copied since (D-029).
//
// Windows (windows-port branch): CF_UNICODETEXT through the Win32 clipboard. A secret
// carries the formats Windows' own clipboard history and cloud sync, and well-behaved
// clipboard managers, honour (ExcludeClipboardContentFromMonitorProcessing,
// CanIncludeInClipboardHistory = 0, CanUploadToCloudClipboard = 0).
// GetClipboardSequenceNumber is the change count. The clipboard owner is a
// message-only window made on the calling thread: Flint copies from RPC handlers on
// the UI thread, whose loop also runs this window (WM_DESTROYCLIPBOARD from another
// program must not wait on a thread that never reads messages) and its clear timer.
#pragma once

#include <cstdint>
#include <cstring>
#include <string>
#include <string_view>

#if defined(__APPLE__)
#include <dispatch/dispatch.h>
// CFIRE-UPSTREAM: CF-258 (one unit holds every package's headers: FreeRDP's winpr
// typedefs BOOL as signed char, objc.h as bool; Flint uses neither, so objc's is renamed)
// in a unit built as plain C++. As Objective-C++ (the GUI, CF-264) winpr takes objc's.
#if !defined(__OBJC__)
#define BOOL flint_objc_BOOL
#endif
#include <objc/message.h>
#include <objc/runtime.h>
#if !defined(__OBJC__)
#undef BOOL
#endif
extern "C" void* objc_autoreleasePoolPush(void);
extern "C" void objc_autoreleasePoolPop(void*);
#elif defined(_WIN32)
#include <windows.h>
// CFIRE-UPSTREAM: CF-228 (cfire's preamble reads <windows.h>, then undefines NEAR and FAR,
// which <commctrl.h>, inside <shlobj.h>, is written with; both are empty)
#ifndef NEAR
#define NEAR
#endif
#ifndef FAR
#define FAR
#endif
#include <shlobj.h>  // DROPFILES (milestone 101); a struct only, nothing linked
#include <mutex>
#include <unordered_map>
#elif defined(__linux__)
#include <gtk/gtk.h>
#include <chrono>
#include <condition_variable>
#include <functional>
#include <memory>
#include <mutex>
#include <optional>
#endif

namespace flint_clip {

#if defined(__APPLE__)

struct Pool {
    void* p = objc_autoreleasePoolPush();
    ~Pool() { objc_autoreleasePoolPop(p); }
};

inline id cls(const char* n) { return reinterpret_cast<id>(objc_getClass(n)); }
inline SEL sel(const char* n) { return sel_registerName(n); }

inline id ns_string(const std::string& s) {
    return reinterpret_cast<id (*)(id, SEL, const char*)>(objc_msgSend)(cls("NSString"), sel("stringWithUTF8String:"), s.c_str());
}

// The general pasteboard, or a private named one ("" for the general one).
inline id board(const std::string& name) {
    id c = cls("NSPasteboard");
    if (!c) return nullptr;
    if (name.empty()) return reinterpret_cast<id (*)(id, SEL)>(objc_msgSend)(c, sel("generalPasteboard"));
    return reinterpret_cast<id (*)(id, SEL, id)>(objc_msgSend)(c, sel("pasteboardWithName:"), ns_string(name));
}

inline long change_count_of(id pb) {
    return reinterpret_cast<long (*)(id, SEL)>(objc_msgSend)(pb, sel("changeCount"));
}

struct ClearJob {
    std::string name;
    long count;
};

inline long change_count(const std::string& name) {
    Pool pool;
    id pb = board(name);
    return pb ? change_count_of(pb) : -1;
}

// Clears the board if nothing was copied since `count`. True when it cleared.
inline bool clear_if_unchanged(const std::string& name, long count) {
    Pool pool;
    id pb = board(name);
    if (!pb || change_count_of(pb) != count) return false;
    reinterpret_cast<long (*)(id, SEL)>(objc_msgSend)(pb, sel("clearContents"));
    return true;
}

inline void run_clear(void* ctx) {
    auto* job = static_cast<ClearJob*>(ctx);
    clear_if_unchanged(job->name, job->count);
    delete job;
}

// 0 on success, 2 when there is no pasteboard (AppKit not loaded), 1 when the write failed.
// A secret is concealed and cleared later; plain text (OSC 52) is neither.
inline int copy_to(const std::string& name, const std::string& text, int64_t clear_after_ms, bool concealed) {
    Pool pool;
    id pb = board(name);
    if (!pb) return 2;
    reinterpret_cast<long (*)(id, SEL)>(objc_msgSend)(pb, sel("clearContents"));
    auto set = reinterpret_cast<signed char (*)(id, SEL, id, id)>(objc_msgSend);
    if (!set(pb, sel("setString:forType:"), ns_string(text), ns_string("public.utf8-plain-text"))) return 1;
    // nspasteboard.org: clipboard managers do not record or show concealed items.
    if (concealed) set(pb, sel("setString:forType:"), ns_string(""), ns_string("org.nspasteboard.ConcealedType"));
    auto* job = new ClearJob{name, change_count_of(pb)};
    if (clear_after_ms > 0) {
        dispatch_after_f(dispatch_time(DISPATCH_TIME_NOW, clear_after_ms * 1000000LL), dispatch_get_main_queue(), job, run_clear);
    } else {
        delete job;
    }
    return 0;
}

// For the tests: the board's text, and whether the concealed marker is on it.
inline std::string read_text(const std::string& name) {
    Pool pool;
    id pb = board(name);
    if (!pb) return "";
    id s = reinterpret_cast<id (*)(id, SEL, id)>(objc_msgSend)(pb, sel("stringForType:"), ns_string("public.utf8-plain-text"));
    if (!s) return "";
    const char* c = reinterpret_cast<const char* (*)(id, SEL)>(objc_msgSend)(s, sel("UTF8String"));
    return c ? std::string(c) : std::string();
}

inline bool is_concealed(const std::string& name) {
    Pool pool;
    id pb = board(name);
    if (!pb) return false;
    id s = reinterpret_cast<id (*)(id, SEL, id)>(objc_msgSend)(pb, sel("stringForType:"), ns_string("org.nspasteboard.ConcealedType"));
    return s != nullptr;
}

// What a paste would take (milestone 25 on Linux; also built here so one test covers
// both): the board's text, else its PNG. 0, or 2 when there is no board.
inline int read_paste(const std::string& name, std::string& text, std::string& mime, std::string& data) {
    Pool pool;
    id pb = board(name);
    if (!pb) return 2;
    text = read_text(name);
    if (!text.empty()) return 0;
    id d = reinterpret_cast<id (*)(id, SEL, id)>(objc_msgSend)(pb, sel("dataForType:"), ns_string("public.png"));
    if (!d) return 0;
    auto bytes = reinterpret_cast<const void* (*)(id, SEL)>(objc_msgSend)(d, sel("bytes"));
    auto len = reinterpret_cast<unsigned long (*)(id, SEL)>(objc_msgSend)(d, sel("length"));
    if (bytes && len > 0) {
        data.assign(static_cast<const char*>(bytes), len);
        mime = "image/png";
    }
    return 0;
}

// Milestone 101: the files and folders on the board (copied in Finder), as absolute
// paths joined by "\n" ("" for none). A path holding a newline is left out.
inline std::string read_files(const std::string& name) {
    Pool pool;
    id pb = board(name);
    if (!pb) return "";
    id url_class = cls("NSURL");
    id classes = reinterpret_cast<id (*)(id, SEL, id)>(objc_msgSend)(cls("NSArray"), sel("arrayWithObject:"), url_class);
    id yes = reinterpret_cast<id (*)(id, SEL, signed char)>(objc_msgSend)(cls("NSNumber"), sel("numberWithBool:"), 1);
    id opts = reinterpret_cast<id (*)(id, SEL, id, id)>(objc_msgSend)(cls("NSDictionary"), sel("dictionaryWithObject:forKey:"), yes,
                                                                     ns_string("NSPasteboardURLReadingFileURLsOnlyKey"));
    id urls = reinterpret_cast<id (*)(id, SEL, id, id)>(objc_msgSend)(pb, sel("readObjectsForClasses:options:"), classes, opts);
    if (!urls) return "";
    unsigned long n = reinterpret_cast<unsigned long (*)(id, SEL)>(objc_msgSend)(urls, sel("count"));
    std::string out;
    for (unsigned long i = 0; i < n; i++) {
        id u = reinterpret_cast<id (*)(id, SEL, unsigned long)>(objc_msgSend)(urls, sel("objectAtIndex:"), i);
        // The path precomposed (NFC), as Windows names files: the file system's own
        // form is decomposed, and macOS' file systems open either.
        id path = u ? reinterpret_cast<id (*)(id, SEL)>(objc_msgSend)(u, sel("path")) : nullptr;
        id nfc = path ? reinterpret_cast<id (*)(id, SEL)>(objc_msgSend)(path, sel("precomposedStringWithCanonicalMapping")) : nullptr;
        const char* p = nfc ? reinterpret_cast<const char* (*)(id, SEL)>(objc_msgSend)(nfc, sel("UTF8String")) : nullptr;
        if (!p || !*p || std::strchr(p, '\n')) continue;
        if (!out.empty()) out += "\n";
        out += p;
    }
    return out;
}

// For the tests: puts these files ("\n" between paths) alone on the board, as Finder.
inline int copy_files(const std::string& name, const std::string& paths) {
    Pool pool;
    id pb = board(name);
    if (!pb) return 2;
    id arr = reinterpret_cast<id (*)(id, SEL)>(objc_msgSend)(cls("NSMutableArray"), sel("array"));
    size_t start = 0;
    while (start <= paths.size()) {
        size_t end = paths.find('\n', start);
        if (end == std::string::npos) end = paths.size();
        if (end > start) {
            id u = reinterpret_cast<id (*)(id, SEL, id)>(objc_msgSend)(cls("NSURL"), sel("fileURLWithPath:"),
                                                                    ns_string(paths.substr(start, end - start)));
            reinterpret_cast<void (*)(id, SEL, id)>(objc_msgSend)(arr, sel("addObject:"), u);
        }
        start = end + 1;
    }
    reinterpret_cast<long (*)(id, SEL)>(objc_msgSend)(pb, sel("clearContents"));
    return reinterpret_cast<signed char (*)(id, SEL, id)>(objc_msgSend)(pb, sel("writeObjects:"), arr) ? 0 : 1;
}

// For the tests: puts PNG bytes alone on the board.
inline int copy_png(const std::string& name, const std::string& png) {
    Pool pool;
    id pb = board(name);
    if (!pb) return 2;
    reinterpret_cast<long (*)(id, SEL)>(objc_msgSend)(pb, sel("clearContents"));
    id d = reinterpret_cast<id (*)(id, SEL, const void*, unsigned long)>(objc_msgSend)(cls("NSData"), sel("dataWithBytes:length:"), png.data(), png.size());
    auto set = reinterpret_cast<signed char (*)(id, SEL, id, id)>(objc_msgSend);
    return set(pb, sel("setData:forType:"), d, ns_string("public.png")) ? 0 : 1;
}

inline void release_board(const std::string& name) {
    Pool pool;
    id pb = board(name);
    if (pb && !name.empty()) reinterpret_cast<void (*)(id, SEL)>(objc_msgSend)(pb, sel("releaseGlobally"));
}

#elif defined(_WIN32)

inline std::wstring widen(const std::string& s) {
    if (s.empty()) return {};
    int n = ::MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
    std::wstring w(static_cast<size_t>(n), L'\0');
    ::MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), w.data(), n);
    return w;
}

inline void wipe_w(std::wstring& w) {
    volatile wchar_t* p = w.data();
    for (size_t i = 0; i < w.size(); i++) p[i] = 0;
    w.clear();
}

// The clipboard owner on this thread (see the header comment).
inline HWND owner_window() {
    thread_local HWND hwnd = nullptr;
    if (!hwnd) hwnd = ::CreateWindowExW(0, L"STATIC", L"Flint clipboard", 0, 0, 0, 0, 0, HWND_MESSAGE, nullptr,
                                        ::GetModuleHandleW(nullptr), nullptr);
    return hwnd;
}

// Another program may hold the clipboard for a moment: retry briefly.
inline bool open_board() {
    HWND owner = owner_window();
    for (int i = 0; i < 20; i++) {
        if (::OpenClipboard(owner)) return true;
        ::Sleep(10);
    }
    return false;
}

inline bool put_dword(const wchar_t* format, DWORD value) {
    UINT f = ::RegisterClipboardFormatW(format);
    if (!f) return false;
    HGLOBAL h = ::GlobalAlloc(GMEM_MOVEABLE, sizeof(DWORD));
    if (!h) return false;
    auto* p = static_cast<DWORD*>(::GlobalLock(h));
    if (!p) {
        ::GlobalFree(h);
        return false;
    }
    *p = value;
    ::GlobalUnlock(h);
    if (!::SetClipboardData(f, h)) {
        ::GlobalFree(h);
        return false;
    }
    return true;
}

inline long change_count(const std::string&) { return static_cast<long>(::GetClipboardSequenceNumber()); }

inline bool clear_if_unchanged(const std::string&, long count) {
    if (static_cast<long>(::GetClipboardSequenceNumber()) != count) return false;
    if (!open_board()) return false;
    ::EmptyClipboard();
    ::CloseClipboard();
    return true;
}

// Timer id → the sequence number the copy left; the timer runs on the owner's thread.
inline std::mutex& timers_mtx() { static std::mutex m; return m; }
inline std::unordered_map<UINT_PTR, long>& timers() { static std::unordered_map<UINT_PTR, long> t; return t; }

inline void CALLBACK clear_timer(HWND hwnd, UINT, UINT_PTR id, DWORD) {
    ::KillTimer(hwnd, id);
    long seq = 0;
    {
        std::lock_guard<std::mutex> lock(timers_mtx());
        auto it = timers().find(id);
        if (it == timers().end()) return;
        seq = it->second;
        timers().erase(it);
    }
    clear_if_unchanged("", seq);
}

inline int copy_to(const std::string&, const std::string& text, int64_t clear_after_ms, bool concealed) {
    if (!open_board()) return 1;
    ::EmptyClipboard();
    std::wstring w = widen(text);
    size_t bytes = (w.size() + 1) * sizeof(wchar_t);
    HGLOBAL h = ::GlobalAlloc(GMEM_MOVEABLE, bytes);
    bool ok = false;
    if (h) {
        if (void* p = ::GlobalLock(h)) {
            std::memcpy(p, w.c_str(), bytes);
            ::GlobalUnlock(h);
            ok = ::SetClipboardData(CF_UNICODETEXT, h) != nullptr;
        }
        if (!ok) ::GlobalFree(h);
    }
    wipe_w(w);
    if (ok && concealed) {
        put_dword(L"ExcludeClipboardContentFromMonitorProcessing", 1);
        put_dword(L"CanIncludeInClipboardHistory", 0);
        put_dword(L"CanUploadToCloudClipboard", 0);
    }
    ::CloseClipboard();
    if (!ok) return 1;
    if (clear_after_ms > 0) {
        long seq = change_count("");
        static UINT_PTR next_id = 0x464C;
        std::lock_guard<std::mutex> lock(timers_mtx());
        UINT_PTR id = ++next_id;
        if (::SetTimer(owner_window(), id, static_cast<UINT>(clear_after_ms), clear_timer)) timers()[id] = seq;
    }
    return 0;
}

inline std::string read_text(const std::string&) {
    if (!open_board()) return "";
    std::string out;
    if (HANDLE h = ::GetClipboardData(CF_UNICODETEXT)) {
        if (const auto* w = static_cast<const wchar_t*>(::GlobalLock(h))) {
            int n = ::WideCharToMultiByte(CP_UTF8, 0, w, -1, nullptr, 0, nullptr, nullptr);
            if (n > 1) {
                out.assign(static_cast<size_t>(n - 1), '\0');
                ::WideCharToMultiByte(CP_UTF8, 0, w, -1, out.data(), n, nullptr, nullptr);
            }
            ::GlobalUnlock(h);
        }
    }
    ::CloseClipboard();
    return out;
}

inline bool is_concealed(const std::string&) {
    UINT f = ::RegisterClipboardFormatW(L"ExcludeClipboardContentFromMonitorProcessing");
    return f != 0 && ::IsClipboardFormatAvailable(f);
}

// What a paste would take (milestone 25): the text, else the registered "PNG" format,
// which browsers and the Snipping Tool put beside their bitmap. A bitmap alone (CF_DIB)
// is not converted: no image then. 0, or 2 when the clipboard cannot be opened.
inline int read_paste(const std::string& name, std::string& text, std::string& mime, std::string& data) {
    text = read_text(name);
    if (!text.empty()) return 0;
    UINT png = ::RegisterClipboardFormatW(L"PNG");
    if (!png || !::IsClipboardFormatAvailable(png)) return 0;
    if (!open_board()) return 2;
    if (HANDLE h = ::GetClipboardData(png)) {
        if (const void* p = ::GlobalLock(h)) {
            SIZE_T n = ::GlobalSize(h);
            if (n > 0) {
                data.assign(static_cast<const char*>(p), static_cast<size_t>(n));
                mime = "image/png";
            }
            ::GlobalUnlock(h);
        }
    }
    ::CloseClipboard();
    return 0;
}

inline std::string narrow(const wchar_t* w, size_t n) {
    if (n == 0) return "";
    int len = ::WideCharToMultiByte(CP_UTF8, 0, w, static_cast<int>(n), nullptr, 0, nullptr, nullptr);
    if (len <= 0) return "";
    std::string out(static_cast<size_t>(len), '\0');
    ::WideCharToMultiByte(CP_UTF8, 0, w, static_cast<int>(n), out.data(), len, nullptr, nullptr);
    return out;
}

// Milestone 101: the files and folders on the clipboard (copied in Explorer, CF_HDROP),
// as absolute paths joined by "\n" ("" for none). The DROPFILES block is read here
// rather than through shell32's DragQueryFileW, which the app does not link.
inline std::string read_files(const std::string&) {
    if (!::IsClipboardFormatAvailable(CF_HDROP) || !open_board()) return "";
    std::string out;
    if (HANDLE h = ::GetClipboardData(CF_HDROP)) {
        if (const BYTE* p = static_cast<const BYTE*>(::GlobalLock(h))) {
            const SIZE_T size = ::GlobalSize(h);
            const auto* df = reinterpret_cast<const DROPFILES*>(p);
            if (size >= sizeof(DROPFILES) && df->pFiles < size) {
                if (df->fWide) {
                    const wchar_t* w = reinterpret_cast<const wchar_t*>(p + df->pFiles);
                    const size_t max = (size - df->pFiles) / sizeof(wchar_t);
                    size_t i = 0;
                    while (i < max && w[i] != 0) {
                        size_t j = i;
                        while (j < max && w[j] != 0) j++;
                        if (!out.empty()) out += "\n";
                        out += narrow(w + i, j - i);
                        i = j + 1;
                    }
                } else {
                    const char* a = reinterpret_cast<const char*>(p + df->pFiles);
                    const size_t max = size - df->pFiles;
                    size_t i = 0;
                    while (i < max && a[i] != 0) {
                        size_t j = i;
                        while (j < max && a[j] != 0) j++;
                        std::wstring w(j - i, L'\0');
                        int n = ::MultiByteToWideChar(CP_ACP, 0, a + i, static_cast<int>(j - i), w.data(), static_cast<int>(w.size()));
                        if (!out.empty()) out += "\n";
                        out += narrow(w.data(), n > 0 ? static_cast<size_t>(n) : 0);
                        i = j + 1;
                    }
                }
            }
            ::GlobalUnlock(h);
        }
    }
    ::CloseClipboard();
    return out;
}

// For the tests: puts these files ("\n" between paths) alone on the clipboard, as
// Explorer does (CF_HDROP, wide).
inline int copy_files(const std::string&, const std::string& paths) {
    std::wstring list;
    size_t start = 0;
    while (start <= paths.size()) {
        size_t end = paths.find('\n', start);
        if (end == std::string::npos) end = paths.size();
        if (end > start) {
            list += widen(paths.substr(start, end - start));
            list += L'\0';
        }
        start = end + 1;
    }
    list += L'\0';
    if (!open_board()) return 2;
    int rc = 1;
    if (::EmptyClipboard()) {
        const SIZE_T bytes = sizeof(DROPFILES) + list.size() * sizeof(wchar_t);
        HGLOBAL g = ::GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, bytes);
        if (g) {
            if (BYTE* p = static_cast<BYTE*>(::GlobalLock(g))) {
                auto* df = reinterpret_cast<DROPFILES*>(p);
                df->pFiles = sizeof(DROPFILES);
                df->fWide = TRUE;
                std::memcpy(p + sizeof(DROPFILES), list.data(), list.size() * sizeof(wchar_t));
                ::GlobalUnlock(g);
                if (::SetClipboardData(CF_HDROP, g)) {
                    rc = 0;
                    g = nullptr;
                }
            }
            if (g) ::GlobalFree(g);
        }
    }
    ::CloseClipboard();
    return rc;
}

// For the tests: puts PNG bytes alone on the clipboard, as the "PNG" format.
inline int copy_png(const std::string&, const std::string& bytes) {
    UINT png = ::RegisterClipboardFormatW(L"PNG");
    if (!png || !open_board()) return 2;
    int rc = 1;
    if (::EmptyClipboard()) {
        HGLOBAL g = ::GlobalAlloc(GMEM_MOVEABLE, bytes.size());
        if (g) {
            if (void* p = ::GlobalLock(g)) {
                std::memcpy(p, bytes.data(), bytes.size());
                ::GlobalUnlock(g);
                if (::SetClipboardData(png, g)) {
                    rc = 0;
                    g = nullptr;   // the clipboard owns it now
                }
            }
            if (g) ::GlobalFree(g);
        }
    }
    ::CloseClipboard();
    return rc;
}

inline void release_board(const std::string&) {}

#elif defined(__linux__)

// GTK and X11 are used from GTK's own thread only (milestone 58, a Linux freeze): the
// RDP tab's worker announces and takes the clipboard (milestone 31) and Type reads it
// (milestone 58), and two threads in GTK's clipboard waits at once left the main loop
// blocked on X11's display lock for good. Each entry point below runs its body on the
// main context: at once on that thread (or where no loop runs, as in the tests),
// otherwise queued there and awaited, for at most 10 s.
template <class R>
inline std::optional<R> on_gtk(std::function<R()> f) {
    GMainContext* ctx = g_main_context_default();
    if (g_main_context_is_owner(ctx)) return f();
    if (g_main_context_acquire(ctx)) {
        R r = f();
        g_main_context_release(ctx);
        return r;
    }
    struct Job {
        std::function<R()> f;
        std::optional<R> r;
        std::mutex m;
        std::condition_variable cv;
    };
    auto job = std::make_shared<Job>();
    job->f = std::move(f);
    g_main_context_invoke_full(ctx, G_PRIORITY_DEFAULT, [](gpointer p) -> gboolean {
        auto& j = *static_cast<std::shared_ptr<Job>*>(p);
        R r = j->f();
        {
            std::lock_guard<std::mutex> g(j->m);
            j->r = std::move(r);
        }
        j->cv.notify_all();
        return G_SOURCE_REMOVE;
    }, new std::shared_ptr<Job>(job), [](gpointer p) { delete static_cast<std::shared_ptr<Job>*>(p); });
    std::unique_lock<std::mutex> g(job->m);
    job->cv.wait_for(g, std::chrono::seconds(10), [&] { return job->r.has_value(); });
    return job->r;
}

// One live copy at a time: `live_seq` names it until GTK reports that another owner
// took the clipboard (or Flint cleared it).
inline uint64_t& live_seq() { static uint64_t s = 0; return s; }
inline uint64_t& next_seq() { static uint64_t s = 0; return s; }
inline bool& live_concealed() { static bool b = false; return b; }

struct ClipData {
    std::string text;
    uint64_t seq;
};

inline void wipe(std::string& s) {
    volatile char* p = s.data();
    for (size_t i = 0; i < s.size(); i++) p[i] = 0;
    s.clear();
}

inline void get_cb(GtkClipboard*, GtkSelectionData* sd, guint info, gpointer p) {
    auto* d = static_cast<ClipData*>(p);
    if (info == 1) {
        gtk_selection_data_set(sd, gtk_selection_data_get_target(sd), 8, reinterpret_cast<const guchar*>("secret"), 6);
    } else {
        gtk_selection_data_set_text(sd, d->text.c_str(), static_cast<gint>(d->text.size()));
    }
}

inline void clear_cb(GtkClipboard*, gpointer p) {
    auto* d = static_cast<ClipData*>(p);
    if (live_seq() == d->seq) live_seq() = 0;
    wipe(d->text);
    delete d;
}

inline gboolean timer_cb(gpointer p) {
    auto seq = static_cast<uint64_t>(reinterpret_cast<uintptr_t>(p));
    if (live_seq() == seq) gtk_clipboard_clear(gtk_clipboard_get(GDK_SELECTION_CLIPBOARD));
    return G_SOURCE_REMOVE;
}

inline long change_count(const std::string&) { return static_cast<long>(live_seq()); }
inline bool clear_if_unchanged_gtk(const std::string&, long count) {
    if (count == 0 || static_cast<long>(live_seq()) != count) return false;
    gtk_clipboard_clear(gtk_clipboard_get(GDK_SELECTION_CLIPBOARD));
    return true;
}

inline int copy_to_gtk(const std::string&, const std::string& text, int64_t clear_after_ms, bool concealed) {
    if (!gdk_display_get_default()) return 2;
    GtkClipboard* cb = gtk_clipboard_get(GDK_SELECTION_CLIPBOARD);
    auto* d = new ClipData{text, ++next_seq()};
    static GtkTargetEntry targets[] = {
        {const_cast<gchar*>("UTF8_STRING"), 0, 0},
        {const_cast<gchar*>("text/plain;charset=utf-8"), 0, 0},
        {const_cast<gchar*>("STRING"), 0, 0},
        {const_cast<gchar*>("TEXT"), 0, 0},
        {const_cast<gchar*>("x-kde-passwordManagerHint"), 0, 1},
    };
    if (!gtk_clipboard_set_with_data(cb, targets, concealed ? 5 : 4, get_cb, clear_cb, d)) {
        wipe(d->text);
        delete d;
        return 1;
    }
    live_seq() = d->seq;
    live_concealed() = concealed;
    gtk_clipboard_set_can_store(cb, nullptr, 0);
    if (clear_after_ms > 0) {
        g_timeout_add(static_cast<guint>(clear_after_ms), timer_cb, reinterpret_cast<gpointer>(static_cast<uintptr_t>(d->seq)));
    }
    return 0;
}

inline std::string read_text_gtk(const std::string&) {
    if (!gdk_display_get_default()) return "";
    gchar* t = gtk_clipboard_wait_for_text(gtk_clipboard_get(GDK_SELECTION_CLIPBOARD));
    std::string s = t ? t : "";
    g_free(t);
    return s;
}

// What a paste would take, read by the core because WebKitGTK hands the page's paste
// event neither text nor image (milestone 25 on Linux): the clipboard's text, else an
// image as PNG (`image/png` as offered, or any image GTK can read, converted). 0, or 2
// with no display. GTK's waits run a nested main loop: called on the UI thread.
inline int read_paste_gtk(const std::string&, std::string& text, std::string& mime, std::string& data) {
    if (!gdk_display_get_default()) return 2;
    GtkClipboard* cb = gtk_clipboard_get(GDK_SELECTION_CLIPBOARD);
    GdkAtom* targets = nullptr;
    gint n = 0;
    if (!gtk_clipboard_wait_for_targets(cb, &targets, &n)) return 0;
    if (gtk_targets_include_text(targets, n)) {
        gchar* t = gtk_clipboard_wait_for_text(cb);
        text = t ? t : "";
        g_free(t);
        if (!text.empty()) {
            g_free(targets);
            return 0;
        }
    }
    GdkAtom png = gdk_atom_intern_static_string("image/png");
    bool has_png = false;
    for (gint i = 0; i < n; i++) has_png = has_png || targets[i] == png;
    bool has_image = gtk_targets_include_image(targets, n, FALSE);
    g_free(targets);
    if (has_png) {
        GtkSelectionData* sd = gtk_clipboard_wait_for_contents(cb, png);
        if (sd) {
            gint len = 0;
            const guchar* p = gtk_selection_data_get_data_with_length(sd, &len);
            if (p && len > 0) {
                data.assign(reinterpret_cast<const char*>(p), static_cast<size_t>(len));
                mime = "image/png";
            }
            gtk_selection_data_free(sd);
            if (!data.empty()) return 0;
        }
    }
    if (has_image) {
        GdkPixbuf* pb = gtk_clipboard_wait_for_image(cb);
        if (pb) {
            gchar* buf = nullptr;
            gsize len = 0;
            if (gdk_pixbuf_save_to_buffer(pb, &buf, &len, "png", nullptr, nullptr) && buf && len > 0) {
                data.assign(buf, len);
                mime = "image/png";
            }
            g_free(buf);
            g_object_unref(pb);
        }
    }
    return 0;
}

// Milestone 101: the files and folders on the clipboard (copied in Nautilus or another
// file manager): `text/uri-list`, else GNOME's `x-special/gnome-copied-files` ("copy" or
// "cut", then one URI per line). Local files only, as paths joined by "\n".
inline void add_uri(std::string& out, const char* uri) {
    if (!uri || !*uri) return;
    gchar* path = g_filename_from_uri(uri, nullptr, nullptr);
    if (!path) return;
    if (*path && !std::strchr(path, '\n')) {
        if (!out.empty()) out += "\n";
        out += path;
    }
    g_free(path);
}

inline std::string read_files_gtk(const std::string&) {
    if (!gdk_display_get_default()) return "";
    GtkClipboard* cb = gtk_clipboard_get(GDK_SELECTION_CLIPBOARD);
    std::string out;
    if (gchar** uris = gtk_clipboard_wait_for_uris(cb)) {
        for (gchar** u = uris; *u; u++) add_uri(out, *u);
        g_strfreev(uris);
        return out;
    }
    GtkSelectionData* sd = gtk_clipboard_wait_for_contents(cb, gdk_atom_intern_static_string("x-special/gnome-copied-files"));
    if (!sd) return out;
    const guchar* d = gtk_selection_data_get_data(sd);
    const gint n = gtk_selection_data_get_length(sd);
    if (d && n > 0) {
        std::string text(reinterpret_cast<const char*>(d), static_cast<size_t>(n));
        size_t start = text.find('\n');
        while (start != std::string::npos && start < text.size()) {
            size_t end = text.find('\n', start + 1);
            std::string line = text.substr(start + 1, end == std::string::npos ? std::string::npos : end - start - 1);
            while (!line.empty() && (line.back() == '\r' || line.back() == '\0')) line.pop_back();
            add_uri(out, line.c_str());
            start = end;
        }
    }
    gtk_selection_data_free(sd);
    return out;
}

// For the tests: puts these files ("\n" between paths) alone on the clipboard, as
// `text/uri-list`.
struct UriData {
    std::string uris;
};

inline void uri_get_cb(GtkClipboard*, GtkSelectionData* sd, guint, gpointer p) {
    auto* d = static_cast<UriData*>(p);
    gtk_selection_data_set(sd, gtk_selection_data_get_target(sd), 8, reinterpret_cast<const guchar*>(d->uris.data()),
                           static_cast<gint>(d->uris.size()));
}
inline void uri_clear_cb(GtkClipboard*, gpointer p) { delete static_cast<UriData*>(p); }

inline int copy_files_gtk(const std::string&, const std::string& paths) {
    if (!gdk_display_get_default()) return 2;
    auto* d = new UriData;
    size_t start = 0;
    while (start <= paths.size()) {
        size_t end = paths.find('\n', start);
        if (end == std::string::npos) end = paths.size();
        if (end > start) {
            gchar* uri = g_filename_to_uri(paths.substr(start, end - start).c_str(), nullptr, nullptr);
            if (uri) {
                d->uris += uri;
                d->uris += "\r\n";
                g_free(uri);
            }
        }
        start = end + 1;
    }
    GtkTargetEntry t{const_cast<gchar*>("text/uri-list"), 0, 0};
    if (!gtk_clipboard_set_with_data(gtk_clipboard_get(GDK_SELECTION_CLIPBOARD), &t, 1, uri_get_cb, uri_clear_cb, d)) {
        delete d;
        return 1;
    }
    return 0;
}

// For the tests: puts PNG bytes alone on the clipboard.
struct PngData {
    std::string png;
};

inline void png_get_cb(GtkClipboard*, GtkSelectionData* sd, guint, gpointer p) {
    auto* d = static_cast<PngData*>(p);
    gtk_selection_data_set(sd, gtk_selection_data_get_target(sd), 8, reinterpret_cast<const guchar*>(d->png.data()), static_cast<gint>(d->png.size()));
}

inline void png_clear_cb(GtkClipboard*, gpointer p) { delete static_cast<PngData*>(p); }

inline int copy_png_gtk(const std::string&, const std::string& png) {
    if (!gdk_display_get_default()) return 2;
    static GtkTargetEntry targets[] = {{const_cast<gchar*>("image/png"), 0, 0}};
    auto* d = new PngData{png};
    if (!gtk_clipboard_set_with_data(gtk_clipboard_get(GDK_SELECTION_CLIPBOARD), targets, 1, png_get_cb, png_clear_cb, d)) {
        delete d;
        return 1;
    }
    live_seq() = 0;
    return 0;
}

inline bool is_concealed(const std::string&) { return live_seq() != 0 && live_concealed(); }
inline void release_board(const std::string&) {}


// The entry points, on GTK's thread (on_gtk). A wait that timed out reads as nothing
// on the clipboard, or as a copy that failed.
inline bool clear_if_unchanged(const std::string& name, long count) {
    std::string n = name;
    return on_gtk<bool>([n, count] { return clear_if_unchanged_gtk(n, count); }).value_or(false);
}

inline int copy_to(const std::string& name, const std::string& text, int64_t clear_after_ms, bool concealed) {
    std::string n = name;
    // The text may be a secret: its one copy for the trip is wiped once GTK has it.
    auto t = std::make_shared<std::string>(text);
    return on_gtk<int>([n, t, clear_after_ms, concealed] {
        int rc = copy_to_gtk(n, *t, clear_after_ms, concealed);
        wipe(*t);
        return rc;
    }).value_or(1);
}

inline std::string read_text(const std::string& name) {
    std::string n = name;
    return on_gtk<std::string>([n] { return read_text_gtk(n); }).value_or("");
}

struct Paste {
    int rc = 0;
    std::string text, mime, data;
};

inline int read_paste(const std::string& name, std::string& text, std::string& mime, std::string& data) {
    std::string n = name;
    auto got = on_gtk<Paste>([n] {
        Paste p;
        p.rc = read_paste_gtk(n, p.text, p.mime, p.data);
        return p;
    });
    if (!got) return 0;
    text = std::move(got->text);
    mime = std::move(got->mime);
    data = std::move(got->data);
    return got->rc;
}

inline int copy_png(const std::string& name, const std::string& png) {
    std::string n = name, b = png;
    return on_gtk<int>([n, b] { return copy_png_gtk(n, b); }).value_or(1);
}

inline std::string read_files(const std::string& name) {
    std::string n = name;
    return on_gtk<std::string>([n] { return read_files_gtk(n); }).value_or("");
}

inline int copy_files(const std::string& name, const std::string& paths) {
    std::string n = name, p = paths;
    return on_gtk<int>([n, p] { return copy_files_gtk(n, p); }).value_or(1);
}
#else

inline long change_count(const std::string&) { return -1; }
inline bool clear_if_unchanged(const std::string&, long) { return false; }
inline int copy_to(const std::string&, const std::string&, int64_t, bool) { return 2; }
inline std::string read_text(const std::string&) { return ""; }
inline bool is_concealed(const std::string&) { return false; }
inline int read_paste(const std::string&, std::string&, std::string&, std::string&) { return 2; }
inline int copy_png(const std::string&, const std::string&) { return 2; }
inline std::string read_files(const std::string&) { return ""; }
inline int copy_files(const std::string&, const std::string&) { return 2; }
inline void release_board(const std::string&) {}

#endif

// The change count right after Flint last copied a secret (milestone 64): while the
// clipboard still shows it, a paste through the core (the field menu) is refused, so a
// vault secret never travels back to the page in an RPC result (Principle 6).
inline long& secret_count() {
    static long count = -1;
    return count;
}

inline int copy_secret(const std::string& name, const std::string& text, int64_t clear_after_ms) {
    int rc = copy_to(name, text, clear_after_ms, true);
    if (rc == 0) secret_count() = change_count(name);
    return rc;
}

// Whether the clipboard still holds the secret Flint copied last; false where the system
// gives no change count.
inline bool holds_own_secret(const std::string& name) {
    long now = change_count(name);
    return now != -1 && now == secret_count();
}
inline int copy_text(const std::string& name, const std::string& text) {
    return copy_to(name, text, 0, false);
}

// For .cf (milestone 113): what read_paste writes, as one value (CF-255).
struct PasteRead {
    int rc = 0;
    std::string text, mime, image;
};

inline PasteRead paste_read(std::string_view name) {
    PasteRead r;
    r.rc = read_paste(std::string(name), r.text, r.mime, r.image);
    return r;
}

}  // namespace flint_clip
