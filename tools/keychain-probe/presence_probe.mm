// Touch ID to open a vault, probed (milestone 81, D-171): Flint's keychain shim, built
// as Objective-C++ as the app is, driven by scripts/macos/keychain-presence-probe.sh.
// Never shows a dialog: every read here runs with interaction off, so an item behind
// presence answers "needs the person" (4) instead of asking.
//
//   presence_probe ready                    -> ready=yes|no status=<last OSStatus>
//   presence_probe save-file <acct> <val>   -> a vault key in the file-based keychain
//   presence_probe move-on <acct>           -> the adapter's move behind presence
//   presence_probe where <acct>             -> behind=<0|1|...> file=<0|1|...>
//   presence_probe read-silent <acct>       -> read rc=<n> (4: only the person opens it)
//   presence_probe forget <acct>            -> forget rc=<n> (both keychains)
#include "flint_keychain.hpp"
#include <cstdio>
#include <cstring>

static const std::string SERVICE = "FlintPresenceProbe";

int main(int argc, char** argv) {
    if (argc < 2) return 2;
    std::string cmd = argv[1];
    std::string acct = argc > 2 ? argv[2] : "";
    if (cmd == "ready") {
        bool ok = flint_kc_presence::ready();
        std::printf("ready=%s status=%d\n", ok ? "yes" : "no", (int)flint_kc::detail::last_status());
        return 0;
    }
    if (cmd == "save-file" && argc > 3) {
        std::string v = argv[3];
        std::vector<std::uint8_t> b(v.begin(), v.end());
        std::printf("save rc=%d\n", flint_kc::save(SERVICE, acct, b, false));
        return 0;
    }
    if (cmd == "move-on") {
        // As OsKeychain.keychain_move(on: true).
        std::vector<std::uint8_t> key;
        int r = flint_kc::load(SERVICE, acct, key, false);
        if (r == 0) {
            r = flint_kc_presence::save(SERVICE, acct, key);
            if (r == 0) flint_kc::forget(SERVICE, acct);
        }
        std::printf("move rc=%d status=%d\n", r, (int)flint_kc::detail::last_status());
        return 0;
    }
    if (cmd == "where") {
        std::vector<std::uint8_t> key;
        int behind = flint_kc_presence::exists(SERVICE, acct);
        int file = flint_kc::load(SERVICE, acct, key, false);
        std::printf("behind=%d file=%d\n", behind, file);
        return 0;
    }
    if (cmd == "read-silent") {
        int rc = 0;
        std::vector<std::uint8_t> out;
        @autoreleasepool {
            LAContext* ctx = flint_kc_presence::silent_context();
            rc = flint_kc_presence::read_with(ctx, SERVICE, acct, out);
            flint_kc_presence::drop(ctx);
        }
        std::printf("read rc=%d status=%d bytes=%zu\n", rc, (int)flint_kc::detail::last_status(), out.size());
        return 0;
    }
    if (cmd == "forget") {
        int a = flint_kc_presence::forget(SERVICE, acct);
        int b = flint_kc::forget(SERVICE, acct);
        std::printf("forget behind=%d file=%d\n", a, b);
        return 0;
    }
    return 2;
}
