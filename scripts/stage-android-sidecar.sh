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
stage armv7-linux-androideabi armeabi-v7a
stage x86_64-linux-android x86_64

python3 - "$APP" "$MANIFEST" <<'PY'
import sys
from pathlib import Path

app = Path(sys.argv[1])
manifest = Path(sys.argv[2])

xml = manifest.read_text()
if 'android:extractNativeLibs' in xml:
    xml = xml.replace(' android:extractNativeLibs="true"', '')
    manifest.write_text(xml)
    print('removed manifest extractNativeLibs')

gradle = next(p for p in (app / 'build.gradle.kts', app / 'build.gradle') if p.exists())
text = gradle.read_text()
if 'useLegacyPackaging' in text:
    print('useLegacyPackaging already set')
else:
    block = (
        '    packaging {\n'
        '        jniLibs {\n'
        '            useLegacyPackaging = true\n'
        '        }\n'
        '    }\n'
    ) if gradle.suffix == '.kts' else (
        '    packagingOptions {\n'
        '        jniLibs {\n'
        '            useLegacyPackaging true\n'
        '        }\n'
        '    }\n'
    )
    marker = 'android {\n'
    at = text.index(marker) + len(marker)
    gradle.write_text(text[:at] + block + text[at:])
    print(f'patched {gradle.name} useLegacyPackaging')
PY
