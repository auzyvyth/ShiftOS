#!/usr/bin/env bash
# Rebuild f/<clip>/NNNN.jpg (720x1456) from clips/*.mp4 — the renderer reads these.
set -e; cd "$(dirname "$0")"
for m in clips/*.mp4; do c=$(basename "$m" .mp4); mkdir -p "f/$c"; ffmpeg -v error -y -i "$m" -q:v 2 -start_number 1 "f/$c/%04d.jpg"; done
echo "unpacked: $(ls f)"
