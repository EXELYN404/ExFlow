#!/usr/bin/env bash
# Puts the Lyn engine into the generated Android project and makes Android
# extract it, so the WebView host can spawn it as a process.
#
# The Tauri CLI does not always copy externalBin entries into jniLibs for
# Android, and a packed-but-not-extracted .so cannot be executed as a sidecar.
# Idempotent: safe to run after every 'tauri android init'.
set -euo pipefail
cd "$(dirname "$0")/.."

GEN="src-tauri/gen/android"
APP="$GEN/app"
MANIFEST="$APP/src/main/AndroidManifest.xml"

if [ ! -f "$MANIFEST" ]; then
  echo "android project not generated yet: run 'npx tauri android init' first" >&2
  exit 0
fi

stage() {
  local triple="$1" abi="$2"
  local src="src-tauri/binaries/exflow-server-$triple"
  local dst="$APP/src/main/jniLibs/$abi/libexflow-server.so"
  if [ ! -f "$src" ]; then
    echo "missing sidecar $src (run scripts/build-android-engine.sh)" >&2
    exit 1
  fi
  mkdir -p "$(dirname "$dst")"
  cp "$src" "$dst"
  chmod 755 "$dst"
  echo "staged $abi $(stat -c%s "$dst") bytes"
}

stage aarch64-linux-android arm64-v8a
stage x86_64-linux-android x86_64

python3 - "$MANIFEST" <<'PY'
import sys

path = sys.argv[1]
xml = open(path).read()
if 'android:extractNativeLibs' in xml:
    print('extractNativeLibs already set')
else:
    xml = xml.replace(
        '<application',
        '<application android:extractNativeLibs="true"',
        1,
    )
    open(path, 'w').write(xml)
    print('patched extractNativeLibs')
PY
