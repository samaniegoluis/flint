// CFIRE-UPSTREAM: CFI-008, CF-213
//
// The relay's WebSocket on each system (Flint mobile, mobile milestones 14 and 15): one
// namespace, `flint_relay_ws`, with the same four calls everywhere
// (open, send, recv, shut; codes in flint_apple_ws.hpp's header comment):
//   - Objective-C++ (the app on iOS, the desktop's GUI on macOS): URLSessionWebSocketTask,
//     flint_apple_ws.hpp.
//   - Linux and Windows (the desktop's GUI): libcurl's WebSocket, flint_curl_ws.hpp
//     (DM-045). The GUI links libcurl already (flint-remote, CF-146).
//   - Anything else (macOS built as plain C++): flint_apple_ws.hpp's stub, "unavailable".
#pragma once

#if !defined(__OBJC__) && (defined(__linux__) || defined(_WIN32))
#include "flint_curl_ws.hpp"
namespace flint_relay_ws = flint_curl_ws;
#else
#include "flint_apple_ws.hpp"
namespace flint_relay_ws = flint_apple_ws;
#endif

#include <cstdint>
#include <memory>
#include <string>
#include <string_view>

// CFIRE-UPSTREAM: CF-026
// system_socket.cf's new socket (milestone 113: its inline `cpp { }` block, moved here).
namespace flint_relay_ops {
inline std::shared_ptr<flint_relay_ws::Socket> new_socket() { return std::make_shared<flint_relay_ws::Socket>(); }

// CFIRE-UPSTREAM: CF-252, CF-255 (`send`/`recv` bind to .cf methods of those names, and
// a `mut str` cannot take recv's text)
inline int text_sent(const std::shared_ptr<flint_relay_ws::Socket>& sock, std::string_view text) {
    return flint_relay_ws::send(sock, std::string(text));
}

struct Opened {
    int rc = 0;
    std::int64_t status = 0;
    std::string detail;
};

inline Opened socket_opened(const std::shared_ptr<flint_relay_ws::Socket>& sock, std::string_view url, std::string_view token,
                            std::int64_t timeout_ms) {
    Opened r;
    r.rc = flint_relay_ws::open(sock, std::string(url), std::string(token), timeout_ms, r.status, r.detail);
    return r;
}

struct Received {
    int rc = 0;
    std::string text;
    std::int64_t code = 0;
};

inline Received text_received(const std::shared_ptr<flint_relay_ws::Socket>& sock, std::int64_t timeout_ms) {
    Received r;
    r.rc = flint_relay_ws::recv(sock, timeout_ms, r.text, r.code);
    return r;
}
}  // namespace flint_relay_ops
