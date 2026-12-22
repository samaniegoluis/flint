// CF-253: a `str` parameter passed to a C++ function template's std::string_view
#pragma once
#include <cstdint>
#include <string_view>
namespace ns {
template <class T>
inline int64_t len_plus(const T& base, std::string_view s) { return static_cast<int64_t>(base) + static_cast<int64_t>(s.size()); }
}
