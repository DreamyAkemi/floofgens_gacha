#!/usr/bin/env python3
"""Turn an AI-generated animation sheet (frames in a grid on a flat colour) into a game sprite sheet with a transparent background.

  python3 tools/slice-sheet.py input.webp --cols 3 --rows 2 --name monsoon-sweep [--flip] [--center] [--max-frame 512] [--key "#ff00ff"]

 - keys out the background colour (default: the colour of the image's top-left pixel) with soft edges and removes its colour fringe
 - cuts the grid, then crops every frame to the SAME box (so the way the effect moves from frame to frame is kept); --center instead
   trims each frame on its own and centres it (for effects that grow in place, like splashes)
 - writes assets/fx/<name>.webp and prints the sprite layer settings to use in FloofStudio / data/vfx-data.js
Needs Pillow and numpy.
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("input"); ap.add_argument("--cols", type=int, required=True); ap.add_argument("--rows", type=int, default=1)
ap.add_argument("--name", required=True); ap.add_argument("--key", default=None, help="background colour, e.g. #ff00ff (default: top-left pixel)")
ap.add_argument("--flip", action="store_true", help="mirror every frame left to right"); ap.add_argument("--center", action="store_true")
ap.add_argument("--max-frame", type=int, default=512, help="longest side of one output frame in pixels"); ap.add_argument("--pad", type=int, default=6)
ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "assets", "fx"))
a = ap.parse_args()

im = Image.open(a.input).convert("RGB"); W, H = im.size
px = np.asarray(im).astype(np.float32)
bg = np.array([int(a.key[i:i + 2], 16) for i in (1, 3, 5)], np.float32) if a.key else px[2, 2]
# how close each pixel is to the background colour -> alpha (soft ramp), then un-mix the background out of edge pixels
d = np.sqrt(((px - bg) ** 2).sum(axis=2)); alpha = np.clip((d - 40) / 130, 0, 1)
col = np.where(alpha[..., None] > 0.02, (px - (1 - alpha[..., None]) * bg) / np.maximum(alpha[..., None], 0.02), px)
rgba = np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8)
cw, ch = W // a.cols, H // a.rows
cells = [rgba[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] for r in range(a.rows) for c in range(a.cols)]

def bbox(arr):
    ys, xs = np.where(arr[..., 3] > 24)
    return (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if len(xs) else None
boxes = [bbox(c) for c in cells]
if any(b is None for b in boxes): sys.exit("an empty frame was found: check --cols / --rows")
frames = []
if a.center:
    fw = max(b[2] - b[0] for b in boxes) + a.pad * 2; fh = max(b[3] - b[1] for b in boxes) + a.pad * 2
    for c, b in zip(cells, boxes):
        f = Image.new("RGBA", (fw, fh), (0, 0, 0, 0)); crop = Image.fromarray(c[b[1]:b[3], b[0]:b[2]])
        f.paste(crop, ((fw - crop.width) // 2, (fh - crop.height) // 2), crop); frames.append(f)
else:
    x0 = max(0, min(b[0] for b in boxes) - a.pad); y0 = max(0, min(b[1] for b in boxes) - a.pad); x1 = min(cw, max(b[2] for b in boxes) + a.pad); y1 = min(ch, max(b[3] for b in boxes) + a.pad)
    frames = [Image.fromarray(c[y0:y1, x0:x1]) for c in cells]
if a.flip: frames = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in frames]
s = min(1.0, a.max_frame / max(frames[0].size)); fw, fh = max(1, round(frames[0].width * s)), max(1, round(frames[0].height * s))
sheet = Image.new("RGBA", (fw * a.cols, fh * a.rows), (0, 0, 0, 0))
for i, f in enumerate(frames):
    sheet.paste(f.resize((fw, fh), Image.LANCZOS), ((i % a.cols) * fw, (i // a.cols) * fh))
os.makedirs(a.out, exist_ok=True); dest = os.path.join(a.out, a.name + ".webp"); sheet.save(dest, "WEBP", quality=90, method=6)
print(json.dumps({ "file": f"assets/fx/{a.name}.webp", "frames": len(frames), "cols": a.cols, "frame_px": [fw, fh], "aspect_h_over_w": round(fh / fw, 3), "bytes": os.path.getsize(dest) }))
