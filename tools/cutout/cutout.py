"""Step 2: photo + mask -> see-through PNG, cropped to the car.

Usage:  python3 -I cutout.py --masks <mask_dir> --out <out_dir> [--roof-rails] photo.png [...]

What it does, in order:
  1. Photos 1500px+ wide: snaps the (upscaled, soft) mask edge onto the photo's own edges
     with a guided filter. Small photos skip this.
  2. Clamps near-0 / near-1 alpha to clean values.
  3. --roof-rails only (cars with roof rails: X90): clears warm sky colour left in the
     gaps under the rails. NEVER use it on a red car: it would cut bright red roof highlights.
  4. Removes the old background colour mixed into edge pixels (no dark or sky halo).
  5. Crops to the car and reports whether the car touches the photo's edge.
"""
import argparse, glob, os
import numpy as np
from PIL import Image


def blur(arr, r):
    k = 2 * r + 1
    p = np.pad(arr.astype(np.float64), r + 1, mode='edge')
    c = p.cumsum(0).cumsum(1)
    return ((c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k))[:arr.shape[0], :arr.shape[1]]


def guided(I, p, r, eps):
    mI, mp = blur(I, r), blur(p, r)
    a = (blur(I * p, r) - mI * mp) / (blur(I * I, r) - mI * mI + eps)
    b = mp - a * mI
    return blur(a, r) * I + blur(b, r)


def grow(k):
    g = k.copy(); g[1:] |= k[:-1]; g[:-1] |= k[1:]; g[:, 1:] |= k[:, :-1]; g[:, :-1] |= k[:, 1:]
    return g


def shrink(k):
    g = k.copy(); g[1:] &= k[:-1]; g[:-1] &= k[1:]; g[:, 1:] &= k[:, :-1]; g[:, :-1] &= k[:, 1:]
    return g


def cut(photo, mask_path, out_path, roof_rails=False):
    im = Image.open(photo).convert('RGB'); W, H = im.size
    src = np.asarray(im).astype(np.float32)
    m = np.asarray(Image.open(mask_path).convert('L').resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
    if W >= 1500:
        a = np.clip(guided(src.mean(-1) / 255, m, 6, 1e-3), 0, 1)
        a = np.where((m > 0.02) & (m < 0.98), a, m)          # only touch the edge band
        a = np.clip((a - 0.08) / 0.84, 0, 1)
    else:
        a = np.clip((m - 0.04) / 0.92, 0, 1)

    # local background colour: average of nearby pure-background pixels
    w = (a < 0.02).astype(np.float32); bg = np.zeros_like(src)
    for r in ((8, 20, 48) if W >= 1500 else (4, 10, 24)):
        ws = blur(w, r)
        for c in range(3):
            est = blur(src[..., c] * w, r) / np.maximum(ws, 1e-4)
            bg[..., c] = np.where((bg[..., c] == 0) & (ws > 0.02), est, bg[..., c])

    if roof_rails:
        R, G, B = src[..., 0], src[..., 1], src[..., 2]
        top = np.where(a.max(1) > 0.5)[0][0]
        band = np.zeros_like(a, bool); band[max(top - 2, 0):top + 16, :] = True
        warm = band & (R - B > 22) & (R + G + B > 360)       # beige sky, never neutral paint/chrome
        k = warm.copy()
        for _ in range(2): k = grow(k)
        for _ in range(2): k = shrink(k)
        kill = k | warm
        for _ in range(2):                                   # the pale blend ring around a gap
            kill = kill | (grow(kill) & band & (R + G + B > 330) & (R - B > 8))
        a = np.where(kill, 0, a)

    fg = src.copy(); e = (a > 0.01) & (a < 0.98)
    fg[e] = np.clip((src[e] - (1 - a[e, None]) * bg[e]) / np.maximum(a[e, None], 0.15), 0, 255)
    img = Image.fromarray(np.dstack([fg, a * 255]).astype(np.uint8), 'RGBA')
    bb = img.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    img.crop(bb).save(out_path, optimize=True)
    touches = bb[0] == 0 or bb[1] == 0 or bb[2] == W or bb[3] == H
    print(os.path.basename(out_path), img.crop(bb).size, 'TOUCHES PHOTO EDGE' if touches else 'ok')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--masks', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--roof-rails', action='store_true')
    ap.add_argument('photos', nargs='+')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for p in a.photos:
        name = os.path.splitext(os.path.basename(p))[0]
        cut(p, os.path.join(a.masks, name + '.png'), os.path.join(a.out, name + '.png'), a.roof_rails)


if __name__ == '__main__':
    main()
