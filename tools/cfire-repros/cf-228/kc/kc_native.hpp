#pragma once
#include <string>
#if defined(_WIN32)
#include <windows.h>
#include <shlobj.h>
#endif
namespace kc_native {
inline std::string name() { return "kc"; }
}
