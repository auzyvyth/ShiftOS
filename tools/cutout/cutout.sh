#!/usr/bin/env bash
# Cut the background off a car photo with the app's own model (ISNet, CUTOUT-1), on this machine.
# usage: tools/cutout/cutout.sh <photo> <out.png>   (needs: python3 numpy pillow scipy, node)
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd); W=$(mktemp -d)
python3 -I "$D/pre.py" "$1" "$W/x.bin"
node "$D/infer.mjs" "$W/x.bin" "$W/mask.bin"
python3 -I "$D/fix.py" "$1" "$W/mask.bin" "$2"
python3 -I "$D/check.py" "$2" "${2%.png}-check.png"
rm -rf "$W"; echo "done: $2 (proof sheet: ${2%.png}-check.png)"
