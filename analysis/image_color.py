"""
Measure a garment's real colour from its product photo.

Brand colour names are inconsistent ("Mink", "Dark wash", "Ecru/Marl"), so we also read the photo:
1. shrink the image and keep the central area (where the garment is)
2. estimate the studio background from the border pixels and drop pixels close to it
3. drop skin-tone pixels (model shots)
4. cluster what's left (k-means) and take the biggest cluster as the garment colour
5. map that colour to the same colour families taxonomy.py uses
"""
from __future__ import annotations

import colorsys
import io

import numpy as np
from PIL import Image


def _kmeans(px: np.ndarray, k: int = 4, iters: int = 12, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    centers = px[rng.choice(len(px), size=min(k, len(px)), replace=False)].astype(float)
    for _ in range(iters):
        d = ((px[:, None, :] - centers[None, :, :]) ** 2).sum(-1)
        lab = d.argmin(1)
        for j in range(len(centers)):
            m = px[lab == j]
            if len(m):
                centers[j] = m.mean(0)
    counts = np.bincount(lab, minlength=len(centers))
    return centers, counts


def _is_skin(rgb: np.ndarray) -> np.ndarray:
    r, g, b = rgb[:, 0].astype(int), rgb[:, 1].astype(int), rgb[:, 2].astype(int)
    # classic RGB skin rule (Kovac et al.), good enough to discount arms/faces in model shots
    return (r > 95) & (g > 40) & (b > 20) & ((np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)) > 15) \
        & (np.abs(r - g) > 15) & (r > g) & (r > b) & (r - b < 120)


def dominant_colour(image_bytes: bytes) -> str | None:
    """Return the garment's dominant colour as '#rrggbb', or None if it can't be measured."""
    im = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    im.thumbnail((160, 160))
    a = np.asarray(im)
    h, w, _ = a.shape
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    centre = a[int(h * 0.18): int(h * 0.82), int(w * 0.2): int(w * 0.8)].reshape(-1, 3)
    keep = np.sqrt(((centre.astype(float) - bg) ** 2).sum(1)) > 28
    px = centre[keep]
    if len(px) > 200:
        no_skin = px[~_is_skin(px)]
        if len(no_skin) > 0.25 * len(px):
            px = no_skin
    if len(px) < 80:
        return None
    centers, counts = _kmeans(px.astype(float))
    c = centers[counts.argmax()]
    return "#%02x%02x%02x" % tuple(int(round(v)) for v in c)


def family(hex_colour: str) -> str:
    """Map an RGB colour to a colour family name."""
    r, g, b = (int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5))
    hue, sat, val = colorsys.rgb_to_hsv(r, g, b)
    deg = hue * 360
    if val < 0.17:
        return "black"
    if sat < 0.16 and val > 0.72 and (r - b) > 0.04:
        return "cream" if sat > 0.05 else "white"     # warm off-whites: ecru, cream, ivory
    if sat < 0.12:
        if val > 0.88:
            return "white"
        return "grey" if val > 0.3 else "black"
    if 15 <= deg < 50:                      # the brown-orange-beige band
        if val < 0.42:
            return "brown"
        if sat < 0.35:
            return "beige" if val > 0.62 else "khaki" if deg > 35 else "brown"
        if val < 0.68:
            return "camel" if sat < 0.6 else "brown"
        return "camel" if sat < 0.55 else "orange"
    if deg < 15 or deg >= 340:
        if val < 0.5:
            return "burgundy"
        return "pink" if sat < 0.45 else "red"
    if 50 <= deg < 70:
        return "khaki" if sat < 0.5 or val < 0.55 else "yellow"
    if 70 <= deg < 170:
        return "khaki" if sat < 0.25 else "green"
    if 170 <= deg < 255:
        if sat < 0.13 and val > 0.5:
            return "grey"
        return "navy" if val < 0.42 else "blue"
    if 255 <= deg < 300:
        return "purple"
    return "pink" if val > 0.55 else "burgundy"


if __name__ == "__main__":
    tests = {"#4a2c20": "brown", "#6b1f2a": "burgundy", "#141414": "black", "#efe7d6": "cream", "#b68b5a": "camel",
             "#9a9a9a": "grey", "#1f2a44": "navy", "#5b5e3a": "khaki", "#a9c4dd": "blue", "#a8231f": "red",
             "#d9c7a7": "beige", "#e3a6b4": "pink", "#3f6b4a": "green", "#f7f7f5": "white"}
    for hx, want in tests.items():
        print(hx, family(hx), "" if family(hx) == want else f"  <-- expected {want}")
    # synthetic product shot: grey studio background, burgundy garment, a strip of skin
    img = Image.new("RGB", (300, 400), (235, 236, 238))
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    d.rectangle([80, 60, 220, 360], fill=(107, 31, 42))
    d.rectangle([120, 20, 180, 70], fill=(224, 172, 140))
    buf = io.BytesIO(); img.save(buf, "JPEG")
    hx = dominant_colour(buf.getvalue())
    print("synthetic garment ->", hx, family(hx))
