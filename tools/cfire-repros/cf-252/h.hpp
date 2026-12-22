// CF-252: a C++ function named like the .cf method that calls it
#pragma once
#include <cstdint>
namespace ns {
inline int64_t add(int64_t a, int64_t b) { return a + b; }
}
