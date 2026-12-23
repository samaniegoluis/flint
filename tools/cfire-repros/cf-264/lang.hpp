#pragma once
namespace lang {
inline bool objc() {
#if defined(__OBJC__)
    return true;
#else
    return false;
#endif
}
}  // namespace lang
