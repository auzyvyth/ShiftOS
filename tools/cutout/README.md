# Car photo cut-out (console / brand photos)

`tools/cutout/cutout.sh <photo> <out.png>` runs the SAME model as the app's Remove BG
(`src/lib/cutout`, ISNet, `public/models/isnet-wq8-v1.onnx`) on this machine, then cleans the mask:
fills holes enclosed by the car (a dark rim on a dark floor reads as background), hardens the
half-transparent edge (drops the ground reflection), keeps only the biggest piece. Upload the PNG in
console > New car prices; the console frames it (FRAME-1).

**Owner's rule (2026-12-07): the shadow under the tyres is always the hardest part, because it blends
into the wheels.** Never judge a cut-out on white. Open the proof sheet (`*-check.png`): on magenta and
brightened 2.5x, a leftover reflection shows as a grey smear under the tyre and a hole as pink inside
the rim. Fix those before sending it.

Brand photos are the brand's: only with written permission (Copyright Act 1987). Never commit a photo here.
