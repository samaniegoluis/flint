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
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <span>
#include <string>
#include <string_view>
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
    // The file-based keychain only, said explicitly: for an app that may use the
    // data-protection keychain (Touch ID to open a vault, milestone 81), a query without
    // it also matches items there, so deleting the file copy would delete a key behind
    // presence too (keychain-presence-probe.sh). dp_query sets it to true.
    CFDictionarySetValue(q, kSecUseDataProtectionKeychain, kCFBooleanFalse);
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

// ---- Touch ID to open a vault (milestone 81, D-171) ---------------------------------
//
// A vault key kept behind presence lives in the data-protection keychain with a
// `SecAccessControl` of `.userPresence`: the system releases it only after Touch ID, or
// the Mac's password where there is no sensor. Only a Flint.app signed with a Developer
// ID and carrying its provisioning profile (packaging/macos/) may use that keychain;
// anything else gets errSecMissingEntitlement and `ready()` says no. The CLI, a bare
// executable with no profile, never reaches it (it never reads a vault key, Principle 11).
//
// The dialog is Flint's own LAContext, evaluated with a deadline (Principle 8) and the
// window's language, then handed to the keychain so the read asks nothing more: one
// Touch ID per open, and one for a whole `load_many` (turning the setting off).
// LocalAuthentication needs Objective-C, so the presence half exists only in the app's
// Objective-C++ build; the CLI and the tests compile the stubs at the end.
// Return codes as above, plus 4: the person cancelled, failed or did not answer in time.
namespace flint_kc_presence {

inline constexpr int WAIT_MS = 120000;

#if defined(__APPLE__) && defined(__OBJC__)
}  // namespace flint_kc_presence
#import <Foundation/Foundation.h>
#import <LocalAuthentication/LocalAuthentication.h>
namespace flint_kc_presence {

inline CFMutableDictionaryRef dp_query(const std::string& service, const std::string& account) {
    CFMutableDictionaryRef q = flint_kc::base_query(service, account);
    CFDictionarySetValue(q, kSecUseDataProtectionKeychain, kCFBooleanTrue);
    return q;
}

// A context that may not show any UI: a query with it finds an item without asking.
inline LAContext* silent_context() {
    LAContext* ctx = [[LAContext alloc] init];
    ctx.interactionNotAllowed = YES;
    return ctx;
}

inline void drop(LAContext* ctx) {
#if !__has_feature(objc_arc)
    [ctx release];
#else
    (void)ctx;
#endif
}

// Whether this build can keep a key behind presence: the Mac has biometrics and this
// program may use the data-protection keychain. Kept for the process's life.
inline bool ready() {
    static int answer = -1;
    if (answer >= 0) return answer == 1;
    bool ok = false;
    @autoreleasepool {
        LAContext* ctx = [[LAContext alloc] init];
        NSError* err = nil;
        if ([ctx canEvaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics error:&err]) {
            // A search answers "not found" to a program without the entitlement; a
            // delete answers errSecMissingEntitlement (-34018). The account never exists.
            CFMutableDictionaryRef q = dp_query("Flint", "flint-presence-ready-check");
            OSStatus st = SecItemDelete(q);
            CFRelease(q);
            flint_kc::detail::last_status() = st;
            ok = st == errSecItemNotFound || st == errSecSuccess;
        } else {
            flint_kc::detail::last_status() = errSecNotAvailable;
        }
        drop(ctx);
    }
    answer = ok ? 1 : 0;
    return ok;
}

// 0: an item behind presence is there; 1: none; 2/3 as above. Never asks.
inline int exists(const std::string& service, const std::string& account) {
    int rc = 1;
    @autoreleasepool {
        LAContext* ctx = silent_context();
        CFMutableDictionaryRef q = dp_query(service, account);
        CFDictionarySetValue(q, kSecReturnAttributes, kCFBooleanTrue);
        CFDictionarySetValue(q, kSecUseAuthenticationContext, (__bridge const void*)ctx);
        CFTypeRef out = nullptr;
        OSStatus st = SecItemCopyMatching(q, &out);
        CFRelease(q);
        if (out) CFRelease(out);
        drop(ctx);
        // An item whose attributes need the person to answer is still there.
        if (st == errSecInteractionNotAllowed || st == errSecAuthFailed) st = errSecSuccess;
        rc = flint_kc::map_status(st);
    }
    return rc;
}

inline int forget(const std::string& service, const std::string& account) {
    CFMutableDictionaryRef q = dp_query(service, account);
    OSStatus st = SecItemDelete(q);
    CFRelease(q);
    return flint_kc::map_status(st);
}

// Replaces the item with one only presence releases. Saving asks nothing.
inline int save(const std::string& service, const std::string& account, std::span<const std::uint8_t> secret) {
    forget(service, account);
    CFErrorRef cerr = nullptr;
    SecAccessControlRef ac = SecAccessControlCreateWithFlags(nullptr,
        kSecAttrAccessibleWhenUnlockedThisDeviceOnly, kSecAccessControlUserPresence, &cerr);
    if (!ac) {
        if (cerr) CFRelease(cerr);
        return 3;
    }
    CFMutableDictionaryRef q = dp_query(service, account);
    CFDataRef data = CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(secret.data()), static_cast<CFIndex>(secret.size()));
    CFDictionarySetValue(q, kSecValueData, data);
    CFDictionarySetValue(q, kSecAttrAccessControl, ac);
    CFStringRef label = flint_kc::cf_str("Flint vault key");
    CFDictionarySetValue(q, kSecAttrLabel, label);
    CFRelease(label);
    OSStatus st = SecItemAdd(q, nullptr);
    CFRelease(data);
    CFRelease(ac);
    CFRelease(q);
    return flint_kc::map_status(st);
}

// Asks the person once, with a deadline. 0 confirmed, 4 not.
inline int evaluate(LAContext* ctx, const std::string& reason) {
    dispatch_semaphore_t done = dispatch_semaphore_create(0);
    __block int result = 4;
    NSString* text = [NSString stringWithUTF8String:reason.c_str()];
    [ctx evaluatePolicy:LAPolicyDeviceOwnerAuthentication
        localizedReason:text
                  reply:^(BOOL ok, NSError*) {
                    result = ok ? 0 : 4;
                    dispatch_semaphore_signal(done);
                  }];
    long timed_out = dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)WAIT_MS * NSEC_PER_MSEC));
    if (timed_out != 0) {
        [ctx invalidate];
        return 4;
    }
    return result;
}

inline int read_with(LAContext* ctx, const std::string& service, const std::string& account, std::vector<std::uint8_t>& out) {
    CFMutableDictionaryRef q = dp_query(service, account);
    CFDictionarySetValue(q, kSecReturnData, kCFBooleanTrue);
    CFDictionarySetValue(q, kSecMatchLimit, kSecMatchLimitOne);
    CFDictionarySetValue(q, kSecUseAuthenticationContext, (__bridge const void*)ctx);
    CFTypeRef result = nullptr;
    OSStatus st = SecItemCopyMatching(q, &result);
    CFRelease(q);
    if (st == errSecSuccess && result) {
        auto data = static_cast<CFDataRef>(result);
        const auto* p = CFDataGetBytePtr(data);
        out.assign(p, p + CFDataGetLength(data));
    }
    if (result) CFRelease(result);
    if (st == errSecUserCanceled || st == errSecAuthFailed || st == errSecInteractionNotAllowed) return 4;
    return flint_kc::map_status(st);
}

// Reads each account's key behind one presence check. `out[i]` stays empty for an
// account with none. 0 when the person confirmed (or nothing needed asking).
inline int load_many(const std::string& service, const std::vector<std::string>& accounts,
                     std::vector<std::vector<std::uint8_t>>& out, const std::string& reason) {
    out.assign(accounts.size(), {});
    std::vector<size_t> present;
    for (size_t i = 0; i < accounts.size(); i++) {
        int e = exists(service, accounts[i]);
        if (e == 0) present.push_back(i);
        else if (e != 1) return e;
    }
    if (present.empty()) return 0;
    int rc = 0;
    @autoreleasepool {
        LAContext* ctx = [[LAContext alloc] init];
        rc = evaluate(ctx, reason);
        if (rc == 0) {
            ctx.interactionNotAllowed = YES;
            for (size_t i : present) {
                int r = read_with(ctx, service, accounts[i], out[i]);
                if (r != 0 && r != 1) { rc = r; break; }
            }
        }
        [ctx invalidate];
        drop(ctx);
    }
    return rc;
}

inline int load(const std::string& service, const std::string& account, std::vector<std::uint8_t>& out, const std::string& reason) {
    std::vector<std::vector<std::uint8_t>> all;
    int rc = load_many(service, {account}, all, reason);
    if (rc != 0) return rc;
    if (all[0].empty()) return 1;
    out = std::move(all[0]);
    return 0;
}

#else

// Linux, Windows, and the CLI's and tests' C++ build on macOS: nothing is behind presence.
inline bool ready() { return false; }
inline int exists(const std::string&, const std::string&) { return 1; }
inline int forget(const std::string&, const std::string&) { return 1; }
inline int save(const std::string&, const std::string&, std::span<const std::uint8_t>) { return 3; }
inline int load(const std::string&, const std::string&, std::vector<std::uint8_t>&, const std::string&) { return 1; }
inline int load_many(const std::string&, const std::vector<std::string>& accounts,
                     std::vector<std::vector<std::uint8_t>>& out, const std::string&) {
    out.assign(accounts.size(), {});
    return 0;
}

#endif

}  // namespace flint_kc_presence

// CFIRE-UPSTREAM: CF-008, CF-093
// keychain.cf's save, load, forget and move (milestone 113: the inline `cpp { }` blocks
// cfire v0.15 removed, moved here line for line; `service` is keychain_service()'s,
// passed in). A key read is written straight into the caller's buffer.
namespace flint_kc_ops {

inline int kc_save(std::string_view service_v, std::string_view account_v, std::span<const std::uint8_t> secret,
                   bool shared, bool behind) {
    const std::string service(service_v), account(account_v);
    int rc = 0;
    if (behind) {
        rc = flint_kc_presence::save(service, account, secret);
        if (rc == 0) flint_kc::forget(service, account);
    } else {
        rc = flint_kc::save(service, account, secret, shared);
        // One copy only: a key behind presence would be read first.
        if (rc == 0 && !shared) flint_kc_presence::forget(service, account);
    }
    return rc;
}

inline int load(std::string_view service_v, std::string_view account_v, std::vector<std::uint8_t>& found,
                bool shared, std::string_view reason) {
    const std::string service(service_v), account(account_v);
    int rc = 0;
    // A key behind presence is read first, and only after the person answers.
    rc = shared ? 1 : flint_kc_presence::exists(service, account);
    if (rc == 0) {
        rc = flint_kc_presence::load(service, account, found, std::string(reason));
    } else {
        rc = flint_kc::load(service, account, found, shared);
    }
    return rc;
}

inline int kc_forget(std::string_view service_v, std::string_view account_v) {
    const std::string service(service_v), account(account_v);
    int rc = flint_kc::forget(service, account);
    int behind = flint_kc_presence::forget(service, account);
    if (rc == 1 || rc == 2) rc = behind == 0 ? 0 : rc;
    return rc;
}

// `accounts`: any range of strings (a .cf `[]str`).
template <class Accounts>
inline int move(std::string_view service, const Accounts& accounts, bool on, std::string_view reason_v,
                std::int64_t& moved) {
    int rc = 0;
    const std::string reason(reason_v);
    std::string svc(service);
    std::vector<std::string> names;
    for (const auto& a : accounts) names.emplace_back(a);
    if (on) {
        for (const auto& a : names) {
            std::vector<std::uint8_t> key;
            int r = flint_kc::load(svc, a, key, false);
            if (r == 1) continue;
            if (r != 0) { rc = r; break; }
            r = flint_kc_presence::save(svc, a, key);
            std::fill(key.begin(), key.end(), 0);
            if (r != 0) { rc = r; break; }
            flint_kc::forget(svc, a);
            moved++;
        }
    } else {
        std::vector<std::vector<std::uint8_t>> keys;
        rc = flint_kc_presence::load_many(svc, names, keys, reason);
        for (size_t i = 0; rc == 0 && i < names.size(); i++) {
            if (keys[i].empty()) continue;
            int r = flint_kc::save(svc, names[i], keys[i], false);
            std::fill(keys[i].begin(), keys[i].end(), 0);
            if (r != 0) { rc = r; break; }
            flint_kc_presence::forget(svc, names[i]);
            moved++;
        }
        for (auto& k : keys) std::fill(k.begin(), k.end(), 0);
    }
    return rc;
}

}  // namespace flint_kc_ops
