// CFIRE-UPSTREAM: CF-269
// Linux only: a write to a connection the other side closed is an error (EPIPE), not
// SIGPIPE, which ends the process with no message. cfire v0.15 lost MSG_NOSIGNAL on
// Linux, so anyone who hung up on the vault server at the right moment ended it.
//
// Every binary includes this in every unit (pkgconfig/linux, `-include`) and so holds
// its own `send`, which cfire's runtime then calls: libc's, with the flag added. Sockets
// only: SIGPIPE itself stays as it was, so `flint ... | head` still ends quietly and the
// commands Flint starts inherit nothing.
#ifndef FLINT_NOSIGPIPE_H
#define FLINT_NOSIGPIPE_H

#if defined(__linux__) && defined(__cplusplus)
#include <sys/socket.h>
#include <sys/types.h>

extern "C" __attribute__((weak, used, visibility("default"))) ssize_t send(
    int fd, const void* buf, size_t len, int flags) {
    return ::sendto(fd, buf, len, flags | MSG_NOSIGNAL, nullptr, 0);
}
#endif

#endif  // FLINT_NOSIGPIPE_H
