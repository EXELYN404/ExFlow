#!/usr/bin/env bash
# Puts the ExFlow launcher icon into the generated Android project.
#
# 'tauri android init' scaffolds the project from the CLI template, which ships
# the default Tauri artwork, so the icons must be written afterwards. Running
# 'npx tauri icon' once the project exists already targets this folder; this
# script copies the committed icons as well and fails loudly if the source art
# is missing.
set -euo pipefail
cd "$(dirname "$0")/.."

SRC="src-tauri/icons/android"
RES="src-tauri/gen/android/app/src/main/res"

if [ ! -d "$RES" ]; then
  echo "android project not generated yet: run 'npx tauri android init' first" >&2
  exit 1
fi

for density in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
  mkdir -p "$RES/mipmap-$density"
  cp -f "$SRC/mipmap-$density"/*.png "$RES/mipmap-$density/"
done

mkdir -p "$RES/mipmap-anydpi-v26" "$RES/values"
cp -f "$SRC/mipmap-anydpi-v26"/*.xml "$RES/mipmap-anydpi-v26/"
cp -f "$SRC/values/ic_launcher_background.xml" "$RES/values/"

# The adaptive icon draws the glyph over this colour, so keep it on brand.
cat > "$RES/values/ic_launcher_background.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources>
  <color name="ic_launcher_background">#111113</color>
</resources>
XML

cmp -s "$SRC/mipmap-xxxhdpi/ic_launcher.png" "$RES/mipmap-xxxhdpi/ic_launcher.png" || {
  echo "launcher icon copy failed" >&2
  exit 1
}

echo "staged ExFlow launcher icons into $RES"
