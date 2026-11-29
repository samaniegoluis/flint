// The keychain access-list probe (milestone 80, D-099), driven by
// scripts/macos/keychain-acl-probe.sh. It runs Flint's own keychain shim
// (src/adapters/keychain/native/flint_keychain.hpp) against a temporary keychain named
// by FLINT_KC_PROBE_KEYCHAIN, with user interaction off: a read the keychain would ask
// about fails with errSecInteractionNotAllowed (-25308) instead of showing a dialog.
//
//   probe save <account> <secret> <shared 0|1>
//   probe load <account> <expected secret> [shared 0|1]   "match", "mismatch" or "absent"
//   probe forget <account>
//   probe whoami                             the layout and the Team IDs it sees
//
// Every line ends with the Security status. The secrets are throwaway test values.
#include "flint_keychain.hpp"

#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#ifndef PROBE_BUILD
#define PROBE_BUILD 1
#endif

#pragma clang diagnostic ignored "-Wdeprecated-declarations"

static const char* SERVICE = "Flint probe";

int main(int argc, char** argv) {
    const char* path = std::getenv("FLINT_KC_PROBE_KEYCHAIN");
    if (!path || argc < 2) {
        std::fprintf(stderr, "usage: FLINT_KC_PROBE_KEYCHAIN=<keychain> probe save|load|forget|whoami ...\n");
        return 64;
    }
    SecKeychainRef kc = nullptr;
    if (SecKeychainOpen(path, &kc) != errSecSuccess) {
        std::fprintf(stderr, "probe: cannot open %s\n", path);
        return 65;
    }
    flint_kc::detail::probe_keychain() = kc;
    SecKeychainSetUserInteractionAllowed(false);
    std::string cmd = argv[1];
    if (cmd == "whoami") {
        auto l = flint_kc::detail::layout_of(flint_kc::detail::self_path());
        std::printf("build=%d self=%s team=%s peer=%s peer_team=%s shared_list=%s\n", PROBE_BUILD,
            l.self.c_str(), flint_kc::detail::developer_id_team(l.self).c_str(),
            l.peer.c_str(), flint_kc::detail::developer_id_team(l.peer).c_str(),
            flint_kc::detail::shared_access(flint_kc::detail::self_path()) ? "yes" : "no");
        return 0;
    }
    if (argc < 3) return 64;
    std::string account = argv[2];
    int rc = 0;
    if (cmd == "save" && argc >= 5) {
        std::string secret = argv[3];
        std::vector<std::uint8_t> bytes(secret.begin(), secret.end());
        rc = flint_kc::save(SERVICE, account, bytes, std::strcmp(argv[4], "1") == 0);
        std::printf("save rc=%d status=%d\n", rc, static_cast<int>(flint_kc::detail::last_status()));
    } else if (cmd == "load" && argc >= 4) {
        std::vector<std::uint8_t> got;
        rc = flint_kc::load(SERVICE, account, got, argc >= 5 && std::strcmp(argv[4], "1") == 0);
        std::string want = argv[3];
        const char* what = rc == 1 ? "absent" : rc != 0 ? "error"
            : std::string(got.begin(), got.end()) == want ? "match" : "mismatch";
        std::printf("load %s rc=%d status=%d\n", what, rc, static_cast<int>(flint_kc::detail::last_status()));
    } else if (cmd == "forget") {
        rc = flint_kc::forget(SERVICE, account);
        std::printf("forget rc=%d status=%d\n", rc, static_cast<int>(flint_kc::detail::last_status()));
    } else {
        return 64;
    }
    return rc;
}
