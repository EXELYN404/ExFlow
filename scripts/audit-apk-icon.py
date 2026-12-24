#!/usr/bin/env python3
"""Fails when the packaged launcher icon is not the ExFlow mark.

'aapt2 dump badging' reports the drawables the manifest points at; those are
extracted from the APK and compared pixel-wise with the committed icon, because
AAPT2 re-encodes the PNG and byte comparison is useless.
"""
import io
import re
import subprocess
import sys
import zipfile

from PIL import Image, ImageChops

TOLERANCE = 24


def main() -> int:
    apk, build_tools = sys.argv[1], sys.argv[2]
    badging = subprocess.run(
        [f'{build_tools}/aapt2', 'dump', 'badging', apk],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    # 65534 is the adaptive-icon XML entry, which is not an image.
    densities = [
        (int(density), path)
        for density, path in re.findall(r"application-icon-(\d+):'([^']+)'", badging)
        if int(density) != 65534
    ]
    if not densities:
        print('no launcher icon found in the APK', file=sys.stderr)
        return 1

    with zipfile.ZipFile(apk) as archive:
        for _, path in sorted(densities, reverse=True):
            try:
                packaged = Image.open(io.BytesIO(archive.read(path))).convert('RGBA')
            except Exception:
                continue
            packaged_name = path
            break
        else:
            print('launcher icon entries are not readable images', file=sys.stderr)
            return 1
    expected = Image.open('src-tauri/icons/android/mipmap-xxxhdpi/ic_launcher.png').convert('RGBA')

    diff = ImageChops.difference(packaged.resize(expected.size), expected)
    worst = max(high for _, high in diff.getextrema())
    print(f'launcher icon {packaged_name} {packaged.size} max channel diff {worst}')
    if worst > TOLERANCE:
        print('launcher icon is not the ExFlow mark (default Tauri art still packaged)', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
