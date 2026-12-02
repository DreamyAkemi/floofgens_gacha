"""Turns the raw painted UI art in assets-src/ui/ into web-ready files in assets/ui/.

For each piece it: removes leftover colour fringes from background removal, crops the empty
margin, shrinks to a sensible size and saves a WebP. Re-run after replacing any source file:

    python3 tools/process-ui-assets.py
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC = os.path.join(ROOT, "assets-src", "ui")
OUT = os.path.join(ROOT, "assets", "ui")

# source file -> (output name, max width in px, has transparency?)
PIECES = {
    "battle_background.png": ("battle-background.webp", 2048, False),
    "card_frame.png":        ("card-frame.webp",         560, True),
    "ribbon.png":            ("ribbon.webp",            1000, True),
    "fancy_ribbon.png":      ("fancy-ribbon.webp",      1600, True),
    "name_ribbon.png":       ("name-ribbon.webp",        700, True),
    "button.png":            ("button.webp",             500, True),
    "skill_button.png":      ("skill-button.webp",       640, True),
    "skillpoint.png":        ("skillpoint.webp",         200, True),
    "empty_skillpoint.png":  ("skillpoint-empty.webp",   200, True),
    "ornate.png":            ("ornate.webp",             560, True),
}

def defringe(im, cut=48, iterations=10):
    """Drop faint stray pixels, then repaint every soft edge pixel with the colour of its
    solid neighbours so no red/white halo is left."""
    a = np.array(im).astype(np.float32)
    alpha = a[..., 3]
    alpha[alpha < cut] = 0
    solid = alpha >= 250
    rgb = a[..., :3].copy()
    known = solid.copy()
    for _ in range(iterations):          # grow solid colours outwards, one pixel per pass
        acc = np.zeros_like(rgb)
        cnt = np.zeros(alpha.shape, np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                k = np.roll(known, (dy, dx), (0, 1))
                c = np.roll(rgb, (dy, dx), (0, 1))
                acc += c * k[..., None]
                cnt += k
        fill = (~known) & (cnt > 0)
        rgb[fill] = acc[fill] / cnt[fill][:, None]
        known |= fill
    soft = ~solid                        # everything not fully opaque takes the repainted colour
    a[..., :3][soft] = rgb[soft]
    a[..., 3] = alpha
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")

def main():
    os.makedirs(OUT, exist_ok=True)
    for src, (out, max_w, alpha) in PIECES.items():
        path = os.path.join(SRC, src)
        if not os.path.exists(path):
            print("skip (missing)", src)
            continue
        im = Image.open(path)
        if alpha:
            im = defringe(im.convert("RGBA"))
            box = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
            im = im.crop(box)
        else:
            im = im.convert("RGB")
        if im.width > max_w:
            im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
        dest = os.path.join(OUT, out)
        im.save(dest, "WEBP", quality=88, method=6)
        print(f"{out:26s} {im.width}x{im.height}  {os.path.getsize(dest) // 1024} KB")

main()
