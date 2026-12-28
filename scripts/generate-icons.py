#!/usr/bin/env python3
"""Regenerate Ritmo graphite ring icons (PNGs are not stored in git).
Usage: pip install pillow && python3 scripts/generate-icons.py
"""
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "assets")
os.makedirs(OUT, exist_ok=True)
BG = (246, 245, 242)       # #F6F5F2 warm off-white
GRAPHITE = (58, 58, 60)    # #3A3A3C
TRACK = (231, 227, 218)    # warm gray track

def ring(size, bg=BG, pad_ratio=0.22, width_ratio=0.085, arc_end=235):
    img = Image.new("RGBA", (size, size), bg + (255,) if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = size * pad_ratio
    w = max(2, int(size * width_ratio))
    box = [pad, pad, size - pad, size - pad]
    d.arc(box, start=0, end=360, fill=TRACK + (255,), width=w)
    d.arc(box, start=-90, end=arc_end - 90, fill=GRAPHITE + (255,), width=w)
    # round caps
    import math
    cx = cy = size / 2
    r = (size - 2 * pad) / 2
    for ang in (-90, arc_end - 90):
        x = cx + r * math.cos(math.radians(ang))
        y = cy + r * math.sin(math.radians(ang))
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=GRAPHITE + (255,))
    return img

ring(1024).save(os.path.join(OUT, "icon.png"))
ring(1024, bg=None, pad_ratio=0.30).save(os.path.join(OUT, "adaptive-icon.png"))
ring(1024, pad_ratio=0.34).save(os.path.join(OUT, "splash-icon.png"))
ring(64, pad_ratio=0.16, width_ratio=0.12).save(os.path.join(OUT, "favicon.png"))
print("icons written to", os.path.normpath(OUT))
