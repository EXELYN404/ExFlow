#!/usr/bin/env python3
"""Fails when the packaged launcher icon is not the ExFlow mark.

'aapt2 dump badging' reports the drawables the manifest points at; the APK is
then searched for one of those, or any other launcher-sized bitmap, that matches
the committed icon pixel-wise. Byte comparison is useless because AAPT2
re-encodes and renames resources in release builds.
"""
import io
import re
import subprocess
import sys
import zipfile

from PIL import Image, ImageChops

TOLERANCE = 24
LAUNCHER_SIZES = {48, 72, 96, 144, 192, 288, 384, 432}


def load(archive, name):
    try:
        return Image.open(io.BytesIO(archive.read(name))).convert('RGBA')
    except Exception:
        return None


def main() -> int:
    apk, build_tools = sys.argv[1], sys.argv[2]
    badging = subprocess.run(
        [f'{build_tools}/aapt2', 'dump', 'badging', apk],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    declared = re.findall(r"application-icon-\d+:'([^']+)'", badging)
    print('badging icons:', declared or '(none)')

    expected = Image.open('src-tauri/icons/android/mipmap-xxxhdpi/ic_launcher.png').convert('RGBA')
    with zipfile.ZipFile(apk) as archive:
        candidates = list(dict.fromkeys(declared))
        candidates += [
            name
            for name in archive.namelist()
            if name.startswith('res/') and name.lower().endswith(('.png', '.webp'))
        ]

        best = None
        for name in candidates:
            image = load(archive, name)
            if image is None or image.width != image.height or image.width not in LAUNCHER_SIZES:
                continue
            diff = ImageChops.difference(image.resize(expected.size), expected)
            worst = max(high for _, high in diff.getextrema())
            if best is None or worst < best[1]:
                best = (name, worst)

    if best is None:
        print('no launcher-sized image found in the APK', file=sys.stderr)
        return 1

    name, worst = best
    print(f'closest launcher icon {name} max channel diff {worst}')
    if worst > TOLERANCE:
        print('launcher icon is not the ExFlow mark (default Tauri art still packaged)', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
