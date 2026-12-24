#!/usr/bin/env python3
"""Render the ExFlow graduation certificate PNG outside the browser.

Mirrors drawCertificate() in src/pages/KelasPage.tsx coordinate for coordinate
so a preview matches the file the app downloads.
"""
import math
import sys
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1600, 1130
CX = W // 2
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
BOLD = FONT_DIR / "DejaVuSans-Bold.ttf"
REG = FONT_DIR / "DejaVuSans.ttf"
MONO = FONT_DIR / "DejaVuSansMono.ttf"
SERIF = FONT_DIR / "DejaVuSerif.ttf"
SERIF_BOLD = FONT_DIR / "DejaVuSerif-Bold.ttf"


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


METAL_STOPS = [
    (0.0, (138, 138, 147)),
    (0.2, (228, 228, 231)),
    (0.4, (161, 161, 170)),
    (0.62, (244, 244, 245)),
    (0.82, (161, 161, 170)),
    (1.0, (138, 138, 147)),
]


def metallic(width, height):
    grad = Image.new("RGB", (width, height))
    draw = ImageDraw.Draw(grad)
    for x in range(width):
        t = x / max(width - 1, 1)
        for index in range(len(METAL_STOPS) - 1):
            a, ca = METAL_STOPS[index]
            b, cb = METAL_STOPS[index + 1]
            if a <= t <= b:
                k = (t - a) / (b - a)
                draw.line([x, 0, x, height], fill=tuple(int(ca[i] + (cb[i] - ca[i]) * k) for i in range(3)))
                break
    return grad


def stroke_rect(img, box, width, grad):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rectangle(box, outline=255, width=width)
    img.paste(grad, (0, 0), mask)


def brand_mark(img, x, y, size):
    """Exact BrandMark geometry from src/components/Logos.tsx, scaled from 32px."""
    k = size / 32
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([x + 0.5 * k, y + 0.5 * k, x + 31.5 * k, y + 31.5 * k], radius=9 * k, fill="#08080A", outline=(62, 62, 66), width=max(1, int(k)))
    d.line([(x + 13.6 * k, y + 8.6 * k), (x + 9.4 * k, y + 14 * k), (x + 13.6 * k, y + 19.4 * k)], fill="#FFFFFF", width=int(2.4 * k), joint="curve")
    d.line([(x + 18.4 * k, y + 8.6 * k), (x + 22.6 * k, y + 14 * k), (x + 18.4 * k, y + 19.4 * k)], fill="#FFFFFF", width=int(2.4 * k), joint="curve")
    for points in (
        [(7.2, 20.9), (14.9, 22.9), (14.9, 26.5), (7.2, 24.5)],
        [(24.8, 20.9), (17.1, 22.9), (17.1, 26.5), (24.8, 24.5)],
    ):
        d.polygon([(x + px * k, y + py * k) for px, py in points], fill="#FFFFFF")


def render(name: str, cert_id: str, issued: datetime, out: Path) -> Path:
    img = Image.new("RGB", (W, H), "#050507")

    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse([CX - 820, 60 - 560, CX + 820, 60 + 560], fill=255)
    glow = glow.filter(ImageFilter.GaussianBlur(220))
    img.paste(Image.new("RGB", (W, H), "#1C1C20"), (0, 0), glow)

    light = Image.new("L", (W, H), 0)
    ImageDraw.Draw(light).ellipse([CX - 520, 470 - 400, CX + 520, 470 + 400], fill=255)
    light = light.filter(ImageFilter.GaussianBlur(260))
    img = Image.composite(img, Image.new("RGB", (W, H), "#000000"), light)

    d = ImageDraw.Draw(img)
    for i in range(0, W + 1, 40):
        d.line([i, 0, i, H], fill=(12, 12, 15), width=1)
    for i in range(0, H + 1, 40):
        d.line([0, i, W, i], fill=(12, 12, 15), width=1)

    rings = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rings)
    for r in range(236, 471, 26):
        rd.ellipse([CX - r, 462 - r, CX + r, 462 + r], outline=(228, 228, 231, 14), width=1)
    for offset in (-188, 188):
        for r in range(236, 471, 26):
            rd.ellipse([CX + offset - r, 462 - r, CX + offset + r, 462 + r], outline=(228, 228, 231, 10), width=1)
    clip = Image.new("L", (W, H), 0)
    ImageDraw.Draw(clip).rectangle([74, 74, W - 74, H - 74], fill=255)
    rings.putalpha(Image.composite(rings.getchannel("A"), Image.new("L", (W, H), 0), clip))
    img.paste(rings, (0, 0), rings)

    grad = metallic(W, H)
    stroke_rect(img, [40, 40, W - 40, H - 40], 3, grad)
    stroke_rect(img, [72, 72, W - 72, H - 72], 2, grad)

    for x, y, sx, sy in ((44, 44, 1, 1), (W - 44, 44, -1, 1), (44, H - 44, 1, -1), (W - 44, H - 44, -1, -1)):
        d.line([x + sx * 54, y, x, y], fill=(228, 228, 231), width=2)
        d.line([x, y, x, y + sy * 54], fill=(228, 228, 231), width=2)

    brand_mark(img, CX - 36, 100, 72)

    tracked(d, "EXELYN RESEARCH • OFFICIAL CERTIFICATION", CX, 218, font(BOLD, 13), "#A1A1AA", 5.8)
    tracked(d, "CERTIFICATE OF COMPLETION", CX, 320, font(SERIF_BOLD, 62), "#FFFFFF", 3.2)
    tracked(d, "CERTIFIED VIBE CODING & AI AGENT ARCHITECT", CX, 366, font(BOLD, 12), "#8A8A93", 4.6)
    tracked(d, "THIS IS TO CERTIFY THAT", CX, 448, font(BOLD, 11), "#71717A", 7)

    size = 74
    while d.textlength(name, font=font(SERIF_BOLD, size)) > 1040 and size > 40:
        size -= 3
    d.text((CX, 548), name, font=font(SERIF_BOLD, size), fill="#FFFFFF", anchor="ms")

    d.polygon([(CX - 216, 602), (CX, 598.6), (CX + 216, 602), (CX, 605.4)], fill=(214, 214, 218))

    for index, line in enumerate(
        (
            "Has successfully completed the 12-Module Intensive Curriculum in Modern",
            "Software Architecture, Autonomous AI Agents, and Production Vibe Coding",
            "using ExFlow Studio.",
        )
    ):
        d.text((CX, 660 + index * 37), line, font=font(SERIF, 21), fill="#A1A1AA", anchor="ms")

    left_x = 300
    tracked(d, "CREDENTIAL ID", left_x, 900, font(BOLD, 10), "#52525B", 4.8)
    d.text((left_x, 936), cert_id, font=font(MONO, 20), fill="#E4E4E7", anchor="ms")
    tracked(d, "DATE OF ISSUE", left_x, 980, font(BOLD, 10), "#52525B", 4.8)
    d.text((left_x, 1008), issued.strftime("%d %B %Y"), font=font(REG, 18), fill="#A1A1AA", anchor="ms")

    seal_y = 924
    d.ellipse([CX - 112, seal_y - 112, CX + 112, seal_y + 112], outline=(206, 206, 210), width=3)
    d.ellipse([CX - 96, seal_y - 96, CX + 96, seal_y + 96], outline=(170, 170, 176), width=2)
    d.ellipse([CX - 84, seal_y - 84, CX + 84, seal_y + 84], outline=(58, 58, 62), width=1)
    for i in range(72):
        angle = i / 72 * math.pi * 2
        px = CX + math.cos(angle) * 104
        py = seal_y + math.sin(angle) * 104
        d.ellipse([px - 1.15, py - 1.15, px + 1.15, py + 1.15], fill=(150, 150, 155))
    tracked(d, "EXFLOW", CX, seal_y - 12, font(SERIF_BOLD, 18), "#FFFFFF", 4.4)
    tracked(d, "CERTIFIED", CX, seal_y + 8, font(BOLD, 9), "#A1A1AA", 5.4)
    tracked(d, "VIBE CODING ARCHITECT", CX, seal_y + 32, font(REG, 8), "#71717A", 1.6)

    sig_x = 1300
    italic_text(img, (sig_x, 880), "Exelyn", font(SERIF, 58), "#E4E4E7")
    flourish = bezier(((sig_x - 132, 926), (sig_x - 78, 908), (sig_x - 24, 940), (sig_x + 32, 916)))
    flourish += bezier(((sig_x + 32, 916), (sig_x + 74, 898), (sig_x + 104, 928), (sig_x + 132, 904)))
    d.line(flourish, fill=(190, 190, 194), width=2, joint="curve")
    d.line([sig_x - 140, 962, sig_x + 140, 962], fill=(72, 72, 76), width=1)
    d.text((sig_x, 996), "Exelyn Research", font=font(BOLD, 21), fill="#FFFFFF", anchor="ms")
    d.text((sig_x, 1022), "Founder & Principal Architect", font=font(REG, 14), fill="#71717A", anchor="ms")

    tracked(d, "EXFLOW STUDIO · EXELYN RESEARCH", CX, 1078, font(BOLD, 9), "#3F3F46", 5.4)

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG")
    return out


if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "Exelyn"
    cert = sys.argv[2] if len(sys.argv) > 2 else "EXF-CERT-PREVIEW"
    target = Path(sys.argv[3] if len(sys.argv) > 3 else "public/certificate-preview.png")
    print(render(name, cert, datetime(2026, 12, 24), target))
