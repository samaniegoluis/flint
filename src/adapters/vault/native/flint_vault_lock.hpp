// CFIRE-UPSTREAM: CF-026, CF-031
//
// The shared cell behind LockedVaultStore (src/adapters/vault/locked.cf): the open
// SQLCipher handle plus a recursive mutex, shared by every copy of the store so the
// GUI's UI thread and its session workers use one connection in turn. cfire has no
// mutex type (CF-026) and no top-level cpp block for this struct (CF-031).
#pragma once
#include <cstddef>
#include <cstdint>
#include <mutex>
#include <string>
#include <vector>

struct sqlite3;

namespace flint_vault {

struct VaultCell {
    std::recursive_mutex mtx;
    sqlite3* handle = nullptr;
    // Milestone 39 (D-094): this machine's activity file for the open vault, its
    // path, and the folder such files live in.
    sqlite3* act_handle = nullptr;
    std::string act_path;
    std::string act_dir;
    // Milestone 40: the connections' change counts at a re-key's prepare.
    int64_t rekey_mark = -1;
    int64_t act_rekey_mark = -1;
    // Milestone 43: the key and salt the connection was opened with (store.cf).
    std::vector<std::uint8_t> open_key;
    std::vector<std::uint8_t> open_salt;
};

} // namespace flint_vault

#include <algorithm>
#include <cstdint>
#include <cstddef>
#include <string>
#include <vector>

namespace flint_vault {

// CFIRE-UPSTREAM: CF-026
// The unlocked vault of a program with several threads (the GUI's UI thread, its
// unlock and create workers, and the socket server): which vault is open and its
// secrets key, shared by every copy of the holder. `mtx` guards the fields for one
// read or write and is never held for long, so the UI thread never waits on it.
// `op` is held for a whole operation that must not see the vault change under it
// (an unlock, a vault switch, a command served over the socket).
struct SessionCell {
    std::mutex mtx;
    std::recursive_mutex op;
    bool unlocked = false;
    std::string path;
    std::string name;
    std::string id;
    std::vector<std::uint8_t> secrets_key;
    bool cached = false;
    // Access state of the app (D-042), also under `mtx`: when someone last used it,
    // the unlock a CLI asked for and who asked, and the vaults locked in this run,
    // which open again only with the master password, never from the keychain.
    int64_t last_activity_ms = 0;
    std::string ask_path;
    std::string ask_caller;
    std::vector<std::string> relocked;
    std::string lock_after;
    // Milestone 56: whether a grant given at unlock notifies (Settings' default).
    bool notify_grants = true;
    // Milestone 57: Settings' *Allow sudo for a while* (root periods).
    bool sudo_periods = false;
    // Milestone 61: Settings' approval wait, in ms, and why the vault last locked
    // (a domain LOCK_REASON_*; "not_unlocked" until the first unlock).
    int64_t approval_wait_ms = 120000;
    std::string lock_reason = "not_unlocked";
    bool quitting = false;
    // Milestone 63: where phone alerts go (Settings), whether the window has the focus
    // and when the page last saw a key or the mouse (D-136), and the last publish's
    // outcome as the JSON of a domain AlertStatus ("" before the first).
    bool alerts_on = false;
    std::string alerts_server;
    std::string alerts_topic;
    bool window_focused = false;
    int64_t last_input_ms = 0;
    std::string alert_status_json;
    // Milestone 14: the window is locked (closed to the tray) while the vault stays
    // unlocked, and the vaults this run knows are remembered on this computer.
    bool window_locked = false;
    std::vector<std::string> remembered;
    // Caller approval (milestone 12): the grants and waiting approvals, as the JSON
    // of a domain AccessBook. `access_op` is held for a read-modify-write of it; it
    // is a separate lock so an approval never waits on a running command.
    std::recursive_mutex access_op;
    std::string access_json;

    void wipe() {
        std::fill(secrets_key.begin(), secrets_key.end(), std::uint8_t{0});
        secrets_key.clear();
        path.clear();
        name.clear();
        id.clear();
        cached = false;
        unlocked = false;
    }
};

} // namespace flint_vault

// CFIRE-UPSTREAM: CF-026
// holder.cf's reads and writes of the shared cell (milestone 113: the inline `cpp { }`
// blocks cfire v0.15 removed, moved here line for line). Each takes the lock the block
// took, once, so a reader never sees half of a write. The texts come back in a struct
// (CF-255); the secrets key is copied straight into the caller's buffer.
#include <memory>
#include <span>
#include <string_view>

namespace flint_vault_cell {

using Cell = std::shared_ptr<flint_vault::SessionCell>;

inline Cell cell_new() { return std::make_shared<flint_vault::SessionCell>(); }

inline void cell_hold(const Cell& c) { c->op.lock(); }
inline void cell_release(const Cell& c) { c->op.unlock(); }

struct Held {
    bool unlocked = false;
    std::string path;
    std::string name;
    std::string id;
    bool cached = false;
};

inline Held cell_held(const Cell& c, std::vector<std::uint8_t>& secrets_key) {
    Held s;
    std::lock_guard<std::mutex> g(c->mtx);
    s.unlocked = c->unlocked;
    s.path = c->path;
    s.name = c->name;
    s.id = c->id;
    secrets_key = c->secrets_key;
    s.cached = c->cached;
    return s;
}

inline void cell_put(const Cell& c, bool unlocked, std::string_view path, std::string_view name, std::string_view id,
                     std::span<const std::uint8_t> secrets_key, bool cached) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->wipe();
    c->unlocked = unlocked;
    c->path = path;
    c->name = name;
    c->id = id;
    c->secrets_key.assign(secrets_key.begin(), secrets_key.end());
    c->cached = cached;
}

inline void cell_wipe(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->wipe();
}

inline void cell_touch(const Cell& c, std::int64_t now_ms) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->last_activity_ms = now_ms;
}

inline std::int64_t cell_last_activity(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->last_activity_ms;
}

inline void cell_set_ask(const Cell& c, std::string_view path, std::string_view caller) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->ask_path = path;
    c->ask_caller = caller;
}

struct Ask {
    std::string path;
    std::string caller;
};

inline Ask cell_ask(const Cell& c) {
    Ask r;
    std::lock_guard<std::mutex> g(c->mtx);
    r.path = c->ask_path;
    r.caller = c->ask_caller;
    return r;
}

inline void cell_mark_relocked(const Cell& c, std::string_view path_v) {
    const std::string path(path_v);
    std::lock_guard<std::mutex> g(c->mtx);
    auto& v = c->relocked;
    if (std::find(v.begin(), v.end(), path) == v.end()) v.push_back(path);
}

inline bool cell_relocked(const Cell& c, std::string_view path_v) {
    const std::string path(path_v);
    std::lock_guard<std::mutex> g(c->mtx);
    auto& v = c->relocked;
    return std::find(v.begin(), v.end(), path) != v.end();
}

inline void cell_clear_relocked(const Cell& c, std::string_view path_v) {
    const std::string path(path_v);
    std::lock_guard<std::mutex> g(c->mtx);
    auto& v = c->relocked;
    v.erase(std::remove(v.begin(), v.end(), path), v.end());
}

inline void cell_set_lock_after(const Cell& c, std::string_view setting) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->lock_after = setting;
}

inline std::string cell_lock_after(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->lock_after;
}

inline void cell_set_notify_grants(const Cell& c, bool on) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->notify_grants = on;
}

inline bool cell_notify_grants(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->notify_grants;
}

inline void cell_set_sudo_periods(const Cell& c, bool on) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->sudo_periods = on;
}

inline bool cell_sudo_periods(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->sudo_periods;
}

inline void cell_set_approval_wait(const Cell& c, std::int64_t ms) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->approval_wait_ms = ms;
}

inline std::int64_t cell_approval_wait(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->approval_wait_ms;
}

inline void cell_set_lock_reason(const Cell& c, std::string_view reason) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->lock_reason = reason;
}

inline std::string cell_lock_reason(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->lock_reason;
}

inline void cell_set_quitting(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->quitting = true;
}

inline bool cell_quitting(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->quitting;
}

inline void cell_access_hold(const Cell& c) { c->access_op.lock(); }
inline void cell_access_release(const Cell& c) { c->access_op.unlock(); }

inline std::string cell_access_json(const Cell& c) {
    std::lock_guard<std::recursive_mutex> g(c->access_op);
    return c->access_json;
}

inline void cell_set_access_json(const Cell& c, std::string_view text) {
    std::lock_guard<std::recursive_mutex> g(c->access_op);
    c->access_json = text;
}

inline void cell_access_clear(const Cell& c) {
    std::lock_guard<std::recursive_mutex> g(c->access_op);
    c->access_json.clear();
}

inline void cell_set_window_locked(const Cell& c, bool locked) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->window_locked = locked;
}

inline bool cell_window_locked(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->window_locked;
}

inline void cell_set_remembered(const Cell& c, std::string_view path_v, bool on) {
    const std::string path(path_v);
    std::lock_guard<std::mutex> g(c->mtx);
    auto& v = c->remembered;
    v.erase(std::remove(v.begin(), v.end(), path), v.end());
    if (on) v.push_back(path);
}

inline bool cell_remembered(const Cell& c, std::string_view path_v) {
    const std::string path(path_v);
    std::lock_guard<std::mutex> g(c->mtx);
    auto& v = c->remembered;
    return std::find(v.begin(), v.end(), path) != v.end();
}

inline void cell_set_alerts(const Cell& c, bool on, std::string_view server, std::string_view topic) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->alerts_on = on;
    c->alerts_server = std::string(server);
    c->alerts_topic = std::string(topic);
}

struct Alerts {
    bool on = false;
    std::string server;
    std::string topic;
};

inline Alerts cell_alerts(const Cell& c) {
    Alerts r;
    std::lock_guard<std::mutex> g(c->mtx);
    r.on = c->alerts_on;
    r.server = c->alerts_server;
    r.topic = c->alerts_topic;
    return r;
}

inline void cell_set_window_focus(const Cell& c, bool focused) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->window_focused = focused;
}

inline void cell_note_input(const Cell& c, std::int64_t now_ms) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->last_input_ms = now_ms;
}

struct Attention {
    bool focused = false;
    std::int64_t last = 0;
};

inline Attention cell_attention(const Cell& c) {
    Attention r;
    std::lock_guard<std::mutex> g(c->mtx);
    r.focused = c->window_focused;
    r.last = c->last_input_ms;
    return r;
}

inline void cell_set_alert_status(const Cell& c, std::string_view text) {
    std::lock_guard<std::mutex> g(c->mtx);
    c->alert_status_json = std::string(text);
}

inline std::string cell_alert_status(const Cell& c) {
    std::lock_guard<std::mutex> g(c->mtx);
    return c->alert_status_json;
}

}  // namespace flint_vault_cell

// CFIRE-UPSTREAM: CF-026
// locked.cf's shared connection (milestone 113, moved line for line). `vc_enter` takes
// the recursive mutex and leaves it held: `vc_leave` or `vc_leave_with` releases it, as
// the blocks did. The key and salt are copied straight into the caller's buffers.
namespace flint_vault_cell {

using VCell = std::shared_ptr<flint_vault::VaultCell>;

inline VCell vc_new(std::string_view act_dir) {
    auto c = std::make_shared<flint_vault::VaultCell>();
    c->act_dir = act_dir;
    return c;
}

struct Conn {
    sqlite3* handle = nullptr;
    sqlite3* act_handle = nullptr;
    std::string act_path;
    std::string act_dir;
    std::int64_t rekey_mark = -1;
    std::int64_t act_rekey_mark = -1;
};

inline Conn vc_enter(const VCell& c, std::vector<std::uint8_t>& open_key, std::vector<std::uint8_t>& open_salt) {
    Conn r;
    c->mtx.lock();
    r.handle = c->handle;
    r.act_handle = c->act_handle;
    r.act_path = c->act_path;
    r.act_dir = c->act_dir;
    r.rekey_mark = c->rekey_mark;
    r.act_rekey_mark = c->act_rekey_mark;
    open_key = c->open_key;
    open_salt = c->open_salt;
    return r;
}

inline void vc_leave(const VCell& c) { c->mtx.unlock(); }

inline void vc_leave_with(const VCell& c, sqlite3* handle, sqlite3* act_handle, std::string_view act_path,
                          std::int64_t rekey_mark, std::int64_t act_rekey_mark,
                          std::span<const std::uint8_t> open_key, std::span<const std::uint8_t> open_salt) {
    c->handle = handle;
    c->act_handle = act_handle;
    c->act_path = act_path;
    c->rekey_mark = rekey_mark;
    c->act_rekey_mark = act_rekey_mark;
    std::fill(c->open_key.begin(), c->open_key.end(), std::uint8_t{0});
    c->open_key.assign(open_key.begin(), open_key.end());
    c->open_salt.assign(open_salt.begin(), open_salt.end());
    c->mtx.unlock();
}

}  // namespace flint_vault_cell
