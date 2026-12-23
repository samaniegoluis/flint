// CFIRE-UPSTREAM: CF-266
// Binds a page's call whose errors reach the page as their message alone. See ../webuirpc.cf.
#pragma once
#include "core/webui.hpp"
#include <expected>
#include <string>

namespace flint_webui_rpc {

// `b` is webuirpc.cf's Binding: one struct, because a function value passed to a C++
// function on its own is formatted as text, and a `str` beside a template is CF-253.
template <typename Binding>
inline void bind_untraced(cfire::webui::App& app, const Binding& b) {
    app.bind_raw(b.name, [f = b.handler](cfire::str_ref params) -> std::expected<std::string, cfire::Error> {
        auto r = f(params);
        if (r.has_value()) return r;
        return std::unexpected(cfire::Error(r.error().message(), r.error().code()));
    });
}

}  // namespace flint_webui_rpc
