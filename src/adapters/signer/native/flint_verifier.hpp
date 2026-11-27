// CFIRE-UPSTREAM: CFI-006
//
// The desktop's side of an approval's signature (docs/mobile/protocol.md §6 step 5),
// for src/adapters/signer/verifier_ios.cf: ECDSA P-256 with SHA-256 verified by
// Security.framework against a device's public key. cfire has no P-256 verification
// (CFI-006). On iOS it serves spec 2's fake relay, which plays the desktop inside the
// app (DM-023); the desktop itself will verify with OpenSSL (DM-005). Verifies only:
// it never sees a private key.
#pragma once
#include <TargetConditionals.h>

#if !TARGET_OS_IPHONE
#error "flint_verifier.hpp is the app's: it builds for ios and ios-sim only"
#endif

#include <CoreFoundation/CoreFoundation.h>
#include <Security/Security.h>

#include <cstdint>
#include <span>

namespace flint_verifier {

// `pub`: 65 bytes, X9.63 uncompressed. `der`: X9.62 DER (signature.cf builds it from
// r ‖ s, refusing a high s). True only when the signature verifies over `message`.
inline bool verify(std::span<const std::uint8_t> pub, std::span<const std::uint8_t> message,
                   std::span<const std::uint8_t> der) {
    if (pub.size() != 65) return false;
    CFMutableDictionaryRef attrs = CFDictionaryCreateMutable(nullptr, 0, &kCFTypeDictionaryKeyCallBacks,
        &kCFTypeDictionaryValueCallBacks);
    int bits = 256;
    CFNumberRef size = CFNumberCreate(nullptr, kCFNumberIntType, &bits);
    CFDictionarySetValue(attrs, kSecAttrKeyType, kSecAttrKeyTypeECSECPrimeRandom);
    CFDictionarySetValue(attrs, kSecAttrKeyClass, kSecAttrKeyClassPublic);
    CFDictionarySetValue(attrs, kSecAttrKeySizeInBits, size);
    CFRelease(size);
    CFDataRef key_data = CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(pub.data()), static_cast<CFIndex>(pub.size()));
    CFErrorRef err = nullptr;
    SecKeyRef key = SecKeyCreateWithData(key_data, attrs, &err);
    CFRelease(key_data);
    CFRelease(attrs);
    if (key == nullptr) {
        if (err != nullptr) CFRelease(err);
        return false;
    }
    CFDataRef msg = CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(message.data()), static_cast<CFIndex>(message.size()));
    CFDataRef sig = CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(der.data()), static_cast<CFIndex>(der.size()));
    bool ok = SecKeyVerifySignature(key, kSecKeyAlgorithmECDSASignatureMessageX962SHA256, msg, sig, &err);
    if (err != nullptr) CFRelease(err);
    CFRelease(msg);
    CFRelease(sig);
    CFRelease(key);
    return ok;
}

}  // namespace flint_verifier
