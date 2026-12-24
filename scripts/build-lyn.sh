#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

LYN_BIN="${LYN_BIN:-$(command -v lyn || true)}"
if [ -z "$LYN_BIN" ]; then
  TOOLCHAIN=".lyn-toolchain"
  if [ ! -x "$TOOLCHAIN/lyn" ]; then
    rm -rf "$TOOLCHAIN"
    git clone --depth 1 https://github.com/Exelyn-Research/lyn-lang.git "$TOOLCHAIN"
    make -C "$TOOLCHAIN" -j"$(nproc)"
  fi
  LYN_BIN="$TOOLCHAIN/lyn"
fi

mkdir -p build
"$LYN_BIN" build lyn/src/main.lyn -o build/exflow-server --release
echo "engine ready: build/exflow-server"
