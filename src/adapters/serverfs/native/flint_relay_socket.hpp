// CFIRE-UPSTREAM: CF-233
//
// The relay's socket (mobile milestone 13): waits for the next frame of a server-side
// `websocket.Conn` with a deadline, answers a ping and takes a pong itself. cfire's
// `Conn` cannot do it: `recv_text` past a `set_timeout_ms` closes the socket, the
// `Conn` moves but is never shared (no other thread may send on it), and `recv_frame`
// swallows a pong, so a session thread can neither deliver what the other end sent
// while it waits nor tell whether its own end still answers (CF-233).
//
// Only control frames (ping, pong; at most 125 bytes by RFC 6455 §5.5) are read here,
// whole; every data or close frame is left in the socket for cfire's `recv_text`. Plain
// sockets only (the server sits behind the proxy's TLS): a TLS `Conn` gets `1` at once.
// A frame the client sent before the 101 sits in cfire's read-ahead, which `poll`
// cannot see; RFC 6455 §4.1 forbids it, and the relay's clients wait for the 101.
#pragma once
#include <cerrno>
#include <cstddef>
#include <cstdint>
#include <string_view>
#include <chrono>
#if defined(_WIN32)
#include <winsock2.h>
#else
#include <poll.h>
#include <sys/socket.h>
#endif

namespace flint_relay_socket {

// What `wait_frame` found: nothing within the deadline, a data or close frame next (for
// `recv_text`), a pong taken, a ping answered, or the socket gone.
inline constexpr int IDLE = 0;
inline constexpr int DATA = 1;
inline constexpr int PONG = 2;
inline constexpr int PING = 3;
inline constexpr int GONE = -1;

namespace detail {
#if defined(_WIN32)
using sock_t = SOCKET;
inline int poll_in(sock_t s, int ms) {
    WSAPOLLFD p{};
    p.fd = s;
    p.events = POLLRDNORM;
    int r = ::WSAPoll(&p, 1, ms);
    if (r < 0) return -1;
    return r;
}
inline long recv_some(sock_t s, std::uint8_t* buf, std::size_t n, int flags) {
    return ::recv(s, reinterpret_cast<char*>(buf), static_cast<int>(n), flags);
}
inline long send_some(sock_t s, const std::uint8_t* buf, std::size_t n) {
    return ::send(s, reinterpret_cast<const char*>(buf), static_cast<int>(n), 0);
}
inline void shut_write(sock_t s) { ::shutdown(s, SD_SEND); }
#else
using sock_t = int;
inline int poll_in(sock_t s, int ms) {
    pollfd p{s, POLLIN, 0};
    int r = ::poll(&p, 1, ms);
    if (r < 0) return errno == EINTR ? 0 : -1;
    return r;
}
inline long recv_some(sock_t s, std::uint8_t* buf, std::size_t n, int flags) {
    return static_cast<long>(::recv(s, buf, n, flags));
}
inline long send_some(sock_t s, const std::uint8_t* buf, std::size_t n) {
#if defined(MSG_NOSIGNAL)
    return static_cast<long>(::send(s, buf, n, MSG_NOSIGNAL));
#else
    // macOS: cfire's `Conn` set SO_NOSIGPIPE on the socket.
    return static_cast<long>(::send(s, buf, n, 0));
#endif
}
inline void shut_write(sock_t s) { ::shutdown(s, SHUT_WR); }
#endif
} // namespace detail

template <class Conn>
inline int wait_frame(Conn& ws, int ms) {
    if (!ws.is_open()) return GONE;
    if (ws.is_tls()) return DATA;
    auto s = static_cast<detail::sock_t>(ws.fd());
    int r = detail::poll_in(s, ms);
    if (r == 0) return IDLE;
    if (r < 0) return GONE;
    std::uint8_t head[2];
    long n = detail::recv_some(s, head, 2, MSG_PEEK);
    // The end, an error or half a header: cfire's `recv_text` reads it and says so.
    if (n < 2) return DATA;
    const int op = head[0] & 0x0F;
    if (op != 0x9 && op != 0xA) return DATA;
    const std::size_t len = head[1] & 0x7F;
    const bool masked = (head[1] & 0x80) != 0;
    if (len > 125) return DATA;  // not a valid control frame: cfire refuses it
    const std::size_t total = 2 + (masked ? 4 : 0) + len;
    std::uint8_t frame[2 + 4 + 125];
    std::size_t got = 0;
    // The socket's own timeout (`set_timeout_ms`) bounds a frame cut short.
    while (got < total) {
        long k = detail::recv_some(s, frame + got, total - got, 0);
        if (k <= 0) return GONE;
        got += static_cast<std::size_t>(k);
    }
    if (op == 0xA) return PONG;
    // A ping: the same payload back, unmasked (a server's frame).
    std::uint8_t pong[2 + 125];
    pong[0] = 0x8A;
    pong[1] = static_cast<std::uint8_t>(len);
    const std::uint8_t* key = frame + 2;
    const std::uint8_t* payload = frame + 2 + (masked ? 4 : 0);
    for (std::size_t i = 0; i < len; ++i) {
        pong[2 + i] = masked ? static_cast<std::uint8_t>(payload[i] ^ key[i % 4]) : payload[i];
    }
    std::size_t sent = 0;
    while (sent < 2 + len) {
        long k = detail::send_some(s, pong + sent, 2 + len - sent);
        if (k <= 0) return GONE;
        sent += static_cast<std::size_t>(k);
    }
    return PING;
}

// Sends a close frame (a server's: unmasked), ends the writing side, and reads what the
// end still sends until it closes too or `linger_ms` pass; the caller's `Conn::close`
// then closes the descriptor (its own close frame fails on the shut side, unseen).
// RFC 6455 §7.1.1: the server closes the TCP connection after the closing handshake.
template <class Conn>
inline void close_lingering(Conn& ws, int code, std::string_view reason, int linger_ms) {
    if (!ws.is_open() || ws.is_tls()) return;
    auto s = static_cast<detail::sock_t>(ws.fd());
    const std::size_t rlen = reason.size() > 123 ? 123 : reason.size();
    std::uint8_t frame[2 + 125];
    frame[0] = 0x88;
    frame[1] = static_cast<std::uint8_t>(2 + rlen);
    frame[2] = static_cast<std::uint8_t>((code >> 8) & 0xFF);
    frame[3] = static_cast<std::uint8_t>(code & 0xFF);
    for (std::size_t i = 0; i < rlen; ++i) frame[4 + i] = static_cast<std::uint8_t>(reason[i]);
    std::size_t sent = 0;
    const std::size_t total = 4 + rlen;
    while (sent < total) {
        long k = detail::send_some(s, frame + sent, total - sent);
        if (k <= 0) return;
        sent += static_cast<std::size_t>(k);
    }
    detail::shut_write(s);
    const auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds(linger_ms);
    std::uint8_t sink[4096];
    while (true) {
        auto left = std::chrono::duration_cast<std::chrono::milliseconds>(until - std::chrono::steady_clock::now()).count();
        if (left <= 0) return;
        int r = detail::poll_in(s, static_cast<int>(left));
        if (r <= 0) return;
        if (detail::recv_some(s, sink, sizeof(sink), 0) <= 0) return;
    }
}

} // namespace flint_relay_socket
