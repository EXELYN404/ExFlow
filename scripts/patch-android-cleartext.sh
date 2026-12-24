#!/usr/bin/env bash
# The WebView loads engine-served previews over http://127.0.0.1:12001, and
# Android blocks cleartext traffic unless the release build allows it. Tauri's
# template sets usesCleartextTraffic="false" for release, so flip it here.
set -euo pipefail
cd "$(dirname "$0")/.."

APP="src-tauri/gen/android/app"
MANIFEST="$APP/src/main/AndroidManifest.xml"
GRADLE="$APP/build.gradle.kts"
[ -f "$GRADLE" ] || GRADLE="$APP/build.gradle"

if [ ! -f "$MANIFEST" ]; then
  echo "android project not generated yet: run 'npx tauri android init' first" >&2
  exit 1
fi

python3 - "$GRADLE" "$MANIFEST" <<'PY'
import sys
from pathlib import Path

gradle, manifest = Path(sys.argv[1]), Path(sys.argv[2])
text = gradle.read_text()
kts = gradle.suffix == '.kts'

if 'usesCleartextTraffic' not in text:
    sys.exit(f'{gradle}: no usesCleartextTraffic placeholder to patch')

text = text.replace('manifestPlaceholders["usesCleartextTraffic"] = "false"',
                    'manifestPlaceholders["usesCleartextTraffic"] = "true"')
if kts:
    text = text.replace('manifestPlaceholders["usesCleartextTraffic"] = false',
                        'manifestPlaceholders["usesCleartextTraffic"] = "true"')

release = text.find('getByName("release")')
if release == -1:
    release = text.find('release {')
if release == -1:
    sys.exit(f'{gradle}: cannot find the release build type')

brace = text.index('{', release)
if 'usesCleartextTraffic' not in text[brace:brace + 400]:
    line = '            manifestPlaceholders["usesCleartextTraffic"] = "true"\n' if kts else \
        '            manifestPlaceholders["usesCleartextTraffic"] = "true"\n'
    text = text[:brace + 1] + '\n' + line + text[brace + 1:]

gradle.write_text(text)

xml = manifest.read_text()
if 'android:usesCleartextTraffic="false"' in xml:
    xml = xml.replace('android:usesCleartextTraffic="false"', 'android:usesCleartextTraffic="true"')
    manifest.write_text(xml)

print('cleartext enabled for the loopback engine')
PY

if grep -q 'usesCleartextTraffic"\] = "false"' "$GRADLE"; then
  echo "cleartext still disabled in $GRADLE" >&2
  exit 1
fi
