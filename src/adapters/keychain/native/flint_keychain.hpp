// CFIRE-UPSTREAM: CF-008, CF-031
//
// OS keychain shim for src/adapters/keychain/keychain.cf. cfire has no keychain
// module (CF-008) and cannot select a per-platform source file or link a framework
// (CF-031), so both platforms live in this one header behind #if.
//
// Each entry is a generic password: service "Flint", account = the vault's id (a vault
// key) or `remote-token:<vault id>` (a server token). On macOS a `shared` item (the
// server token) is created with an access list naming the app and the CLI by their
// signed identity when both carry a Developer ID of one team (D-099, milestone 80);
// every other item keeps the keychain's default list, its creator only.
// Return codes: 0 ok, 1 not found, 2 keychain unavailable, 3 other failure.
#pragma once
#include <cstddef>
#include <cstdint>
#include <span>
#include <string>
#include <vector>

#if defined(__APPLE__)
#include <Security/Security.h>
#include <mach-o/dyld.h>
#include <climits>
#include <cstdlib>

// SecAccess, SecTrustedApplication and SecKeychain are deprecated but are the only API
// for an access list on the file-based login keychain Flint's items live in (the
// data-protection keychain's access groups need a provisioning profile the CLI, a bare
// executable, cannot carry). Milestone 80, D-099.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"

namespace flint_kc {

inline CFStringRef cf_str(const std::string& s) {
    return CFStringCreateWithBytes(nullptr, reinterpret_cast<const UInt8*>(s.data()),
        static_cast<CFIndex>(s.size()), kCFStringEncodingUTF8, false);
}

namespace detail {

// A keychain to use instead of the default one: set only by
// scripts/macos/keychain-acl-probe.sh's probe (a temporary keychain), never by Flint.
inline SecKeychainRef& probe_keychain() {
    static SecKeychainRef k = nullptr;
    return k;
}

// The last Security status, for the probe's output.
inline OSStatus& last_status() {
    static OSStatus st = errSecSuccess;
    return st;
}

// Marks an item created with the shared access list, so a signed Flint knows which
// items made before milestone 80 still need it.
inline const char* shared_marker() { return "flint-access:app+cli"; }

inline std::string self_path() {
    uint32_t n = 0;
    _NSGetExecutablePath(nullptr, &n);
    std::string buf(n, '\0');
    if (_NSGetExecutablePath(buf.data(), &n) != 0) return "";
    char real[PATH_MAX];
    if (!::realpath(buf.c_str(), real)) return "";
    return real;
}

inline bool ends_with(const std::string& s, const std::string& tail) {
    return s.size() >= tail.size() && s.compare(s.size() - tail.size(), tail.size(), tail) == 0;
}

// The code a path names, as the keychain sees it: for the app's own executable, its
// bundle. `bundle` is the .app folder ("" outside one); `peer` the other binary.
struct Layout {
    std::string self;
    std::string peer;
};

// Flint.app/Contents/MacOS/Flint names Flint.app/Contents/Helpers/flint, and the CLI
// in Helpers names the app around it. Anything else (a build tree, a copied binary)
// has no peer.
inline Layout layout_of(const std::string& exe) {
    const std::string cli = "/Contents/Helpers/flint";
    if (ends_with(exe, cli)) {
        return {exe, exe.substr(0, exe.size() - cli.size())};
    }
    auto pos = exe.rfind("/Contents/MacOS/");
    if (pos != std::string::npos && exe.find('/', pos + 16) == std::string::npos) {
        std::string bundle = exe.substr(0, pos);
        return {bundle, bundle + cli};
    }
    return {exe, ""};
}

// The Team ID of a valid Developer ID Application signature on `path`; "" for an
// ad-hoc, unsigned, broken or other kind of signature.
inline std::string developer_id_team(const std::string& path) {
    if (path.empty()) return "";
    CFURLRef url = CFURLCreateFromFileSystemRepresentation(nullptr,
        reinterpret_cast<const UInt8*>(path.data()), static_cast<CFIndex>(path.size()), false);
    if (!url) return "";
    SecStaticCodeRef code = nullptr;
    OSStatus st = SecStaticCodeCreateWithPath(url, kSecCSDefaultFlags, &code);
    CFRelease(url);
    if (st != errSecSuccess || !code) return "";
    std::string team;
    SecRequirementRef req = nullptr;
    // Apple-issued chain, leaf with the Developer ID Application extension.
    if (SecRequirementCreateWithString(
            CFSTR("anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists"),
            kSecCSDefaultFlags, &req) == errSecSuccess
        && SecStaticCodeCheckValidity(code, kSecCSDefaultFlags, req) == errSecSuccess) {
        CFDictionaryRef info = nullptr;
        if (SecCodeCopySigningInformation(code, kSecCSSigningInformation, &info) == errSecSuccess && info) {
            auto t = static_cast<CFStringRef>(CFDictionaryGetValue(info, kSecCodeInfoTeamIdentifier));
            char b[64];
            if (t && CFStringGetCString(t, b, sizeof b, kCFStringEncodingUTF8)) team = b;
            CFRelease(info);
        }
    }
    if (req) CFRelease(req);
    CFRelease(code);
    return team;
}

// The access list for an item both binaries read (D-099): this program and its peer,
// each by its signed identity (the keychain keeps each one's designated requirement,
// so a later version signed by the same team still matches). nullptr when this
// program and its peer do not both carry a Developer ID of the same team: the item
// then gets the keychain's default list (this program only), as before.
// Checking both signatures reads the whole bundle, so the answer is kept for the
// process's life (an update restarts it).
inline bool signed_pair(const Layout& l) {
    static std::string checked;
    static bool answer = false;
    if (checked != l.self) {
        std::string team = l.peer.empty() ? "" : developer_id_team(l.self);
        answer = !team.empty() && developer_id_team(l.peer) == team;
        checked = l.self;
    }
    return answer;
}

inline SecAccessRef shared_access(const std::string& exe) {
    Layout l = layout_of(exe);
    if (!signed_pair(l)) return nullptr;
    SecTrustedApplicationRef me = nullptr, peer = nullptr;
    if (SecTrustedApplicationCreateFromPath(l.self.c_str(), &me) != errSecSuccess) return nullptr;
    if (SecTrustedApplicationCreateFromPath(l.peer.c_str(), &peer) != errSecSuccess) {
        CFRelease(me);
        return nullptr;
    }
    const void* apps[] = {me, peer};
    CFArrayRef list = CFArrayCreate(nullptr, apps, 2, &kCFTypeArrayCallBacks);
    SecAccessRef access = nullptr;
    OSStatus st = SecAccessCreate(CFSTR("Flint server token"), list, &access);
    CFRelease(list);
    CFRelease(me);
    CFRelease(peer);
    return st == errSecSuccess ? access : nullptr;
}

inline void scope_query(CFMutableDictionaryRef q, bool adding) {
    SecKeychainRef kc = probe_keychain();
    if (!kc) return;
    if (adding) {
        CFDictionarySetValue(q, kSecUseKeychain, kc);
    } else {
        const void* one[] = {kc};
        CFArrayRef list = CFArrayCreate(nullptr, one, 1, &kCFTypeArrayCallBacks);
        CFDictionarySetValue(q, kSecMatchSearchList, list);
        CFRelease(list);
    }
}

}  // namespace detail

inline CFMutableDictionaryRef base_query(const std::string& service, const std::string& account) {
    CFMutableDictionaryRef q = CFDictionaryCreateMutable(nullptr, 0,
        &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    CFStringRef svc = cf_str(service);
    CFStringRef acc = cf_str(account);
    CFDictionarySetValue(q, kSecClass, kSecClassGenericPassword);
    CFDictionarySetValue(q, kSecAttrService, svc);
    CFDictionarySetValue(q, kSecAttrAccount, acc);
    CFRelease(svc);
    CFRelease(acc);
    return q;
}

inline int map_status(OSStatus st) {
    detail::last_status() = st;
    if (st == errSecSuccess) return 0;
    if (st == errSecItemNotFound) return 1;
    if (st == errSecNotAvailable || st == errSecNoSuchKeychain || st == errSecInteractionNotAllowed) return 2;
    return 3;
}

namespace detail {

inline OSStatus add_item(const std::string& service, const std::string& account, CFDataRef data, bool shared) {
    CFMutableDictionaryRef q = base_query(service, account);
    scope_query(q, true);
    CFDictionarySetValue(q, kSecValueData, data);
    CFStringRef label = cf_str("Flint vault key");
    CFDictionarySetValue(q, kSecAttrLabel, label);
    CFRelease(label);
    SecAccessRef access = shared ? shared_access(self_path()) : nullptr;
    if (access) {
        CFDictionarySetValue(q, kSecAttrAccess, access);
        CFStringRef mark = cf_str(shared_marker());
        CFDictionarySetValue(q, kSecAttrComment, mark);
        CFRelease(mark);
        CFRelease(access);
    } else {
        // Honoured by the data-protection keychain; the file-based login keychain
        // ignores it. Kept so a signed build gets it for free.
        CFDictionarySetValue(q, kSecAttrAccessible, kSecAttrAccessibleWhenUnlockedThisDeviceOnly);
    }
    OSStatus st = SecItemAdd(q, nullptr);
    CFRelease(q);
    return st;
}

}  // namespace detail

// `shared`: an item the app and the CLI both read (the server token), created with
// the access list naming both when they are signed by one team (D-099).
inline int save(const std::string& service, const std::string& account, std::span<const std::uint8_t> secret, bool shared = false) {
    CFMutableDictionaryRef q = base_query(service, account);
    detail::scope_query(q, false);
    CFDataRef data = CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(secret.data()), static_cast<CFIndex>(secret.size()));
    CFMutableDictionaryRef attrs = CFDictionaryCreateMutable(nullptr, 0,
        &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    CFDictionarySetValue(attrs, kSecValueData, data);
    OSStatus st = SecItemUpdate(q, attrs);
    if (st == errSecItemNotFound) {
        st = detail::add_item(service, account, data, shared);
    }
    CFRelease(attrs);
    CFRelease(data);
    CFRelease(q);
    return map_status(st);
}

namespace detail {

// A shared item made before milestone 80 (no marker) is recreated with the access list
// by the program that made it, the only one the keychain lets delete it; a program that
// only reads it (Always Allow) leaves it as it is. If the shared add fails after the
// delete, the item goes back with the default list, so the secret is never lost.
inline void give_shared_access(const std::string& service, const std::string& account, CFDataRef data) {
    // Once per item and process: a reader that cannot delete it is refused each time.
    static std::vector<std::string> tried;
    std::string key = service + "\n" + account;
    for (const auto& t : tried) {
        if (t == key) return;
    }
    tried.push_back(key);
    SecAccessRef probe = shared_access(self_path());
    if (!probe) return;
    CFRelease(probe);
    CFMutableDictionaryRef q = base_query(service, account);
    scope_query(q, false);
    OSStatus st = SecItemDelete(q);
    CFRelease(q);
    if (st != errSecSuccess) return;
    if (add_item(service, account, data, true) != errSecSuccess) {
        add_item(service, account, data, false);
    }
}

}  // namespace detail

// `shared` as for `save`: a shared item without the access list gains it here.
inline int load(const std::string& service, const std::string& account, std::vector<std::uint8_t>& out, bool shared = false) {
    CFMutableDictionaryRef q = base_query(service, account);
    detail::scope_query(q, false);
    CFDictionarySetValue(q, kSecReturnData, kCFBooleanTrue);
    CFDictionarySetValue(q, kSecReturnAttributes, kCFBooleanTrue);
    CFDictionarySetValue(q, kSecMatchLimit, kSecMatchLimitOne);
    CFTypeRef result = nullptr;
    OSStatus st = SecItemCopyMatching(q, &result);
    CFRelease(q);
    int rc = map_status(st);
    if (st == errSecSuccess && result) {
        auto item = static_cast<CFDictionaryRef>(result);
        auto data = static_cast<CFDataRef>(CFDictionaryGetValue(item, kSecValueData));
        if (data) {
            const auto* p = CFDataGetBytePtr(data);
            out.assign(p, p + CFDataGetLength(data));
            auto comment = static_cast<CFStringRef>(CFDictionaryGetValue(item, kSecAttrComment));
            CFStringRef mark = cf_str(detail::shared_marker());
            bool marked = comment && CFStringCompare(comment, mark, 0) == kCFCompareEqualTo;
            CFRelease(mark);
            if (shared && !marked) detail::give_shared_access(service, account, data);
        }
        CFRelease(result);
    }
    return rc;
}

inline int forget(const std::string& service, const std::string& account) {
    CFMutableDictionaryRef q = base_query(service, account);
    detail::scope_query(q, false);
    OSStatus st = SecItemDelete(q);
    CFRelease(q);
    return map_status(st);
}

}  // namespace flint_kc

#pragma clang diagnostic pop

#elif defined(_WIN32)  // Windows (windows-port): Credential Manager

#include <windows.h>
#include <wincred.h>

namespace flint_kc {

// One generic credential per vault: target "<service>/<account>" (e.g.
// "Flint/3f2a..."), user name = the account, blob = the key bytes. Persisted
// per user on this machine (CRED_PERSIST_LOCAL_MACHINE: not roamed to other PCs).
inline std::wstring target(const std::string& service, const std::string& account) {
    std::string t = service + "/" + account;
    int n = ::MultiByteToWideChar(CP_UTF8, 0, t.data(), static_cast<int>(t.size()), nullptr, 0);
    std::wstring w(static_cast<size_t>(n), L'\0');
    ::MultiByteToWideChar(CP_UTF8, 0, t.data(), static_cast<int>(t.size()), w.data(), n);
    return w;
}

inline int map_error(DWORD e) {
    if (e == ERROR_NOT_FOUND) return 1;
    if (e == ERROR_NO_SUCH_LOGON_SESSION) return 2;  // no credential store for this session
    return 3;
}

inline int save(const std::string& service, const std::string& account, std::span<const std::uint8_t> secret, bool = false) {
    if (secret.size() > CRED_MAX_CREDENTIAL_BLOB_SIZE) return 3;
    std::wstring t = target(service, account);
    std::wstring user(account.begin(), account.end());
    CREDENTIALW c{};
    c.Type = CRED_TYPE_GENERIC;
    c.TargetName = t.data();
    c.Comment = const_cast<wchar_t*>(L"Flint vault key");
    c.CredentialBlobSize = static_cast<DWORD>(secret.size());
    c.CredentialBlob = const_cast<LPBYTE>(reinterpret_cast<const BYTE*>(secret.data()));
    c.Persist = CRED_PERSIST_LOCAL_MACHINE;
    c.UserName = user.data();
    return ::CredWriteW(&c, 0) ? 0 : map_error(::GetLastError());
}

inline int load(const std::string& service, const std::string& account, std::vector<std::uint8_t>& out, bool = false) {
    std::wstring t = target(service, account);
    PCREDENTIALW c = nullptr;
    if (!::CredReadW(t.c_str(), CRED_TYPE_GENERIC, 0, &c)) return map_error(::GetLastError());
    const auto* p = reinterpret_cast<const std::uint8_t*>(c->CredentialBlob);
    out.assign(p, p + c->CredentialBlobSize);
    ::SecureZeroMemory(c->CredentialBlob, c->CredentialBlobSize);
    ::CredFree(c);
    return 0;
}

inline int forget(const std::string& service, const std::string& account) {
    std::wstring t = target(service, account);
    return ::CredDeleteW(t.c_str(), CRED_TYPE_GENERIC, 0) ? 0 : map_error(::GetLastError());
}

}  // namespace flint_kc

#else  // Linux: Secret Service through libsecret

#include <libsecret/secret.h>

namespace flint_kc {

inline const SecretSchema* schema() {
    static const SecretSchema s = {
        "dev.flint.VaultKey", SECRET_SCHEMA_NONE,
        {
            {"service", SECRET_SCHEMA_ATTRIBUTE_STRING},
            {"account", SECRET_SCHEMA_ATTRIBUTE_STRING},
            {nullptr, SECRET_SCHEMA_ATTRIBUTE_STRING},
        },
    };
    return &s;
}

inline int map_error(GError* err) {
    if (!err) return 0;
    // No Secret Service on the session bus (headless box, no keyring daemon).
    int code = (err->domain == G_DBUS_ERROR || err->domain == G_IO_ERROR) ? 2 : 3;
    g_error_free(err);
    return code;
}

inline int save(const std::string& service, const std::string& account, std::span<const std::uint8_t> secret, bool = false) {
    // libsecret stores text; the key goes in as lowercase hex.
    static const char* digits = "0123456789abcdef";
    std::string hex;
    hex.reserve(secret.size() * 2);
    for (auto b : secret) {
        auto v = static_cast<unsigned>(b);
        hex.push_back(digits[v >> 4]);
        hex.push_back(digits[v & 15]);
    }
    GError* err = nullptr;
    secret_password_store_sync(schema(), SECRET_COLLECTION_DEFAULT, "Flint vault key",
        hex.c_str(), nullptr, &err, "service", service.c_str(), "account", account.c_str(), nullptr);
    std::fill(hex.begin(), hex.end(), '\0');
    return map_error(err);
}

inline int load(const std::string& service, const std::string& account, std::vector<std::uint8_t>& out, bool = false) {
    GError* err = nullptr;
    gchar* hex = secret_password_lookup_sync(schema(), nullptr, &err,
        "service", service.c_str(), "account", account.c_str(), nullptr);
    if (err) return map_error(err);
    if (!hex) return 1;
    std::string h(hex);
    secret_password_free(hex);
    auto val = [](char c) -> int { return c <= '9' ? c - '0' : c - 'a' + 10; };
    out.clear();
    for (size_t i = 0; i + 1 < h.size(); i += 2) {
        out.push_back(static_cast<std::uint8_t>((val(h[i]) << 4) | val(h[i + 1])));
    }
    std::fill(h.begin(), h.end(), '\0');
    return 0;
}

inline int forget(const std::string& service, const std::string& account) {
    GError* err = nullptr;
    gboolean removed = secret_password_clear_sync(schema(), nullptr, &err,
        "service", service.c_str(), "account", account.c_str(), nullptr);
    if (err) return map_error(err);
    return removed ? 0 : 1;
}

}  // namespace flint_kc

#endif
