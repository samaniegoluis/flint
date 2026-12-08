// CFIRE-UPSTREAM: CF-119
// A tiny RDP server for Flint's tests (milestone 31), over libfreerdp-server 3.
// FreeRDP's sample server has no clipboard channel, so the clipboard both ways, the
// keys a tab sends and a dropped connection are tested against this one instead.
// It is test code: never shipped, never linked into Flint.
//
//   flint-rdp-testserver --port=N --control=M --cert=FILE --key=FILE
//
// Any user, TLS without NLA, a desktop at the size the client asks, each 64x64 tile in
// a colour that says where it is (tile_colour), so a test can tell which part of the
// desktop a window shows (milestone 38).
// The control port (127.0.0.1:M) takes one command per connection and answers one line;
// text travels hex-encoded (UTF-8), so any character survives. The same commands are
// served over HTTP for a page (GET /copy/<hex>, GET /keys; gui-e2e):
//
//   copy <hex>   the server's clipboard now holds the text (a format list is sent)
//   paste        the server asks the client for its text (a format data request)
//   pasted       the text the client sent last, "-" for none, "fail" for a refusal
//   formats      the format ids the client announced last, comma-separated
//   keys         the keys received, "d:0x1d u:0x1d …" (0x100: extended)
//   clear        forgets pasted text, formats, keys and the pointer
//   drop         closes every client's connection without a goodbye
//   peers        how many clients are connected
//   pointer      where the last mouse event landed, "x,y" ("-" for none)
//   mice         the mouse events received, "m:x,y d1:x,y u1:x,y …" (m move, d/u a
//                button's press or release, 1-3 the button)
//   sync         the lock keys of the last synchronize event, "-" for none
//   cursor <k>   sends every client a pointer: new (a 32x32 image, cache 0, hotspot
//                3,4), cached (cache 0 again), null (hidden) or default (the arrow)
//   gfxonly <on|off>  (milestone 59) as GNOME Remote Desktop: close in the capability
//                exchange a client that offers no graphics pipeline; resets `setups`
//   setups       how many connections reached the capability exchange since then
//   pastefiles   (milestone 101) the server pastes the client's files: asks for its
//                file list (FileGroupDescriptorW), then each file's size and contents
//                in 1 MB ranges (a file over 64 MB: its last 1 MB only), then an index
//                past the list and a folder's contents, which must be refused
//   files        what `pastefiles` found, "-" while it runs, "fail" when the list was
//                refused, else one entry per line joined by ";":
//                <hex name>|<d or f>|<size listed>|<size asked>|<fnv-1a 64 of what
//                was read, hex>|<bytes read>, then "bad=<refused>,<refused>" (ok or
//                served, for the index past the list and the folder)
//   copyfiles    (milestone 102) the server's clipboard now holds files (a format list
//                with FileGroupDescriptorW): Report ✓.txt (3 MB + 5 bytes), Folder,
//                Folder\inner.txt (1000 bytes), and three names that must never be
//                saved: ..\evil.txt, C:\abs.txt, Folder\..\..\up.txt. Byte `o` of
//                entry `i` is (o*31 + i*7) & 0xff.
//   served       the contents requests answered since `copyfiles`: "<sizes>,<ranges>"
//   drive        the drive the client redirected (rdpdr), its name, "-" for none
//                (`clear` forgets it)
//   drivewrite <hex name>  writes "hello from the remote\n" to that file on it
//   driveread <hex name>   that file's first 4 KB, hex, or "fail"
// Unicode key events are in `keys` as "d:U+e9 u:U+e9".

#if defined(_WIN32)
// Winsock before winpr, which includes <windows.h>.
#include <winsock2.h>
#include <ws2tcpip.h>
#endif
#include <winpr/crt.h>
#include <winpr/ssl.h>
#include <winpr/string.h>
#include <winpr/synch.h>
#include <winpr/winsock.h>
#include <winpr/wtsapi.h>
#include <winpr/wlog.h>
#include <freerdp/freerdp.h>
#include <freerdp/listener.h>
#include <freerdp/peer.h>
#include <freerdp/pointer.h>
#include <freerdp/channels/channels.h>
#include <freerdp/channels/wtsvc.h>
#include <freerdp/channels/cliprdr.h>
#include <freerdp/server/cliprdr.h>
#include <freerdp/server/rdpdr.h>
#include <freerdp/channels/rdpdr.h>
#include <freerdp/utils/cliprdr_utils.h>
#include <freerdp/crypto/certificate.h>
#include <freerdp/crypto/privatekey.h>

#include <string>
#if defined(_WIN32)
using sock_t = SOCKET;
inline void close_sock(sock_t s) { ::closesocket(s); }
inline constexpr int SHUT_BOTH = SD_BOTH;
inline std::string sock_error() { return "WSA error " + std::to_string(WSAGetLastError()); }
#else
#include <cerrno>
#include <cstring>
#include <arpa/inet.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>
using sock_t = int;
inline void close_sock(sock_t s) { ::close(s); }
inline constexpr int SHUT_BOTH = SHUT_RDWR;
inline std::string sock_error() { return std::strerror(errno); }
#endif

#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cerrno>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <set>
#include <string>
#include <thread>
#include <vector>

namespace {

constexpr UINT32 CF_UNICODE = 13;

struct Peer;

std::mutex g_mu;
std::set<Peer*> g_peers;
std::string g_clip;          // the server's clipboard, UTF-8
std::string g_pasted = "-";  // the client's last answer
std::string g_formats;       // the client's last format list
std::vector<std::string> g_keys;
std::string g_pointer = "-";
std::vector<std::string> g_mice;
std::string g_sync = "-";
std::string g_audio = "-";   // milestone 60: what the last client asked for audio
std::atomic<bool> g_gfx_only{false};
// Milestone 101: the id the client gave its file list (0: none offered), whether the
// pending data request is for it, what `pastefiles` found, and the contents response
// it waits for.
UINT32 g_files_id = 0;
bool g_files_pending = false;
std::string g_files = "-";
std::condition_variable g_cv;
bool g_contents_ready = false;
bool g_contents_ok = false;
std::vector<BYTE> g_contents;
std::atomic<int> g_setups{0};
const char* g_cert = nullptr;
const char* g_key = nullptr;

// Milestone 102: the server's own file list (`copyfiles`), and the requests it served.
constexpr UINT32 SERVER_FILES_ID = 0xC0A0;
bool g_server_files = false;
std::atomic<int> g_served_sizes{0};
std::atomic<int> g_served_ranges{0};
// The client's redirected drive (rdpdr): its id and name, and one drive operation's
// outcome waited for under its own lock (the channel's thread completes it).
std::mutex g_drive_mu;
std::condition_variable g_drive_cv;
UINT32 g_drive_id = 0;
std::string g_drive_name = "-";
bool g_drive_done = false;
UINT32 g_drive_status = 0;
UINT32 g_drive_file = 0;
std::string g_drive_data;
// FreeRDP's drive calls want a callback pointer (WINPR_ASSERT): this one, unused.
int g_drive_tag = 0;

struct PeerContext {
    rdpContext base;  // first: FreeRDP allocates ContextSize bytes
    HANDLE vcm;
    CliprdrServerContext* cliprdr;
    RdpdrServerContext* rdpdr;
    Peer* peer;
};

struct Peer {
    freerdp_peer* client = nullptr;
    std::atomic<bool> drop{false};
    // A pointer to send from the peer's own thread (`cursor`): 0 none, 1 new,
    // 2 cached, 3 null, 4 default.
    std::atomic<int> cursor{0};
};

PeerContext* pctx(rdpContext* c) { return reinterpret_cast<PeerContext*>(c); }

std::string hex(const std::string& s) {
    static const char* d = "0123456789abcdef";
    std::string out;
    for (unsigned char c : s) { out += d[c >> 4]; out += d[c & 15]; }
    return out;
}

std::string unhex(const std::string& s) {
    std::string out;
    for (size_t i = 0; i + 1 < s.size(); i += 2) out += static_cast<char>(std::stoi(s.substr(i, 2), nullptr, 16));
    return out;
}

// ---- Clipboard ---------------------------------------------------------------------

UINT announce(CliprdrServerContext* c, bool has_text) {
    CLIPRDR_FORMAT f{};
    f.formatId = CF_UNICODE;
    CLIPRDR_FORMAT_LIST list{};
    list.common.msgType = CB_FORMAT_LIST;
    list.numFormats = has_text ? 1 : 0;
    list.formats = has_text ? &f : nullptr;
    return c->ServerFormatList(c, &list);
}

UINT on_client_caps(CliprdrServerContext*, const CLIPRDR_CAPABILITIES*) { return CHANNEL_RC_OK; }

UINT on_client_format_list(CliprdrServerContext* c, const CLIPRDR_FORMAT_LIST* list) {
    std::string ids;
    UINT32 files = 0;
    for (UINT32 i = 0; i < list->numFormats; i++) {
        if (!ids.empty()) ids += ",";
        ids += std::to_string(list->formats[i].formatId);
        const char* name = list->formats[i].formatName;
        if (name && std::strcmp(name, "FileGroupDescriptorW") == 0) {
            files = list->formats[i].formatId;
            ids += ":files";
        }
    }
    { std::lock_guard<std::mutex> g(g_mu); g_formats = ids; g_files_id = files; }
    CLIPRDR_FORMAT_LIST_RESPONSE r{};
    r.common.msgType = CB_FORMAT_LIST_RESPONSE;
    r.common.msgFlags = CB_RESPONSE_OK;
    return c->ServerFormatListResponse(c, &r);
}

UINT on_client_format_list_response(CliprdrServerContext*, const CLIPRDR_FORMAT_LIST_RESPONSE*) { return CHANNEL_RC_OK; }

// Milestone 102: the server's file list, `copyfiles`.
struct ServerFile {
    const char* name;
    bool dir;
    uint64_t size;
};
const ServerFile SERVER_FILES[] = {
    {"Report \xe2\x9c\x93.txt", false, (3ull << 20) + 5},
    {"Folder", true, 0},
    {"Folder\\inner.txt", false, 1000},
    {"..\\evil.txt", false, 10},
    {"C:\\abs.txt", false, 10},
    {"Folder\\..\\..\\up.txt", false, 10},
};
constexpr size_t SERVER_FILE_COUNT = sizeof(SERVER_FILES) / sizeof(SERVER_FILES[0]);

UINT announce_files(CliprdrServerContext* c) {
    CLIPRDR_FORMAT f{};
    f.formatId = SERVER_FILES_ID;
    f.formatName = const_cast<char*>("FileGroupDescriptorW");
    CLIPRDR_FORMAT_LIST list{};
    list.common.msgType = CB_FORMAT_LIST;
    list.numFormats = 1;
    list.formats = &f;
    return c->ServerFormatList(c, &list);
}

UINT send_server_file_list(CliprdrServerContext* c) {
    std::vector<FILEDESCRIPTORW> d(SERVER_FILE_COUNT);
    for (size_t i = 0; i < SERVER_FILE_COUNT; i++) {
        std::memset(&d[i], 0, sizeof(d[i]));
        d[i].dwFlags = FD_ATTRIBUTES | FD_FILESIZE;
        d[i].dwFileAttributes = SERVER_FILES[i].dir ? FILE_ATTRIBUTE_DIRECTORY : FILE_ATTRIBUTE_NORMAL;
        d[i].nFileSizeLow = static_cast<DWORD>(SERVER_FILES[i].size & 0xffffffffu);
        d[i].nFileSizeHigh = static_cast<DWORD>(SERVER_FILES[i].size >> 32);
        (void)ConvertUtf8ToWChar(SERVER_FILES[i].name, d[i].cFileName, ARRAYSIZE(d[i].cFileName));
    }
    BYTE* data = nullptr;
    UINT32 len = 0;
    CLIPRDR_FORMAT_DATA_RESPONSE r{};
    r.common.msgType = CB_FORMAT_DATA_RESPONSE;
    if (cliprdr_serialize_file_list_ex(CB_STREAM_FILECLIP_ENABLED | CB_HUGE_FILE_SUPPORT_ENABLED, d.data(),
                                       static_cast<UINT32>(d.size()), &data, &len) != CHANNEL_RC_OK) {
        r.common.msgFlags = CB_RESPONSE_FAIL;
        return c->ServerFormatDataResponse(c, &r);
    }
    r.common.msgFlags = CB_RESPONSE_OK;
    r.common.dataLen = len;
    r.requestedFormatData = data;
    UINT rc = c->ServerFormatDataResponse(c, &r);
    free(data);
    return rc;
}

// The client saves the server's files: each one's size, then its contents in ranges.
UINT on_client_file_contents_request(CliprdrServerContext* c, const CLIPRDR_FILE_CONTENTS_REQUEST* req) {
    CLIPRDR_FILE_CONTENTS_RESPONSE r{};
    r.common.msgType = CB_FILECONTENTS_RESPONSE;
    r.streamId = req->streamId;
    std::vector<BYTE> out;
    bool ok = false;
    bool listed;
    { std::lock_guard<std::mutex> g(g_mu); listed = g_server_files; }
    if (listed && req->listIndex < SERVER_FILE_COUNT && !SERVER_FILES[req->listIndex].dir) {
        const uint64_t size = SERVER_FILES[req->listIndex].size;
        if (req->dwFlags & FILECONTENTS_SIZE) {
            out.resize(8);
            for (int b = 0; b < 8; b++) out[b] = static_cast<BYTE>(size >> (8 * b));
            ok = true;
            g_served_sizes.fetch_add(1);
        } else if (req->dwFlags & FILECONTENTS_RANGE) {
            const uint64_t at = (static_cast<uint64_t>(req->nPositionHigh) << 32) | req->nPositionLow;
            const uint64_t n = at >= size ? 0 : std::min<uint64_t>(req->cbRequested, size - at);
            out.resize(static_cast<size_t>(n));
            for (uint64_t k = 0; k < n; k++) out[k] = static_cast<BYTE>(((at + k) * 31 + req->listIndex * 7) & 0xff);
            ok = true;
            g_served_ranges.fetch_add(1);
        }
    }
    r.common.msgFlags = ok ? CB_RESPONSE_OK : CB_RESPONSE_FAIL;
    r.cbRequested = ok ? static_cast<UINT32>(out.size()) : 0;
    r.requestedData = ok && !out.empty() ? out.data() : nullptr;
    return c->ServerFileContentsResponse(c, &r);
}

// ---- The client's drive (milestone 102) --------------------------------------------

UINT on_drive_create(RdpdrServerContext*, const RdpdrDevice* dev) {
    std::lock_guard<std::mutex> g(g_drive_mu);
    g_drive_id = dev->DeviceId;
    g_drive_name = std::string(dev->PreferredDosName, strnlen(dev->PreferredDosName, sizeof(dev->PreferredDosName)));
    return CHANNEL_RC_OK;
}

UINT on_drive_delete(RdpdrServerContext*, UINT32) {
    std::lock_guard<std::mutex> g(g_drive_mu);
    g_drive_id = 0;
    g_drive_name = "-";
    return CHANNEL_RC_OK;
}

void drive_done(UINT32 status, UINT32 file, const char* data, UINT32 len) {
    std::lock_guard<std::mutex> g(g_drive_mu);
    g_drive_status = status;
    g_drive_file = file;
    if (data) g_drive_data.assign(data, len);
    g_drive_done = true;
    g_drive_cv.notify_all();
}

void on_open_done(RdpdrServerContext*, void*, UINT32 status, UINT32, UINT32 file) { drive_done(status, file, nullptr, 0); }
void on_read_done(RdpdrServerContext*, void*, UINT32 status, const char* buf, UINT32 len) { drive_done(status, 0, buf, len); }
void on_write_done(RdpdrServerContext*, void*, UINT32 status, UINT32) { drive_done(status, 0, nullptr, 0); }
void on_close_done(RdpdrServerContext*, void*, UINT32 status) { drive_done(status, 0, nullptr, 0); }

// Runs one drive operation and waits for its completion (5 s). Its status, 0 for success,
// 0xFFFFFFFF when it was never answered.
template <typename F>
UINT32 drive_op(F start) {
    {
        std::lock_guard<std::mutex> g(g_drive_mu);
        g_drive_done = false;
        g_drive_data.clear();
    }
    if (start() != CHANNEL_RC_OK) return 0xFFFFFFFEu;
    std::unique_lock<std::mutex> g(g_drive_mu);
    if (!g_drive_cv.wait_for(g, std::chrono::seconds(5), [] { return g_drive_done; })) return 0xFFFFFFFFu;
    return g_drive_status;
}

// `drivewrite` and `driveread` on the first peer's drive. Path: "\" + name.
std::string drive_command(RdpdrServerContext* d, bool write, const std::string& name) {
    UINT32 dev;
    { std::lock_guard<std::mutex> g(g_drive_mu); dev = g_drive_id; }
    if (!d || !dev) return "nodrive";
    const std::string path = "\\" + name;
    const UINT32 access = write ? 0x40000000u : 0x80000000u;  // GENERIC_WRITE / GENERIC_READ
    const UINT32 disposition = write ? 5u : 1u;               // FILE_OVERWRITE_IF / FILE_OPEN
    UINT32 st = drive_op([&] { return d->DriveOpenFile(d, &g_drive_tag, dev, path.c_str(), access, disposition); });
    if (st != 0) return "fail:" + std::to_string(st);
    UINT32 file;
    { std::lock_guard<std::mutex> g(g_drive_mu); file = g_drive_file; }
    std::string out = "ok";
    if (write) {
        static const char text[] = "hello from the remote\n";
        st = drive_op([&] { return d->DriveWriteFile(d, &g_drive_tag, dev, file, text, sizeof(text) - 1, 0); });
        if (st != 0) out = "fail:" + std::to_string(st);
    } else {
        st = drive_op([&] { return d->DriveReadFile(d, &g_drive_tag, dev, file, 4096, 0); });
        if (st != 0) {
            out = "fail:" + std::to_string(st);
        } else {
            std::lock_guard<std::mutex> g(g_drive_mu);
            out = hex(g_drive_data);
        }
    }
    (void)drive_op([&] { return d->DriveCloseFile(d, &g_drive_tag, dev, file); });
    return out;
}

// The client pastes the server's text: UTF-16LE with its terminator.
UINT on_client_data_request(CliprdrServerContext* c, const CLIPRDR_FORMAT_DATA_REQUEST* req) {
    CLIPRDR_FORMAT_DATA_RESPONSE r{};
    r.common.msgType = CB_FORMAT_DATA_RESPONSE;
    if (req->requestedFormatId == SERVER_FILES_ID) {
        bool listed;
        { std::lock_guard<std::mutex> g(g_mu); listed = g_server_files; }
        if (listed) return send_server_file_list(c);
        r.common.msgFlags = CB_RESPONSE_FAIL;
        return c->ServerFormatDataResponse(c, &r);
    }
    std::string text;
    { std::lock_guard<std::mutex> g(g_mu); text = g_clip; }
    if (req->requestedFormatId != CF_UNICODE) {
        r.common.msgFlags = CB_RESPONSE_FAIL;
        return c->ServerFormatDataResponse(c, &r);
    }
    size_t n = 0;
    WCHAR* w = ConvertUtf8NToWCharAlloc(text.data(), text.size(), &n);
    std::vector<BYTE> data((n + 1) * sizeof(WCHAR), 0);
    if (w && n) std::memcpy(data.data(), w, n * sizeof(WCHAR));
    free(w);
    r.common.msgFlags = CB_RESPONSE_OK;
    r.common.dataLen = static_cast<UINT32>(data.size());
    r.requestedFormatData = data.data();
    return c->ServerFormatDataResponse(c, &r);
}

void read_files(CliprdrServerContext* c, std::vector<FILEDESCRIPTORW> list);

UINT on_client_data_response(CliprdrServerContext* c, const CLIPRDR_FORMAT_DATA_RESPONSE* r) {
    bool files;
    { std::lock_guard<std::mutex> g(g_mu); files = g_files_pending; g_files_pending = false; }
    if (files) {
        FILEDESCRIPTORW* d = nullptr;
        UINT32 n = 0;
        if (!(r->common.msgFlags & CB_RESPONSE_OK) ||
            cliprdr_parse_file_list(r->requestedFormatData, r->common.dataLen, &d, &n) != CHANNEL_RC_OK) {
            std::lock_guard<std::mutex> g(g_mu);
            g_files = "fail";
            return CHANNEL_RC_OK;
        }
        std::vector<FILEDESCRIPTORW> list(d, d + n);
        free(d);
        // The contents are asked for off the channel's thread, which delivers them.
        std::thread(read_files, c, std::move(list)).detach();
        return CHANNEL_RC_OK;
    }
    std::string text = "fail";
    if (r->common.msgFlags & CB_RESPONSE_OK) {
        size_t wlen = r->common.dataLen / sizeof(WCHAR);
        const WCHAR* w = reinterpret_cast<const WCHAR*>(r->requestedFormatData);
        while (wlen > 0 && w[wlen - 1] == 0) wlen--;
        size_t n = 0;
        char* s = wlen ? ConvertWCharNToUtf8Alloc(w, wlen, &n) : nullptr;
        text = s ? std::string(s, n) : "";
        free(s);
    }
    std::lock_guard<std::mutex> g(g_mu);
    g_pasted = text;
    return CHANNEL_RC_OK;
}

UINT on_client_file_contents(CliprdrServerContext*, const CLIPRDR_FILE_CONTENTS_RESPONSE* r) {
    std::lock_guard<std::mutex> g(g_mu);
    g_contents_ok = (r->common.msgFlags & CB_RESPONSE_OK) != 0;
    g_contents.assign(r->requestedData, r->requestedData + (g_contents_ok ? r->cbRequested : 0));
    g_contents_ready = true;
    g_cv.notify_all();
    return CHANNEL_RC_OK;
}

// One contents request, waited for (10 s at most). False when refused or unanswered.
bool ask_contents(CliprdrServerContext* c, UINT32 index, UINT32 flags, uint64_t offset, UINT32 len, std::vector<BYTE>& out) {
    {
        std::lock_guard<std::mutex> g(g_mu);
        g_contents_ready = false;
    }
    CLIPRDR_FILE_CONTENTS_REQUEST req{};
    req.common.msgType = CB_FILECONTENTS_REQUEST;
    req.streamId = 7;
    req.listIndex = index;
    req.dwFlags = flags;
    req.nPositionLow = static_cast<UINT32>(offset & 0xffffffffu);
    req.nPositionHigh = static_cast<UINT32>(offset >> 32);
    req.cbRequested = len;
    if (c->ServerFileContentsRequest(c, &req) != CHANNEL_RC_OK) return false;
    std::unique_lock<std::mutex> g(g_mu);
    if (!g_cv.wait_for(g, std::chrono::seconds(10), [] { return g_contents_ready; })) return false;
    out = std::move(g_contents);
    return g_contents_ok;
}

void read_files(CliprdrServerContext* c, std::vector<FILEDESCRIPTORW> list) {
    constexpr UINT32 CHUNK = 1u << 20;
    constexpr uint64_t WHOLE = 64ull << 20;
    std::string out;
    std::vector<BYTE> got;
    int folder = -1;
    for (size_t i = 0; i < list.size(); i++) {
        const FILEDESCRIPTORW& d = list[i];
        char name[MAX_PATH * 4] = {};
        (void)ConvertWCharNToUtf8(d.cFileName, ARRAYSIZE(d.cFileName), name, sizeof(name));
        const bool dir = (d.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) != 0;
        const uint64_t listed = (static_cast<uint64_t>(d.nFileSizeHigh) << 32) | d.nFileSizeLow;
        if (!out.empty()) out += ";";
        out += hex(name) + "|" + (dir ? "d" : "f") + "|" + std::to_string(listed);
        if (dir) {
            if (folder < 0) folder = static_cast<int>(i);
            out += "|-|-|0";
            continue;
        }
        uint64_t size = 0;
        if (!ask_contents(c, static_cast<UINT32>(i), FILECONTENTS_SIZE, 0, 8, got) || got.size() != 8) {
            out += "|fail|-|0";
            continue;
        }
        for (int b = 0; b < 8; b++) size |= static_cast<uint64_t>(got[b]) << (8 * b);
        uint64_t h = 0xcbf29ce484222325ull, read = 0;
        uint64_t at = size > WHOLE ? size - CHUNK : 0;
        bool ok = true;
        while (at < size) {
            const UINT32 want = static_cast<UINT32>(std::min<uint64_t>(CHUNK, size - at));
            if (!ask_contents(c, static_cast<UINT32>(i), FILECONTENTS_RANGE, at, want, got) || got.empty()) {
                ok = false;
                break;
            }
            for (BYTE b : got) {
                h ^= b;
                h *= 0x100000001b3ull;
            }
            at += got.size();
            read += got.size();
        }
        char hx[17];
        std::snprintf(hx, sizeof hx, "%016llx", static_cast<unsigned long long>(h));
        out += "|" + std::to_string(size) + "|" + (ok ? std::string(hx) : std::string("fail")) + "|" + std::to_string(read);
    }
    const bool past = ask_contents(c, static_cast<UINT32>(list.size()), FILECONTENTS_RANGE, 0, 16, got);
    std::string bad = std::string("bad=") + (past ? "served" : "ok");
    if (folder >= 0) {
        const bool f = ask_contents(c, static_cast<UINT32>(folder), FILECONTENTS_RANGE, 0, 16, got);
        bad += std::string(",") + (f ? "served" : "ok");
    }
    out += (out.empty() ? "" : ";") + bad;
    std::lock_guard<std::mutex> g(g_mu);
    g_files = out;
}

// ---- Drawing and input -------------------------------------------------------------

// The colour of the 64x64 tile at column `tx`, row `ty`, as the client's RGBA bytes:
// red from the column, green from the row, blue fixed. gui-e2e's multimon run reads it
// back (scripts/gui-e2e.js, tileColour).
inline void tile_colour(UINT32 tx, UINT32 ty, BYTE& r, BYTE& g, BYTE& b) {
    r = static_cast<BYTE>(0x30 + (tx * 37) % 192);
    g = static_cast<BYTE>(0x30 + (ty * 53) % 192);
    b = 0x2e;
}

// The whole desktop as uncompressed 64x64 bitmaps, each tile in its own colour.
BOOL draw(freerdp_peer* client) {
    rdpSettings* st = client->context->settings;
    UINT32 w = freerdp_settings_get_uint32(st, FreeRDP_DesktopWidth);
    UINT32 h = freerdp_settings_get_uint32(st, FreeRDP_DesktopHeight);
    std::vector<BYTE> tile(64 * 64 * 4);
    for (UINT32 y = 0; y < h; y += 64) {
        for (UINT32 x = 0; x < w; x += 64) {
            BYTE r, g, bl;
            tile_colour(x / 64, y / 64, r, g, bl);
            // The bitmap's bytes are BGRA.
            for (size_t i = 0; i < tile.size(); i += 4) { tile[i] = bl; tile[i + 1] = g; tile[i + 2] = r; tile[i + 3] = 0xff; }
            BITMAP_DATA b{};
            b.destLeft = x;
            b.destTop = y;
            b.width = std::min<UINT32>(64, w - x);
            b.height = std::min<UINT32>(64, h - y);
            b.destRight = x + b.width - 1;
            b.destBottom = y + b.height - 1;
            b.bitsPerPixel = 32;
            b.bitmapLength = b.width * b.height * 4;
            b.bitmapDataStream = tile.data();
            b.compressed = FALSE;
            BITMAP_UPDATE u{};
            u.number = 1;
            u.rectangles = &b;
            u.skipCompression = TRUE;
            if (!client->context->update->BitmapUpdate(client->context, &u)) return FALSE;
        }
    }
    return TRUE;
}

BOOL on_keyboard(rdpInput* input, UINT16 flags, UINT8 code) {
    (void)input;
    char buf[32];
    unsigned sc = code | ((flags & KBD_FLAGS_EXTENDED) ? 0x100u : 0u);
    std::snprintf(buf, sizeof buf, "%s:0x%x", (flags & KBD_FLAGS_RELEASE) ? "u" : "d", sc);
    std::lock_guard<std::mutex> g(g_mu);
    if (g_keys.size() < 4096) g_keys.emplace_back(buf);
    return TRUE;
}

BOOL on_unicode(rdpInput*, UINT16 flags, UINT16 code) {
    char buf[32];
    std::snprintf(buf, sizeof buf, "%s:U+%x", (flags & KBD_FLAGS_RELEASE) ? "u" : "d", code);
    std::lock_guard<std::mutex> g(g_mu);
    if (g_keys.size() < 4096) g_keys.emplace_back(buf);
    return TRUE;
}
BOOL on_mouse(rdpInput*, UINT16 flags, UINT16 x, UINT16 y) {
    std::lock_guard<std::mutex> g(g_mu);
    g_pointer = std::to_string(x) + "," + std::to_string(y);
    std::string at = std::to_string(x) + "," + std::to_string(y);
    std::string what;
    int b = (flags & PTR_FLAGS_BUTTON1) ? 1 : (flags & PTR_FLAGS_BUTTON2) ? 2 : (flags & PTR_FLAGS_BUTTON3) ? 3 : 0;
    if (b) what = std::string((flags & PTR_FLAGS_DOWN) ? "d" : "u") + std::to_string(b) + ":" + at;
    else if (flags & PTR_FLAGS_MOVE) what = "m:" + at;
    if (!what.empty() && g_mice.size() < 4096) g_mice.push_back(what);
    return TRUE;
}
BOOL on_ext_mouse(rdpInput*, UINT16, UINT16, UINT16) { return TRUE; }
BOOL on_sync(rdpInput*, UINT32 flags) {
    std::lock_guard<std::mutex> g(g_mu);
    g_sync = std::to_string(flags);
    return TRUE;
}

// A pointer for `cursor`, on the peer's thread.
void send_cursor(freerdp_peer* client, int kind) {
    rdpPointerUpdate* pu = client->context->update->pointer;
    if (kind == 1) {
        // A 32x32 arrow-ish square: 32 bpp XOR rows, opaque, and an AND mask of zeros.
        static std::vector<BYTE> xorm(32 * 32 * 4), andm(32 * 32 / 8, 0);
        for (size_t i = 0; i < 32 * 32; ++i) { xorm[i * 4] = 0x20; xorm[i * 4 + 1] = 0x40; xorm[i * 4 + 2] = 0x80; xorm[i * 4 + 3] = 0xFF; }
        POINTER_NEW_UPDATE n{};
        n.xorBpp = 32;
        n.colorPtrAttr.cacheIndex = 0;
        n.colorPtrAttr.hotSpotX = 3;
        n.colorPtrAttr.hotSpotY = 4;
        n.colorPtrAttr.width = 32;
        n.colorPtrAttr.height = 32;
        n.colorPtrAttr.lengthXorMask = static_cast<UINT16>(xorm.size());
        n.colorPtrAttr.xorMaskData = xorm.data();
        n.colorPtrAttr.lengthAndMask = static_cast<UINT16>(andm.size());
        n.colorPtrAttr.andMaskData = andm.data();
        (void)pu->PointerNew(client->context, &n);
    } else if (kind == 2) {
        POINTER_CACHED_UPDATE c{};
        c.cacheIndex = 0;
        (void)pu->PointerCached(client->context, &c);
    } else {
        POINTER_SYSTEM_UPDATE sp{};
        sp.type = kind == 3 ? SYSPTR_NULL : SYSPTR_DEFAULT;
        (void)pu->PointerSystem(client->context, &sp);
    }
}
BOOL on_refresh(rdpContext* ctx, BYTE, const RECTANGLE_16*) { return draw(ctx->peer); }
BOOL on_suppress(rdpContext*, BYTE, const RECTANGLE_16*) { return TRUE; }

BOOL on_post_connect(freerdp_peer* client) {
    PeerContext* c = pctx(client->context);
    {
        // Milestone 60: the client's info flags (audio played here, on the remote, the
        // microphone) and the static channels its audio needs.
        rdpSettings* st = client->context->settings;
        auto joined = [&](const char* n) { return WTSVirtualChannelManagerIsChannelJoined(c->vcm, n) ? 1 : 0; };
        std::lock_guard<std::mutex> lk(g_mu);
        g_audio = "playback=" + std::to_string(freerdp_settings_get_bool(st, FreeRDP_AudioPlayback) ? 1 : 0)
            + " remote=" + std::to_string(freerdp_settings_get_bool(st, FreeRDP_RemoteConsoleAudio) ? 1 : 0)
            + " capture=" + std::to_string(freerdp_settings_get_bool(st, FreeRDP_AudioCapture) ? 1 : 0)
            + " rdpsnd=" + std::to_string(joined("rdpsnd")) + " rdpdr=" + std::to_string(joined("rdpdr"));
    }
    if (WTSVirtualChannelManagerIsChannelJoined(c->vcm, CLIPRDR_SVC_CHANNEL_NAME)) {
        c->cliprdr = cliprdr_server_context_new(c->vcm);
        if (!c->cliprdr) return FALSE;
        c->cliprdr->rdpcontext = client->context;
        c->cliprdr->useLongFormatNames = TRUE;
        // Milestone 101: files from the client, streamed, past 4 GB, no locking.
        c->cliprdr->streamFileClipEnabled = TRUE;
        c->cliprdr->fileClipNoFilePaths = TRUE;
        c->cliprdr->hasHugeFileSupport = TRUE;
        c->cliprdr->autoInitializationSequence = TRUE;
        c->cliprdr->ClientCapabilities = on_client_caps;
        c->cliprdr->ClientFormatList = on_client_format_list;
        c->cliprdr->ClientFormatListResponse = on_client_format_list_response;
        c->cliprdr->ClientFormatDataRequest = on_client_data_request;
        c->cliprdr->ClientFormatDataResponse = on_client_data_response;
        c->cliprdr->ClientFileContentsResponse = on_client_file_contents;
        c->cliprdr->ClientFileContentsRequest = on_client_file_contents_request;
        if (c->cliprdr->Start(c->cliprdr) != CHANNEL_RC_OK) return FALSE;
    }
    // Milestone 102: a client's redirected drive (the shared folder).
    if (WTSVirtualChannelManagerIsChannelJoined(c->vcm, RDPDR_SVC_CHANNEL_NAME)) {
        c->rdpdr = rdpdr_server_context_new(c->vcm);
        if (!c->rdpdr) return FALSE;
        c->rdpdr->rdpcontext = client->context;
        c->rdpdr->supported = RDPDR_DTYP_FILESYSTEM;
        c->rdpdr->OnDriveCreate = on_drive_create;
        c->rdpdr->OnDriveDelete = on_drive_delete;
        c->rdpdr->OnDriveOpenFileComplete = on_open_done;
        c->rdpdr->OnDriveReadFileComplete = on_read_done;
        c->rdpdr->OnDriveWriteFileComplete = on_write_done;
        c->rdpdr->OnDriveCloseFileComplete = on_close_done;
        if (c->rdpdr->Start(c->rdpdr) != CHANNEL_RC_OK) return FALSE;
    }
    return TRUE;
}

BOOL on_activate(freerdp_peer* client) { return draw(client); }

BOOL context_new(freerdp_peer* client, rdpContext* ctx) {
    PeerContext* c = pctx(ctx);
    c->cliprdr = nullptr;
    c->rdpdr = nullptr;
    c->vcm = WTSOpenServerA(reinterpret_cast<LPSTR>(client->context));
    return c->vcm && c->vcm != INVALID_HANDLE_VALUE;
}

void context_free(freerdp_peer*, rdpContext* ctx) {
    PeerContext* c = pctx(ctx);
    if (c->cliprdr) {
        c->cliprdr->Stop(c->cliprdr);
        cliprdr_server_context_free(c->cliprdr);
    }
    if (c->rdpdr) {
        c->rdpdr->Stop(c->rdpdr);
        rdpdr_server_context_free(c->rdpdr);
    }
    if (c->vcm) WTSCloseServer(c->vcm);
}

// The client's capabilities arrived (Confirm Active). gnome-remote-desktop closes here
// when the client did not advertise the graphics pipeline; so does `gfxonly on`.
BOOL on_capabilities(freerdp_peer* client) {
    g_setups.fetch_add(1);
    if (g_gfx_only.load() && !freerdp_settings_get_bool(client->context->settings, FreeRDP_SupportGraphicsPipeline)) {
        return FALSE;
    }
    return TRUE;
}

void peer_loop(freerdp_peer* client) {
    Peer self;
    self.client = client;
    client->ContextSize = sizeof(PeerContext);
    client->ContextNew = context_new;
    client->ContextFree = context_free;
    if (!freerdp_peer_context_new(client)) { freerdp_peer_free(client); return; }
    pctx(client->context)->peer = &self;
    rdpSettings* st = client->context->settings;
    rdpPrivateKey* key = freerdp_key_new_from_file(g_key);
    rdpCertificate* cert = freerdp_certificate_new_from_file(g_cert);
    bool ok = key && cert
        && freerdp_settings_set_pointer_len(st, FreeRDP_RdpServerRsaKey, key, 1)
        && freerdp_settings_set_pointer_len(st, FreeRDP_RdpServerCertificate, cert, 1)
        && freerdp_settings_set_bool(st, FreeRDP_RdpSecurity, TRUE)
        && freerdp_settings_set_bool(st, FreeRDP_TlsSecurity, TRUE)
        && freerdp_settings_set_bool(st, FreeRDP_NlaSecurity, FALSE)
        && freerdp_settings_set_bool(st, FreeRDP_ExtSecurity, FALSE)
        && freerdp_settings_set_uint32(st, FreeRDP_EncryptionLevel, ENCRYPTION_LEVEL_CLIENT_COMPATIBLE)
        && freerdp_settings_set_uint32(st, FreeRDP_ColorDepth, 32)
        && freerdp_settings_set_bool(st, FreeRDP_RefreshRect, TRUE)
        && freerdp_settings_set_bool(st, FreeRDP_SuppressOutput, TRUE)
        && freerdp_settings_set_uint32(st, FreeRDP_MultifragMaxRequestSize, 0xFFFFFF);
    if (ok) {
        client->PostConnect = on_post_connect;
        client->Activate = on_activate;
        client->Capabilities = on_capabilities;
        rdpInput* in = client->context->input;
        in->KeyboardEvent = on_keyboard;
        in->UnicodeKeyboardEvent = on_unicode;
        in->MouseEvent = on_mouse;
        in->ExtendedMouseEvent = on_ext_mouse;
        in->SynchronizeEvent = on_sync;
        client->context->update->RefreshRect = on_refresh;
        client->context->update->SuppressOutput = on_suppress;
        ok = client->Initialize(client);
    }
    if (ok) {
        { std::lock_guard<std::mutex> g(g_mu); g_peers.insert(&self); }
        HANDLE handles[MAXIMUM_WAIT_OBJECTS] = {};
        while (!self.drop.load()) {
            DWORD n = client->GetEventHandles(client, handles, MAXIMUM_WAIT_OBJECTS - 1);
            if (n == 0) break;
            handles[n++] = WTSVirtualChannelManagerGetEventHandle(pctx(client->context)->vcm);
            if (WaitForMultipleObjects(n, handles, FALSE, 100) == WAIT_FAILED) break;
            if (client->CheckFileDescriptor(client) != TRUE) break;
            if (WTSVirtualChannelManagerCheckFileDescriptor(pctx(client->context)->vcm) != TRUE) break;
            if (int k = self.cursor.exchange(0)) send_cursor(client, k);
        }
        { std::lock_guard<std::mutex> g(g_mu); g_peers.erase(&self); }
        if (self.drop.load()) {
            // No Deactivate or Disconnect PDU: the client sees the socket close, as on
            // a network that went away.
            ::shutdown(static_cast<sock_t>(client->sockfd), SHUT_BOTH);
        } else {
            client->Disconnect(client);
        }
    }
    freerdp_peer_context_free(client);
    freerdp_peer_free(client);
}

BOOL on_accepted(freerdp_listener*, freerdp_peer* client) {
    std::thread(peer_loop, client).detach();
    return TRUE;
}

// ---- Control -----------------------------------------------------------------------

std::string run(const std::string& line) {
    std::string cmd = line.substr(0, line.find(' '));
    std::string arg = line.size() > cmd.size() ? line.substr(cmd.size() + 1) : "";
    if (cmd == "drivewrite" || cmd == "driveread") {
        // The drive's operations complete on the channel's thread, which may need g_mu.
        RdpdrServerContext* d = nullptr;
        {
            std::lock_guard<std::mutex> g(g_mu);
            if (!g_peers.empty()) d = pctx((*g_peers.begin())->client->context)->rdpdr;
        }
        return drive_command(d, cmd == "drivewrite", unhex(arg));
    }
    if (cmd == "drive") {
        std::lock_guard<std::mutex> g(g_drive_mu);
        return g_drive_name;
    }
    if (cmd == "clear") {
        std::lock_guard<std::mutex> g(g_drive_mu);
        g_drive_name = "-";
        g_drive_id = 0;
    }
    std::lock_guard<std::mutex> g(g_mu);
    if (cmd == "copyfiles") {
        g_server_files = true;
        g_served_sizes.store(0);
        g_served_ranges.store(0);
        for (Peer* p : g_peers) {
            auto* c = pctx(p->client->context)->cliprdr;
            if (c) (void)announce_files(c);
        }
        return "ok";
    }
    if (cmd == "served") return std::to_string(g_served_sizes.load()) + "," + std::to_string(g_served_ranges.load());
    if (cmd == "copy") {
        g_server_files = false;
        g_clip = unhex(arg);
        for (Peer* p : g_peers) {
            auto* c = pctx(p->client->context)->cliprdr;
            if (c) (void)announce(c, true);
        }
        return "ok";
    }
    if (cmd == "paste") {
        g_pasted = "-";
        for (Peer* p : g_peers) {
            auto* c = pctx(p->client->context)->cliprdr;
            if (!c) continue;
            CLIPRDR_FORMAT_DATA_REQUEST r{};
            r.common.msgType = CB_FORMAT_DATA_REQUEST;
            r.requestedFormatId = CF_UNICODE;
            (void)c->ServerFormatDataRequest(c, &r);
        }
        return "ok";
    }
    if (cmd == "pastefiles") {
        if (!g_files_id) return "nofiles";
        g_files = "-";
        g_files_pending = true;
        for (Peer* p : g_peers) {
            auto* c = pctx(p->client->context)->cliprdr;
            if (!c) continue;
            CLIPRDR_FORMAT_DATA_REQUEST r{};
            r.common.msgType = CB_FORMAT_DATA_REQUEST;
            r.requestedFormatId = g_files_id;
            (void)c->ServerFormatDataRequest(c, &r);
        }
        return "ok";
    }
    if (cmd == "files") return g_files;
    if (cmd == "pasted") return g_pasted == "-" || g_pasted == "fail" ? g_pasted : hex(g_pasted);
    if (cmd == "formats") return g_formats.empty() ? "-" : g_formats;
    if (cmd == "keys") {
        std::string out;
        for (auto& k : g_keys) { if (!out.empty()) out += " "; out += k; }
        return out.empty() ? "-" : out;
    }
    if (cmd == "clear") { g_pasted = "-"; g_files = "-"; g_formats.clear(); g_keys.clear(); g_pointer = "-"; g_mice.clear(); g_sync = "-"; g_audio = "-"; return "ok"; }
    if (cmd == "mice") {
        std::string out;
        for (auto& m : g_mice) { if (!out.empty()) out += " "; out += m; }
        return out.empty() ? "-" : out;
    }
    if (cmd == "sync") return g_sync;
    if (cmd == "audio") return g_audio;
    if (cmd == "gfxonly") { g_gfx_only.store(arg == "on"); g_setups.store(0); return "ok"; }
    if (cmd == "setups") return std::to_string(g_setups.load());
    if (cmd == "cursor") {
        int k = arg == "new" ? 1 : arg == "cached" ? 2 : arg == "null" ? 3 : arg == "default" ? 4 : 0;
        if (!k) return "unknown";
        for (Peer* p : g_peers) p->cursor.store(k);
        return "ok";
    }
    if (cmd == "drop") { for (Peer* p : g_peers) p->drop.store(true); return "ok"; }
    if (cmd == "peers") return std::to_string(g_peers.size());
    if (cmd == "pointer") return g_pointer;
    return "unknown";
}

void control(int port) {
    sock_t fd = ::socket(AF_INET, SOCK_STREAM, 0);
#if !defined(_WIN32)
    // On Windows SO_REUSEADDR would let another socket share the bound port.
    int one = 1;
    ::setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
#endif
    sockaddr_in a{};
    a.sin_family = AF_INET;
    a.sin_port = htons(static_cast<uint16_t>(port));
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (::bind(fd, reinterpret_cast<sockaddr*>(&a), sizeof a) != 0 || ::listen(fd, 8) != 0) {
        std::fprintf(stderr, "control port %d: %s\n", port, sock_error().c_str());
        std::exit(2);
    }
    for (;;) {
        sock_t c = ::accept(fd, nullptr, nullptr);
#if defined(_WIN32)
        if (c == INVALID_SOCKET) continue;
#else
        if (c < 0) continue;
#endif
        std::string line;
        char ch;
        while (::recv(c, &ch, 1, 0) == 1 && ch != '\n') if (ch != '\r') line += ch;
        std::string out;
        if (line.rfind("GET /", 0) == 0) {
            // The page in gui-e2e asks over HTTP: GET /<cmd>[/<arg>]. The headers are
            // read and dropped.
            std::string path = line.substr(5, line.find(' ', 5) - 5);
            size_t slash = path.find('/');
            std::string cmd = slash == std::string::npos ? path : path.substr(0, slash) + " " + path.substr(slash + 1);
            std::string hdr;
            while (::recv(c, &ch, 1, 0) == 1) {
                hdr += ch;
                if (hdr.size() >= 4 && hdr.compare(hdr.size() - 4, 4, "\r\n\r\n") == 0) break;
            }
            std::string body = run(cmd);
            out = "HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nContent-Length: "
                + std::to_string(body.size()) + "\r\nConnection: close\r\n\r\n" + body;
        } else {
            out = run(line) + "\n";
        }
        (void)::send(c, out.data(), static_cast<int>(out.size()), 0);
        close_sock(c);
    }
}

}  // namespace

int main(int argc, char** argv) {
    int port = 0, ctl = 0;
    for (int i = 1; i < argc; i++) {
        std::string a = argv[i];
        if (a.rfind("--port=", 0) == 0) port = std::atoi(a.c_str() + 7);
        else if (a.rfind("--control=", 0) == 0) ctl = std::atoi(a.c_str() + 10);
        else if (a.rfind("--cert=", 0) == 0) g_cert = argv[i] + 7;
        else if (a.rfind("--key=", 0) == 0) g_key = argv[i] + 6;
    }
    if (!port || !ctl || !g_cert || !g_key) {
        std::fprintf(stderr, "usage: %s --port=N --control=M --cert=FILE --key=FILE\n", argv[0]);
        return 2;
    }
    if (!std::getenv("FLINT_TESTSERVER_DEBUG")) WLog_SetLogLevel(WLog_GetRoot(), WLOG_OFF);
#if defined(_WIN32)
    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) return 1;
#endif
    if (!WTSRegisterWtsApiFunctionTable(FreeRDP_InitWtsApi())) return 1;
    winpr_InitializeSSL(WINPR_SSL_INIT_DEFAULT);
    std::thread(control, ctl).detach();
    freerdp_listener* l = freerdp_listener_new();
    l->PeerAccepted = on_accepted;
    if (!l->Open(l, "127.0.0.1", static_cast<UINT16>(port))) {
        std::fprintf(stderr, "port %d: could not listen\n", port);
        return 2;
    }
    std::printf("listening %d control %d\n", port, ctl);
    std::fflush(stdout);
    HANDLE handles[32];
    for (;;) {
        DWORD n = l->GetEventHandles(l, handles, 32);
        if (n == 0 || WaitForMultipleObjects(n, handles, FALSE, INFINITE) == WAIT_FAILED) break;
        if (l->CheckFileDescriptor(l) != TRUE) break;
    }
    l->Close(l);
    freerdp_listener_free(l);
    return 0;
}
