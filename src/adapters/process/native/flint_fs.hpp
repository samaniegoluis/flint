// CFIRE-UPSTREAM: CF-099, CF-031
//
// What core:fs still lacks for Flint's files (CF-099; since cfire v0.13.3 its stat,
// create_new, File and error codes do the rest): folders made with a mode (the drops
// and the activity folder, 0700), chmod and a folder's fsync (the re-key), and a
// symbolic link (tests, CF-136). cfire has no top-level cpp block for helpers (CF-031).
#pragma once
#include <cerrno>
#include <cstring>
#include <fcntl.h>
#include <string>
#include <string_view>
#include <sys/stat.h>
#if defined(_WIN32)
#include <windows.h>
#else
#include <unistd.h>
#endif

namespace flint_fs {

// Error kinds, the same numbers as flint_sftp's and local_fs.cf's LOCAL_*.
constexpr int OK = 0;
constexpr int NOT_FOUND = 1;
constexpr int PERMISSION = 2;
constexpr int EXISTS = 3;
constexpr int FAILURE = 4;
constexpr int NOT_DIR = 6;
constexpr int IS_DIR = 7;

inline int map_errno(int e) {
    switch (e) {
        case ENOENT: return NOT_FOUND;
        case EACCES:
        case EPERM:
        case EROFS: return PERMISSION;
        case EEXIST: return EXISTS;
        case ENOTDIR: return NOT_DIR;
        case EISDIR: return IS_DIR;
        default: return FAILURE;
    }
}

#if defined(_WIN32)
// Windows (windows-port). Paths arrive as UTF-8 and go to the wide APIs, so names
// outside the ANSI code page work.

inline std::wstring wide(const std::string& s) {
    int n = ::MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
    std::wstring w(static_cast<size_t>(n), L'\0');
    ::MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), w.data(), n);
    return w;
}

inline std::string utf8(const wchar_t* w) {
    int n = ::WideCharToMultiByte(CP_UTF8, 0, w, -1, nullptr, 0, nullptr, nullptr);
    std::string s(static_cast<size_t>(n > 0 ? n - 1 : 0), '\0');
    if (n > 1) ::WideCharToMultiByte(CP_UTF8, 0, w, -1, s.data(), n, nullptr, nullptr);
    return s;
}

inline int map_win(DWORD e) {
    switch (e) {
        case ERROR_FILE_NOT_FOUND:
        case ERROR_PATH_NOT_FOUND:
        case ERROR_INVALID_NAME: return NOT_FOUND;
        case ERROR_ACCESS_DENIED:
        case ERROR_SHARING_VIOLATION:
        case ERROR_WRITE_PROTECT: return PERMISSION;
        case ERROR_FILE_EXISTS:
        case ERROR_ALREADY_EXISTS: return EXISTS;
        case ERROR_DIRECTORY: return NOT_DIR;
        case ERROR_DIR_NOT_EMPTY: return FAILURE;
        default: return FAILURE;
    }
}

inline std::string win_text(DWORD e) {
    wchar_t* buf = nullptr;
    ::FormatMessageW(FORMAT_MESSAGE_ALLOCATE_BUFFER | FORMAT_MESSAGE_FROM_SYSTEM | FORMAT_MESSAGE_IGNORE_INSERTS,
                     nullptr, e, 0, reinterpret_cast<wchar_t*>(&buf), 0, nullptr);
    std::string out = buf ? utf8(buf) : "error " + std::to_string(e);
    if (buf) ::LocalFree(buf);
    while (!out.empty() && (out.back() == '\n' || out.back() == '\r' || out.back() == '.')) out.pop_back();
    return out;
}

inline int fail_win(std::string& err) {
    DWORD e = ::GetLastError();
    err = win_text(e);
    return map_win(e);
}

// Milestone 40: POSIX permission bits do not exist here; the file inherits the ACL of
// the user's profile folder, which only that user (and administrators) can read.
inline int chmod_path(const std::string&, mode_t, std::string&) { return OK; }

// Milestone 40: a folder cannot be flushed on Windows; core:fs's rename writes through instead.
inline int sync_dir(const std::string&, std::string&) { return OK; }

// A symbolic link at `link` to `target` (tests). Without Developer Mode or an
// administrator, Windows refuses: the caller skips.
inline int make_symlink(const std::string& target, const std::string& link, bool dir, std::string& err) {
    DWORD flags = 0x2; // SYMBOLIC_LINK_FLAG_ALLOW_UNPRIVILEGED_CREATE
    if (dir) flags |= SYMBOLIC_LINK_FLAG_DIRECTORY;
    if (!::CreateSymbolicLinkW(wide(link).c_str(), wide(target).c_str(), flags)) return fail_win(err);
    return OK;
}

// Every missing folder of `path`. `mode` has no Windows meaning: the folders inherit
// the parent's ACL (Flint's drops live under the user's profile, private already).
inline int make_dirs(const std::string& path, int mode, std::string& err) {
    (void)mode;
    std::size_t i = 0;
    while (i <= path.size()) {
        std::size_t j = path.find_first_of("/\\", i);
        if (j == std::string::npos) j = path.size();
        std::string acc = path.substr(0, j);
        bool drive = acc.size() == 2 && acc[1] == ':';
        if (!acc.empty() && !drive && !::CreateDirectoryW(wide(acc).c_str(), nullptr)) {
            DWORD e = ::GetLastError();
            if (e != ERROR_ALREADY_EXISTS && e != ERROR_ACCESS_DENIED) {
                err = win_text(e);
                return map_win(e);
            }
            DWORD a = ::GetFileAttributesW(wide(acc).c_str());
            if (a == INVALID_FILE_ATTRIBUTES || !(a & FILE_ATTRIBUTE_DIRECTORY)) {
                err = win_text(e);
                return map_win(e);
            }
        }
        i = j + 1;
    }
    return OK;
}

#else

// Milestone 40: a re-keyed vault copy gets the vault's own permission bits.
inline int chmod_path(const std::string& path, mode_t mode, std::string& err) {
    if (::chmod(path.c_str(), mode) != 0) {
        err = std::strerror(errno);
        return map_errno(errno);
    }
    return OK;
}

// Flushes a folder, so a rename into it is on disk (milestone 40).
inline int sync_dir(const std::string& path, std::string& err) {
    int fd = ::open(path.c_str(), O_RDONLY | O_CLOEXEC);
    if (fd < 0) {
        err = std::strerror(errno);
        return map_errno(errno);
    }
    int rc = ::fsync(fd) == 0 ? OK : map_errno(errno);
    if (rc != OK) err = std::strerror(errno);
    ::close(fd);
    return rc;
}

// Creates every missing folder of `path` with `mode` (0700 for Flint's own drops).
inline int make_dirs(const std::string& path, mode_t mode, std::string& err) {
    std::string acc;
    std::size_t i = 0;
    while (i <= path.size()) {
        std::size_t j = path.find('/', i);
        if (j == std::string::npos) j = path.size();
        acc = path.substr(0, j);
        if (!acc.empty() && ::mkdir(acc.c_str(), mode) != 0 && errno != EEXIST) {
            err = std::strerror(errno);
            return map_errno(errno);
        }
        i = j + 1;
    }
    return OK;
}

// A symbolic link at `link` to `target` (tests).
inline int make_symlink(const std::string& target, const std::string& link, bool, std::string& err) {
    if (::symlink(target.c_str(), link.c_str()) != 0) {
        err = std::strerror(errno);
        return map_errno(errno);
    }
    return OK;
}

#endif

// For .cf (milestone 113): each call's code with its error text as one value, since a
// `str` cannot come back through a reference parameter. The functions above are unchanged.
struct Done {
    int rc = OK;
    std::string err;
};

inline Done dirs_made(std::string_view path, int mode) {
    Done r;
    r.rc = make_dirs(std::string(path), static_cast<mode_t>(mode), r.err);
    return r;
}

inline Done mode_set(std::string_view path, int mode) {
    Done r;
    r.rc = chmod_path(std::string(path), static_cast<mode_t>(mode), r.err);
    return r;
}

inline Done dir_synced(std::string_view path) {
    Done r;
    r.rc = sync_dir(std::string(path), r.err);
    return r;
}

inline Done symlink_made(std::string_view target, std::string_view link, bool dir) {
    Done r;
    r.rc = make_symlink(std::string(target), std::string(link), dir, r.err);
    return r;
}

}  // namespace flint_fs
