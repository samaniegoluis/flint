// CFIRE-UPSTREAM: CF-007
//
// SQLCipher calls for src/adapters/vault (sqlcipher.cf, rekey.cf), milestone 113: the
// inline `cpp { }` blocks cfire v0.15 removed, moved here line for line (Principle 5:
// the vault file is encrypted whole; nothing here changes how). A key's text is
// overwritten once used, in the caller's own string, as the blocks did: the caller's
// value is a `mut` local, never a constant (CF-124's form).
#pragma once

#include <sqlite3.h>

#include <algorithm>
#include <cstdint>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

namespace flint_sqlcipher {

inline void wipe_text(std::string_view text) {
    if (!text.empty()) std::fill(const_cast<char*>(text.data()), const_cast<char*>(text.data()) + text.size(), '\0');
}

inline std::string error_text(sqlite3* handle) { return handle ? sqlite3_errmsg(handle) : "out of memory"; }

struct Opened {
    sqlite3* handle = nullptr;
    int rc = 0;
};

// Opens `path` (created with `create`), keys it with `key_sql` (then overwritten), pins
// the cipher settings and reads the schema, where a wrong key surfaces as SQLITE_NOTADB.
inline Opened open_keyed(std::string_view path, std::string_view key_sql, std::string_view pinned, bool create) {
    Opened r;
    sqlite3* handle = nullptr;
    int flags = SQLITE_OPEN_READWRITE | SQLITE_OPEN_FULLMUTEX;
    if (create) flags |= SQLITE_OPEN_CREATE;
    r.rc = sqlite3_open_v2(std::string(path).c_str(), &handle, flags, nullptr);
    if (r.rc == SQLITE_OK) {
        // SQLCipher logs decryption failures to stderr; keep vault errors in our
        // own messages only.
        sqlite3_exec(handle, "PRAGMA cipher_log_level = NONE;", nullptr, nullptr, nullptr);
        std::string key(key_sql);
        r.rc = sqlite3_exec(handle, key.c_str(), nullptr, nullptr, nullptr);
        std::fill(key.begin(), key.end(), '\0');
    }
    // Overwrite the hex key text before the string is freed.
    wipe_text(key_sql);
    if (r.rc == SQLITE_OK) r.rc = sqlite3_exec(handle, std::string(pinned).c_str(), nullptr, nullptr, nullptr);
    if (r.rc == SQLITE_OK) {
        // Touch the schema: this is the first read that needs the key, so a wrong
        // key surfaces here as SQLITE_NOTADB.
        r.rc = sqlite3_exec(handle, "SELECT count(*) FROM sqlite_master;", nullptr, nullptr, nullptr);
    }
    if (r.rc == SQLITE_OK) {
        // No plaintext temp files, foreign keys enforced, freed pages zeroed.
        r.rc = sqlite3_exec(handle, "PRAGMA temp_store = MEMORY; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;", nullptr, nullptr, nullptr);
    }
    r.handle = handle;
    return r;
}

inline sqlite3* closed(sqlite3* handle) {
    if (handle) sqlite3_close_v2(handle);
    return nullptr;
}

inline int exec_sql(sqlite3* handle, std::string_view sql) {
    return sqlite3_exec(handle, std::string(sql).c_str(), nullptr, nullptr, nullptr);
}

// One result cell: kind 0 null, 1 integer, 2 text, 3 blob (sqlcipher.cf's SqlCell).
struct Cell {
    int kind = 0;
    std::int64_t int_val = 0;
    std::string text_val;
    std::vector<std::uint8_t> blob_val;
};

// A statement's rows, flat: `widths[i]` cells of row i, one after the other in `cells`
// (a C++ container's elements reach .cf untyped, CF-256). Read through row_count/width/cell.
struct Rows {
    int rc = 0;
    std::vector<Cell> cells;
    std::vector<std::int64_t> widths;
};

// `args`: sqlcipher.cf's []SqlCell, bound as ?1, ?2, …
template <class Args>
inline Rows query(sqlite3* handle, std::string_view sql, const Args& args) {
    Rows r;
    int rc = 0;
    sqlite3_stmt* st = nullptr;
    rc = sqlite3_prepare_v2(handle, std::string(sql).c_str(), -1, &st, nullptr);
    size_t i = 0;
    for (const auto& a : args) {
        if (rc != SQLITE_OK) break;
        int idx = static_cast<int>(i) + 1;
        switch (a.kind) {
            case 1: rc = sqlite3_bind_int64(st, idx, a.int_val); break;
            case 2: rc = sqlite3_bind_text(st, idx, a.text_val.data(), static_cast<int>(a.text_val.size()), SQLITE_TRANSIENT); break;
            case 3: rc = sqlite3_bind_blob(st, idx, a.blob_val.data(), static_cast<int>(a.blob_val.size()), SQLITE_TRANSIENT); break;
            default: rc = sqlite3_bind_null(st, idx); break;
        }
        i++;
    }
    while (rc == SQLITE_OK) {
        int step = sqlite3_step(st);
        if (step == SQLITE_DONE) break;
        if (step != SQLITE_ROW) { rc = step; break; }
        int n = sqlite3_column_count(st);
        for (int c = 0; c < n; c++) {
            Cell cell{};
            switch (sqlite3_column_type(st, c)) {
                case SQLITE_INTEGER:
                cell.kind = 1;
                cell.int_val = sqlite3_column_int64(st, c);
                break;
                case SQLITE_TEXT: {
                    cell.kind = 2;
                    const unsigned char* t = sqlite3_column_text(st, c);
                    cell.text_val.assign(reinterpret_cast<const char*>(t), static_cast<size_t>(sqlite3_column_bytes(st, c)));
                    break;
                }
                case SQLITE_BLOB: {
                    cell.kind = 3;
                    const auto* b = static_cast<const std::uint8_t*>(sqlite3_column_blob(st, c));
                    int len = sqlite3_column_bytes(st, c);
                    cell.blob_val.assign(b, b + len);
                    break;
                }
                default:
                cell.kind = 0;
                break;
            }
            r.cells.push_back(std::move(cell));
        }
        r.widths.push_back(n);
    }
    sqlite3_finalize(st);
    r.rc = rc;
    return r;
}

inline std::int64_t row_count(const Rows& r) { return static_cast<std::int64_t>(r.widths.size()); }
inline std::int64_t width(const Rows& r, std::int64_t i) { return r.widths[static_cast<size_t>(i)]; }
inline const Cell& cell(const Rows& r, std::int64_t i) { return r.cells[static_cast<size_t>(i)]; }

// "<sqlite version> (SQLCipher <cipher version>)", read from an in-memory database.
inline std::string version_text() {
    sqlite3* db = nullptr;
    std::string cipher = "unknown";
    if (sqlite3_open(":memory:", &db) == SQLITE_OK) {
        sqlite3_stmt* st = nullptr;
        if (sqlite3_prepare_v2(db, "PRAGMA cipher_version;", -1, &st, nullptr) == SQLITE_OK &&
            sqlite3_step(st) == SQLITE_ROW) {
            const unsigned char* t = sqlite3_column_text(st, 0);
            if (t) cipher = reinterpret_cast<const char*>(t);
        }
        sqlite3_finalize(st);
    }
    sqlite3_close(db);
    return std::string(sqlite3_libversion()) + " (SQLCipher " + cipher + ")";
}

// ---- rekey.cf ----

// CFIRE-UPSTREAM: CF-252 (not `total_changes`: rekey.cf's method of that name calls it)
inline std::int64_t changes_total(sqlite3* handle) {
    return handle ? static_cast<std::int64_t>(sqlite3_total_changes64(handle)) : 0;
}

inline std::int64_t last_changes(sqlite3* handle) { return static_cast<std::int64_t>(sqlite3_changes64(handle)); }

struct Exported {
    int rc = 0;
    std::string reason;
};

// `src` exported into `dest` keyed with `key_text` (then overwritten), with the cipher
// settings `pinned` gives the attached copy.
inline Exported export_rekeyed(sqlite3* src, std::string_view dest, std::string_view key_text, std::string_view pinned) {
    Exported r;
    int rc = 0;
    sqlite3_stmt* st = nullptr;
    rc = sqlite3_prepare_v2(src, "ATTACH DATABASE ?1 AS rekey KEY ?2;", -1, &st, nullptr);
    if (rc == SQLITE_OK) {
        sqlite3_bind_text(st, 1, std::string(dest).c_str(), -1, SQLITE_TRANSIENT);
        std::string key(key_text);
        sqlite3_bind_text(st, 2, key.c_str(), -1, SQLITE_TRANSIENT);
        std::fill(key.begin(), key.end(), '\0');
        rc = sqlite3_step(st);
        if (rc == SQLITE_DONE) rc = SQLITE_OK;
    }
    if (st) sqlite3_finalize(st);
    wipe_text(key_text);
    if (rc == SQLITE_OK) {
        rc = sqlite3_exec(src, std::string(pinned).c_str(), nullptr, nullptr, nullptr);
        if (rc == SQLITE_OK) rc = sqlite3_exec(src, "SELECT sqlcipher_export('rekey');", nullptr, nullptr, nullptr);
        if (rc != SQLITE_OK) r.reason = sqlite3_errmsg(src);
        sqlite3_exec(src, "DETACH DATABASE rekey;", nullptr, nullptr, nullptr);
    } else {
        r.reason = sqlite3_errmsg(src);
    }
    r.rc = rc;
    return r;
}

// Tests: a plain, unkeyed sqlite file holding a hostname (sqlcipher_test.cf's control).
inline int plain_file_with_host(std::string_view path) {
    sqlite3* db = nullptr;
    int rc = sqlite3_open(std::string(path).c_str(), &db);
    if (rc == SQLITE_OK) rc = sqlite3_exec(db, "CREATE TABLE hosts (hostname TEXT); INSERT INTO hosts VALUES ('db01.internal.example.org');", nullptr, nullptr, nullptr);
    sqlite3_close(db);
    return rc;
}

}  // namespace flint_sqlcipher
