// afunix.h needs winsock2.h first; cfire ingests each `import cpp` header alone.
#pragma once
#include <winsock2.h>
#include <afunix.h>
#include <cstdio>
#include <string>

#include <cstdint>
#include <cstdio>
#include <string>

// What the test calls (inline cpp blocks are gone since cfire v0.15).
namespace w14 {
struct Listening {
    std::uint64_t handle = 0;
    std::string err;
};

inline Listening listen_at(const std::string& path) {
    Listening r;
    WSADATA wsa;
    ::WSAStartup(MAKEWORD(2, 2), &wsa);
    SOCKET s = ::socket(AF_UNIX, SOCK_STREAM, 0);
    sockaddr_un addr{};
    addr.sun_family = AF_UNIX;
    std::snprintf(addr.sun_path, sizeof(addr.sun_path), "%s", path.c_str());
    if (s == INVALID_SOCKET) r.err = "socket " + std::to_string(::WSAGetLastError());
    else if (::bind(s, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) != 0) r.err = "bind " + std::to_string(::WSAGetLastError());
    else if (::listen(s, 1) != 0) r.err = "listen " + std::to_string(::WSAGetLastError());
    r.handle = static_cast<std::uint64_t>(s);
    return r;
}

inline void hang_up(std::uint64_t handle) { ::closesocket(static_cast<SOCKET>(handle)); }
}  // namespace w14
