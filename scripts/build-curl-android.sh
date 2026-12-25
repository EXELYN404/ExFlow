#!/usr/bin/env bash
# Builds static libcurl + mbedTLS for one Android ABI so the Lyn sidecar keeps HTTPS.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${ANDROID_NDK_HOME:?set ANDROID_NDK_HOME to the installed NDK path}"
ABI="${1:-arm64-v8a}"

MBEDTLS_VERSION=3.6.2
CURL_VERSION=8.11.1

# libcurl only reads a CA bundle from the path compiled into it (the
# CURL_CA_BUNDLE env var is a curl-tool feature), and Android ships no system
# store, so bake in the file the host writes at startup.
IDENTIFIER="$(python3 -c "import json;print(json.load(open('src-tauri/tauri.conf.json'))['identifier'])")"
CA_BUNDLE_PATH="/data/data/$IDENTIFIER/files/$IDENTIFIER/cacert.pem"

DEPS="$PWD/build/android-deps/$ABI"
SRC="$PWD/build/android-src"
mkdir -p "$DEPS" "$SRC"

TOOLCHAIN_FILE="$ANDROID_NDK_HOME/build/cmake/android.toolchain.cmake"
CMAKE_FLAGS=(
  -DCMAKE_TOOLCHAIN_FILE="$TOOLCHAIN_FILE"
  -DANDROID_ABI="$ABI"
  -DANDROID_PLATFORM=android-24
  -DCMAKE_BUILD_TYPE=Release
  -DCMAKE_INSTALL_PREFIX="$DEPS"
)

fetch() {
  local url="$1" archive="$2" dir="$3"
  [ -d "$SRC/$dir" ] && return 0
  curl -fsSL "$url" -o "$SRC/$archive"
  mkdir -p "$SRC/$dir"
  tar -xf "$SRC/$archive" -C "$SRC/$dir" --strip-components=1
}

fetch "https://github.com/Mbed-TLS/mbedtls/releases/download/mbedtls-$MBEDTLS_VERSION/mbedtls-$MBEDTLS_VERSION.tar.bz2" \
  "mbedtls.tar.bz2" "mbedtls"
fetch "https://curl.se/download/curl-$CURL_VERSION.tar.xz" "curl.tar.xz" "curl"

echo "== mbedTLS ($ABI)"
cmake -S "$SRC/mbedtls" -B "$SRC/mbedtls-build-$ABI" "${CMAKE_FLAGS[@]}" \
  -DENABLE_TESTING=OFF -DENABLE_PROGRAMS=OFF -DMBEDTLS_FATAL_WARNINGS=OFF \
  -DUSE_SHARED_MBEDTLS_LIBRARY=OFF -DUSE_STATIC_MBEDTLS_LIBRARY=ON > /dev/null
cmake --build "$SRC/mbedtls-build-$ABI" -j"$(nproc)" > /dev/null
cmake --install "$SRC/mbedtls-build-$ABI" > /dev/null

echo "== libcurl ($ABI)"
cmake -S "$SRC/curl" -B "$SRC/curl-build-$ABI" "${CMAKE_FLAGS[@]}" \
  -DBUILD_CURL_EXE=OFF -DBUILD_SHARED_LIBS=OFF -DBUILD_TESTING=OFF \
  -DCURL_USE_MBEDTLS=ON -DCURL_ENABLE_SSL=ON -DUSE_LIBPSL=OFF -DUSE_NGHTTP2=OFF \
  -DUSE_LIBIDN2=OFF -DCURL_USE_LIBSSH2=OFF -DCURL_DISABLE_LDAP=ON \
  -DCURL_CA_BUNDLE="$CA_BUNDLE_PATH" -DCURL_CA_PATH=none \
  -DMBEDTLS_INCLUDE_DIR="$DEPS/include" \
  -DMBEDTLS_LIBRARY="$DEPS/lib/libmbedtls.a" \
  -DMBEDX509_LIBRARY="$DEPS/lib/libmbedx509.a" \
  -DMBEDCRYPTO_LIBRARY="$DEPS/lib/libmbedcrypto.a" > /dev/null
cmake --build "$SRC/curl-build-$ABI" -j"$(nproc)" > /dev/null
cmake --install "$SRC/curl-build-$ABI" > /dev/null

echo "curl deps ready: $DEPS"
ls "$DEPS/lib" | head
