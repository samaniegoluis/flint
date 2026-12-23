// CFIRE-UPSTREAM: CF-264
// The one place the desktop app's Objective-C classes are compiled on macOS: the headers
// leave their @implementation out of every cfire unit (FLINT_OBJC_APART), and
// scripts/build-gui.sh compiles this file once, into build/objc/flint_objc.a.
#define FLINT_OBJC_CLASSES
#include "flint_gui.hpp"
#include "flint_monitors.hpp"
