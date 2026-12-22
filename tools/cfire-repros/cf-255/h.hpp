// CF-255: a `mut str` passed to a C++ `std::string&`
#pragma once
#include <string>
namespace ns {
inline int fill(std::string& out) { out = "filled"; return 0; }
}
