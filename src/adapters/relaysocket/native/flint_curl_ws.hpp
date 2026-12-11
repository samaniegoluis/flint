// CFIRE-UPSTREAM: CF-213
//
// The relay's WebSocket on Linux and Windows (Flint mobile, mobile milestone 15, DM-045):
// libcurl's WebSocket API (curl_ws_send / curl_ws_recv, 7.86+, stable since 8.11), so
// the token goes in `Authorization` at the upgrade, a refused upgrade gives back its
// HTTP status, every wait has a deadline, and TLS is the system's (OpenSSL on Linux,
// Schannel on Windows: the same libcurl as the remote vault's shim, CF-146). cfire's
// own client can do none of the first three (CF-213).
//
// The same calls and codes as flint_apple_ws.hpp: open's 0 open, 1 refused (`status`),
// 2 unreachable, 3 timed out, 4 TLS, 5 anything else; recv's 0 a text frame, 1 nothing
// within the wait, 2 the socket ended (`close_code`, 0 when no close frame came).
// One thread at a time per socket: the desktop's relay loop is its only caller.
//
// The token is copied into the request's header only, never into a message or a log.
#pragma once
#include <curl/curl.h>
#include <chrono>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>
#if defined(_WIN32)
#include <winsock2.h>
#else
#include <sys/select.h>
#endif

namespace flint_curl_ws {

struct Socket {
    CURL* curl = nullptr;
    curl_slist* headers = nullptr;
    std::string partial;

    void drop() {
        if (curl) curl_easy_cleanup(curl);
        if (headers) curl_slist_free_all(headers);
        curl = nullptr;
        headers = nullptr;
        partial.clear();
    }
    ~Socket() { drop(); }
};

inline void global_init() {
    static std::once_flag once;
    std::call_once(once, [] { curl_global_init(CURL_GLOBAL_DEFAULT); });
}

inline std::int64_t now_ms() {
    return std::chrono::duration_cast<std::chrono::milliseconds>(
               std::chrono::steady_clock::now().time_since_epoch()).count();
}

// Waits up to `ms` for the socket to be readable (or writable); true when it is.
inline bool wait_socket(CURL* curl, bool for_write, std::int64_t ms) {
    curl_socket_t fd = CURL_SOCKET_BAD;
    if (curl_easy_getinfo(curl, CURLINFO_ACTIVESOCKET, &fd) != CURLE_OK || fd == CURL_SOCKET_BAD) return false;
    fd_set set;
    FD_ZERO(&set);
    FD_SET(fd, &set);
    timeval tv;
    tv.tv_sec = static_cast<long>(ms / 1000);
    tv.tv_usec = static_cast<long>((ms % 1000) * 1000);
    int n = for_write ? select(static_cast<int>(fd) + 1, nullptr, &set, nullptr, &tv)
                      : select(static_cast<int>(fd) + 1, &set, nullptr, nullptr, &tv);
    return n > 0;
}

inline int classify(CURLcode rc) {
    switch (rc) {
        case CURLE_COULDNT_RESOLVE_HOST:
        case CURLE_COULDNT_RESOLVE_PROXY:
        case CURLE_COULDNT_CONNECT:
        case CURLE_SEND_ERROR:
        case CURLE_RECV_ERROR:
        case CURLE_GOT_NOTHING:
            return 2;
        case CURLE_OPERATION_TIMEDOUT:
            return 3;
        case CURLE_SSL_CONNECT_ERROR:
        case CURLE_PEER_FAILED_VERIFICATION:
        case CURLE_SSL_CERTPROBLEM:
        case CURLE_SSL_CIPHER:
        case CURLE_SSL_CACERT_BADFILE:
            return 4;
        default:
            return 5;
    }
}

inline int open(std::shared_ptr<Socket> sock, const std::string& url, const std::string& token,
                std::int64_t timeout_ms, std::int64_t& status, std::string& detail) {
    global_init();
    status = 0;
    detail.clear();
    sock->drop();
    sock->curl = curl_easy_init();
    if (!sock->curl) { detail = "curl_easy_init failed"; return 5; }
    std::string auth = "Authorization: Bearer " + token;
    sock->headers = curl_slist_append(nullptr, auth.c_str());
    auth.assign(auth.size(), '\0');
    curl_easy_setopt(sock->curl, CURLOPT_URL, url.c_str());
    curl_easy_setopt(sock->curl, CURLOPT_HTTPHEADER, sock->headers);
    curl_easy_setopt(sock->curl, CURLOPT_CONNECT_ONLY, 2L);
    curl_easy_setopt(sock->curl, CURLOPT_CONNECTTIMEOUT_MS, static_cast<long>(timeout_ms));
    curl_easy_setopt(sock->curl, CURLOPT_TIMEOUT_MS, static_cast<long>(timeout_ms));
    curl_easy_setopt(sock->curl, CURLOPT_NOSIGNAL, 1L);
    curl_easy_setopt(sock->curl, CURLOPT_FOLLOWLOCATION, 0L);
#if defined(_WIN32)
    // Schannel with the Windows certificate store, as the remote vault's shim.
    curl_easy_setopt(sock->curl, CURLOPT_SSL_OPTIONS, static_cast<long>(CURLSSLOPT_NATIVE_CA));
#endif
    CURLcode rc = curl_easy_perform(sock->curl);
    long code = 0;
    curl_easy_getinfo(sock->curl, CURLINFO_RESPONSE_CODE, &code);
    if (rc == CURLE_OK && code == 101) {
        // The upgrade's deadline must not cut the socket's life short.
        curl_easy_setopt(sock->curl, CURLOPT_TIMEOUT_MS, 0L);
        status = 101;
        return 0;
    }
    status = code;
    detail = std::string("curl ") + curl_easy_strerror(rc);
    sock->drop();
    if (code > 0 && code != 101) { detail = "HTTP " + std::to_string(code); return 1; }
    return classify(rc);
}

inline int send(std::shared_ptr<Socket> sock, const std::string& text) {
    if (!sock->curl) return 1;
    std::size_t off = 0;
    std::int64_t deadline = now_ms() + 10000;
    while (off < text.size() || text.empty()) {
        std::size_t sent = 0;
        CURLcode rc = curl_ws_send(sock->curl, text.data() + off, text.size() - off, &sent, 0, CURLWS_TEXT);
        if (rc == CURLE_AGAIN) {
            std::int64_t left = deadline - now_ms();
            if (left <= 0) return 1;
            wait_socket(sock->curl, true, left < 100 ? left : 100);
            continue;
        }
        if (rc != CURLE_OK) return 1;
        off += sent;
        if (text.empty()) break;
    }
    return 0;
}

inline int recv(std::shared_ptr<Socket> sock, std::int64_t timeout_ms, std::string& out, std::int64_t& close_code) {
    out.clear();
    close_code = 0;
    if (!sock->curl) return 2;
    std::int64_t deadline = now_ms() + timeout_ms;
    char buf[16384];
    for (;;) {
        std::size_t n = 0;
        const curl_ws_frame* meta = nullptr;
        CURLcode rc = curl_ws_recv(sock->curl, buf, sizeof buf, &n, &meta);
        if (rc == CURLE_AGAIN) {
            std::int64_t left = deadline - now_ms();
            if (left <= 0) return 1;
            // Short slices: TLS may hold a frame the socket no longer shows.
            wait_socket(sock->curl, false, left < 50 ? left : 50);
            continue;
        }
        if (rc != CURLE_OK || meta == nullptr) {
            sock->drop();
            return 2;
        }
        if (meta->flags & CURLWS_CLOSE) {
            if (n >= 2) close_code = (static_cast<unsigned char>(buf[0]) << 8) | static_cast<unsigned char>(buf[1]);
            sock->drop();
            return 2;
        }
        if (meta->flags & (CURLWS_PING | CURLWS_PONG)) continue;  // libcurl answers pings itself
        sock->partial.append(buf, n);
        if (meta->bytesleft > 0 || (meta->flags & CURLWS_CONT)) continue;
        out.swap(sock->partial);
        sock->partial.clear();
        return 0;
    }
}

// Whether this libcurl speaks WebSocket (milestone 108, ROADMAP §7): its `Protocols`
// list `ws` and `wss`. Ubuntu 24.04's 8.5.0 has the API in its headers and leaves the
// protocols out, so an open fails at run time; Settings → Phone says so instead.
inline bool supported() {
    global_init();
    const curl_version_info_data* info = curl_version_info(CURLVERSION_NOW);
    if (!info || !info->protocols) return false;
    bool ws = false, wss = false;
    for (const char* const* p = info->protocols; *p; ++p) {
        std::string name(*p);
        if (name == "ws") ws = true;
        if (name == "wss") wss = true;
    }
    return ws && wss;
}

inline void shut(std::shared_ptr<Socket> sock, std::int64_t code) {
    if (sock->curl) {
        unsigned char payload[2] = {static_cast<unsigned char>((code >> 8) & 0xff), static_cast<unsigned char>(code & 0xff)};
        std::size_t sent = 0;
        curl_ws_send(sock->curl, payload, 2, &sent, 0, CURLWS_CLOSE);
    }
    sock->drop();
}

}  // namespace flint_curl_ws
