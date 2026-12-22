// CFIRE-UPSTREAM: CFI-001
//
// The phone's signing key, for src/adapters/signer/signer_ios.cf (docs/mobile/protocol.md
// §9, DM-005, DM-012). cfire's core:keychain stores passwords and asks yes/no Face ID
// questions; it has no key that the hardware holds and that asks for the owner on each
// use (CFI-001), so this header calls Security.framework directly.
//
// - On an iPhone: a P-256 key made in the Secure Enclave (kSecAttrTokenIDSecureEnclave),
//   access control `.privateKeyUsage | .userPresence`, accessible only while a passcode
//   is set, on this device only. Its private part cannot be read by anyone, this app
//   included: the Secure Enclave signs and asks for Face ID, Touch ID or the passcode.
// - In the simulator, which has no Secure Enclave: a dev-only stand-in, a software P-256
//   key in the simulator's keychain. The simulator does not enforce a key's
//   `.userPresence`, so signer_ios.cf asks LocalAuthentication before it signs. It is
//   compiled only when TARGET_OS_SIMULATOR is set, so a device build does not contain
//   it (DM-020).
//
// One key per pairing id, found by its application tag. Return codes: 0 ok, 1 no key,
// 2 the owner cancelled or failed the prompt, 3 unavailable (no passcode, no Secure
// Enclave, a missing entitlement), 4 anything else. `status` carries the OSStatus or the
// CFError code, for the log: never a key.
#pragma once
#include <TargetConditionals.h>

#if !TARGET_OS_IPHONE
#error "flint_signer.hpp is the iOS signing key: it builds for ios and ios-sim only"
#endif

#include <CoreFoundation/CoreFoundation.h>
#include <Security/Security.h>

#include <cstdint>
#include <span>
#include <string>
#include <string_view>
#include <vector>

namespace flint_signer {

inline const char* kind() {
#if TARGET_OS_SIMULATOR
    return "simulator";
#else
    return "secure-enclave";
#endif
}

// The key's tag is `<bundle id>.signing.<pairing>`, the running app's own bundle id
// (DM-029): the development build (engineer.samaniego.flint.mobile.dev) and the release
// one (engineer.samaniego.flint.mobile) name their keys apart, as their keychains
// already are. The release id stands in if the bundle has none.
inline std::string bundle_id() {
    CFBundleRef bundle = CFBundleGetMainBundle();
    CFStringRef id = bundle != nullptr ? CFBundleGetIdentifier(bundle) : nullptr;
    char buf[256];
    if (id != nullptr && CFStringGetCString(id, buf, sizeof buf, kCFStringEncodingUTF8) && buf[0] != '\0') {
        return std::string(buf);
    }
    return "engineer.samaniego.flint.mobile";
}

inline CFDataRef tag_of(const std::string& pairing) {
    const std::string tag = bundle_id() + ".signing." + pairing;
    return CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(tag.data()), static_cast<CFIndex>(tag.size()));
}

inline CFMutableDictionaryRef dict() {
    return CFDictionaryCreateMutable(nullptr, 0, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
}

inline CFMutableDictionaryRef key_query(const std::string& pairing) {
    CFMutableDictionaryRef q = dict();
    CFDataRef tag = tag_of(pairing);
    CFDictionarySetValue(q, kSecClass, kSecClassKey);
    CFDictionarySetValue(q, kSecAttrKeyType, kSecAttrKeyTypeECSECPrimeRandom);
    CFDictionarySetValue(q, kSecAttrKeyClass, kSecAttrKeyClassPrivate);
    CFDictionarySetValue(q, kSecAttrApplicationTag, tag);
    CFRelease(tag);
    return q;
}

inline int map_status(OSStatus st) {
    switch (st) {
    case errSecSuccess: return 0;
    case errSecItemNotFound: return 1;
    case errSecUserCanceled:
    case errSecAuthFailed: return 2;
    case errSecMissingEntitlement:
    case errSecNotAvailable:
    case errSecInteractionNotAllowed: return 3;
    default: return 4;
    }
}

// A CFError from SecKey*: OSStatus codes, or LocalAuthentication's (LAError).
inline int map_error(CFErrorRef err, long& status) {
    if (err == nullptr) {
        status = 0;
        return 4;
    }
    status = static_cast<long>(CFErrorGetCode(err));
    CFStringRef domain = CFErrorGetDomain(err);
    bool la = domain != nullptr &&
        CFStringCompare(domain, CFSTR("com.apple.LocalAuthentication"), 0) == kCFCompareEqualTo;
    CFRelease(err);
    if (la) {
        // -1 failed, -2 user cancel, -4 system cancel, -9 app cancel, -8 locked out.
        if (status == -1 || status == -2 || status == -4 || status == -8 || status == -9) return 2;
        // -5 passcode not set, -6 biometry not available.
        if (status == -5 || status == -6) return 3;
        return 4;
    }
    return map_status(static_cast<OSStatus>(status));
}

// The private key's reference (never its bytes): kSecReturnRef only.
inline int find(const std::string& pairing, const std::string& reason, SecKeyRef& out, long& status) {
    CFMutableDictionaryRef q = key_query(pairing);
    CFDictionarySetValue(q, kSecReturnRef, kCFBooleanTrue);
    CFDictionarySetValue(q, kSecMatchLimit, kSecMatchLimitOne);
    if (!reason.empty()) {
        CFStringRef r = CFStringCreateWithBytes(nullptr, reinterpret_cast<const UInt8*>(reason.data()),
            static_cast<CFIndex>(reason.size()), kCFStringEncodingUTF8, false);
        // Deprecated for LAContext.localizedReason (an Objective-C object), still honoured:
        // the prompt shows it when the key is used.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
        CFDictionarySetValue(q, kSecUseOperationPrompt, r);
#pragma clang diagnostic pop
        CFRelease(r);
    }
    CFTypeRef found = nullptr;
    OSStatus st = SecItemCopyMatching(q, &found);
    CFRelease(q);
    status = static_cast<long>(st);
    if (st != errSecSuccess) return map_status(st);
    out = static_cast<SecKeyRef>(const_cast<void*>(found));
    return 0;
}

inline int public_of(SecKeyRef priv, std::vector<std::uint8_t>& pub, long& status) {
    SecKeyRef pk = SecKeyCopyPublicKey(priv);
    if (pk == nullptr) {
        status = 0;
        return 4;
    }
    CFErrorRef err = nullptr;
    CFDataRef data = SecKeyCopyExternalRepresentation(pk, &err);
    CFRelease(pk);
    if (data == nullptr) return map_error(err, status);
    const UInt8* p = CFDataGetBytePtr(data);
    pub.assign(p, p + CFDataGetLength(data));
    CFRelease(data);
    status = 0;
    return pub.size() == 65 ? 0 : 4;
}

inline int remove(const std::string& pairing, long& status) {
    CFMutableDictionaryRef q = key_query(pairing);
    OSStatus st = SecItemDelete(q);
    CFRelease(q);
    status = static_cast<long>(st);
    if (st == errSecItemNotFound) return 0;
    return map_status(st);
}

inline int create(const std::string& pairing, std::vector<std::uint8_t>& pub, long& status) {
    int rc = remove(pairing, status);
    if (rc != 0) return rc;
#if TARGET_OS_SIMULATOR
    // The dev-only stand-in: no Secure Enclave token, so no .privateKeyUsage.
    SecAccessControlCreateFlags flags = kSecAccessControlUserPresence;
#else
    SecAccessControlCreateFlags flags = kSecAccessControlPrivateKeyUsage | kSecAccessControlUserPresence;
#endif
    CFErrorRef err = nullptr;
    SecAccessControlRef access = SecAccessControlCreateWithFlags(nullptr,
        kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, flags, &err);
    if (access == nullptr) return map_error(err, status);

    CFMutableDictionaryRef priv_attrs = dict();
    CFDataRef tag = tag_of(pairing);
    CFDictionarySetValue(priv_attrs, kSecAttrIsPermanent, kCFBooleanTrue);
    CFDictionarySetValue(priv_attrs, kSecAttrApplicationTag, tag);
    CFDictionarySetValue(priv_attrs, kSecAttrAccessControl, access);
    CFRelease(tag);
    CFRelease(access);

    CFMutableDictionaryRef attrs = dict();
    int bits = 256;
    CFNumberRef size = CFNumberCreate(nullptr, kCFNumberIntType, &bits);
    CFDictionarySetValue(attrs, kSecAttrKeyType, kSecAttrKeyTypeECSECPrimeRandom);
    CFDictionarySetValue(attrs, kSecAttrKeySizeInBits, size);
#if !TARGET_OS_SIMULATOR
    CFDictionarySetValue(attrs, kSecAttrTokenID, kSecAttrTokenIDSecureEnclave);
#endif
    CFDictionarySetValue(attrs, kSecPrivateKeyAttrs, priv_attrs);
    CFRelease(size);
    CFRelease(priv_attrs);

    SecKeyRef key = SecKeyCreateRandomKey(attrs, &err);
    CFRelease(attrs);
    if (key == nullptr) return map_error(err, status);
    rc = public_of(key, pub, status);
    CFRelease(key);
    return rc;
}

inline int public_key(const std::string& pairing, std::vector<std::uint8_t>& pub, long& status) {
    SecKeyRef key = nullptr;
    // Reading the public half asks for nobody: only the private key's use is guarded.
    int rc = find(pairing, "", key, status);
    if (rc != 0) return rc;
    rc = public_of(key, pub, status);
    CFRelease(key);
    return rc;
}

// ECDSA P-256 over SHA-256 of `message`; `der` gets X9.62 DER (signature.cf makes it r ‖ s).
// Blocks while the system asks for the owner.
inline int sign(const std::string& pairing, std::span<const std::uint8_t> message, const std::string& reason,
                std::vector<std::uint8_t>& der, long& status) {
    SecKeyRef key = nullptr;
    int rc = find(pairing, reason, key, status);
    if (rc != 0) return rc;
    CFDataRef msg = CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(message.data()),
        static_cast<CFIndex>(message.size()));
    CFErrorRef err = nullptr;
    CFDataRef sig = SecKeyCreateSignature(key, kSecKeyAlgorithmECDSASignatureMessageX962SHA256, msg, &err);
    CFRelease(msg);
    CFRelease(key);
    if (sig == nullptr) return map_error(err, status);
    const UInt8* p = CFDataGetBytePtr(sig);
    der.assign(p, p + CFDataGetLength(sig));
    CFRelease(sig);
    status = 0;
    return 0;
}

// For .cf (milestone 113: signer_ios.cf's inline `cpp { }` blocks, moved line for line):
// each call's code and Security status as one value; the public key or signature goes
// straight into the caller's buffer. The private key never leaves the Secure Enclave
// (Principle 24): nothing here reads it.
struct Status {
    int rc = 0;
    std::int64_t status = 0;
};

inline Status created(std::string_view pairing, std::vector<std::uint8_t>& pub) {
    Status r;
    long st = 0;
    r.rc = create(std::string(pairing), pub, st);
    r.status = st;
    return r;
}

inline Status public_key_of(std::string_view pairing, std::vector<std::uint8_t>& pub) {
    Status r;
    long st = 0;
    r.rc = public_key(std::string(pairing), pub, st);
    r.status = st;
    return r;
}

inline Status signed_with(std::string_view pairing, std::span<const std::uint8_t> message, std::string_view reason,
                          std::vector<std::uint8_t>& der) {
    Status r;
    long st = 0;
    r.rc = sign(std::string(pairing), message, std::string(reason), der, st);
    r.status = st;
    return r;
}

inline Status removed(std::string_view pairing) {
    Status r;
    long st = 0;
    r.rc = remove(std::string(pairing), st);
    r.status = st;
    return r;
}

}  // namespace flint_signer
