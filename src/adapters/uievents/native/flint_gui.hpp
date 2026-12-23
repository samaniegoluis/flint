// CFIRE-UPSTREAM: CF-026, CF-031, CF-073
//
// Native helpers for the GUI's webui adapters (src/adapters/uievents):
//
// * Session mailboxes. A GUI session runs on a worker thread while its keystrokes,
//   resizes and prompt answers arrive on the UI thread. cfire has no mutex or
//   condition variable usable across threads, and a Channel has no receive with a
//   timeout (CF-026), so each session gets a mailbox here, found by session id.
// * The macOS menu bar. webui's own menu puts Close Window on ⌘W, which the page
//   uses to close a tab (CF-073), so Flint's standard Flint / Edit / Window menus
//   replace it once the run loop starts.
// * No top-level cpp block in a .cf file (CF-031), hence this header.
#pragma once
#include "core/webui.hpp"
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>
#if defined(__APPLE__) && defined(__OBJC__)
#import <Cocoa/Cocoa.h>
#endif

namespace flint_gui {

// ---- Session mailboxes ------------------------------------------------------------

struct Mailbox {
    std::mutex mtx;
    std::condition_variable cv;
    std::string input;      // keystrokes not yet sent
    int cols = 0;
    int rows = 0;
    bool resized = false;
    bool closed = false;    // the tab was closed: input ends, prompts cancel
    bool has_answer = false;
    bool answer_ok = false; // false: the person cancelled the prompt
    bool answer_save = false; // milestone 94: *Save to vault* ticked
    std::string answer;     // a typed secret; wiped once taken
    std::string prompt_id;  // the prompt waiting for an answer, "" when none
};

struct Registry {
    std::mutex mtx;
    std::unordered_map<std::string, std::shared_ptr<Mailbox>> boxes;
};

inline Registry& registry() {
    static Registry r;
    return r;
}

inline std::shared_ptr<Mailbox> find(const std::string& id) {
    auto& r = registry();
    std::lock_guard<std::mutex> lock(r.mtx);
    auto it = r.boxes.find(id);
    return it == r.boxes.end() ? nullptr : it->second;
}

inline void wipe(std::string& s) {
    volatile char* p = s.data();
    for (std::size_t i = 0; i < s.size(); ++i) p[i] = 0;
    s.clear();
}

// Returns false when a mailbox with that id already exists.
inline bool open_box(const std::string& id, int cols, int rows) {
    auto& r = registry();
    std::lock_guard<std::mutex> lock(r.mtx);
    if (r.boxes.count(id)) return false;
    auto box = std::make_shared<Mailbox>();
    box->cols = cols;
    box->rows = rows;
    r.boxes[id] = box;
    return true;
}

// Marks the session closed and wakes its worker. The mailbox stays until the
// worker drops it, so a late keystroke finds a closed box rather than none.
inline bool close_box(const std::string& id) {
    auto box = find(id);
    if (!box) return false;
    {
        std::lock_guard<std::mutex> lock(box->mtx);
        box->closed = true;
        wipe(box->answer);
    }
    box->cv.notify_all();
    return true;
}

inline void drop_box(const std::string& id) {
    close_box(id);
    auto& r = registry();
    std::lock_guard<std::mutex> lock(r.mtx);
    r.boxes.erase(id);
}

// Closes every session (the vault was locked or switched).
inline void close_all() {
    std::vector<std::shared_ptr<Mailbox>> all;
    {
        auto& r = registry();
        std::lock_guard<std::mutex> lock(r.mtx);
        for (auto& kv : r.boxes) all.push_back(kv.second);
    }
    for (auto& box : all) {
        {
            std::lock_guard<std::mutex> lock(box->mtx);
            box->closed = true;
            wipe(box->answer);
        }
        box->cv.notify_all();
    }
}

inline int open_count() {
    auto& r = registry();
    std::lock_guard<std::mutex> lock(r.mtx);
    return static_cast<int>(r.boxes.size());
}

// 0 ok, 1 no such session, 2 closed.
inline int push_input(const std::string& id, const std::string& data) {
    auto box = find(id);
    if (!box) return 1;
    {
        std::lock_guard<std::mutex> lock(box->mtx);
        if (box->closed) return 2;
        box->input += data;
    }
    box->cv.notify_all();
    return 0;
}

inline int set_size(const std::string& id, int cols, int rows) {
    auto box = find(id);
    if (!box) return 1;
    {
        std::lock_guard<std::mutex> lock(box->mtx);
        if (box->closed) return 2;
        if (box->cols != cols || box->rows != rows) {
            box->cols = cols;
            box->rows = rows;
            box->resized = true;
        }
    }
    box->cv.notify_all();
    return 0;
}

inline void get_size(const std::string& id, int& cols, int& rows) {
    cols = 0;
    rows = 0;
    auto box = find(id);
    if (!box) return;
    std::lock_guard<std::mutex> lock(box->mtx);
    cols = box->cols;
    rows = box->rows;
}

inline bool take_resize(const std::string& id) {
    auto box = find(id);
    if (!box) return false;
    std::lock_guard<std::mutex> lock(box->mtx);
    bool r = box->resized;
    box->resized = false;
    return r;
}

// Waits up to timeout_ms for keystrokes. 0 ok (out may be empty), 2 closed.
inline int take_input(const std::string& id, int timeout_ms, std::string& out) {
    out.clear();
    auto box = find(id);
    if (!box) return 2;
    std::unique_lock<std::mutex> lock(box->mtx);
    box->cv.wait_for(lock, std::chrono::milliseconds(timeout_ms),
                     [&] { return box->closed || !box->input.empty() || box->resized; });
    if (box->closed) return 2;
    out.swap(box->input);
    return 0;
}

// Arms a prompt so that only an answer for `prompt_id` is accepted.
inline int arm_prompt(const std::string& id, const std::string& prompt_id) {
    auto box = find(id);
    if (!box) return 1;
    std::lock_guard<std::mutex> lock(box->mtx);
    if (box->closed) return 2;
    box->prompt_id = prompt_id;
    box->has_answer = false;
    box->answer_ok = false;
    box->answer_save = false;
    wipe(box->answer);
    return 0;
}

// 0 ok, 1 no such session, 2 closed, 3 no such prompt.
inline int answer_prompt(const std::string& id, const std::string& prompt_id, bool ok, const std::string& value, bool save) {
    auto box = find(id);
    if (!box) return 1;
    {
        std::lock_guard<std::mutex> lock(box->mtx);
        if (box->closed) return 2;
        if (box->prompt_id.empty() || box->prompt_id != prompt_id) return 3;
        box->has_answer = true;
        box->answer_ok = ok;
        box->answer_save = save;
        box->answer = value;
    }
    box->cv.notify_all();
    return 0;
}

// Waits for the armed prompt's answer. 0 answered, 1 cancelled, 2 closed, 4 timed
// out. The secret moves into `out` and is wiped from the mailbox; `save` says
// whether the person ticked *Save to vault* (milestone 94).
inline int await_answer(const std::string& id, int timeout_ms, std::string& out, bool& save) {
    out.clear();
    save = false;
    auto box = find(id);
    if (!box) return 2;
    std::unique_lock<std::mutex> lock(box->mtx);
    bool woke = box->cv.wait_for(lock, std::chrono::milliseconds(timeout_ms),
                                 [&] { return box->closed || box->has_answer; });
    box->prompt_id.clear();
    if (box->closed) return 2;
    if (!woke) return 4;
    box->has_answer = false;
    if (!box->answer_ok) {
        wipe(box->answer);
        return 1;
    }
    out = box->answer;
    save = box->answer_save;
    wipe(box->answer);
    return 0;
}

// ---- Ids ----------------------------------------------------------------------------

// A process-wide counter for prompt ids.
inline long long next_seq() {
    static std::atomic<long long> n{0};
    return ++n;
}

// ---- macOS menu bar (CF-073) ------------------------------------------------------

#if defined(__APPLE__) && defined(__OBJC__)
}  // namespace flint_gui
@interface FlintAppDelegate : NSObject <NSApplicationDelegate>
@end
#if !defined(FLINT_OBJC_APART) || defined(FLINT_OBJC_CLASSES)  // CFIRE-UPSTREAM: CF-264
@implementation FlintAppDelegate
- (BOOL)applicationShouldHandleReopen:(NSApplication*)sender hasVisibleWindows:(BOOL)visible {
    if (!visible) {
        for (NSWindow* w in [sender windows]) {
            if ([w isMiniaturized]) [w deminiaturize:nil];
            [w makeKeyAndOrderFront:nil];
        }
    }
    return YES;
}
@end
#endif
namespace flint_gui {
#endif

// The standard menus, with no item on a key the page owns (⌘W, ⌘N, ⌘O, ⌘T…). Each
// item has a nil target, so AppKit sends it along the responder chain: the WKWebView
// answers cut:/copy:/paste:/selectAll:/undo:, the window answers performClose:.
// Quit sends stop: to NSApp, which ends webui's run loop, so the GUI driver's
// shutdown (sessions closed, vault closed) still runs. The close button only hides
// the window in the menu bar (milestone 14).
//
// The app also gets a delegate for one message webui leaves unanswered: a click on
// the Dock icon (or `open -a Flint`) with the window hidden shows it again (CF-097).
//
// webui's App.run() installs its own menu, which binds ⌘W to Close Window, and offers
// no way to leave a key to the page (CF-073). So this menu is queued on the main
// queue: it is set once the run loop starts, after webui's, and replaces it.
// `labels` are the menu's texts in the window's language (D-144), in this order: Hide
// <app>, Hide Others, Show All, Quit <app>, Edit, Undo, Redo, Cut, Copy, Paste, Select
// All, Window, Minimize, Zoom. A short list keeps the English ones.
inline void install_app_menu(const std::string& app_name, const std::vector<std::string>& labels) {
#if defined(__APPLE__) && defined(__OBJC__)
    std::string title = app_name;
    static const char* const english[] = { "Hide Flint", "Hide Others", "Show All", "Quit Flint", "Edit", "Undo", "Redo",
        "Cut", "Copy", "Paste", "Select All", "Window", "Minimize", "Zoom" };
    constexpr size_t count = sizeof(english) / sizeof(english[0]);
    std::vector<std::string> texts(english, english + count);
    if (labels.size() == count) texts = labels;
    [NSApplication sharedApplication];
    dispatch_async(dispatch_get_main_queue(), ^{ @autoreleasepool {
        NSString* name = [NSString stringWithUTF8String:title.c_str()];
        NSMenu* bar = [[NSMenu alloc] init];

        auto add = [](NSMenu* m, NSString* title, SEL action, NSString* key, NSEventModifierFlags mods) {
            NSMenuItem* it = [m addItemWithTitle:title action:action keyEquivalent:key];
            [it setKeyEquivalentModifierMask:mods];
            return it;
        };
        auto submenu = [&](NSString* title) {
            NSMenuItem* top = [bar addItemWithTitle:title action:nil keyEquivalent:@""];
            NSMenu* m = [[NSMenu alloc] initWithTitle:title];
            [top setSubmenu:m];
            return m;
        };
        const auto cmd = NSEventModifierFlagCommand;

        auto L = [&](size_t i) { return [NSString stringWithUTF8String:texts[i].c_str()]; };

        NSMenu* app = submenu(name);
        add(app, L(0), @selector(hide:), @"h", cmd);
        add(app, L(1), @selector(hideOtherApplications:), @"h", cmd | NSEventModifierFlagOption);
        add(app, L(2), @selector(unhideAllApplications:), @"", 0);
        [app addItem:[NSMenuItem separatorItem]];
        // Quit stops the app: closing the window only hides it in the menu bar
        // (milestone 14), so `performClose:` would no longer quit.
        add(app, L(3), @selector(stop:), @"q", cmd);

        NSMenu* edit = submenu(L(4));
        add(edit, L(5), @selector(undo:), @"z", cmd);
        add(edit, L(6), @selector(redo:), @"z", cmd | NSEventModifierFlagShift);
        [edit addItem:[NSMenuItem separatorItem]];
        add(edit, L(7), @selector(cut:), @"x", cmd);
        add(edit, L(8), @selector(copy:), @"c", cmd);
        add(edit, L(9), @selector(paste:), @"v", cmd);
        add(edit, L(10), @selector(selectAll:), @"a", cmd);

        NSMenu* window = submenu(L(11));
        add(window, L(12), @selector(performMiniaturize:), @"m", cmd);
        add(window, L(13), @selector(performZoom:), @"", 0);
        [NSApp setWindowsMenu:window];

        [NSApp setMainMenu:bar];

        // NSApp keeps a weak reference: the delegate lives as long as the process.
        static FlintAppDelegate* delegate = [[FlintAppDelegate alloc] init];
        if ([NSApp delegate] == nil) [NSApp setDelegate:delegate];
    }});
#else
    (void)app_name;
    (void)labels;
#endif
}

// For .cf (milestone 113): a session's size as one value (CF-255's form).
struct Size {
    int cols = 0;
    int rows = 0;
};

inline Size size_of(std::string_view id) {
    Size r;
    int c = 0, rw = 0;
    get_size(std::string(id), c, rw);
    r.cols = c;
    r.rows = rw;
    return r;
}

// CFIRE-UPSTREAM: CF-251
// `ext:webui`'s App has is_window_hidden, but cfire's method list leaves it out.
template <class App>
inline bool app_window_hidden(App&& app) { return app.is_window_hidden(); }

// CFIRE-UPSTREAM: CF-073
// `labels`: any range of strings (a .cf `[]str`).
template <class Labels>
inline void menu_bar_installed(const std::string& app_name, const Labels& labels) {
    std::vector<std::string> texts;
    for (const auto& l : labels) texts.emplace_back(l);
    install_app_menu(app_name, texts);
}

// For .cf (milestone 113): what take_input and await_answer write, as one value (CF-255).
struct Input {
    int rc = 0;
    std::string got;
    bool save = false;
};

inline Input input_taken(std::string_view id, int timeout_ms) {
    Input r;
    r.rc = take_input(std::string(id), timeout_ms, r.got);
    return r;
}

inline Input answer_awaited(std::string_view id, int timeout_ms) {
    Input r;
    r.rc = await_answer(std::string(id), timeout_ms, r.got, r.save);
    return r;
}

} // namespace flint_gui
