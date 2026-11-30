// CFIRE-UPSTREAM: CF-031
//
// What a paired phone is told about this machine in `hello` (Flint mobile,
// docs/mobile/protocol.md §4, mobile milestone 15): its name as the OS gives it, the OS
// and its version, and whether it runs on a battery (the phone's icon: a laptop, or a
// server without one). core:os has none of the three.
#pragma once
#include <string>
#include <fstream>
#if defined(_WIN32)
#include <windows.h>
#else
#include <unistd.h>
#include <dirent.h>
#endif
#if defined(__APPLE__)
#include <sys/sysctl.h>
#include <dlfcn.h>
#include <CoreFoundation/CoreFoundation.h>
#endif

namespace flint_machine {

inline std::string computer_name() {
#if defined(_WIN32)
    wchar_t buf[256];
    DWORD n = 256;
    if (!GetComputerNameExW(ComputerNamePhysicalDnsHostname, buf, &n)) return "Windows PC";
    int len = WideCharToMultiByte(CP_UTF8, 0, buf, static_cast<int>(n), nullptr, 0, nullptr, nullptr);
    std::string out(static_cast<std::size_t>(len), '\0');
    WideCharToMultiByte(CP_UTF8, 0, buf, static_cast<int>(n), out.data(), len, nullptr, nullptr);
    return out;
#else
    char buf[256] = {0};
    if (gethostname(buf, sizeof buf - 1) != 0) return "computer";
    std::string out(buf);
    auto dot = out.find('.');
    if (dot != std::string::npos && dot > 0) out = out.substr(0, dot);
    return out;
#endif
}

inline std::string os_label() {
#if defined(__APPLE__)
    char v[64] = {0};
    std::size_t n = sizeof v;
    if (sysctlbyname("kern.osproductversion", v, &n, nullptr, 0) == 0) return std::string("macOS ") + v;
    return "macOS";
#elif defined(_WIN32)
    return "Windows";
#else
    std::ifstream f("/etc/os-release");
    std::string line;
    while (std::getline(f, line)) {
        if (line.rfind("PRETTY_NAME=", 0) == 0) {
            std::string v = line.substr(12);
            if (v.size() >= 2 && v.front() == '"' && v.back() == '"') v = v.substr(1, v.size() - 2);
            return v;
        }
    }
    return "Linux";
#endif
}

inline bool has_battery() {
#if defined(__APPLE__)
    // IOKit's power sources, loaded at run time so the CLI need not link IOKit; an
    // Apple-silicon model name (`Mac15,6`) no longer says MacBook.
    void* iokit = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_LAZY | RTLD_LOCAL);
    if (!iokit) return false;
    using InfoFn = CFTypeRef (*)();
    using ListFn = CFArrayRef (*)(CFTypeRef);
    using DescFn = CFDictionaryRef (*)(CFTypeRef, CFTypeRef);
    auto info_fn = reinterpret_cast<InfoFn>(dlsym(iokit, "IOPSCopyPowerSourcesInfo"));
    auto list_fn = reinterpret_cast<ListFn>(dlsym(iokit, "IOPSCopyPowerSourcesList"));
    auto desc_fn = reinterpret_cast<DescFn>(dlsym(iokit, "IOPSGetPowerSourceDescription"));
    bool found = false;
    if (info_fn && list_fn && desc_fn) {
        CFTypeRef info = info_fn();
        if (info) {
            CFArrayRef list = list_fn(info);
            if (list) {
                for (CFIndex i = 0; i < CFArrayGetCount(list) && !found; i++) {
                    CFDictionaryRef d = desc_fn(info, CFArrayGetValueAtIndex(list, i));
                    if (!d) continue;
                    CFStringRef type = static_cast<CFStringRef>(CFDictionaryGetValue(d, CFSTR("Type")));
                    if (type && CFStringCompare(type, CFSTR("InternalBattery"), 0) == kCFCompareEqualTo) found = true;
                }
                CFRelease(list);
            }
            CFRelease(info);
        }
    }
    dlclose(iokit);
    return found;
#elif defined(_WIN32)
    SYSTEM_POWER_STATUS ps;
    if (!GetSystemPowerStatus(&ps)) return false;
    return ps.BatteryFlag != 128 && ps.BatteryFlag != 255;
#else
    DIR* d = opendir("/sys/class/power_supply");
    if (!d) return false;
    bool found = false;
    while (dirent* e = readdir(d)) {
        if (std::string(e->d_name).rfind("BAT", 0) == 0) { found = true; break; }
    }
    closedir(d);
    return found;
#endif
}

}  // namespace flint_machine
