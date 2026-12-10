#!/bin/sh
# Draws every screen of the panel to a PNG, without a desktop, the bar or the app:  test/render.sh <folder> [name]
# The pictures behind the top come from a Local AI checkout beside this one, when there is one (LOCAL_AI_WEB).
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:?where to put the pictures}
mkdir -p "$out" "$here/assets"
web=${LOCAL_AI_WEB:-$here/../../local-ai-app/web}
for f in clouds.webp fresco.webp adam.webp god.webp; do [ -e "$here/assets/$f" ] || [ ! -e "$web/$f" ] || cp "$web/$f" "$here/assets/$f"; done
scenes=$(mktemp)
trap 'rm -f "$scenes"' EXIT
node "$here/fixtures.js" "$scenes"
QT_QPA_PLATFORM=offscreen QML_XHR_ALLOW_FILE_READ=1 QT_FORCE_STDERR_LOGGING=1 qml6 "$here/render.qml" -- "$scenes" "$(cd "$out" && pwd)" ${2:-} 2>&1 | grep -v "XMLHttpRequest: Using GET on a local file" || true
printf '%s pictures in %s\n' "$(ls "$out" | wc -l)" "$out"
