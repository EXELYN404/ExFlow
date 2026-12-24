#!/usr/bin/env python3
"""Render the ExFlow graduation certificate PNG outside the browser.

Mirrors drawCertificate() in src/pages/KelasPage.tsx so a preview matches what
the app downloads.
"""
import sys
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1600, 1120
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
BOLD = FONT_DIR / "DejaVuSans-Bold.ttf"
REG = FONT_DIR / "DejaVuSans.ttf"


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def render(name: str, cert_id: str, issued: datetime, out: Path) -> Path:
    img = Image.new("RGB", (W, H), "#050506")
    d = ImageDraw.Draw(img)

    d.rectangle([56, 56, W - 56, H - 56], outline=(41, 41, 46), width=2)

    d.rounded_rectangle([120, 116, 176, 172], radius=16, outline=(41, 41, 46), width=2)
    d.line([146, 136, 133, 146, 146, 156], fill="#FFFFFF", width=4, joint="curve")
    d.line([168, 136, 181, 146, 168, 156], fill="#FFFFFF", width=4, joint="curve")
    d.rectangle([133, 160, 163, 166], fill="#FFFFFF")
    d.text((196, 150), "EXFLOW", font=font(BOLD, 30), fill="#FFFFFF", anchor="ls")
    d.text((196, 182), "VIBE CODING WORKSPACE", font=font(REG, 18), fill="#8A8A93", anchor="ls")

    d.text((120, 340), "Sertifikat Kelulusan", font=font(BOLD, 74), fill="#FFFFFF", anchor="ls")
    d.text((120, 410), "Diberikan kepada", font=font(REG, 26), fill="#A1A1AA", anchor="ls")
    d.text((120, 486), name, font=font(BOLD, 58), fill="#FFFFFF", anchor="ls")

    d.text(
        (120, 560),
        "telah menyelesaikan seluruh 12 modul Kelas Vibe Coding ExFlow,",
        font=font(REG, 24),
        fill="#A1A1AA",
        anchor="ls",
    )
    d.text(
        (120, 598),
        "termasuk alur proyek, prompt, agen, dan build aplikasi.",
        font=font(REG, 24),
        fill="#A1A1AA",
        anchor="ls",
    )

    d.line([120, 700, 1480, 700], fill=(36, 36, 42), width=1)

    d.text((120, 770), cert_id, font=font(BOLD, 24), fill="#FFFFFF", anchor="ls")
    d.text((120, 800), "ID Sertifikat", font=font(REG, 20), fill="#6E6E78", anchor="ls")
    d.text(
        (120, 848),
        issued.strftime("%d %B %Y"),
        font=font(REG, 20),
        fill="#6E6E78",
        anchor="ls",
    )

    d.text((120, 940), "TERVERIFIKASI", font=font(BOLD, 22), fill="#30D158", anchor="ls")

    d.line([620, 900, 1020, 900], fill=(36, 36, 42), width=1)
    d.text((620, 938), "Exelyn Research", font=font(BOLD, 24), fill="#FFFFFF", anchor="ls")
    d.text((620, 966), "Pendiri & Kurikulum ExFlow", font=font(REG, 18), fill="#6E6E78", anchor="ls")

    d.ellipse([1330 - 96, 830 - 96, 1330 + 96, 830 + 96], outline=(56, 56, 64), width=2)
    d.text((1330, 820), "EXFLOW", font=font(BOLD, 26), fill="#FFFFFF", anchor="ms")
    d.text((1330, 852), "12 / 12 MODUL", font=font(REG, 18), fill="#8A8A93", anchor="ms")

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG")
    return out


if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "Exelyn"
    cert = sys.argv[2] if len(sys.argv) > 2 else "EXF-CERT-PREVIEW"
    target = Path(sys.argv[3] if len(sys.argv) > 3 else "public/certificate-preview.png")
    print(render(name, cert, datetime(2026, 12, 24), target))
