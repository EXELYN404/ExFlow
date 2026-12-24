#!/usr/bin/env bash
# Lets Gradle sign the release APK itself, so zipalign and apksigner (v1+v2+v3)
# run inside the Android build instead of patching the finished .apk.
#
# Credentials come from the environment at Gradle time; nothing secret is
# written into the generated project.
set -euo pipefail
cd "$(dirname "$0")/.."

APP="src-tauri/gen/android/app"
GRADLE="$(ls "$APP"/build.gradle.kts "$APP"/build.gradle 2>/dev/null | head -1 || true)"

if [ -z "$GRADLE" ]; then
  echo "android project not generated yet: run 'npx tauri android init' first" >&2
  exit 1
fi

python3 - "$GRADLE" <<'PY'
import re
import sys
from pathlib import Path

gradle = Path(sys.argv[1])
text = gradle.read_text()
kts = gradle.suffix == '.kts'

if 'exflowRelease' in text:
    print('release signing already configured')
    raise SystemExit(0)

signing_block = '''    signingConfigs {
        create("exflowRelease") {
            val storePath = System.getenv("EXFLOW_KEYSTORE_PATH")
            if (!storePath.isNullOrBlank()) {
                storeFile = file(storePath)
                storePassword = System.getenv("EXFLOW_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("EXFLOW_KEY_ALIAS")
                keyPassword = System.getenv("EXFLOW_KEY_PASSWORD")
                enableV1Signing = true
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }
''' if kts else '''    signingConfigs {
        exflowRelease {
            def storePath = System.getenv("EXFLOW_KEYSTORE_PATH")
            if (storePath) {
                storeFile file(storePath)
                storePassword System.getenv("EXFLOW_KEYSTORE_PASSWORD")
                keyAlias System.getenv("EXFLOW_KEY_ALIAS")
                keyPassword System.getenv("EXFLOW_KEY_PASSWORD")
                v1SigningEnabled true
                v2SigningEnabled true
                enableV3Signing true
            }
        }
    }
'''

marker = 'android {\n'
if marker not in text:
    sys.exit(f'{gradle}: cannot find the android block')
at = text.index(marker) + len(marker)
text = text[:at] + signing_block + text[at:]

build_types = re.search(r'buildTypes\s*\{', text)
if not build_types:
    sys.exit(f'{gradle}: cannot find buildTypes')

release = re.compile(r'getByName\("release"\)\s*\{|release\s*\{')
match = release.search(text, build_types.end())
if not match:
    sys.exit(f'{gradle}: cannot find the release build type')

# Tauri's template points release at the debug key; drop that before adding ours.
text = re.sub(r'\n\s*signingConfig\s*=?\s*signingConfigs\.(?:getByName\("debug"\)|debug)', '', text)
match = release.search(text, build_types.end())
body_start = match.end()
line = '            signingConfig = signingConfigs.getByName("exflowRelease")\n' if kts else \
    '            signingConfig signingConfigs.exflowRelease\n'
text = text[:body_start] + '\n' + line + text[body_start:]

gradle.write_text(text)
print(f'patched {gradle.name}: Gradle now signs the release build')
PY
