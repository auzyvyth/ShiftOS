"""Step 3: proof sheets. Look at BOTH before sending anything.

Usage:  python3 -I check.py --out <dir> cutout1.png [cutout2.png ...]
Writes <dir>/sheet.png  every cut-out on light, dark and red (halo + leftovers show here)
       <dir>/zoom.png   per car: rear corner, roof/bonnet end, grille + bumper corner,
                        front tyre, rear tyre, on green, close to 1:1
"""
import argparse, os
from PIL import Image


def on(im, col):
    bg = Image.new('RGBA', im.size, col); bg.alpha_composite(im); return bg


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True); ap.add_argument('pngs', nargs='+')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    ims = [Image.open(p).convert('RGBA') for p in a.pngs]
    f = max(1, max(i.width for i in ims) // 650)
    sm = [i.resize((i.width // f, i.height // f), Image.LANCZOS) for i in ims]
    Wm = max(i.width for i in sm)
    s = Image.new('RGBA', (Wm * 3 + 60, sum(i.height + 20 for i in sm)), (255, 255, 255, 255)); y = 0
    for im in sm:
        for k, col in enumerate([(245, 246, 248, 255), (20, 22, 28, 255), (220, 40, 40, 255)]):
            s.alpha_composite(on(im, col), (10 + k * (Wm + 20), y))
        y += im.height + 20
    s.convert('RGB').save(os.path.join(a.out, 'sheet.png'))
    z = Image.new('RGBA', (5 * 340, len(ims) * 340), (255, 255, 255, 255))
    for r, im in enumerate(ims):
        W, H = im.size; t = max(150, W // 7)
        boxes = [(0, H // 8, t, H // 8 + t), (W - int(t * 1.7), 0, W - int(t * 0.5), int(t * 1.2)),
                 (W - t, H // 2, W, H // 2 + t), (int(W * .45), H - t, int(W * .45) + t, H),
                 (int(W * .03), H - t, int(W * .03) + t, H)]
        for k, b in enumerate(boxes):
            z.paste(on(im.crop(b), (40, 160, 60, 255)).resize((330, 330), Image.LANCZOS), (k * 340, r * 340))
    z.convert('RGB').save(os.path.join(a.out, 'zoom.png'))
    print('wrote', os.path.join(a.out, 'sheet.png'), os.path.join(a.out, 'zoom.png'))


if __name__ == '__main__':
    main()
