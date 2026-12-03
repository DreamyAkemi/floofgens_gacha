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
# The other files in assets/ui (background, ribbons, buttons, ornate, skill points) were delivered
# already web-ready and are the source of truth: do not regenerate them from the old PNGs in assets-src/ui.
PIECES = {
    "card_frame.png":   ("card-frame.webp",   640, True),
    "hp_bar.png":       ("hp-bar.webp",       500, True),
    "icon_physical.png": ("icon-physical.webp", 160, True),
    "icon_magic.png":    ("icon-magic.webp",    160, True),
    "icon_buff.png":     ("icon-buff.webp",     160, True),
    "icon_debuff.png":   ("icon-debuff.webp",   160, True),
    "icon_heal.png":     ("icon-heal.webp",     160, True),
}

# role_icons.png holds two rows of five icons: round stamps on top, plain symbols below.
# Left to right: Tank, Fighter, Mage, Support, Saboteur.
ROLE_ORDER = ["tank", "fighter", "mage", "support", "saboteur"]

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

def slice_roles():
    path = os.path.join(SRC, "role_icons.png")
    if not os.path.exists(path):
        print("skip (missing) role_icons.png")
        return
    im = Image.open(path).convert("RGBA")
    solid = np.array(im.getchannel("A")) > 40
    rows = np.where(solid.any(axis=1))[0]
    split = rows[np.where(np.diff(rows) > 5)[0][0]] + 1        # blank band between the two rows
    for row_name, (y0, y1) in {"": (0, split)}.items():          # (the plain symbols in the bottom row are not used)
        part = solid[y0:y1]
        cols = np.where(part.any(axis=0))[0]
        cuts = np.where(np.diff(cols) > 5)[0]
        starts = [cols[0]] + [cols[c + 1] for c in cuts]
        ends = [cols[c] for c in cuts] + [cols[-1]]
        for name, x0, x1 in zip(ROLE_ORDER, starts, ends):
            tile = im.crop((x0, y0, x1 + 1, y1))
            tile = tile.crop(tile.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
            tile.thumbnail((220, 220), Image.LANCZOS)
            dest = os.path.join(OUT, f"role-{name}{row_name}.webp")
            tile.save(dest, "WEBP", quality=90, method=6)
            print(f"role-{name}{row_name}.webp".ljust(26), f"{tile.width}x{tile.height}")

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
slice_roles()
