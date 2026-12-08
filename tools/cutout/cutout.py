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


def fill_holes(a, max_frac=0.005, zone=None):
    """Make see-through spots fully enclosed by the car solid again (gaps between wheel spokes).
    Refuses (changes nothing) when the enclosed area is over max_frac of the car: then a real
    opening may be enclosed, so look at it by hand. Returns (alpha, list of (x, y, px))."""
    from PIL import ImageDraw
    solid = a > 0.5
    img = Image.fromarray(np.pad(solid, 1).astype(np.uint8) * 255, 'L').copy()   # copy: floodfill silently does nothing on an array-backed image
    ImageDraw.floodfill(img, (0, 0), 128)                  # everything reachable from outside
    hole = np.asarray(img)[1:-1, 1:-1] == 0
    if zone is not None: hole &= zone                     # wheels only, never the roof rail
    n = int(hole.sum())
    if not n:
        return a, []
    if n > solid.sum() * max_frac:
        print('  NOT filled: enclosed see-through area is %d px, too big to be spoke gaps' % n)
        return a, []
    found = []                                             # where: one entry per 128 px cell
    H, W = hole.shape
    for y in range(0, H, 128):
        for x in range(0, W, 128):
            c = int(hole[y:y + 128, x:x + 128].sum())
            if c >= 20: found.append((x + 64, y + 64, c))
    k = hole.copy()
    for _ in range(2): k = grow(k)                         # include the soft ring round each hole
    return np.where(hole | (k & ~solid), 1.0, a), found


def cut(photo, mask_path, out_path, roof_rails=False, holes=False, harden=False):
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

    filled = []
    if holes:
        # wheels only: the bottom 45% of the car. Higher up, tiny gaps along the roof rail are
        # also "enclosed", and filling them painted flat grey patches on the rail (e.MAS 7 teal)
        rows = np.where(a.max(1) > 0.5)[0]
        zone = np.zeros_like(a, bool); zone[int(rows[0] + 0.55 * (rows[-1] - rows[0])):, :] = True
        a, filled = fill_holes(a, zone=zone)
        # half see-through spots enclosed by the car (a spoke gap the model was unsure of):
        # same flood fill with a much lower bar for "car", plus anything deep inside the car
        from PIL import ImageDraw
        img = Image.fromarray(np.pad(a > 0.9, 1).astype(np.uint8) * 255, 'L').copy()
        ImageDraw.floodfill(img, (0, 0), 128)
        enclosed = (np.asarray(img)[1:-1, 1:-1] == 0) & zone
        if enclosed.sum() > (a > 0.5).sum() * 0.005:
            print('  half see-through enclosed area too big (%d px): not filled' % enclosed.sum())
            enclosed[:] = False
        inner = ((((blur(a, 30) > 0.9) | grow(grow(enclosed))) & (a < 0.98)) | enclosed) & zone
        changed = inner | ((a == 1.0) & (m < 0.5) & zone)           # pixels we made solid
        a = np.where(inner, 1.0, a)
        # the photo shows the light floor through those gaps: paint them, and the thin light
        # rim round them, the colour of the wheel's other gaps (mid grey brake disc)
        near = changed.copy()
        for _ in range(3): near = grow(near)
        bright = (changed & (src.mean(-1) > 110) & (src.max(-1) - src.min(-1) < 40)) | \
                 (near & ~changed & (src.mean(-1) > 200))
        gapc = (a > 0.98) & ~near & (src.mean(-1) < 110)
        wd = blur(gapc.astype(np.float32), 40)
        for c in range(3):
            est = blur(src[..., c] * gapc, 40) / np.maximum(wd, 1e-4)
            src[..., c] = np.where(bright & (wd > 0.05), est, src[..., c])
    if harden:                                               # light car on a light page: soft edge
        a = np.clip((a - 0.2) / 0.6, 0, 1)
    # drop loose specks: keep only what is joined to the car itself
    from PIL import ImageDraw
    body = Image.fromarray(((a > 0.5) * 255).astype(np.uint8), 'L').copy()
    cy, cx = np.unravel_index(np.argmax(blur(a, 40)), a.shape)
    ImageDraw.floodfill(body, (int(cx), int(cy)), 128)
    keep = np.asarray(body) == 128                         # solid and joined to the car
    for _ in range(4): keep = grow(keep)                   # plus its soft edge
    loose = (a > 0.02) & ~keep
    specks = int(loose.sum()); a = np.where(keep, a, 0.0)
    fg = src.copy(); e = (a > 0.01) & (a < 0.98)
    fg[e] = np.clip((src[e] - (1 - a[e, None]) * bg[e]) / np.maximum(a[e, None], 0.15), 0, 255)
    img = Image.fromarray(np.dstack([fg, a * 255]).astype(np.uint8), 'RGBA')
    bb = img.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    img.crop(bb).save(out_path, optimize=True)
    touches = bb[0] == 0 or bb[1] == 0 or bb[2] == W or bb[3] == H
    print(os.path.basename(out_path), img.crop(bb).size, 'TOUCHES PHOTO EDGE' if touches else 'ok',
          '| %d loose px removed' % specks if specks else '',
          ''.join(' | filled hole at %d,%d (%d px)' % (x - bb[0], y - bb[1], n) for x, y, n in filled))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--masks', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--roof-rails', action='store_true')
    ap.add_argument('--harden', action='store_true',
                    help='tighten a soft edge: only for a light car on a light page (white, silver)')
    ap.add_argument('--fill-holes', action='store_true',
                    help='make enclosed see-through spots (wheel spokes) solid; check each one it lists')
    ap.add_argument('photos', nargs='+')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for p in a.photos:
        name = os.path.splitext(os.path.basename(p))[0]
        cut(p, os.path.join(a.masks, name + '.png'), os.path.join(a.out, name + '.png'), a.roof_rails, a.fill_holes, a.harden)


if __name__ == '__main__':
    main()
