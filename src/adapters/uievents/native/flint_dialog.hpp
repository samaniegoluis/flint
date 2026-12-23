// CFIRE-UPSTREAM: CF-077
//
// Open and save file dialogs on Linux (src/adapters/uievents/dialogs.cf). ext:webui's
// open_file_dialog / save_file_dialog are macOS-only and return "" elsewhere without
// showing anything (CF-077), so on Linux this shim runs a GTK 3 file chooser, modal over
// the app window, the way NSOpenPanel/NSSavePanel run on macOS. Called from a webui
// binding, which runs on the GTK main thread.
//
// Windows: cfire's Windows backend has its own one-file dialogs (GetOpenFileNameW /
// GetSaveFileNameW, owned by the app window), so native() stays false there and the GUI
// driver calls ext:webui's, as on macOS.
//
// CFIRE-UPSTREAM: CF-241
// choose_many() is the open dialog that selects several files (milestone 96), on every
// system: ext:webui's open_file_dialog returns one path. macOS runs an NSOpenPanel with
// allowsMultipleSelection, Linux the GTK chooser with select_multiple, Windows an
// IFileOpenDialog with FOS_ALLOWMULTISELECT (no path buffer to outgrow, unlike
// GetOpenFileNameW's). Called from a webui binding, on the UI thread.
#pragma once

#include <cstdlib>
#include <string>
#include <string_view>
#include <vector>

#if defined(__linux__)
#include <gtk/gtk.h>
#elif defined(__APPLE__) && defined(__OBJC__)
#import <AppKit/AppKit.h>
#elif defined(_WIN32)
#include <windows.h>
// CFIRE-UPSTREAM: CF-228 (as in flint_clipboard.hpp: <shobjidl.h> takes <commctrl.h> too)
#ifndef NEAR
#define NEAR
#endif
#ifndef FAR
#define FAR
#endif
#include <shobjidl.h>
#endif

namespace flint_dialog {

// True where this shim shows the dialog itself; elsewhere the caller uses ext:webui's.
inline bool native() {
#if defined(__linux__)
    return true;
#else
    return false;
#endif
}

#if defined(__linux__)
// The active app window, for a modal chooser.
inline GtkWindow* gtk_parent() {
    GtkWindow* parent = nullptr;
    GList* tops = gtk_window_list_toplevels();
    for (GList* l = tops; l; l = l->next) {
        if (gtk_window_is_active(GTK_WINDOW(l->data))) {
            parent = GTK_WINDOW(l->data);
            break;
        }
    }
    if (!parent && tops) parent = GTK_WINDOW(tops->data);
    g_list_free(tops);
    return parent;
}
#endif

inline bool headless() {
    const char* h = std::getenv("CFIRE_HEADLESS_TEST");
    return h && std::string(h) == "1";
}

// `save` picks a file to create (with `default_name` filled in), otherwise an existing
// file to open. Returns the chosen path, or "" when cancelled.
inline std::string choose(bool save, const std::string& title, const std::string& default_name) {
#if defined(__linux__)
    if (headless()) return "";
    GtkWindow* parent = gtk_parent();
    GtkWidget* d = gtk_file_chooser_dialog_new(
        title.c_str(), parent, save ? GTK_FILE_CHOOSER_ACTION_SAVE : GTK_FILE_CHOOSER_ACTION_OPEN,
        "_Cancel", GTK_RESPONSE_CANCEL, save ? "_Save" : "_Open", GTK_RESPONSE_ACCEPT, nullptr);
    GtkFileChooser* fc = GTK_FILE_CHOOSER(d);
    gtk_window_set_modal(GTK_WINDOW(d), TRUE);
    gtk_file_chooser_set_local_only(fc, TRUE);
    if (save) {
        gtk_file_chooser_set_do_overwrite_confirmation(fc, TRUE);
        gtk_file_chooser_set_current_folder(fc, g_get_home_dir());
        if (!default_name.empty()) gtk_file_chooser_set_current_name(fc, default_name.c_str());
    }
    std::string out;
    if (gtk_dialog_run(GTK_DIALOG(d)) == GTK_RESPONSE_ACCEPT) {
        if (char* p = gtk_file_chooser_get_filename(fc)) {
            out = p;
            g_free(p);
        }
    }
    gtk_widget_destroy(d);
    return out;
#else
    (void)save;
    (void)title;
    (void)default_name;
    return "";
#endif
}

#if defined(_WIN32)
inline std::string win_utf8(const wchar_t* w) {
    int n = ::WideCharToMultiByte(CP_UTF8, 0, w, -1, nullptr, 0, nullptr, nullptr);
    if (n <= 1) return "";
    std::string out(static_cast<size_t>(n - 1), '\0');
    ::WideCharToMultiByte(CP_UTF8, 0, w, -1, out.data(), n, nullptr, nullptr);
    return out;
}

inline std::wstring win_wide(const std::string& s) {
    int n = ::MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, nullptr, 0);
    if (n <= 1) return L"";
    std::wstring out(static_cast<size_t>(n - 1), L'\0');
    ::MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, out.data(), n);
    return out;
}
#endif

// Files to open, several allowed (CF-241); none when cancelled. Folders are not offered.
inline std::vector<std::string> choose_many(const std::string& title) {
    std::vector<std::string> out;
    if (headless()) return out;
#if defined(__linux__)
    GtkWidget* d = gtk_file_chooser_dialog_new(
        title.c_str(), gtk_parent(), GTK_FILE_CHOOSER_ACTION_OPEN,
        "_Cancel", GTK_RESPONSE_CANCEL, "_Open", GTK_RESPONSE_ACCEPT, nullptr);
    GtkFileChooser* fc = GTK_FILE_CHOOSER(d);
    gtk_window_set_modal(GTK_WINDOW(d), TRUE);
    gtk_file_chooser_set_local_only(fc, TRUE);
    gtk_file_chooser_set_select_multiple(fc, TRUE);
    if (gtk_dialog_run(GTK_DIALOG(d)) == GTK_RESPONSE_ACCEPT) {
        GSList* names = gtk_file_chooser_get_filenames(fc);
        for (GSList* l = names; l; l = l->next) {
            out.emplace_back(static_cast<char*>(l->data));
            g_free(l->data);
        }
        g_slist_free(names);
    }
    gtk_widget_destroy(d);
#elif defined(__APPLE__) && defined(__OBJC__)
    @autoreleasepool {
        NSOpenPanel* panel = [NSOpenPanel openPanel];
        NSString* t = [NSString stringWithUTF8String:title.c_str()];
        [panel setTitle:t];
        [panel setMessage:t];
        [panel setCanChooseFiles:YES];
        [panel setCanChooseDirectories:NO];
        [panel setAllowsMultipleSelection:YES];
        if ([panel runModal] == NSModalResponseOK) {
            for (NSURL* url in [panel URLs]) {
                if (url && url.path) out.emplace_back([url.path UTF8String]);
            }
        }
    }
#elif defined(_WIN32)
    // The UI thread already holds an apartment (WebView2's); a second init only counts.
    HRESULT init = ::CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
    IFileOpenDialog* d = nullptr;
    if (SUCCEEDED(::CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&d)))) {
        FILEOPENDIALOGOPTIONS opts = 0;
        d->GetOptions(&opts);
        d->SetOptions(opts | FOS_ALLOWMULTISELECT | FOS_FILEMUSTEXIST | FOS_FORCEFILESYSTEM | FOS_NOCHANGEDIR);
        std::wstring wt = win_wide(title);
        d->SetTitle(wt.c_str());
        if (SUCCEEDED(d->Show(::GetActiveWindow()))) {
            IShellItemArray* items = nullptr;
            if (SUCCEEDED(d->GetResults(&items)) && items) {
                DWORD n = 0;
                items->GetCount(&n);
                for (DWORD i = 0; i < n; i++) {
                    IShellItem* it = nullptr;
                    if (FAILED(items->GetItemAt(i, &it)) || !it) continue;
                    PWSTR p = nullptr;
                    if (SUCCEEDED(it->GetDisplayName(SIGDN_FILESYSPATH, &p)) && p) {
                        out.push_back(win_utf8(p));
                        ::CoTaskMemFree(p);
                    }
                    it->Release();
                }
                items->Release();
            }
        }
        d->Release();
    }
    if (SUCCEEDED(init)) ::CoUninitialize();
#else
    (void)title;
#endif
    return out;
}

// Milestone 102 (CF-241): a folder, on every system (ext:webui has no folder dialog):
// NSOpenPanel for directories, GTK's SELECT_FOLDER chooser, IFileOpenDialog with
// FOS_PICKFOLDERS. "" when cancelled; never shown under the headless tests.
inline std::string choose_folder(const std::string& title) {
    std::string out;
    if (headless()) return out;
#if defined(__linux__)
    GtkWidget* d = gtk_file_chooser_dialog_new(
        title.c_str(), gtk_parent(), GTK_FILE_CHOOSER_ACTION_SELECT_FOLDER,
        "_Cancel", GTK_RESPONSE_CANCEL, "_Choose", GTK_RESPONSE_ACCEPT, nullptr);
    GtkFileChooser* fc = GTK_FILE_CHOOSER(d);
    gtk_window_set_modal(GTK_WINDOW(d), TRUE);
    gtk_file_chooser_set_local_only(fc, TRUE);
    gtk_file_chooser_set_create_folders(fc, TRUE);
    if (gtk_dialog_run(GTK_DIALOG(d)) == GTK_RESPONSE_ACCEPT) {
        if (char* p = gtk_file_chooser_get_filename(fc)) {
            out = p;
            g_free(p);
        }
    }
    gtk_widget_destroy(d);
#elif defined(__APPLE__) && defined(__OBJC__)
    @autoreleasepool {
        NSOpenPanel* panel = [NSOpenPanel openPanel];
        NSString* t = [NSString stringWithUTF8String:title.c_str()];
        [panel setTitle:t];
        [panel setMessage:t];
        [panel setCanChooseFiles:NO];
        [panel setCanChooseDirectories:YES];
        [panel setCanCreateDirectories:YES];
        [panel setAllowsMultipleSelection:NO];
        if ([panel runModal] == NSModalResponseOK) {
            NSURL* url = [[panel URLs] firstObject];
            if (url && url.path) out = [url.path UTF8String];
        }
    }
#elif defined(_WIN32)
    HRESULT init = ::CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
    IFileOpenDialog* d = nullptr;
    if (SUCCEEDED(::CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&d)))) {
        FILEOPENDIALOGOPTIONS opts = 0;
        d->GetOptions(&opts);
        d->SetOptions(opts | FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST | FOS_NOCHANGEDIR);
        std::wstring wt = win_wide(title);
        d->SetTitle(wt.c_str());
        if (SUCCEEDED(d->Show(::GetActiveWindow()))) {
            IShellItem* it = nullptr;
            if (SUCCEEDED(d->GetResult(&it)) && it) {
                PWSTR p = nullptr;
                if (SUCCEEDED(it->GetDisplayName(SIGDN_FILESYSPATH, &p)) && p) {
                    out = win_utf8(p);
                    ::CoTaskMemFree(p);
                }
                it->Release();
            }
        }
        d->Release();
    }
    if (SUCCEEDED(init)) ::CoUninitialize();
#else
    (void)title;
#endif
    if (out.find('\n') != std::string::npos) return "";
    return out;
}

// choose_many()'s paths one per line, for the cfire side; a name holding a newline
// (legal on Linux and macOS, never a real upload) is left out rather than split.
inline std::string choose_many_text(const std::string& title) {
    std::string out;
    for (const auto& p : choose_many(title)) {
        if (p.empty() || p.find('\n') != std::string::npos) continue;
        if (!out.empty()) out += '\n';
        out += p;
    }
    return out;
}

// CFIRE-UPSTREAM: CF-252 (a .cf method of the same name exists, and the call binds to it)
inline std::string folder_chosen(std::string_view title) { return choose_folder(std::string(title)); }

}  // namespace flint_dialog
