// CFIRE-UPSTREAM: CF-005, CF-026, CF-031, CF-043
//
// libssh shim for src/adapters/ssh/link.cf: password and keyboard-interactive auth,
// agent auth, exec/shell channel reads with stderr and exit state, and the TCP
// tunnel that carries a jump host's next hop. cfire has no SSH (CF-005), no mutex
// or thread type usable from a struct (CF-026), and no top-level cpp block for the
// helpers and the forwarder thread below (CF-031).
#pragma once
#include <libssh/libssh.h>
// ssh_send_keepalive is declared with the server API but serves a client too.
#include <libssh/server.h>
#include <atomic>
#include <cerrno>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <mutex>
#include <string>
#include <string_view>
#include <thread>
#include <vector>
#include <chrono>
#include "flint_sock.hpp"  // sockets on POSIX and Windows (windows-port)

struct sftp_session_struct;
struct sftp_file_struct;

namespace flint_ssh {

// The libssh handles as .cf code holds them. cfire 0.12 keeps raw pointer types out
// of .cf (cfire/RAW-POINTER), so a field or a local names one of these opaque types;
// every use stays inside a cpp block. They are plain pointers, copied as before: a
// hop's copy shares its session, and close() still frees it (CF-160).
using SshSession = ssh_session_struct*;
using SshChannel = ssh_channel_struct*;
using SftpSession = sftp_session_struct*;
using SftpFile = sftp_file_struct*;

// A str parameter is a view on cfire 0.12 (cfire::str_ref), not NUL-terminated, so a
// C call gets this copy instead of `.c_str()`. The text may be a key or a passphrase:
// the copy is wiped when it goes out of scope.
// CFIRE-UPSTREAM: CF-161
class CText {
public:
    explicit CText(std::string_view v) : s_(v) {}
    ~CText() {
        volatile char* p = s_.data();
        for (std::size_t i = 0; i < s_.size(); ++i) p[i] = 0;
    }
    CText(const CText&) = delete;
    auto operator=(const CText&) -> CText& = delete;
    [[nodiscard]] auto c_str() const noexcept -> const char* { return s_.c_str(); }
    [[nodiscard]] auto empty() const noexcept -> bool { return s_.empty(); }

private:
    std::string s_;
};

// Result codes shared with link.cf.
constexpr int OK = 0;
constexpr int DENIED = 1;   // the server rejected this method
constexpr int FAILED = 2;   // transport error: the session is unusable
constexpr int NO_AGENT = 3; // SSH_AUTH_SOCK is not set

// Methods the server allows. The first call sends a "none" request, which
// libssh needs before ssh_userauth_list answers. Returns -1 on a transport error
// and -2 when "none" itself succeeded.
// The passphrase callback every private-key import passes to libssh: it refuses. With no
// callback, libssh hands an encrypted PEM key to OpenSSL with none either, and OpenSSL
// then asks on the terminal itself ("Enter PEM pass phrase:", around Flint's own prompt),
// or waits forever on a Windows console (milestone 90: the VM's ssh suite hung there).
// Refused, a key without its passphrase stays unreadable, and Flint asks in its own way.
inline int refuse_passphrase(const char*, char*, size_t, int, int, void*) {
    return -1;
}

inline int auth_methods(ssh_session s) {
    int rc = ssh_userauth_none(s, nullptr);
    if (rc == SSH_AUTH_SUCCESS) return -2;
    if (rc == SSH_AUTH_ERROR) return -1;
    return ssh_userauth_list(s, nullptr);
}

inline int map_auth(int rc) {
    if (rc == SSH_AUTH_SUCCESS) return OK;
    if (rc == SSH_AUTH_ERROR) return FAILED;
    return DENIED;
}

// Password auth, falling back to keyboard-interactive (answering every prompt
// that does not echo with the password), as OpenSSH servers with PAM expect.
inline int auth_password(ssh_session s, const std::string& password) {
    int methods = auth_methods(s);
    if (methods == -2) return OK;
    if (methods < 0) return FAILED;
    if (methods & SSH_AUTH_METHOD_PASSWORD) {
        int rc = ssh_userauth_password(s, nullptr, password.c_str());
        if (rc == SSH_AUTH_SUCCESS || rc == SSH_AUTH_ERROR) return map_auth(rc);
    }
    if (methods & SSH_AUTH_METHOD_INTERACTIVE) {
        int rc = ssh_userauth_kbdint(s, nullptr, nullptr);
        for (int round = 0; rc == SSH_AUTH_INFO && round < 8; round++) {
            int n = ssh_userauth_kbdint_getnprompts(s);
            for (int i = 0; i < n; i++) {
                char echo = 0;
                ssh_userauth_kbdint_getprompt(s, static_cast<unsigned>(i), &echo);
                // An echoed prompt is not asking for a secret; leave it empty.
                ssh_userauth_kbdint_setanswer(s, static_cast<unsigned>(i), echo ? "" : password.c_str());
            }
            rc = ssh_userauth_kbdint(s, nullptr, nullptr);
        }
        return map_auth(rc);
    }
    return DENIED;
}

// The public half of an OpenSSH private key (`openssh-key-v1`), read without its
// passphrase: the format keeps the public key blob in clear before the encrypted
// part (milestone 94). Sets `cipher` ("none" for a plain key) and `blob_b64`, the
// blob as base64 for ssh_pki_import_pubkey_base64, and `type`, its key type name.
// Returns false for anything else (a PEM key, which encrypts its public half too).
inline bool openssh_public_half(const std::string& text, std::string& cipher, std::string& type, std::string& blob_b64) {
    static const std::string begin = "-----BEGIN OPENSSH PRIVATE KEY-----";
    static const std::string end = "-----END OPENSSH PRIVATE KEY-----";
    auto b = text.find(begin);
    if (b == std::string::npos) return false;
    auto e = text.find(end, b);
    if (e == std::string::npos) return false;
    auto val = [](unsigned char c) -> int {
        if (c >= 'A' && c <= 'Z') return c - 'A';
        if (c >= 'a' && c <= 'z') return c - 'a' + 26;
        if (c >= '0' && c <= '9') return c - '0' + 52;
        if (c == '+') return 62;
        if (c == '/') return 63;
        return -1;
    };
    std::string bin;
    // The decoded file may hold a private key in clear (a plain key that libssh could
    // not read): wiped on every return, as CText wipes its copy.
    struct Wipe {
        std::string& s;
        ~Wipe() { volatile char* p = s.data(); for (std::size_t i = 0; i < s.size(); ++i) p[i] = 0; }
    } wipe_bin{bin};
    int acc = 0, bits = 0;
    for (std::size_t i = b + begin.size(); i < e; ++i) {
        unsigned char c = static_cast<unsigned char>(text[i]);
        if (c == '=') break;
        int v = val(c);
        if (v < 0) continue;  // line breaks and spaces
        acc = (acc << 6) | v;
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            bin.push_back(static_cast<char>((acc >> bits) & 0xff));
        }
    }
    static const char magic[] = "openssh-key-v1";
    if (bin.size() < sizeof magic || bin.compare(0, sizeof magic, magic, sizeof magic) != 0) return false;
    // An SSH wire string: a big-endian u32 length, then that many bytes.
    auto u32_at = [](const std::string& buf, std::size_t& pos, std::uint32_t& n) -> bool {
        if (buf.size() - pos < 4) return false;
        n = (std::uint32_t(static_cast<unsigned char>(buf[pos])) << 24) |
            (std::uint32_t(static_cast<unsigned char>(buf[pos + 1])) << 16) |
            (std::uint32_t(static_cast<unsigned char>(buf[pos + 2])) << 8) |
            std::uint32_t(static_cast<unsigned char>(buf[pos + 3]));
        pos += 4;
        return true;
    };
    auto take = [&](const std::string& buf, std::size_t& pos, std::string& out) -> bool {
        std::uint32_t n = 0;
        if (!u32_at(buf, pos, n) || buf.size() - pos < n) return false;
        out.assign(buf, pos, n);
        pos += n;
        return true;
    };
    std::size_t pos = sizeof magic;
    std::string kdf, kdf_opts, blob;
    std::uint32_t nkeys = 0;
    if (!take(bin, pos, cipher) || !take(bin, pos, kdf) || !take(bin, pos, kdf_opts)) return false;
    if (!u32_at(bin, pos, nkeys) || nkeys != 1 || !take(bin, pos, blob)) return false;
    std::size_t bpos = 0;
    if (!take(blob, bpos, type) || type.empty()) return false;
    static const char* digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    blob_b64.clear();
    std::size_t i = 0;
    for (; i + 2 < blob.size(); i += 3) {
        std::uint32_t v = (std::uint32_t(static_cast<unsigned char>(blob[i])) << 16) |
                          (std::uint32_t(static_cast<unsigned char>(blob[i + 1])) << 8) |
                          std::uint32_t(static_cast<unsigned char>(blob[i + 2]));
        blob_b64.push_back(digits[(v >> 18) & 63]);
        blob_b64.push_back(digits[(v >> 12) & 63]);
        blob_b64.push_back(digits[(v >> 6) & 63]);
        blob_b64.push_back(digits[v & 63]);
    }
    if (i < blob.size()) {
        std::uint32_t v = std::uint32_t(static_cast<unsigned char>(blob[i])) << 16;
        if (i + 1 < blob.size()) v |= std::uint32_t(static_cast<unsigned char>(blob[i + 1])) << 8;
        blob_b64.push_back(digits[(v >> 18) & 63]);
        blob_b64.push_back(digits[(v >> 12) & 63]);
        blob_b64.push_back(i + 1 < blob.size() ? digits[(v >> 6) & 63] : '=');
        blob_b64.push_back('=');
    }
    return true;
}

inline int auth_key(ssh_session s, const std::string& private_key, const std::string& passphrase, bool& unreadable) {
    unreadable = false;
    int methods = auth_methods(s);
    if (methods == -2) return OK;
    if (methods < 0) return FAILED;
    ssh_key key = nullptr;
    const char* pass = passphrase.empty() ? nullptr : passphrase.c_str();
    if (ssh_pki_import_privkey_base64(private_key.c_str(), pass, refuse_passphrase, nullptr, &key) != SSH_OK) {
        unreadable = true;
        return DENIED;
    }
    int rc = ssh_userauth_publickey(s, nullptr, key);
    ssh_key_free(key);
    return map_auth(rc);
}

inline int auth_agent(ssh_session s) {
    const char* sock = std::getenv("SSH_AUTH_SOCK");
    if (!sock || !*sock) return NO_AGENT;
    int methods = auth_methods(s);
    if (methods == -2) return OK;
    if (methods < 0) return FAILED;
    return map_auth(ssh_userauth_agent(s, nullptr));
}

// One read from a channel: stdout waits up to `timeout_ms`, stderr is drained
// without waiting. `done` is set once the remote side sent EOF and both streams
// are empty; the exit state is read then. Returns false on a transport error.
inline bool read_chunk(ssh_channel ch, int timeout_ms, std::string& out, std::string& err,
                       bool& done, std::int64_t& code, std::string& sig) {
    char buf[16384];
    int n = ssh_channel_read_timeout(ch, buf, sizeof buf, 0, timeout_ms);
    if (n == SSH_ERROR) return false;
    if (n > 0) out.assign(buf, static_cast<size_t>(n));
    int e = ssh_channel_read_nonblocking(ch, buf, sizeof buf, 1);
    if (e == SSH_ERROR) return false;
    if (e > 0) err.assign(buf, static_cast<size_t>(e));
    if (n <= 0 && e <= 0 && (ssh_channel_is_eof(ch) || ssh_channel_is_closed(ch))) {
        done = true;
#if LIBSSH_VERSION_INT >= SSH_VERSION_INT(0, 11, 0)
        uint32_t status = 0;
        char* signal = nullptr;
        int core = 0;
        int rc = ssh_channel_get_exit_state(ch, &status, &signal, &core);
        if (signal) {
            code = -1;
            sig = signal;
            ssh_string_free_char(signal);
        } else if (rc == SSH_OK) {
            code = static_cast<std::int64_t>(status);
        } else {
            code = -1;
        }
#else
        // libssh 0.10 (Ubuntu 24.04, Zorin OS 18) has no ssh_channel_get_exit_state:
        // the status only, -1 when the command ended without one (a signal, whose
        // name 0.10 does not report here).
        code = static_cast<std::int64_t>(ssh_channel_get_exit_status(ch));
#endif
    }
    return true;
}

// ---- Dialling ------------------------------------------------------------------
//
// libssh connects only to the first address a name resolves to, so a host whose
// first address is IPv6 (`localhost` -> ::1 on Debian) fails with "Connection
// refused" when the server listens on IPv4 only. dial_tcp tries every address in
// resolver order, as OpenSSH does, within one overall deadline (Principle 8), and
// returns a connected blocking socket for SSH_OPTIONS_FD, or -1 with `err` set.

// Tries `candidates` (numeric addresses) in order until one connects before the
// deadline. Returns the connected blocking socket, or -1 with `err` set.
inline int dial_candidates(const std::vector<std::string>& candidates, int port, long timeout_secs, std::string& err) {
    using clock = std::chrono::steady_clock;
    const auto deadline = clock::now() + std::chrono::seconds(timeout_secs);
    std::string service = std::to_string(port);
    err = "no address to connect to";
    for (const auto& addr : candidates) {
        addrinfo hints{};
        hints.ai_family = AF_UNSPEC;
        hints.ai_socktype = SOCK_STREAM;
        hints.ai_flags = AI_NUMERICHOST | AI_NUMERICSERV;
        addrinfo* ai = nullptr;
        if (::getaddrinfo(addr.c_str(), service.c_str(), &hints, &ai) != 0 || !ai) {
            err = "bad address " + addr;
            continue;
        }
        int fd = flint_sock::open(ai->ai_family, ai->ai_socktype, ai->ai_protocol);
        if (fd < 0) {
            err = flint_sock::error_text(flint_sock::last_error());
            ::freeaddrinfo(ai);
            continue;
        }
        flint_sock::set_nonblocking(fd, true);
        int rc = ::connect(fd, ai->ai_addr, static_cast<flint_sock::socklen>(ai->ai_addrlen));
        int why = rc == 0 ? 0 : flint_sock::last_error();
        ::freeaddrinfo(ai);
        if (rc != 0 && flint_sock::in_progress(why)) {
            auto left = std::chrono::duration_cast<std::chrono::milliseconds>(deadline - clock::now()).count();
            int pr = left > 0 ? flint_sock::poll_one(fd, POLLOUT, static_cast<int>(left)) : 0;
            if (pr > 0) {
                int so = 0;
                flint_sock::socklen len = sizeof so;
                ::getsockopt(fd, SOL_SOCKET, SO_ERROR, reinterpret_cast<char*>(&so), &len);
                rc = so == 0 ? 0 : -1;
                why = so;
            } else {
                rc = -1;
                why = pr == 0 ? flint_sock::kTimedOut : flint_sock::last_error();
            }
        }
        if (rc == 0) {
            flint_sock::set_nonblocking(fd, false);
            return fd;
        }
        err = addr + ": " + flint_sock::error_text(why);
        flint_sock::close(fd);
        if (clock::now() >= deadline) {
            err = "timed out";
            break;
        }
    }
    return -1;
}

// Resolves `host` and dials its addresses in resolver order.
inline int dial_tcp(const std::string& host, int port, long timeout_secs, std::string& err) {
    addrinfo hints{};
    hints.ai_family = AF_UNSPEC;
    hints.ai_socktype = SOCK_STREAM;
    addrinfo* list = nullptr;
    flint_sock::init();
    int gai = ::getaddrinfo(host.c_str(), nullptr, &hints, &list);
    if (gai != 0) {
        err = std::string("cannot resolve ") + host + ": " + gai_strerror(gai);
        return -1;
    }
    std::vector<std::string> candidates;
    for (addrinfo* ai = list; ai; ai = ai->ai_next) {
        char buf[NI_MAXHOST];
        if (::getnameinfo(ai->ai_addr, static_cast<flint_sock::socklen>(ai->ai_addrlen), buf, sizeof buf, nullptr, 0, NI_NUMERICHOST) == 0) {
            candidates.emplace_back(buf);
        }
    }
    ::freeaddrinfo(list);
    return dial_candidates(candidates, port, timeout_secs, err);
}

// ---- Keepalive -----------------------------------------------------------------

inline int send_keepalive(ssh_session s) {
    return ssh_send_keepalive(s) == SSH_OK ? 0 : -1;
}

// ---- Jump-host tunnel ---------------------------------------------------------
//
// A direct-tcpip channel on the outer session, bridged to one end of a socketpair
// by a thread. The other end becomes the next session's socket (SSH_OPTIONS_FD),
// so that session runs its own handshake end to end through the jump host.

struct Tunnel {
    ssh_session outer = nullptr;
    ssh_channel channel = nullptr;
    std::shared_ptr<std::mutex> outer_lock;
    int local_fd = -1;
    // The next session's socket. libssh does not close a socket given through
    // SSH_OPTIONS_FD, so the tunnel does, after that session is freed.
    int inner_fd = -1;
    std::atomic<bool> stop{false};
    std::thread worker;
};

inline bool write_all(int fd, const char* data, size_t len) {
    while (len > 0) {
        int w = flint_sock::send_some(fd, data, len);
        if (w < 0 && flint_sock::interrupted(flint_sock::last_error())) continue;
        if (w <= 0) return false;
        data += w;
        len -= static_cast<size_t>(w);
    }
    return true;
}

// Moves bytes both ways until either end closes. It wakes when the next session
// writes (`local_fd`) or when the outer session's socket has data, and then drains
// everything the channel holds: waiting out the poll between two reads made a
// download through a jump host crawl at one small read per 5 ms (milestone 18).
inline void pump(Tunnel* t) {
    char buf[32768];
    int outer_fd = -1;
    {
        std::lock_guard<std::mutex> g(*t->outer_lock);
        outer_fd = ssh_get_fd(t->outer);
    }
    while (!t->stop.load()) {
        short revents = 0;
        int pr = flint_sock::poll_two(t->local_fd, outer_fd, POLLIN, 5, &revents);
        if (pr < 0 && !flint_sock::interrupted(flint_sock::last_error())) break;
        if (pr > 0 && (revents & (POLLIN | POLLHUP | POLLERR))) {
            int n = flint_sock::recv_some(t->local_fd, buf, sizeof buf);
            if (n <= 0) break;
            std::lock_guard<std::mutex> g(*t->outer_lock);
            size_t off = 0;
            bool ok = true;
            while (off < static_cast<size_t>(n)) {
                int w = ssh_channel_write(t->channel, buf + off, static_cast<uint32_t>(static_cast<size_t>(n) - off));
                if (w <= 0) { ok = false; break; }
                off += static_cast<size_t>(w);
            }
            if (!ok) break;
        }
        bool done = false;
        for (;;) {
            int n = 0;
            bool eof = false;
            {
                std::lock_guard<std::mutex> g(*t->outer_lock);
                n = ssh_channel_read_nonblocking(t->channel, buf, sizeof buf, 0);
                eof = n == 0 && (ssh_channel_is_eof(t->channel) || ssh_channel_is_closed(t->channel));
            }
            if (n < 0 || eof) { done = true; break; }
            if (n == 0) break;
            if (!write_all(t->local_fd, buf, static_cast<size_t>(n))) { done = true; break; }
        }
        if (done) break;
    }
    flint_sock::shutdown_both(t->local_fd);
}

// Opens the tunnel to host:port through `outer`. On success `inner_fd` is the
// socket for the next session; close_tunnel closes it.
inline std::shared_ptr<Tunnel> open_tunnel(ssh_session outer, std::shared_ptr<std::mutex> lock,
                                           const std::string& host, int port, int& inner_fd, std::string& err) {
    auto t = std::make_shared<Tunnel>();
    t->outer = outer;
    t->outer_lock = lock;
    {
        std::lock_guard<std::mutex> g(*lock);
        t->channel = ssh_channel_new(outer);
        if (!t->channel) { err = "out of memory"; return nullptr; }
        if (ssh_channel_open_forward(t->channel, host.c_str(), port, "127.0.0.1", 0) != SSH_OK) {
            err = ssh_get_error(outer);
            ssh_channel_free(t->channel);
            t->channel = nullptr;
            return nullptr;
        }
    }
    int fds[2];
    if (flint_sock::pair(fds) != 0) {
        err = flint_sock::error_text(flint_sock::last_error());
        std::lock_guard<std::mutex> g(*lock);
        ssh_channel_close(t->channel);
        ssh_channel_free(t->channel);
        t->channel = nullptr;
        return nullptr;
    }
    t->local_fd = fds[0];
    t->inner_fd = fds[1];
    inner_fd = fds[1];
    t->worker = std::thread(pump, t.get());
    return t;
}

inline void close_tunnel(const std::shared_ptr<Tunnel>& t) {
    if (!t) return;
    t->stop.store(true);
    if (t->worker.joinable()) t->worker.join();
    if (t->local_fd >= 0) { flint_sock::close(t->local_fd); t->local_fd = -1; }
    if (t->inner_fd >= 0) { flint_sock::close(t->inner_fd); t->inner_fd = -1; }
    std::lock_guard<std::mutex> g(*t->outer_lock);
    if (t->channel) {
        ssh_channel_close(t->channel);
        ssh_channel_free(t->channel);
        t->channel = nullptr;
    }
}

// The tunnels of one link, innermost last.
struct Tunnels {
    std::vector<std::shared_ptr<Tunnel>> list;
};

}  // namespace flint_ssh

// CFIRE-UPSTREAM: CF-005, CF-026
// libssh.cf's calls (milestone 113: the inline `cpp { }` blocks cfire v0.15 removed, moved
// here line for line). Each takes the connection's mutex, as the blocks did: libssh
// serves one thread at a time per session.
namespace flint_ssh_ops {

using Lock = std::shared_ptr<std::mutex>;

// CFIRE-UPSTREAM: CF-252 (not `last_error`: libssh.cf's method of that name calls it)
inline std::string session_error(const Lock& lock, flint_ssh::SshSession session) {
    std::lock_guard<std::mutex> guard(*lock);
    return session ? ssh_get_error(session) : "out of memory";
}

// What a call writes into a string, as one value: a `mut str` cannot bind to a
// `std::string&` (CF-255).
struct Dialled {
    int fd = -1;
    std::string err;
};

inline Dialled tcp_dialled(std::string_view host, int port, std::int64_t timeout_secs) {
    Dialled r;
    r.fd = flint_ssh::dial_tcp(std::string(host), port, static_cast<long>(timeout_secs), r.err);
    return r;
}

// `addresses`: any range of strings (a .cf `[]str`); the socket closed again.
template <class Addresses>
inline Dialled first_dialled(const Addresses& addresses, int port, std::int64_t timeout_secs) {
    Dialled r;
    std::vector<std::string> list;
    for (const auto& a : addresses) list.emplace_back(a);
    r.fd = flint_ssh::dial_candidates(list, port, static_cast<long>(timeout_secs), r.err);
    flint_sock::close(r.fd);
    return r;
}

struct Session {
    flint_ssh::SshSession session = nullptr;
    int rc = 0;
};

// A new session over `use_fd`, connected (the handshake done): see ssh_dial_over.
inline Session connected(std::string_view host, int port, std::string_view user, std::int64_t timeout_secs,
                         std::string_view host_key_algos, int use_fd) {
    Session r;
    ssh_session s = ssh_new();
    r.session = s;
    if (!s) {
        r.rc = -1;
    } else {
        unsigned int p = static_cast<unsigned int>(port);
        long t = static_cast<long>(timeout_secs);
        int no_config = 0;
        ssh_options_set(s, SSH_OPTIONS_HOST, flint_ssh::CText(host).c_str());
        ssh_options_set(s, SSH_OPTIONS_PORT, &p);
        ssh_options_set(s, SSH_OPTIONS_USER, flint_ssh::CText(user).c_str());
        ssh_options_set(s, SSH_OPTIONS_TIMEOUT, &t);
        // Flint resolves hosts from its vault, never from ~/.ssh/config.
        ssh_options_set(s, SSH_OPTIONS_PROCESS_CONFIG, &no_config);
        // Nor from OpenSSH's known_hosts: the vault holds the trusted keys. libssh
        // reorders the host key algorithms by what those files list for the host,
        // which overrides `host_key_algos` and negotiates a key type the vault
        // does not hold (a false "host key changed").
#if defined(_WIN32)
        const char* no_file = "NUL";  // windows-port
#else
        const char* no_file = "/dev/null";
#endif
        ssh_options_set(s, SSH_OPTIONS_KNOWNHOSTS, no_file);
        ssh_options_set(s, SSH_OPTIONS_GLOBAL_KNOWNHOSTS, no_file);
        if (!host_key_algos.empty()) {
            std::string algos(host_key_algos);
#if LIBSSH_VERSION_INT < SSH_VERSION_INT(0, 11, 0)
            // libssh 0.10 (Ubuntu 24.04, Zorin OS 18) has no "^" prepend form and
            // would keep its defaults, negotiating ed25519 for a host the vault
            // trusts by another key type: a false "host key changed". Spell the
            // whole list instead, the preferred types first, then 0.10's defaults.
            if (algos[0] == '^') {
                std::string preferred = algos.substr(1);
                std::string list = preferred;
                const char* defaults[] = {"ssh-ed25519", "ecdsa-sha2-nistp521", "ecdsa-sha2-nistp384",
                                          "ecdsa-sha2-nistp256", "rsa-sha2-512", "rsa-sha2-256"};
                for (const char* d : defaults) {
                    if (("," + preferred + ",").find(std::string(",") + d + ",") == std::string::npos) {
                        list += std::string(",") + d;
                    }
                }
                algos = list;
            }
#endif
            ssh_options_set(s, SSH_OPTIONS_HOSTKEYS, algos.c_str());
        }
        socket_t given = use_fd;
        ssh_options_set(s, SSH_OPTIONS_FD, &given);
        r.rc = ssh_connect(s);
    }
    return r;
}

inline Lock new_lock() { return std::make_shared<std::mutex>(); }

struct Fingerprint {
    int rc = 0;
    std::string fp;
};

inline Fingerprint host_key_fp(const Lock& lock, flint_ssh::SshSession session) {
    Fingerprint r;
    std::lock_guard<std::mutex> guard(*lock);
    ssh_key key = nullptr;
    r.rc = ssh_get_server_publickey(session, &key);
    if (r.rc == SSH_OK) {
        unsigned char* hash = nullptr;
        size_t hlen = 0;
        r.rc = ssh_get_publickey_hash(key, SSH_PUBLICKEY_HASH_SHA256, &hash, &hlen);
        if (r.rc == SSH_OK) {
            char* txt = ssh_get_fingerprint_hash(SSH_PUBLICKEY_HASH_SHA256, hash, hlen);
            if (txt) { r.fp = txt; ssh_string_free_char(txt); }
            ssh_clean_pubkey_hash(&hash);
        }
        ssh_key_free(key);
    }
    return r;
}

// -2: the key could not be read; otherwise ssh_userauth_publickey's answer.
inline int key_auth(const Lock& lock, flint_ssh::SshSession session, std::string_view private_key,
                    std::string_view passphrase) {
    int rc = 0;
    std::lock_guard<std::mutex> guard(*lock);
    ssh_key key = nullptr;
    flint_ssh::CText key_text(private_key);
    flint_ssh::CText pass_text(passphrase);
    const char* pass = pass_text.empty() ? nullptr : pass_text.c_str();
    rc = ssh_pki_import_privkey_base64(key_text.c_str(), pass, flint_ssh::refuse_passphrase, nullptr, &key);
    if (rc == SSH_OK) {
        rc = ssh_userauth_publickey(session, nullptr, key);
        ssh_key_free(key);
    } else {
        rc = -2;
    }
    return rc;
}

struct Channel {
    flint_ssh::SshChannel channel = nullptr;
    int rc = 0;
};

inline Channel pty_shell(const Lock& lock, flint_ssh::SshSession session, std::string_view term, int cols, int rows,
                         std::string_view command) {
    Channel r;
    std::lock_guard<std::mutex> guard(*lock);
    ssh_channel ch = ssh_channel_new(session);
    r.channel = ch;
    r.rc = ch ? ssh_channel_open_session(ch) : -1;
    if (r.rc == SSH_OK) r.rc = ssh_channel_request_pty_size(ch, flint_ssh::CText(term).c_str(), cols, rows);
    if (r.rc == SSH_OK) r.rc = command.empty() ? ssh_channel_request_shell(ch) : ssh_channel_request_exec(ch, flint_ssh::CText(command).c_str());
    if (r.rc != SSH_OK && ch) { ssh_channel_free(ch); r.channel = nullptr; }
    return r;
}

inline int channel_write(const Lock& lock, flint_ssh::SshChannel channel, std::string_view data) {
    std::lock_guard<std::mutex> guard(*lock);
    auto ch = channel;
    return ch ? ssh_channel_write(ch, data.data(), static_cast<uint32_t>(data.size())) : -1;
}

struct Read {
    int n = 0;
    bool eof = false;
    std::string chunk;
};

inline Read channel_read(const Lock& lock, flint_ssh::SshChannel channel, int timeout_ms) {
    Read r;
    std::lock_guard<std::mutex> guard(*lock);
    auto ch = channel;
    if (!ch) {
        r.n = -1;
    } else {
        char buf[16384];
        r.n = ssh_channel_read_timeout(ch, buf, sizeof buf, 0, timeout_ms);
        if (r.n == SSH_AGAIN) r.n = 0;  // timed out with nothing to read
        if (r.n > 0) r.chunk.assign(buf, static_cast<size_t>(r.n));
        r.eof = (r.n == 0 && ssh_channel_is_eof(ch));
    }
    return r;
}

inline int pty_resize(const Lock& lock, flint_ssh::SshChannel channel, int cols, int rows) {
    std::lock_guard<std::mutex> guard(*lock);
    auto ch = channel;
    return ch ? ssh_channel_change_pty_size(ch, cols, rows) : -1;
}

// The channel closed and freed; what the caller's field holds after (nullptr).
inline flint_ssh::SshChannel channel_closed(const Lock& lock, flint_ssh::SshChannel channel) {
    std::lock_guard<std::mutex> guard(*lock);
    if (channel) {
        ssh_channel_close(channel);
        ssh_channel_free(channel);
    }
    return nullptr;
}

// The session ended and the dialled socket closed; the caller's fields then hold
// nullptr and -1.
inline flint_ssh::SshSession session_closed(const Lock& lock, flint_ssh::SshSession session, int sock) {
    std::lock_guard<std::mutex> guard(*lock);
    if (session) {
        ssh_disconnect(session);
        ssh_free(session);
    }
    if (sock >= 0) {
        flint_sock::close(sock);
    }
    return nullptr;
}

inline std::string version_text() { return ssh_version(0); }

// The value a channel field holds once its channel is gone (a `.cf` `none` lowers to
// std::nullopt, CF-102).
inline flint_ssh::SshChannel no_channel() { return nullptr; }

// stats.cf's close: the channel ended and freed under the hop's mutex.
inline void exec_channel_ended(const Lock& lock, flint_ssh::SshChannel channel) {
    std::lock_guard<std::mutex> guard(*lock);
    if (channel) {
        ssh_channel_send_eof(channel);
        ssh_channel_close(channel);
        ssh_channel_free(channel);
    }
}

}  // namespace flint_ssh_ops

// CFIRE-UPSTREAM: CF-005, CF-026, CF-043
// link.cf's calls (milestone 113, moved line for line), each under the hop's mutex.
namespace flint_ssh_ops {

using TunnelList = std::shared_ptr<flint_ssh::Tunnels>;

inline TunnelList new_tunnels() { return std::make_shared<flint_ssh::Tunnels>(); }

// A tunnel to host:port over `outer`, kept in `tunnels`; `fd` its inner socket, or -1
// with `err`.
inline Dialled tunnel_opened(const TunnelList& tunnels, flint_ssh::SshSession outer, const Lock& lock,
                             std::string_view hostname, std::int64_t port) {
    Dialled r;
    int inner = -1;
    std::string err;
    auto t = flint_ssh::open_tunnel(outer, lock, std::string(hostname), static_cast<int>(port), inner, err);
    if (t) {
        tunnels->list.push_back(t);
        r.fd = inner;
    } else {
        r.err = err;
    }
    return r;
}

struct KeyType {
    int rc = 0;
    std::string key_type;
};

inline KeyType server_key_type(const Lock& lock, flint_ssh::SshSession session) {
    KeyType r;
    std::lock_guard<std::mutex> guard(*lock);
    ssh_key key = nullptr;
    r.rc = ssh_get_server_publickey(session, &key);
    if (r.rc == SSH_OK) {
        const char* t = ssh_key_type_to_char(ssh_key_type(key));
        if (t) r.key_type = t;
        ssh_key_free(key);
    }
    return r;
}

struct Auth {
    int rc = 0;
    bool unreadable = false;
};

inline Auth key_auth_on(const Lock& lock, flint_ssh::SshSession session, std::string_view private_key,
                        std::string_view passphrase) {
    Auth r;
    std::lock_guard<std::mutex> guard(*lock);
    r.rc = flint_ssh::auth_key(session, std::string(private_key), std::string(passphrase), r.unreadable);
    return r;
}

inline int password_auth_on(const Lock& lock, flint_ssh::SshSession session, std::string_view password) {
    std::lock_guard<std::mutex> guard(*lock);
    return flint_ssh::auth_password(session, std::string(password));
}

inline int agent_auth_on(const Lock& lock, flint_ssh::SshSession session) {
    std::lock_guard<std::mutex> guard(*lock);
    return flint_ssh::auth_agent(session);
}

inline Channel exec_channel(const Lock& lock, flint_ssh::SshSession session, std::string_view command, bool close_stdin) {
    Channel r;
    std::lock_guard<std::mutex> guard(*lock);
    ssh_channel ch = ssh_channel_new(session);
    r.channel = ch;
    r.rc = ch ? ssh_channel_open_session(ch) : -1;
    if (r.rc == SSH_OK) r.rc = ssh_channel_request_exec(ch, flint_ssh::CText(command).c_str());
    if (r.rc == SSH_OK && close_stdin) r.rc = ssh_channel_send_eof(ch);
    if (r.rc != SSH_OK && ch) { ssh_channel_free(ch); r.channel = nullptr; }
    return r;
}

inline int channel_eof(const Lock& lock, flint_ssh::SshChannel channel) {
    std::lock_guard<std::mutex> guard(*lock);
    return channel ? ssh_channel_send_eof(channel) : -1;
}

struct Chunk {
    bool ok = true;
    std::string out_text;
    std::string err_text;
    bool done = false;
    std::int64_t exit_code = 0;
    std::string signal;
};

inline Chunk chunk_read(const Lock& lock, flint_ssh::SshChannel channel, int timeout_ms) {
    Chunk r;
    std::lock_guard<std::mutex> guard(*lock);
    if (!channel) {
        r.ok = false;
    } else {
        r.ok = flint_ssh::read_chunk(channel, timeout_ms, r.out_text, r.err_text, r.done, r.exit_code, r.signal);
    }
    return r;
}

inline int keepalive_sent(const Lock& lock, flint_ssh::SshSession session) {
    std::lock_guard<std::mutex> guard(*lock);
    return session ? flint_ssh::send_keepalive(session) : -1;
}

inline void tunnel_closed(const TunnelList& tunnels, std::int64_t idx) {
    if (idx >= 0 && static_cast<size_t>(idx) < tunnels->list.size()) flint_ssh::close_tunnel(tunnels->list[static_cast<size_t>(idx)]);
}

inline void tunnels_cleared(const TunnelList& tunnels) { tunnels->list.clear(); }

}  // namespace flint_ssh_ops

// CFIRE-UPSTREAM: CF-005
// keys.cf's inspection of a private key (milestone 113, moved line for line): its type,
// public half and fingerprint; the key's text copies are wiped.
namespace flint_ssh_ops {

struct KeyInfo {
    int rc = 0;
    std::string key_type;
    std::string public_key;
    std::string fingerprint;
    bool encrypted = false;
};

inline KeyInfo key_inspected(std::string_view private_key, std::string_view passphrase) {
    KeyInfo r;
    int rc = 0;
    ssh_key key = nullptr;
    ssh_key pub = nullptr;
    flint_ssh::CText key_text(private_key);
    flint_ssh::CText pass_text(passphrase);
    const char* pass = pass_text.empty() ? nullptr : pass_text.c_str();
    rc = ssh_pki_import_privkey_base64(key_text.c_str(), pass, flint_ssh::refuse_passphrase, nullptr, &key);
    if (rc == SSH_OK && !ssh_key_is_private(key)) rc = -3;
    if (rc == SSH_OK) {
        const char* t = ssh_key_type_to_char(ssh_key_type(key));
        if (t) r.key_type = t;
        rc = ssh_pki_export_privkey_to_pubkey(key, &pub);
    } else if (rc != -3 && pass_text.empty()) {
        std::string cipher, type_name, blob_b64;
        std::string text(key_text.c_str());
        if (flint_ssh::openssh_public_half(text, cipher, type_name, blob_b64) && cipher != "none") {
            rc = ssh_pki_import_pubkey_base64(blob_b64.c_str(), ssh_key_type_from_name(type_name.c_str()), &pub);
            if (rc == SSH_OK) {
                const char* t = ssh_key_type_to_char(ssh_key_type(pub));
                if (t) r.key_type = t;
                r.encrypted = true;
            }
        }
        for (auto& ch : text) ch = 0;
    }
    if (rc == SSH_OK) {
        char* b64 = nullptr;
        rc = ssh_pki_export_pubkey_base64(pub, &b64);
        if (rc == SSH_OK && b64) {
            r.public_key = r.key_type + " " + b64;
            ssh_string_free_char(b64);
        }
    }
    if (rc == SSH_OK) {
        unsigned char* hash = nullptr;
        size_t hlen = 0;
        rc = ssh_get_publickey_hash(pub, SSH_PUBLICKEY_HASH_SHA256, &hash, &hlen);
        if (rc == SSH_OK) {
            char* txt = ssh_get_fingerprint_hash(SSH_PUBLICKEY_HASH_SHA256, hash, hlen);
            if (txt) { r.fingerprint = txt; ssh_string_free_char(txt); }
            ssh_clean_pubkey_hash(&hash);
        }
    }
    if (pub) ssh_key_free(pub);
    if (key) ssh_key_free(key);
    r.rc = rc;
    return r;
}

// Tests: the known_hosts files a session was given.
struct KnownHosts {
    std::string user_file;
    std::string global_file;
};

inline KnownHosts known_hosts_of(flint_ssh::SshSession session) {
    KnownHosts r;
    char* v = nullptr;
    if (ssh_options_get(session, SSH_OPTIONS_KNOWNHOSTS, &v) == SSH_OK && v) { r.user_file = v; ssh_string_free_char(v); }
    v = nullptr;
    if (ssh_options_get(session, SSH_OPTIONS_GLOBAL_KNOWNHOSTS, &v) == SSH_OK && v) { r.global_file = v; ssh_string_free_char(v); }
    return r;
}

}  // namespace flint_ssh_ops
