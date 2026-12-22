// CFIRE-UPSTREAM: CF-006
//
// libsodium calls for src/adapters/crypto/sodium.cf (milestone 113: the inline `cpp { }`
// blocks cfire v0.15 removed, moved here line for line). Every primitive is libsodium's
// (Principle 4); nothing here is implemented by hand.
#pragma once

#include <sodium.h>

#include <cstdint>
#include <cstdio>
#include <span>
#include <string>
#include <string_view>
#include <vector>

namespace flint_sodium {

inline int32_t init() { return sodium_init(); }

inline void random_fill(std::span<std::uint8_t> buf) { randombytes_buf(buf.data(), buf.size()); }

// Argon2id v1.3 into `key` (KEY_LEN bytes); 0 on success.
inline int32_t pwhash(std::span<std::uint8_t> key, std::string_view password,
                      std::span<const std::uint8_t> salt, std::uint64_t ops, std::int64_t mem_bytes) {
    return crypto_pwhash(key.data(), key.size(), password.data(), password.size(), salt.data(),
                         static_cast<unsigned long long>(ops), static_cast<size_t>(mem_bytes),
                         crypto_pwhash_ALG_ARGON2ID13);
}

// crypto_kdf (BLAKE2b): subkey `id` of `master` for an 8-byte context; 0 on success.
inline int32_t kdf(std::span<std::uint8_t> sub, std::uint64_t id, std::string_view context,
                   std::span<const std::uint8_t> master) {
    static_assert(crypto_kdf_KEYBYTES == 32 && crypto_kdf_CONTEXTBYTES == 8);
    return crypto_kdf_derive_from_key(sub.data(), sub.size(), id, context.data(), master.data());
}

inline int32_t generichash(std::span<std::uint8_t> out, std::span<const std::uint8_t> data) {
    return crypto_generichash(out.data(), out.size(), data.data(), data.size(), nullptr, 0);
}

// sodium_memcmp over a.size() bytes; the caller checks the lengths match.
inline int32_t compare(std::span<const std::uint8_t> a, std::span<const std::uint8_t> b) {
    return sodium_memcmp(a.data(), b.data(), a.size());
}

inline int32_t sign_verify(std::span<const std::uint8_t> signature, std::span<const std::uint8_t> message,
                           std::span<const std::uint8_t> public_key) {
    return crypto_sign_verify_detached(signature.data(), message.data(), message.size(), public_key.data());
}

// XChaCha20-Poly1305: a random nonce into the head of `sealed`, then ciphertext || tag.
inline int32_t aead_seal(std::span<std::uint8_t> sealed, std::span<const std::uint8_t> plaintext,
                    std::span<const std::uint8_t> aad, std::span<const std::uint8_t> key) {
    randombytes_buf(sealed.data(), crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);
    unsigned long long clen = 0;
    return crypto_aead_xchacha20poly1305_ietf_encrypt(
        sealed.data() + crypto_aead_xchacha20poly1305_ietf_NPUBBYTES, &clen,
        plaintext.data(), plaintext.size(), aad.data(), aad.size(),
        nullptr, sealed.data(), key.data());
}

inline int32_t aead_open(std::span<std::uint8_t> plain, std::span<const std::uint8_t> sealed,
                      std::span<const std::uint8_t> aad, std::span<const std::uint8_t> key) {
    unsigned long long mlen = 0;
    return crypto_aead_xchacha20poly1305_ietf_decrypt(
        plain.data(), &mlen, nullptr,
        sealed.data() + crypto_aead_xchacha20poly1305_ietf_NPUBBYTES,
        sealed.size() - crypto_aead_xchacha20poly1305_ietf_NPUBBYTES,
        aad.data(), aad.size(), sealed.data(), key.data());
}

// CFIRE-UPSTREAM: CF-124
// Through a read-only borrow, as the texts are fields of read-only requests; the
// caller's value is never a constant, so writing through it is defined.
inline void memzero_text(std::string_view text) {
    if (!text.empty()) sodium_memzero(const_cast<void*>(static_cast<const void*>(text.data())), text.size());
}

inline void memzero(std::span<std::uint8_t> buf) { sodium_memzero(buf.data(), buf.size()); }

inline std::string version_text() { return sodium_version_string(); }

// A file's SHA-256 (crypto_hash_sha256, read in 64 KiB chunks) as 64 hex characters,
// or why it failed.
struct FileHash {
    std::string hex;
    std::string why;
};

inline FileHash file_sha256(std::string_view path) {
    FileHash r;
    std::FILE* f = std::fopen(std::string(path).c_str(), "rb");
    if (!f) {
        r.why = "cannot open the download";
    } else {
        crypto_hash_sha256_state st;
        crypto_hash_sha256_init(&st);
        std::vector<unsigned char> buf(1 << 16);
        size_t n = 0;
        while ((n = std::fread(buf.data(), 1, buf.size(), f)) > 0) {
            crypto_hash_sha256_update(&st, buf.data(), n);
        }
        bool bad = std::ferror(f) != 0;
        std::fclose(f);
        if (bad) {
            r.why = "cannot read the download";
        } else {
            unsigned char out[crypto_hash_sha256_BYTES];
            crypto_hash_sha256_final(&st, out);
            char text[crypto_hash_sha256_BYTES * 2 + 1];
            sodium_bin2hex(text, sizeof text, out, sizeof out);
            r.hex = text;
        }
    }
    return r;
}

// ---- kx.cf: crypto_kx, sodium_pad and crypto_box_seal (the phone's sealed messages) ----

inline void kx_make_pair(std::span<std::uint8_t> pk, std::span<std::uint8_t> sk) {
    static_assert(crypto_kx_PUBLICKEYBYTES == 32 && crypto_kx_SECRETKEYBYTES == 32);
    crypto_kx_keypair(pk.data(), sk.data());
}

inline int32_t kx_make_seed_pair(std::span<std::uint8_t> pk, std::span<std::uint8_t> sk,
                               std::span<const std::uint8_t> seed) {
    static_assert(crypto_kx_SEEDBYTES == 32);
    return crypto_kx_seed_keypair(pk.data(), sk.data(), seed.data());
}

inline int32_t kx_client_keys(std::span<std::uint8_t> rx, std::span<std::uint8_t> tx,
                                      std::span<const std::uint8_t> client_pk, std::span<const std::uint8_t> client_sk,
                                      std::span<const std::uint8_t> server_pk) {
    static_assert(crypto_kx_SESSIONKEYBYTES == 32);
    return crypto_kx_client_session_keys(rx.data(), tx.data(), client_pk.data(), client_sk.data(), server_pk.data());
}

inline int32_t kx_server_keys(std::span<std::uint8_t> rx, std::span<std::uint8_t> tx,
                                      std::span<const std::uint8_t> server_pk, std::span<const std::uint8_t> server_sk,
                                      std::span<const std::uint8_t> client_pk) {
    return crypto_kx_server_session_keys(rx.data(), tx.data(), server_pk.data(), server_sk.data(), client_pk.data());
}

// sodium_pad over `buf` (data_len bytes of message at its head); the padded length, or
// -1 when it fails.
inline std::int64_t pad_len(std::span<std::uint8_t> buf, std::int64_t data_len, std::int64_t block) {
    size_t out_len = 0;
    int rc = sodium_pad(&out_len, buf.data(), static_cast<size_t>(data_len), static_cast<size_t>(block), buf.size());
    return rc != 0 ? -1 : static_cast<std::int64_t>(out_len);
}

// sodium_unpad: the message's length inside `padded`, or -1 when the padding is wrong.
inline std::int64_t unpad_len(std::span<const std::uint8_t> padded, std::int64_t block) {
    size_t out_len = 0;
    int rc = sodium_unpad(&out_len, padded.data(), padded.size(), static_cast<size_t>(block));
    return rc != 0 ? -1 : static_cast<std::int64_t>(out_len);
}

inline int32_t keyed_generichash(std::span<std::uint8_t> out, std::span<const std::uint8_t> data,
                                 std::span<const std::uint8_t> key) {
    return crypto_generichash(out.data(), out.size(), data.data(), data.size(), key.data(), key.size());
}

inline std::int64_t box_seal_overhead() {
    static_assert(crypto_box_PUBLICKEYBYTES == 32 && crypto_box_SECRETKEYBYTES == 32);
    return crypto_box_SEALBYTES;
}

inline int32_t open_sealed_box(std::span<std::uint8_t> out, std::span<const std::uint8_t> sealed,
                             std::span<const std::uint8_t> pk, std::span<const std::uint8_t> sk) {
    return crypto_box_seal_open(out.data(), sealed.data(), sealed.size(), pk.data(), sk.data());
}

inline int32_t seal_box(std::span<std::uint8_t> out, std::span<const std::uint8_t> msg,
                        std::span<const std::uint8_t> pk) {
    return crypto_box_seal(out.data(), msg.data(), msg.size(), pk.data());
}

}  // namespace flint_sodium
