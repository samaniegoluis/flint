#!/usr/bin/env bash
# CF-240: fixed when the test passes (PASS); open while the fake is refused with
# cfire/UNSATISFIED-CONSTRAINT ("returns 'ports::Reply!', interface expects 'Reply!'").
cd "$(dirname "$0")/app"
cfire test 2>&1 | grep -E 'PASS \(|UNSATISFIED-CONSTRAINT' | head -1
