// The libcurl WebSocket of the desktop on Linux and Windows (src/adapters/relaysocket/
// native/flint_curl_ws.hpp, mobile milestone 15, DM-045) against a flint-vault-server:
// scripts/mobile/curl-ws-e2e.sh builds and runs it. Plain C++ over the header itself,
// so it runs on any system with a libcurl that has ws (Homebrew's on the Mac).
#include "flint_curl_ws.hpp"
#include <cstdio>
#include <cstdlib>
using namespace flint_curl_ws;
static int fails = 0;
static void check(const char* name, bool ok) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", name); if (!ok) fails++; }
int main() {
    std::string base = std::getenv("WS_BASE"), tok = std::getenv("WS_TOKEN"), ph = std::getenv("WS_PHONE"),
                m = std::getenv("WS_MACHINE"), dev = std::getenv("WS_DEVICE");
    std::int64_t st = 0; std::string d;
    auto bad = std::make_shared<Socket>();
    check("a wrong token is refused 401", open(bad, base + "/v1/relay/ws?machine=" + m, "nope", 3000, st, d) == 1 && st == 401);
    check("a machine not registered is 404", open(bad, base + "/v1/relay/ws?machine=00000000000000000000000000000000", tok, 3000, st, d) == 1 && st == 404);
    check("no server is unreachable", open(bad, "ws://127.0.0.1:9/v1/relay/ws", tok, 3000, st, d) == 2);
    auto desk = std::make_shared<Socket>();
    check("the desktop opens", open(desk, base + "/v1/relay/ws?machine=" + m, tok, 3000, st, d) == 0 && st == 101);
    std::string t; std::int64_t cc = 0;
    check("nothing within the wait is idle", recv(desk, 300, t, cc) == 1);
    auto phone = std::make_shared<Socket>();
    check("the phone opens", open(phone, base + "/v1/relay/ws", ph, 3000, st, d) == 0);
    int r = recv(desk, 3000, t, cc);
    check("the desktop hears the phone's presence", r == 0 && t.find("presence") != std::string::npos);
    std::string big(20000, 'A');
    std::string env = "{\"v\":1,\"machine\":\"" + m + "\",\"device\":\"" + dev + "\",\"dir\":\"m2p\",\"seq\":1,\"slot\":\"queue\",\"nonce\":\"AAAA\",\"box\":\"" + big + "\"}";
    check("a 20 KB envelope goes out", send(desk, env) == 0);
    for (int i = 0; i < 5; i++) { r = recv(phone, 3000, t, cc); if (r != 0 || t.find("\"seq\":1") != std::string::npos) break; }
    check("the phone gets it whole", r == 0 && t.size() == env.size());
    shut(phone, 1000);
    r = recv(desk, 3000, t, cc);
    check("the phone leaving is a presence frame", r == 0 && t.find("\"online\":false") != std::string::npos);
    check("a frame that is not the protocol's closes 1008", send(desk, "{\"x\":1}") == 0 && recv(desk, 3000, t, cc) == 2 && cc == 1008);
    std::printf("curlws: %d failed\n", fails);
    return fails ? 1 : 0;
}
