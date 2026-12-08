"""Step 4 (only when needed): remove something stuck on top of the car's outline.

The studio backdrop Proton uses has a lamp post that stands right behind the end of the
bonnet. The model often keeps its base as a white bump on the bonnet (X50 white, S70
silver + white). This traces the car's top edge across a strip, fits a smooth curve,
and cuts only the columns that stick up above it.

Usage:  python3 -I fix_bump.py cutout.png X0 X1 Y0 Y1 [--thresh 3]
  X0..X1  the strip to trace, in the CUT-OUT's pixels. Start it PAST the mirror and
          windscreen base: a strip that starts on the mirror sees it as a bump and
          shaves the bonnet (this happened once; rebuild the PNG from step 2 if so).
  Y0..Y1  rows above and below the bonnet edge in that strip.
Edits the PNG in place. Always look at a zoom after.
"""
import argparse
import numpy as np
from PIL import Image


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('png'); ap.add_argument('x0', type=int); ap.add_argument('x1', type=int)
    ap.add_argument('y0', type=int); ap.add_argument('y1', type=int)
    ap.add_argument('--thresh', type=float, default=3)
    a = ap.parse_args()
    im = Image.open(a.png); arr = np.array(im); al = arr[..., 3]
    xs = np.arange(a.x0, a.x1)
    top = np.array([a.y0 + np.argmax(al[a.y0:a.y1, x] > 128) for x in xs], float)
    keep = np.ones(len(xs), bool)
    for _ in range(6):                                   # robust: drop points that stick up, refit
        fit = np.polyval(np.polyfit(xs[keep], top[keep], 2), xs)
        keep = top >= fit - 2
    idx = np.where(top < fit - a.thresh)[0]
    if not len(idx):
        print('no bump found'); return
    lo, hi = max(idx.min() - 4, 0), min(idx.max() + 4, len(xs) - 1)
    for i in range(lo, hi + 1):
        x, line = xs[i], fit[i]
        for y in range(a.y0, int(line) + 2):
            arr[y, x, 3] = int(arr[y, x, 3] * np.clip(y + 1 - line, 0, 1))   # soft edge pixel
    Image.fromarray(arr, 'RGBA').save(a.png, optimize=True)
    print(f'cut columns {xs[lo]}-{xs[hi]}, bump height {float((fit - top)[idx].max()):.0f}px')


if __name__ == '__main__':
    main()
