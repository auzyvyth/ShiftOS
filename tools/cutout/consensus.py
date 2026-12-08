"""Step 5 (when the floor shadow is black): trim the car's bottom to the outline the colours agree on.

Proton renders every colour of a model from the same 3D view, so the cut-outs of one model are
the same shape. Where the floor under the car is pure black (e.MAS 5 cream), the model cannot
tell tyre from shadow and keeps a blob of shadow. Other colours of the same model often have a
lighter floor and a clean outline. This lines all cut-outs up (scale + shift, matched on the top
62% of the car, which is always clean), takes the median outline of the CLEAN ones, and trims
each car's lower part to it. It only removes pixels, never adds any.

Usage:  python3 -I consensus.py --ref grey --clean grey,rose,green --out <dir> a.png b.png ...
  --ref    the name (file name without .png) every car is lined up to
  --clean  the cars whose bottom outline you checked by eye and trust (2 or more)
Originals are never touched: results go to --out. LOOK at an overlay of the result: an outline
shared by all the clean cars is real car (e.MAS 5: a small step by the front tyre is the tyre's
inner edge), not shadow.
"""
import argparse, os
import numpy as np
from PIL import Image, ImageFilter


def alpha(path):
    return Image.open(path).getchannel('A')


def fit(ref, img, f=4):
    """Best scale + shift so img lines up with ref on the top 62%. Coarse then fine."""
    H, W = ref.size[1], ref.size[0]

    def place(a, s, dx, dy, w, h):
        b = np.asarray(a.resize((max(1, round(a.width * s)), max(1, round(a.height * s))), Image.BILINEAR), np.float32) / 255
        c = np.zeros((h, w), np.float32); ys, xs = max(dy, 0), max(dx, 0)
        sub = b[max(-dy, 0):, max(-dx, 0):][:h - ys, :w - xs]
        c[ys:ys + sub.shape[0], xs:xs + sub.shape[1]] = sub
        return c

    def coarse(f, scales, rng, start):
        sm = lambda a: a.resize((a.width // f, a.height // f), Image.BILINEAR)
        R = np.asarray(sm(ref), np.float32) / 255; top = int(R.shape[0] * 0.62); I = sm(img)
        best = None
        for s in scales:
            b = I.resize((max(1, round(I.width * s)), max(1, round(I.height * s))), Image.BILINEAR)
            for dy in range(start[1] // f - rng, start[1] // f + rng + 1):
                for dx in range(start[0] // f - rng, start[0] // f + rng + 1):
                    e = np.abs(place(b, 1.0, dx, dy, R.shape[1], R.shape[0])[:top] - R[:top]).mean()
                    if best is None or e < best[0]: best = (e, s, dx * f, dy * f)
        return best
    _, s1, x1, y1 = coarse(8, np.arange(0.94, 1.0601, 0.005), 10, (0, 0))
    best = coarse(4, np.arange(s1 - 0.006, s1 + 0.0061, 0.002), 3, (x1, y1))
    Rf = np.asarray(ref, np.float32) / 255; top = int(H * 0.62)
    _, s0, dx0, dy0 = best; best = None
    for s in np.arange(s0 - 0.004, s0 + 0.0041, 0.001):
        for dy in range(dy0 - 6, dy0 + 7, 2):
            for dx in range(dx0 - 6, dx0 + 7, 2):
                e = np.abs(place(img, s, dx, dy, W, H)[:top:2, ::2] - Rf[:top:2, ::2]).mean()
                if best is None or e < best[0]: best = (e, s, dx, dy)
    return best


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref', required=True); ap.add_argument('--clean', required=True)
    ap.add_argument('--out', required=True); ap.add_argument('pngs', nargs='+')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    paths = {os.path.splitext(os.path.basename(p))[0]: p for p in a.pngs}
    ref = alpha(paths[a.ref]); W, H = ref.size; P = 150; CW, CH = W + 2 * P, H + 2 * P
    T = {}
    for n, p in paths.items():
        T[n] = (0, 1.0, 0, 0) if n == a.ref else fit(ref, alpha(p))
        print('lined up', n, 'scale %.3f shift %d,%d  mismatch %.4f' % (T[n][1], T[n][2], T[n][3], T[n][0]), flush=True)
    def fwd(n):
        _, s, dx, dy = T[n]
        return np.asarray(alpha(paths[n]).transform((CW, CH), Image.AFFINE,
                          (1 / s, 0, -(dx + P) / s, 0, 1 / s, -(dy + P) / s), Image.BILINEAR), np.float32) / 255
    med = np.median(np.stack([fwd(n) for n in a.clean.split(',')]), 0)
    medI = Image.fromarray((med * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))   # 2 px slack
    for n, p in paths.items():
        im = Image.open(p); arr = np.array(im); _, s, dx, dy = T[n]; w, h = im.size
        m = np.asarray(medI.transform((w, h), Image.AFFINE, (s, 0, dx + P, 0, s, dy + P), Image.BILINEAR), np.float32)
        al = arr[..., 3].astype(np.float32)
        wgt = np.clip((np.arange(h)[:, None] / h - 0.55) / 0.07, 0, 1)   # lower part only
        new = al * (1 - wgt) + np.minimum(al, m) * wgt
        arr[..., 3] = new.astype(np.uint8)
        out = Image.fromarray(arr, 'RGBA'); bb = out.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
        out.crop(bb).save(os.path.join(a.out, n + '.png'), optimize=True)
        print(n, 'trimmed', int((al - new > 128).sum()), 'px', flush=True)


if __name__ == '__main__':
    main()
