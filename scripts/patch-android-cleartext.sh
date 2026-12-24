#!/usr/bin/env bash
# The WebView talks to the Lyn sidecar over http://127.0.0.1:12001 and ws://127.0.0.1:12001.
# Android blocks cleartext traffic by default, so allow it for the loopback engine.
set -euo pipefail
cd "$(dirname "$0")/.."

MANIFEST="src-tauri/gen/android/app/src/main/AndroidManifest.xml"
if [ ! -f "$MANIFEST" ]; then
  echo "manifest not generated yet: run 'npx tauri android init' first" >&2
  exit 0
fi

if grep -q 'usesCleartextTraffic' "$MANIFEST"; then
  echo "cleartext already allowed"
  exit 0
fi

python3 - "$MANIFEST" <<'PY'
import sys
path = sys.argv[1]
xml = open(path).read()
xml = xml.replace('<application', '<application android:usesCleartextTraffic="true"', 1)
open(path, 'w').write(xml)
PY
echo "patched $MANIFEST"
