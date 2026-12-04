#!/bin/bash
# The desktop app's anonymous telemetry schema: no extra field may silently become collected user data.
set -euo pipefail
ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
node "$ROOT/usage/tests/app-protocol.test.mjs"
echo "ok - the desktop app's anonymous usage report accepts only its fixed, non-identifying schema"
