#!/usr/bin/env bash
# Renders both formats, with and without effects. Usage: film/build.sh <work dir>   (needs playwright, ffmpeg, numpy, pillow)
set -euo pipefail; cd "$(dirname "$0")"; W=${1:-/tmp/kyiq-film}; mkdir -p "$W/au" out
python3 audio.py "$W/au"
gain() { ffmpeg -hide_banner -i "$1" -af loudnorm=I=-14:print_format=json -f null - 2>&1 | python3 -c "import sys,re;print(round(-14-float(re.search(r'input_i\" : \"(-?[\d.]+)',sys.stdin.read())[1]),2))"; }
GM=$(gain "$W/au/mix_raw.wav"); GS=$(gain "$W/au/music_raw.wav")
for F in 9x16 16x9; do ( rm -rf "$W/$F"; node render.mjs $F "$W/$F" --blur; python3 encode.py "$W/$F" "$W/au/mix_raw.wav" "$GM" "out/knowyouriq-$F.mp4"
  ffmpeg -y -hide_banner -loglevel error -i "out/knowyouriq-$F.mp4" -i "$W/au/music_raw.wav" -map 0:v -map 1:a -c:v copy -af "volume=${GS}dB,aresample=192000,alimiter=limit=0.78:level=0:attack=2:release=60,aresample=48000" -c:a aac -b:a 256k -t 28 -movflags +faststart "out/knowyouriq-$F-music-only.mp4" ) & done; wait
ls -la out
