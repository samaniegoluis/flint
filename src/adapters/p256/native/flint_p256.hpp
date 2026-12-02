// CFIRE-UPSTREAM: CF-242
//
// The desktop's check of a phone's approval signature (docs/mobile/protocol.md §6 step
// 5, DM-005), for src/adapters/p256/verifier.cf: ECDSA P-256 with SHA-256 verified by
// OpenSSL's libcrypto, which every desktop build already links for libssh, SQLCipher
// and FreeRDP. cfire has no P-256 (CF-242). The one exception to main's Principle 4,
// for this check only. Verifies only: it never sees a private key. The app on iOS never
// includes it (it verifies with Security.framework, adapters/signer).
#pragma once

#include <openssl/core_names.h>
#include <openssl/evp.h>
#include <openssl/params.h>

#include <cstdint>
#include <span>

namespace flint_p256 {

// `pub`: 65 bytes, X9.63 uncompressed (0x04 ‖ x ‖ y). `der`: X9.62 DER (signature.cf
// builds it from r ‖ s, refusing a high s). True only when it verifies over `message`.
inline bool verify(std::span<const std::uint8_t> pub, std::span<const std::uint8_t> message,
                   std::span<const std::uint8_t> der) {
    if (pub.size() != 65 || pub[0] != 0x04 || der.empty()) return false;
    char group[] = "prime256v1";
    OSSL_PARAM params[] = {
        OSSL_PARAM_construct_utf8_string(OSSL_PKEY_PARAM_GROUP_NAME, group, 0),
        OSSL_PARAM_construct_octet_string(OSSL_PKEY_PARAM_PUB_KEY,
            const_cast<std::uint8_t*>(pub.data()), pub.size()),
        OSSL_PARAM_construct_end(),
    };
    EVP_PKEY_CTX* kctx = EVP_PKEY_CTX_new_from_name(nullptr, "EC", nullptr);
    if (kctx == nullptr) return false;
    EVP_PKEY* key = nullptr;
    bool made = EVP_PKEY_fromdata_init(kctx) == 1 &&
                EVP_PKEY_fromdata(kctx, &key, EVP_PKEY_PUBLIC_KEY, params) == 1 && key != nullptr;
    EVP_PKEY_CTX_free(kctx);
    if (!made) return false;
    // A point that is not on the curve is refused here, before any verification.
    EVP_PKEY_CTX* check = EVP_PKEY_CTX_new_from_pkey(nullptr, key, nullptr);
    bool on_curve = check != nullptr && EVP_PKEY_public_check(check) == 1;
    EVP_PKEY_CTX_free(check);
    if (!on_curve) {
        EVP_PKEY_free(key);
        return false;
    }
    EVP_MD_CTX* md = EVP_MD_CTX_new();
    bool ok = md != nullptr &&
              EVP_DigestVerifyInit(md, nullptr, EVP_sha256(), nullptr, key) == 1 &&
              EVP_DigestVerify(md, der.data(), der.size(), message.data(), message.size()) == 1;
    EVP_MD_CTX_free(md);
    EVP_PKEY_free(key);
    return ok;
}

}  // namespace flint_p256
