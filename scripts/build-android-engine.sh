#!/usr/bin/env bash
# Cross-compiles the Lyn sidecar for Android ABIs. Requires ANDROID_NDK_HOME.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${ANDROID_NDK_HOME:?set ANDROID_NDK_HOME to the installed NDK path}"
LYN_BIN="${LYN_BIN:-$(command -v lyn || true)}"
if [ -z "$LYN_BIN" ]; then
  echo "install lyn first: https://github.com/Exelyn-Research/lyn-lang" >&2
  exit 1
fi

TOOLCHAIN="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64/bin"
mkdir -p src-tauri/binaries

build_abi() {
  local target="$1" clang="$2"
  LYN_CC="$TOOLCHAIN/$clang" "$LYN_BIN" build lyn/src/main.lyn --release \
    -o "src-tauri/binaries/exflow-server-$target"
  echo "built -> src-tauri/binaries/exflow-server-$target"
}

build_abi aarch64-linux-android aarch64-linux-android24-clang
build_abi x86_64-linux-android x86_64-linux-android24-clang

bash scripts/patch-android-cleartext.sh
echo "Now run: npx tauri android build"
