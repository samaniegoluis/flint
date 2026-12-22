// CF-256: elements of a C++ container returned through import cpp
#pragma once
#include <cstdint>
#include <vector>
namespace ns {
struct Rows { std::vector<std::int64_t> widths; std::vector<std::vector<std::int64_t>> rows; };
inline Rows rows() { return Rows{{2, 1}, {{1, 2}, {3}}}; }
}
