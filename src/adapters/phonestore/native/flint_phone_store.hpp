// CFIRE-UPSTREAM: CFI-009
//
// The phone's pairings in the iOS Keychain (Flint mobile, docs/mobile/protocol.md §1,
// mobile milestone 16): one generic-password item per pairing id, its data the
// pairing's JSON, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` and never
// synchronizable, so the box key `P` and the device token never leave this phone (no
// iCloud Keychain, no backup restored elsewhere) and need no Face ID. cfire's
// core:keychain stores with the system's default accessibility and lists nothing
// (CFI-009).
//
// Codes: 0 done, 1 no such item (drop: not an error), 2 anything else (`status`, the
// OSStatus, for the log; never the data).
#pragma once
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

#if defined(__APPLE__)
#include <CoreFoundation/CoreFoundation.h>
#include <Security/Security.h>
#endif

namespace flint_phone_store {

inline const char* kService = "engineer.samaniego.flint.mobile.pairing";

#if defined(__APPLE__)

inline CFStringRef cf_text(const std::string& s) {
    return CFStringCreateWithBytes(kCFAllocatorDefault, reinterpret_cast<const UInt8*>(s.data()),
                                   static_cast<CFIndex>(s.size()), kCFStringEncodingUTF8, false);
}

inline CFMutableDictionaryRef base_query(CFStringRef service) {
    CFMutableDictionaryRef q = CFDictionaryCreateMutable(kCFAllocatorDefault, 0, &kCFTypeDictionaryKeyCallBacks,
                                                         &kCFTypeDictionaryValueCallBacks);
    CFDictionarySetValue(q, kSecClass, kSecClassGenericPassword);
    CFDictionarySetValue(q, kSecAttrService, service);
    CFDictionarySetValue(q, kSecAttrSynchronizable, kCFBooleanFalse);
    return q;
}

inline int put(const std::string& account, const std::string& data, long& status) {
    status = 0;
    CFStringRef service = cf_text(kService);
    CFStringRef acct = cf_text(account);
    CFDataRef value = CFDataCreate(kCFAllocatorDefault, reinterpret_cast<const UInt8*>(data.data()),
                                   static_cast<CFIndex>(data.size()));
    CFMutableDictionaryRef q = base_query(service);
    CFDictionarySetValue(q, kSecAttrAccount, acct);
    CFMutableDictionaryRef upd = CFDictionaryCreateMutable(kCFAllocatorDefault, 0, &kCFTypeDictionaryKeyCallBacks,
                                                           &kCFTypeDictionaryValueCallBacks);
    CFDictionarySetValue(upd, kSecValueData, value);
    CFDictionarySetValue(upd, kSecAttrAccessible, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly);
    OSStatus st = SecItemUpdate(q, upd);
    if (st == errSecItemNotFound) {
        CFDictionarySetValue(q, kSecValueData, value);
        CFDictionarySetValue(q, kSecAttrAccessible, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly);
        st = SecItemAdd(q, nullptr);
    }
    CFRelease(upd);
    CFRelease(q);
    CFRelease(value);
    CFRelease(acct);
    CFRelease(service);
    status = static_cast<long>(st);
    return st == errSecSuccess ? 0 : 2;
}

inline int list(std::vector<std::string>& out, long& status) {
    out.clear();
    status = 0;
    CFStringRef service = cf_text(kService);
    CFMutableDictionaryRef q = base_query(service);
    CFDictionarySetValue(q, kSecMatchLimit, kSecMatchLimitAll);
    CFDictionarySetValue(q, kSecReturnData, kCFBooleanTrue);
    CFDictionarySetValue(q, kSecReturnAttributes, kCFBooleanTrue);
    CFTypeRef found = nullptr;
    OSStatus st = SecItemCopyMatching(q, &found);
    CFRelease(q);
    CFRelease(service);
    status = static_cast<long>(st);
    if (st == errSecItemNotFound) return 0;
    if (st != errSecSuccess || found == nullptr) return 2;
    if (CFGetTypeID(found) == CFArrayGetTypeID()) {
        CFArrayRef items = static_cast<CFArrayRef>(found);
        for (CFIndex i = 0; i < CFArrayGetCount(items); i++) {
            CFDictionaryRef item = static_cast<CFDictionaryRef>(CFArrayGetValueAtIndex(items, i));
            CFDataRef d = static_cast<CFDataRef>(CFDictionaryGetValue(item, kSecValueData));
            if (d == nullptr) continue;
            out.emplace_back(reinterpret_cast<const char*>(CFDataGetBytePtr(d)), static_cast<std::size_t>(CFDataGetLength(d)));
        }
    }
    CFRelease(found);
    return 0;
}

inline int drop(const std::string& account, long& status) {
    status = 0;
    CFStringRef service = cf_text(kService);
    CFStringRef acct = cf_text(account);
    CFMutableDictionaryRef q = base_query(service);
    CFDictionarySetValue(q, kSecAttrAccount, acct);
    OSStatus st = SecItemDelete(q);
    CFRelease(q);
    CFRelease(acct);
    CFRelease(service);
    status = static_cast<long>(st);
    if (st == errSecItemNotFound) return 1;
    return st == errSecSuccess ? 0 : 2;
}

#else

inline int put(const std::string&, const std::string&, long& status) { status = 0; return 2; }
inline int list(std::vector<std::string>& out, long& status) { out.clear(); status = 0; return 2; }
inline int drop(const std::string&, long& status) { status = 0; return 2; }

#endif

// For .cf (milestone 113: keychain_ios.cf's inline `cpp { }` blocks, moved line for line).
struct Status {
    int rc = 0;
    std::int64_t status = 0;
};

struct Rows {
    int rc = 0;
    std::int64_t status = 0;
    std::vector<std::string> rows;
};

inline Rows listed() {
    Rows r;
    long st = 0;
    r.rc = list(r.rows, st);
    r.status = st;
    return r;
}

inline Status stored(std::string_view pairing, std::string_view data) {
    Status r;
    long st = 0;
    r.rc = put(std::string(pairing), std::string(data), st);
    r.status = st;
    return r;
}

inline Status dropped(std::string_view pairing) {
    Status r;
    long st = 0;
    r.rc = drop(std::string(pairing), st);
    r.status = st;
    return r;
}

}  // namespace flint_phone_store
