#!/usr/bin/env bash
# CF-236: fixed when the comparison builds and holds (BUILT); open while the backend
# rejects it (cfire/INTERNAL-BACKEND-ERROR). If Sema comes to refuse the comparison with
# a diagnostic of its own, run.sh still says open: read the line, that ends the entry too.
cd "$(dirname "$0")"
cfire run main.cf 2>&1 | grep -E 'BUILT|WRONG|cfire/INTERNAL-BACKEND-ERROR|error:' | head -1
