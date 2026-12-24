#!/usr/bin/env python3
"""Render the ExFlow graduation certificate PNG outside the browser.

Mirrors drawCertificate() in src/pages/KelasPage.tsx coordinate for coordinate
so a preview matches the file the app downloads.
"""
import sys
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1600, 1130
CX = W // 2
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
BOLD = FONT_DIR / "DejaVuSans-Bold.ttf"
REG = FONT_DIR / "DejaVuSans.ttf"
MONO = FONT_DIR / "DejaVuSansMono.ttf"
SERIF = FONT_DIR / "DejaVuSerif.ttf"


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def tracked(d, text, cx, y, fnt, fill, spacing):
    widths = [d.textlength(char, font=fnt) for char in text]
    total = sum(widths) + spacing * (len(text) - 1)
    x = cx - total / 2
    for char, width in zip(text, widths):
        d.text((x, y), char, font=fnt, fill=fill, anchor="ls")
        x += width + spacing


def bezier(points, steps=120):
    """Sample a cubic bezier from four control points."""
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = points
    out = []
    for step in range(steps + 1):
        t = step / steps
        u = 1 - t
        out.append(
            (
                u**3 * x0 + 3 * u**2 * t * x1 + 3 * u * t**2 * x2 + t**3 * x3,
                u**3 * y0 + 3 * u**2 * t * y1 + 3 * u * t**2 * y2 + t**3 * y3,
            )
        )
    return out


def italic_text(img, center, text, fnt, fill, shear=0.26):
    """Shear a serif render so the signature reads as script; PIL has no italic face here."""
    width = int(fnt.getlength(text)) + 60
    height = fnt.size * 2
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ImageDraw.Draw(layer).text((30, height // 2), text, font=fnt, fill=fill, anchor="lm")
    layer = layer.transform((width, height), Image.AFFINE, (1, shear, 0, 0, 1, 0), resample=Image.BICUBIC)
    img.paste(layer, (int(center[0] - width / 2), int(center[1] - height / 2)), layer)


def render(name: str, cert_id: str, issued: datetime, out: Path) -> Path:
    img = Image.new("RGB", (W, H), "#09090B")
    d = ImageDraw.Draw(img)

    for i in range(0, W + 1, 40):
        d.line([i, 0, i, H], fill=(18, 18, 21), width=1)
    for i in range(0, H + 1, 40):
        d.line([0, i, W, i], fill=(18, 18, 21), width=1)

    d.rectangle([40, 40, W - 40, H - 40], outline=(39, 39, 42), width=2)
    d.rectangle([72, 72, W - 72, H - 72], outline=(84, 84, 88), width=1)

    for x, y, sx, sy in ((46, 46, 1, 1), (W - 46, 46, -1, 1), (46, H - 46, 1, -1), (W - 46, H - 46, -1, -1)):
        d.line([x + sx * 46, y, x, y], fill=(228, 228, 231), width=2)
        d.line([x, y, x, y + sy * 46], fill=(228, 228, 231), width=2)

    d.rounded_rectangle([CX - 32, 118, CX + 32, 182], radius=18, outline=(96, 96, 100), width=2)
    d.line([CX - 8, 142, CX - 21, 152, CX - 8, 162], fill="#FFFFFF", width=3, joint="curve")
    d.line([CX + 8, 142, CX + 21, 152, CX + 8, 162], fill="#FFFFFF", width=3, joint="curve")
    d.rectangle([CX - 20, 166, CX + 20, 172], fill="#FFFFFF")

    tracked(d, "EXELYN RESEARCH • OFFICIAL CERTIFICATION", CX, 228, font(BOLD, 14), "#A1A1AA", 5.2)
    tracked(d, "SERTIFIKAT KELULUSAN", CX, 340, font(BOLD, 60), "#FFFFFF", 3)
    d.text((CX, 382), "Official Vibe Coding Certification", font=font(REG, 22), fill="#71717A", anchor="ms")
    tracked(d, "DIANUGERAHKAN KEPADA", CX, 470, font(BOLD, 13), "#71717A", 6)

    size = 78
    while d.textlength(name, font=font(BOLD, size)) > 1100 and size > 40:
        size -= 4
    d.text((CX, 566), name, font=font(BOLD, size), fill="#FFFFFF", anchor="ms")

    for step in range(38):
        ratio = abs(step - 18.5) / 18.5
        tone = int(232 - ratio * 120)
        x0 = CX - 190 + step * 10
        d.line([x0, 606, x0 + 10, 606], fill=(tone, tone, tone), width=2)

    for index, line in enumerate(
        (
            "Telah menyelesaikan seluruh 12 Modul Kurikulum Fundamental",
            "Pemrograman & AI Agentic Vibe Coding serta membangun proyek",
            "aplikasi nyata menggunakan ExFlow Studio.",
        )
    ):
        d.text((CX, 668 + index * 38), line, font=font(REG, 23), fill="#A1A1AA", anchor="ms")

    left_x = 320
    tracked(d, "CREDENTIAL ID", left_x, 902, font(BOLD, 11), "#52525B", 4.5)
    d.text((left_x, 938), cert_id, font=font(MONO, 21), fill="#E4E4E7", anchor="ms")
    tracked(d, "DITERBITKAN", left_x, 982, font(BOLD, 11), "#52525B", 4.5)
    d.text((left_x, 1012), issued.strftime("%d %B %Y"), font=font(REG, 19), fill="#A1A1AA", anchor="ms")

    seal_y = 940
    d.ellipse([CX - 100, seal_y - 100, CX + 100, seal_y + 100], outline=(122, 122, 126), width=2)
    d.ellipse([CX - 88, seal_y - 88, CX + 88, seal_y + 88], outline=(66, 66, 70), width=1)
    d.ellipse([CX - 78, seal_y - 78, CX + 78, seal_y + 78], outline=(46, 46, 50), width=1)
    tracked(d, "EXFLOW", CX, seal_y - 16, font(BOLD, 18), "#FFFFFF", 4)
    tracked(d, "VERIFIED", CX, seal_y + 6, font(BOLD, 9), "#A1A1AA", 4.5)
    tracked(d, "12/12 MODULES • 2026", CX, seal_y + 30, font(REG, 8), "#71717A", 1.2)

    sig_x = 1280
    italic_text(img, (sig_x, 912), "Exelyn", font(SERIF, 46), "#E4E4E7")
    flourish = bezier(((sig_x - 104, 950), (sig_x - 60, 938), (sig_x - 20, 962), (sig_x + 26, 944)))
    flourish += bezier(((sig_x + 26, 944), (sig_x + 60, 930), (sig_x + 84, 952), (sig_x + 104, 934)))
    d.line(flourish, fill=(200, 200, 204), width=2, joint="curve")
    d.line([sig_x - 128, 968, sig_x + 128, 968], fill=(72, 72, 76), width=1)
    d.text((sig_x, 1000), "Exelyn Research", font=font(BOLD, 21), fill="#FFFFFF", anchor="ms")
    d.text((sig_x, 1026), "Founder & Lead Architect", font=font(REG, 14), fill="#71717A", anchor="ms")

    tracked(d, "EXFLOW STUDIO · EXELYN RESEARCH", CX, 1076, font(BOLD, 10), "#3F3F46", 5)

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG")
    return out


if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "Exelyn"
    cert = sys.argv[2] if len(sys.argv) > 2 else "EXF-CERT-PREVIEW"
    target = Path(sys.argv[3] if len(sys.argv) > 3 else "public/certificate-preview.png")
    print(render(name, cert, datetime(2026, 12, 24), target))
