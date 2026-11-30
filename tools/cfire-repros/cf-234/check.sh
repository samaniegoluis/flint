#!/usr/bin/env bash
# CF-234: fixed when the program builds (BUILT); open while the backend rejects what
# Sema accepted (cfire/INTERNAL-BACKEND-ERROR).
cd "$(dirname "$0")"
cfire check main.cf 2>&1 | tail -1
cfire run main.cf 2>&1 | grep -E 'BUILT|cfire/INTERNAL-BACKEND-ERROR' | head -1
