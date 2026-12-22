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

#include <memory>

// CFIRE-UPSTREAM: CF-026
// system_socket.cf's new socket (milestone 113: its inline `cpp { }` block, moved here).
namespace flint_relay_ops {
inline std::shared_ptr<flint_relay_ws::Socket> new_socket() { return std::make_shared<flint_relay_ws::Socket>(); }
}  // namespace flint_relay_ops
