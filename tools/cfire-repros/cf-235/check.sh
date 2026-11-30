#!/usr/bin/env bash
# CF-235: fixed when the interpolation is made (BUILT); open while it stays text
# (LITERAL) or the backend rejects it (cfire/INTERNAL-BACKEND-ERROR). If Sema comes to
# refuse the string with a diagnostic of its own, run.sh still says open: read the line,
# that ends the entry too.
cd "$(dirname "$0")"
cfire run main.cf 2>&1 | grep -E 'BUILT|LITERAL|cfire/INTERNAL-BACKEND-ERROR|error:' | head -1
