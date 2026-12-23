// CFIRE-UPSTREAM: CFI-008, CF-213
//
// The relay's WebSocket on Apple systems (Flint mobile, mobile milestone 14): one
// URLSessionWebSocketTask, so the system does TLS with its own trust store (cfire's TLS
// loads OpenSSL with dlopen, which iOS has none of: CFI-008), the token goes in
// `Authorization` at the upgrade, and a refused upgrade gives back its HTTP status
// (cfire's client can do neither: CF-213). Blocking calls over the task's callbacks, for
// application/relay_client.cf's turns.
//
// Objective-C++ only: cfire builds a program that imports ext:webui as Objective-C++
// with ARC on iOS and macOS (the app, and the desktop's GUI). Built as plain C++, every
// call answers "unavailable" (rc 5), so the package still compiles there.
//
// The token is copied into the request's header only, never into a message or a log.
//
// open's codes: 0 open, 1 refused (`status` holds the HTTP status), 2 unreachable,
// 3 timed out, 4 TLS, 5 anything else. recv's: 0 a text frame, 1 nothing within the
// wait, 2 the socket ended (`close_code`, 0 when no close frame came).
#pragma once
#include <cstdint>
#include <memory>
#include <string>

#if defined(__OBJC__)
#import <Foundation/Foundation.h>
#include <chrono>
#include <condition_variable>
#include <deque>
#include <mutex>
#endif

namespace flint_apple_ws {

#if defined(__OBJC__)

struct State {
    std::mutex mu;
    std::condition_variable cv;
    bool opened = false;
    bool ended = false;
    // didCompleteWithError ran: the status and the error are known.
    bool completed = false;
    std::int64_t close_code = 0;
    std::int64_t status = 0;
    long error_code = 0;
    std::deque<std::string> inbox;
};

}  // namespace flint_apple_ws

@interface FlintRelaySocketDelegate : NSObject <NSURLSessionWebSocketDelegate>
@property(nonatomic, assign) std::shared_ptr<flint_apple_ws::State> state;
@end

#if !defined(FLINT_OBJC_APART) || defined(FLINT_OBJC_CLASSES)  // CFIRE-UPSTREAM: CF-264
@implementation FlintRelaySocketDelegate
- (void)URLSession:(NSURLSession*)session webSocketTask:(NSURLSessionWebSocketTask*)task didOpenWithProtocol:(NSString*)protocol {
    (void)session; (void)task; (void)protocol;
    auto st = self.state;
    std::lock_guard<std::mutex> g(st->mu);
    st->opened = true;
    st->status = 101;
    st->cv.notify_all();
}
- (void)URLSession:(NSURLSession*)session webSocketTask:(NSURLSessionWebSocketTask*)task didCloseWithCode:(NSURLSessionWebSocketCloseCode)code reason:(NSData*)reason {
    (void)session; (void)task; (void)reason;
    auto st = self.state;
    std::lock_guard<std::mutex> g(st->mu);
    st->ended = true;
    st->close_code = static_cast<std::int64_t>(code);
    st->cv.notify_all();
}
- (void)URLSession:(NSURLSession*)session task:(NSURLSessionTask*)task didCompleteWithError:(NSError*)error {
    (void)session;
    auto st = self.state;
    std::lock_guard<std::mutex> g(st->mu);
    if ([task.response isKindOfClass:[NSHTTPURLResponse class]]) {
        long code = ((NSHTTPURLResponse*)task.response).statusCode;
        if (code != 101 || !st->opened) st->status = code;
    }
    if (error != nil) st->error_code = static_cast<long>(error.code);
    if (st->close_code == 0 && [task isKindOfClass:[NSURLSessionWebSocketTask class]]) {
        st->close_code = static_cast<std::int64_t>(((NSURLSessionWebSocketTask*)task).closeCode);
    }
    st->ended = true;
    st->completed = true;
    st->cv.notify_all();
}
@end
#endif

namespace flint_apple_ws {

struct Socket {
    std::mutex mu;
    std::shared_ptr<State> state;
    NSURLSession* session = nil;
    NSURLSessionWebSocketTask* task = nil;

    ~Socket() { drop(1001); }

    void drop(std::int64_t code) {
        NSURLSession* s = nil;
        NSURLSessionWebSocketTask* t = nil;
        {
            std::lock_guard<std::mutex> g(mu);
            s = session;
            t = task;
            session = nil;
            task = nil;
        }
        if (t != nil) [t cancelWithCloseCode:static_cast<NSURLSessionWebSocketCloseCode>(code) reason:nil];
        // A session keeps its delegate until invalidated.
        if (s != nil) [s invalidateAndCancel];
    }

    // Keeps one receive pending: each frame goes to the inbox, then the next is asked for.
    static void arm(NSURLSessionWebSocketTask* t, std::shared_ptr<State> st) {
        [t receiveMessageWithCompletionHandler:^(NSURLSessionWebSocketMessage* m, NSError* e) {
            if (e != nil || m == nil) {
                std::lock_guard<std::mutex> g(st->mu);
                st->ended = true;
                if (st->close_code == 0) st->close_code = static_cast<std::int64_t>(t.closeCode);
                st->cv.notify_all();
                return;
            }
            {
                std::lock_guard<std::mutex> g(st->mu);
                if (m.type == NSURLSessionWebSocketMessageTypeString && m.string != nil) {
                    st->inbox.emplace_back(m.string.UTF8String);
                } else if (m.data != nil) {
                    st->inbox.emplace_back(static_cast<const char*>(m.data.bytes), m.data.length);
                }
                st->cv.notify_all();
            }
            Socket::arm(t, st);
        }];
    }
};

inline int classify(long code) {
    switch (code) {
        case NSURLErrorBadServerResponse: return 1;
        case NSURLErrorTimedOut: return 3;
        case NSURLErrorCannotFindHost:
        case NSURLErrorCannotConnectToHost:
        case NSURLErrorNetworkConnectionLost:
        case NSURLErrorDNSLookupFailed:
        case NSURLErrorNotConnectedToInternet:
        case NSURLErrorInternationalRoamingOff:
        case NSURLErrorCallIsActive:
        case NSURLErrorDataNotAllowed:
            return 2;
        case NSURLErrorSecureConnectionFailed:
        case NSURLErrorServerCertificateHasBadDate:
        case NSURLErrorServerCertificateUntrusted:
        case NSURLErrorServerCertificateHasUnknownRoot:
        case NSURLErrorServerCertificateNotYetValid:
        case NSURLErrorClientCertificateRejected:
        case NSURLErrorClientCertificateRequired:
        case NSURLErrorAppTransportSecurityRequiresSecureConnection:
            return 4;
        default: return 5;
    }
}

inline int open(std::shared_ptr<Socket> sock, const std::string& url, const std::string& token,
                std::int64_t timeout_ms, std::int64_t& status, std::string& detail) {
    status = 0;
    detail.clear();
    sock->drop(1001);
    NSURL* u = [NSURL URLWithString:[NSString stringWithUTF8String:url.c_str()]];
    if (u == nil) { detail = "not a URL"; return 5; }
    NSMutableURLRequest* rq = [NSMutableURLRequest requestWithURL:u];
    rq.timeoutInterval = static_cast<double>(timeout_ms) / 1000.0;
    NSString* auth = [@"Bearer " stringByAppendingString:[NSString stringWithUTF8String:token.c_str()]];
    [rq setValue:auth forHTTPHeaderField:@"Authorization"];
    NSURLSessionConfiguration* cfg = [NSURLSessionConfiguration ephemeralSessionConfiguration];
    cfg.timeoutIntervalForRequest = rq.timeoutInterval;
    cfg.HTTPCookieStorage = nil;
    cfg.URLCache = nil;
    auto st = std::make_shared<State>();
    FlintRelaySocketDelegate* d = [[FlintRelaySocketDelegate alloc] init];
    d.state = st;
    NSOperationQueue* q = [[NSOperationQueue alloc] init];
    q.maxConcurrentOperationCount = 1;
    NSURLSession* s = [NSURLSession sessionWithConfiguration:cfg delegate:d delegateQueue:q];
    NSURLSessionWebSocketTask* t = [s webSocketTaskWithRequest:rq];
    t.maximumMessageSize = 65536;
    {
        std::lock_guard<std::mutex> g(sock->mu);
        sock->state = st;
        sock->session = s;
        sock->task = t;
    }
    [t resume];
    Socket::arm(t, st);
    std::unique_lock<std::mutex> lk(st->mu);
    bool done = st->cv.wait_for(lk, std::chrono::milliseconds(timeout_ms), [&] { return st->opened || st->completed; });
    if (st->opened && !st->ended) {
        status = 101;
        return 0;
    }
    long err = st->error_code;
    status = st->status;
    lk.unlock();
    sock->drop(1001);
    if (!done) { detail = "no answer within the wait"; return 3; }
    if (status > 0 && status != 101) { detail = "HTTP " + std::to_string(status); return 1; }
    detail = "NSURLErrorDomain " + std::to_string(err);
    int rc = classify(err);
    return rc == 1 ? 5 : rc;
}

inline int send(std::shared_ptr<Socket> sock, const std::string& text) {
    NSURLSessionWebSocketTask* t = nil;
    std::shared_ptr<State> st;
    {
        std::lock_guard<std::mutex> g(sock->mu);
        t = sock->task;
        st = sock->state;
    }
    if (t == nil || !st) return 1;
    {
        std::lock_guard<std::mutex> g(st->mu);
        if (st->ended) return 1;
    }
    NSURLSessionWebSocketMessage* m = [[NSURLSessionWebSocketMessage alloc]
        initWithString:[[NSString alloc] initWithBytes:text.data() length:text.size() encoding:NSUTF8StringEncoding]];
    dispatch_semaphore_t sem = dispatch_semaphore_create(0);
    __block bool ok = false;
    [t sendMessage:m completionHandler:^(NSError* e) {
        ok = (e == nil);
        dispatch_semaphore_signal(sem);
    }];
    if (dispatch_semaphore_wait(sem, dispatch_time(DISPATCH_TIME_NOW, 10 * NSEC_PER_SEC)) != 0) return 1;
    return ok ? 0 : 1;
}

inline int recv(std::shared_ptr<Socket> sock, std::int64_t timeout_ms, std::string& out, std::int64_t& close_code) {
    out.clear();
    close_code = 0;
    std::shared_ptr<State> st;
    {
        std::lock_guard<std::mutex> g(sock->mu);
        st = sock->state;
    }
    if (!st) return 2;
    std::unique_lock<std::mutex> lk(st->mu);
    st->cv.wait_for(lk, std::chrono::milliseconds(timeout_ms), [&] { return !st->inbox.empty() || st->ended; });
    if (!st->inbox.empty()) {
        out = std::move(st->inbox.front());
        st->inbox.pop_front();
        return 0;
    }
    if (st->ended) {
        close_code = st->close_code;
        return 2;
    }
    return 1;
}

inline void shut(std::shared_ptr<Socket> sock, std::int64_t code) { sock->drop(code); }

// URLSessionWebSocketTask is always there (milestone 108's check is libcurl's).
inline bool supported() { return true; }

#else  // not Objective-C++

struct Socket {};

inline int open(std::shared_ptr<Socket>, const std::string&, const std::string&, std::int64_t,
                std::int64_t& status, std::string& detail) {
    status = 0;
    detail = "unavailable: needs an Objective-C++ build";
    return 5;
}
inline int send(std::shared_ptr<Socket>, const std::string&) { return 1; }
inline int recv(std::shared_ptr<Socket>, std::int64_t, std::string& out, std::int64_t& close_code) {
    out.clear();
    close_code = 0;
    return 2;
}
inline void shut(std::shared_ptr<Socket>, std::int64_t) {}

inline bool supported() { return false; }

#endif

}  // namespace flint_apple_ws
