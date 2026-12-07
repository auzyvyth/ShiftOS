# Proof sheet: the cut-out on white, on magenta and brightened 2.5x (the wheel/shadow check).
import sys
from PIL import Image, ImageEnhance
o = Image.open(sys.argv[1]); W, H = o.size
tiles = []
for c, boost in [((255, 255, 255), 1), ((255, 0, 200), 1), ((255, 0, 200), 2.5)]:
    b = Image.new('RGB', (W, H), c); b.paste(o, (0, 0), o)
    tiles.append(ImageEnhance.Brightness(b).enhance(boost))
s = Image.new('RGB', (W * 3, H)); [s.paste(t, (i * W, 0)) for i, t in enumerate(tiles)]
s.thumbnail((3000, 3000)); s.save(sys.argv[2])
