#pragma once
#include <string>
namespace flags {
inline std::string seen() {
    std::string s;
#ifdef LIBSSH_STATIC
    s += "ssh ";
#endif
#ifdef SODIUM_STATIC
    s += "sodium ";
#endif
#ifdef OTHER_STATIC
    s += "other";
#endif
    return s;
}
}  // namespace flags
