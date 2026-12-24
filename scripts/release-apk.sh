#!/usr/bin/env bash
# Builds a signed Android APK: Lyn sidecars per ABI, then the Tauri bundle.
# Required: ANDROID_NDK_HOME, ANDROID_HOME, JDK 17, rustup android targets, a `lyn` binary.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${ANDROID_NDK_HOME:?set ANDROID_NDK_HOME to the installed NDK path}"
: "${ANDROID_HOME:?set ANDROID_HOME to the Android SDK path}"
: "${LYN_BIN:?set LYN_BIN to the lyn compiler binary}"

if [ ! -f src-tauri/gen/android/app/build.gradle.kts ]; then
  npx tauri android init
fi

bash scripts/build-android-engine.sh

if [ -n "${EXFLOW_KEYSTORE:-}" ]; then
  cat > src-tauri/gen/android/key.properties <<PROPS
storeFile=${EXFLOW_KEYSTORE}
storePassword=${EXFLOW_KEYSTORE_PASSWORD:?set EXFLOW_KEYSTORE_PASSWORD}
keyAlias=${EXFLOW_KEY_ALIAS:?set EXFLOW_KEY_ALIAS}
keyPassword=${EXFLOW_KEY_PASSWORD:?set EXFLOW_KEY_PASSWORD}
PROPS
  echo "signing config written to src-tauri/gen/android/key.properties"
else
  echo "EXFLOW_KEYSTORE not set: the APK will be signed with the debug key" >&2
fi

npx tauri android build --apk
find src-tauri/gen/android/app/build/outputs/apk -name '*.apk' -print
