#!/usr/bin/env bash
# Cross-compiles the Lyn sidecar for Android ABIs. Requires ANDROID_NDK_HOME and
# the curl/mbedTLS prefix produced by scripts/build-curl-android.sh.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${ANDROID_NDK_HOME:?set ANDROID_NDK_HOME to the installed NDK path}"
LYN_BIN="${LYN_BIN:-$(command -v lyn || true)}"
if [ -z "$LYN_BIN" ]; then
  echo "install lyn first: https://github.com/Exelyn-Research/lyn-lang" >&2
  exit 1
fi

TOOLCHAIN="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64/bin"
mkdir -p src-tauri/binaries build/android-cc

build_abi() {
  local target="$1" abi="$2" clang="$3"
  local deps="$PWD/build/android-deps/$abi"
  local shim="$PWD/build/android-cc/$abi"
  if [ ! -d "$deps/lib" ]; then
    echo "missing curl deps for $abi: run scripts/build-curl-android.sh $abi" >&2
    exit 1
  fi
  printf '#!/bin/sh\nEXFLOW_REAL_CC="%s" EXFLOW_DEPS="%s" exec python3 "%s" "$@"\n' \
    "$TOOLCHAIN/$clang" "$deps" "$PWD/scripts/android-cc-shim.py" > "$shim"
  chmod +x "$shim"
  # Lyn caches runtime objects per source hash, not per target, so each ABI needs
  # its own cache directory.
  LYN_CACHE_DIR="$PWD/build/lyn-cache/$abi" LYN_CC="$shim" "$LYN_BIN" build lyn/src/main.lyn --release \
    -o "src-tauri/binaries/exflow-server-$target"
  echo "built -> src-tauri/binaries/exflow-server-$target"
}

build_abi aarch64-linux-android arm64-v8a aarch64-linux-android24-clang
build_abi armv7-linux-androideabi armeabi-v7a armv7a-linux-androideabi24-clang
build_abi x86_64-linux-android x86_64 x86_64-linux-android24-clang

# Manifest and Gradle patches run after `tauri android init` (see .github/workflows/android.yml).
echo "engine binaries ready for jniLibs staging"
