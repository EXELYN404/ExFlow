#!/usr/bin/env bash
# Wires the in-app updater into the generated Android project:
#  - copies InstallerPlugin.kt + FileProvider paths into the app module
#  - declares REQUEST_INSTALL_PACKAGES and the provider in the manifest
#  - makes sure androidx.core (FileProvider) is on the app classpath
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

PKG_DIR="$APP/src/main/java/com/exelyn/exflow"
mkdir -p "$PKG_DIR" "$APP/src/main/res/xml"
cp android/overlay/kotlin/com/exelyn/exflow/InstallerPlugin.kt "$PKG_DIR/InstallerPlugin.kt"
cp android/overlay/kotlin/com/exelyn/exflow/InstallResultReceiver.kt "$PKG_DIR/InstallResultReceiver.kt"
cp android/overlay/xml/exflow_file_paths.xml "$APP/src/main/res/xml/exflow_file_paths.xml"

python3 - "$MANIFEST" <<'PY'
import sys

path = sys.argv[1]
xml = open(path).read()
changed = False

if 'android.permission.REQUEST_INSTALL_PACKAGES' not in xml:
    xml = xml.replace(
        '<application',
        '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n    <application',
        1,
    )
    changed = True

if 'exflow.fileprovider' not in xml:
    provider = '''    <provider
        android:name="androidx.core.content.FileProvider"
        android:authorities="${applicationId}.exflow.fileprovider"
        android:exported="false"
        android:grantUriPermissions="true">
        <meta-data
            android:name="android.support.FILE_PROVIDER_PATHS"
            android:resource="@xml/exflow_file_paths" />
    </provider>
'''
    xml = xml.replace('</application>', provider + '    </application>', 1)
    changed = True

if 'InstallResultReceiver' not in xml:
    receiver = '''    <receiver
        android:name=".InstallResultReceiver"
        android:exported="false" />
'''
    xml = xml.replace('</application>', receiver + '    </application>', 1)
    changed = True

if changed:
    open(path, 'w').write(xml)
    print('patched manifest for in-app updates')
else:
    print('manifest already patched')
PY

GRADLE="$APP/build.gradle.kts"
[ -f "$GRADLE" ] || GRADLE="$APP/build.gradle"
if [ -f "$GRADLE" ] && ! grep -q 'androidx.core' "$GRADLE"; then
  python3 - "$GRADLE" <<'PY'
import sys

path = sys.argv[1]
text = open(path).read()
marker = 'dependencies {'
if marker not in text:
    sys.exit(0)
text = text.replace(marker, marker + '\n    implementation("androidx.core:core-ktx:1.13.1")', 1)
open(path, 'w').write(text)
print('added androidx.core to app dependencies')
PY
fi

# Release identity: keep versionName/versionCode in sync with tauri.conf.json.
python3 - <<'PY'
import json, os, re

conf = json.load(open('src-tauri/tauri.conf.json'))
version = conf.get('version', '0.1.0')
code = str(conf.get('bundle', {}).get('android', {}).get('versionCode', 1))
path = 'src-tauri/gen/android/app/tauri.properties'
if not os.path.exists(path):
    raise SystemExit(0)
text = open(path).read()
text = re.sub(r'versionName=.*', f'versionName={version}', text)
text = re.sub(r'versionCode=.*', f'versionCode={code}', text)
open(path, 'w').write(text)
print(f'tauri.properties -> {version} ({code})')
PY

echo "android updater wiring done"
