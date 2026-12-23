// CFIRE-UPSTREAM: CFI-008
//
// One HTTP request on Apple systems (Flint mobile, mobile milestone 16): an
// NSURLSession data task on an ephemeral session, so the system does TLS with its own
// trust store (cfire's https loads OpenSSL with dlopen, which iOS has none of: CFI-008).
// Blocks until the reply or the deadline. The token goes into `Authorization` only,
// never into a detail or a log.
//
// Codes: 0 a reply (`status`, `body`), 2 unreachable, 3 timed out, 4 TLS, 5 anything
// else. Objective-C++ only (the app imports ext:webui); a plain C++ build answers 5.
#pragma once
#include <cstdint>
#include <string>

#if defined(__OBJC__)
#import <Foundation/Foundation.h>
#endif

namespace flint_apple_http {

#if defined(__OBJC__)

inline int classify(long code) {
    switch (code) {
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

inline int request(const std::string& method, const std::string& url, const std::string& token,
                   const std::string& body, std::int64_t timeout_ms, std::int64_t& status,
                   std::string& reply, std::string& detail) {
    status = 0;
    reply.clear();
    detail.clear();
    NSURL* u = [NSURL URLWithString:[NSString stringWithUTF8String:url.c_str()]];
    if (u == nil) { detail = "not a URL"; return 5; }
    NSMutableURLRequest* rq = [NSMutableURLRequest requestWithURL:u];
    rq.HTTPMethod = [NSString stringWithUTF8String:method.c_str()];
    rq.timeoutInterval = static_cast<double>(timeout_ms) / 1000.0;
    if (!token.empty()) {
        NSString* auth = [@"Bearer " stringByAppendingString:[NSString stringWithUTF8String:token.c_str()]];
        [rq setValue:auth forHTTPHeaderField:@"Authorization"];
    }
    if (!body.empty()) {
        rq.HTTPBody = [NSData dataWithBytes:body.data() length:body.size()];
        [rq setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    }
    NSURLSessionConfiguration* cfg = [NSURLSessionConfiguration ephemeralSessionConfiguration];
    cfg.timeoutIntervalForRequest = rq.timeoutInterval;
    cfg.timeoutIntervalForResource = rq.timeoutInterval;
    cfg.HTTPCookieStorage = nil;
    cfg.URLCache = nil;
    NSURLSession* s = [NSURLSession sessionWithConfiguration:cfg];
    dispatch_semaphore_t sem = dispatch_semaphore_create(0);
    __block long code = 0;
    __block long err = 0;
    __block NSData* got = nil;
    NSURLSessionDataTask* t = [s dataTaskWithRequest:rq completionHandler:^(NSData* d, NSURLResponse* r, NSError* e) {
        if (e != nil) err = static_cast<long>(e.code);
        if ([r isKindOfClass:[NSHTTPURLResponse class]]) code = ((NSHTTPURLResponse*)r).statusCode;
        got = d;
        dispatch_semaphore_signal(sem);
    }];
    [t resume];
    // The task's own deadline answers first; this one only guards against a lost callback.
    long waited = dispatch_semaphore_wait(sem, dispatch_time(DISPATCH_TIME_NOW, (timeout_ms + 2000) * NSEC_PER_MSEC));
    [s invalidateAndCancel];
    if (waited != 0) { detail = "no answer within the wait"; return 3; }
    if (err != 0 && code == 0) {
        detail = "NSURLErrorDomain " + std::to_string(err);
        return classify(err);
    }
    status = code;
    if (got != nil) reply.assign(static_cast<const char*>(got.bytes), got.length);
    return 0;
}

#else

inline int request(const std::string&, const std::string&, const std::string&, const std::string&,
                   std::int64_t, std::int64_t& status, std::string& reply, std::string& detail) {
    status = 0;
    reply.clear();
    detail = "unavailable";
    return 5;
}

#endif

// For .cf (milestone 113): request's texts as one value (CF-255).
struct Reply {
    int rc = 0;
    std::int64_t status = 0;
    std::string body;
    std::string err;
};

inline Reply requested(const std::string& method, const std::string& url, const std::string& token,
                       const std::string& body, std::int64_t timeout_ms) {
    Reply r;
    r.rc = request(method, url, token, body, timeout_ms, r.status, r.body, r.err);
    return r;
}

}  // namespace flint_apple_http
