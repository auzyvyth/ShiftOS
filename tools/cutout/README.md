# Car photo cut-outs (new-car catalogue)

How the Proton colour photos for Console > Marketplace > New car prices were cut out
(S70 RS, S70, X90, Saga, X50, X70, December 2026). Follow this and you get the same result.
The owner rejected the first attempt (a quick pass with the app's own ISNet model): one tyre
was cut off and the edges were messy. Everything below exists because of something that went wrong.

Done since: e.MAS 5 (5 colours, needed step 5 for cream), e.MAS 7 PHEV (6 colours, side view, needed
`--fill-holes`, and `--harden` on silver + white), e.MAS 7 (6 colours, no options needed). Persona is
discontinued, so the Proton set is complete. A new model: check `new_car_models` for the current list.

## Rules before you start

- **Never commit car photos or cut-outs to this repo.** The repo is public, and the photos
  are Proton's (Copyright Act 1987 s.36, see CLAUDE.md NEWCAR-1). Work in your scratchpad,
  send the PNGs to the owner with SendUserFile, and the owner uploads them in the console.
- **Never commit the model file** (970 MB).
- **Never use an image-generation model** to fix a photo: it redraws the car. We only choose
  which of the photo's own pixels to keep.
- **Look at every image before you send it** (step 3). Do not trust the numbers alone.
- File names: `<model>-<colour>.png`, lower case: `x50-white.png`, `s70rs-grey.png`
  (S70 RS is `s70rs`, plain S70 is `s70`), `emas5-blue.png`.

## What to use

| What | Detail |
|---|---|
| Model | BiRefNet ONNX, MIT licence: `https://huggingface.co/onnx-community/BiRefNet-ONNX/resolve/main/onnx/model.onnx` (972,666,916 bytes). Download it into the scratchpad. |
| Not this | `public/models/isnet-wq8-v1.onnx` (the app's in-browser model). It is built for phones, and its edges are visibly worse. |
| Python | `numpy`, `pillow`, `onnxruntime` (CPU). |
| Time | About 45 s per photo on 4 CPUs (two passes: the photo and its mirror image). |

## Steps

```bash
S=/tmp/claude-0/s/<session>/scratchpad      # your scratchpad
T=/home/user/ShiftOS/tools/cutout

# 0. model, once
mkdir -p $S/models && curl -L -o $S/models/birefnet.onnx \
  https://huggingface.co/onnx-community/BiRefNet-ONNX/resolve/main/onnx/model.onnx

# 1. masks: ONE photo per process (a batch run was killed for lack of memory)
for f in $S/emas/*; do python3 -I $T/mask.py --model $S/models/birefnet.onnx --out $S/emas_mask "$f"; done

# 2. cut-outs. Options, each only when step 3 shows the problem (see below):
#    --fill-holes  see-through gaps between wheel spokes (side views)
#    --harden      soft edge on a white or silver car against a light page
#    --roof-rails  sky between roof rails (never on a red car)
python3 -I $T/cutout.py --masks $S/emas_mask --out $S/final $S/emas/*

# 3. proof sheets, then LOOK at both pictures (Read tool)
python3 -I $T/check.py --out $S/check $S/final/emas5-*.png

# 4. only if step 3 shows a bump on the bonnet (see below)
python3 -I $T/fix_bump.py $S/final/x50-white.png X0 X1 Y0 Y1

# 5. only if one colour kept black floor shadow at the bottom (see below).
#    --clean = the colours whose bottom you checked and trust. About 30 s per car.
python3 -I $T/consensus.py --ref emas5-grey --clean emas5-grey,emas5-rose,emas5-green \
  --out $S/final_trimmed $S/final/emas5-*.png
```

`cutout.py` prints each result's size and `TOUCHES PHOTO EDGE` if the car runs off the
photo. That means the photo itself is cropped (a bumper or tyre is missing): tell the owner,
do not send it as finished.

## What each script does

- `mask.py`: runs BiRefNet at 1024x1024 on the photo AND its mirror image and averages the
  two (steadier edges), then scales the mask back to the photo's size.
- `cutout.py`:
  1. On photos 1500 px or wider (Proton's 4096 px renders), a guided filter moves the soft,
     upscaled mask edge onto the real edge in the photo. Only the edge band is touched.
  2. Near-transparent and near-solid alpha are clamped to clean 0 / 1.
  3. Edge pixels still contain some backdrop colour (a grey or sky halo on a dark page).
     It estimates the local backdrop colour from nearby background pixels and removes it.
  4. Always: removes loose specks not joined to the car (it prints how many pixels).
  5. Crops to the car.
  Options: `--fill-holes` makes gaps fully enclosed by the car solid and paints them the colour
  of the wheel's other gaps (it prints each filled spot: they should all be in a wheel), and
  refuses if the enclosed area is too big. It only works in the bottom 45% of the car: higher up,
  tiny gaps along the roof rail also count as "enclosed", and filling them painted flat grey
  patches on the rail. Use it only when the red sheet shows red inside a wheel. `--harden` narrows a soft edge.
- `check.py`: `sheet.png` shows every cut-out on light, dark and red. `zoom.png` shows close-ups
  on green (rear corner, roof, grille corner, both tyres).
- `consensus.py`: lines every colour up on the top of the car (always clean), takes the
  median outline of the colours you trust, and trims only the lower part of each car to it.
  It removes pixels and never adds any. After it, look at the bottoms side by side: an edge all
  the clean colours share is real car (on the e.MAS 5, the small step beside the front tyre is
  the tyre's inner edge), not shadow.
- `fix_bump.py`: traces the top edge of the car across a strip, fits a smooth curve, and cuts only
  what sticks up above it.

## What to look for in step 3 (each of these happened)

1. **Tyres**: both fully there, with a clean round bottom and no dark smear or floor shadow
   under them. A cut tyre is why the first attempt was rejected.
2. **The bump at the end of the bonnet.** Proton's studio backdrop has a lamp post standing
   right behind the bonnet. The model often keeps its base as a small bump on the bonnet line
   (X50 white, S70 silver, S70 white: light cars, because the post is light too). Fix it with
   `fix_bump.py`. The strip (X0..X1) must start PAST the mirror and windscreen base: one run
   that started on the mirror read it as a bump and shaved the cowl, and the PNG had to be
   rebuilt from step 2. Look at a zoom of that spot after every run. If a thin sliver is left,
   a 5 px median filter on just that patch of the alpha channel cleans it.
3. **Sky between the roof rails** (X90). The gaps under the rails keep the beige sky. Run
   `cutout.py --roof-rails` for those cars only. It removes warm, bright colour in the top 16 px
   of the car. Never use it on a red or orange car (it would eat the roof highlight), and never
   on a car without rails (nothing to fix, only risk).
4. **Halo**: a light or dark outline around the car on the dark or red background in `sheet.png`.
   If you see one, look at the photo: step 2's colour clean-up normally removes it.
5. **The far mirror, the spoiler and the antenna**: thin parts the model can drop. Compare with
   the original photo.
6. **Shadow under the bumper**: a little of the car's own contact shadow can stay (kept on the
   white S70 RS on purpose: removing it bit into the bumper). Floor shadow spreading past the
   car is not acceptable.
7. **Black floor shadow stuck to tyres and bumper** (e.MAS 5 cream). When the floor under the
   car is pure black, the model cannot see where the tyre ends, so it keeps a soft black blob
   beside the tyres and under the bumper, and the car looks too low. Fix it with
   `consensus.py` (step 5 below). All colours of one model are the same render, so the cleaner
   colours show the true outline.
8. **Holes in the wheels** (e.MAS 7 PHEV, side view): two spoke gaps of the rear wheel went
   see-through on every colour, because Proton's photo shows the white floor through them.
   On the red sheet they are red spots inside the wheel. Use `--fill-holes`, then zoom into
   both wheels on red: no red inside, and no white outline round the painted gaps. Do NOT use
   it when the wheels are already solid (e.MAS 7): it has nothing to do there, and before the
   bottom-45% limit it put grey patches on the roof rail. Look at the roof at 4x on dark after.
9. **Soft edge on light cars against a light page** (e.MAS 7 PHEV white and silver, rear end):
   the edge fades over 12-18 px against 6-10 on darker colours. Use `--harden` on those colours
   only. Small dark dots that sit at the same spot on EVERY colour (spoiler tip, a sensor by the
   tail lamp or headlight) are parts of the car: leave them.
10. **Windows**: through the glass you see what Proton rendered (sometimes a beige interior or
   backdrop). It is part of the car photo. Leave it.

Small photos (the X90 set was ~650 px wide) give small cut-outs. Say so to the owner; do not upscale.

## After you send them

The owner uploads each PNG in the console's New car prices tab. On upload every cut-out is
put on the same 4:3 frame automatically (`src/utils/cutoutFrame.js`, FRAME-1), so do not pad
or resize them yourself. See-through PNGs keep their transparency through upload (ALPHA-1).
