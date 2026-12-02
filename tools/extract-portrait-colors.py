#!/usr/bin/env python3
"""Find the two dominant colours of every character portrait and write data/portrait-colors.js.
The battle cards use them for a gradient background. Run again after adding or changing portraits:
    python3 tools/extract-portrait-colors.py
"""
import colorsys, glob, json, os
import numpy as np
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def dominant(path):
    im = Image.open(path).convert("RGBA").resize((96, 96))
    px = np.array(im).reshape(-1, 4)
    px = px[px[:, 3] > 200][:, :3] / 255.0
    hsv = np.array([colorsys.rgb_to_hsv(*p) for p in px])
    ok = (hsv[:, 1] > 0.22) & (hsv[:, 2] > 0.25)           # skip outlines, whites and greys
    px, hsv = px[ok], hsv[ok]
    if len(px) < 20:
        return ["#c9a15a", "#8a6a3a"]
    bins = (hsv[:, 0] * 12).astype(int) % 12
    weight = np.array([(hsv[bins == b, 1] * hsv[bins == b, 2]).sum() for b in range(12)])
    first = int(weight.argmax())
    # second colour: strongest bin that is at least 2 bins (60 degrees) away on the colour wheel
    far = [b for b in range(12) if min((b - first) % 12, (first - b) % 12) >= 2]
    second = max(far, key=lambda b: weight[b])
    def mean(b):
        c = px[bins == b].mean(axis=0)
        return c
    c1 = mean(first)
    c2 = mean(second) if weight[second] > weight[first] * 0.12 else None
    if c2 is None:                                           # mono-colour portrait: use a shifted shade
        h, s, v = colorsys.rgb_to_hsv(*c1)
        c2 = np.array(colorsys.hsv_to_rgb((h + 0.06) % 1, min(1, s * 0.9), max(0.3, v * 0.6)))
    hexs = lambda c: "#%02x%02x%02x" % tuple(int(round(x * 255)) for x in c)
    return [hexs(c1), hexs(c2)]

out = {}
for f in sorted(glob.glob(os.path.join(root, "assets/portraits/*.webp"))):
    out[os.path.relpath(f, root).replace(os.sep, "/")] = dominant(f)

with open(os.path.join(root, "data/portrait-colors.js"), "w") as fh:
    fh.write("// Two dominant colours per portrait, made by tools/extract-portrait-colors.py. Edit by hand to override.\n")
    fh.write("FG.PORTRAIT_COLORS = " + json.dumps(out, indent=2) + ";\n")
print(len(out), "portraits")
