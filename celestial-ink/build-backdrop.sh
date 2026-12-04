#!/bin/bash
# Build the page's backdrop from the vector wallpapers in this folder.
#
# The backdrop ships as two plates and two overlays:
#
#   celestial-{desktop,mobile}.*       the whole picture, flat. What the page
#                                      paints when motion is off, which is the
#                                      default, and the fallback whenever the
#                                      overlay does not arrive.
#   celestial-sky-{desktop,mobile}.*   the same sky with everything the overlay
#                                      draws taken out: `sky`, `milky-way` and
#                                      `starfield` only.
#   celestial-overlay-{desktop,mobile}.svg
#                                      the layers that move, as live vector.
#
# split.py does the cut and refuses to build if the animated layers are not a
# contiguous run at the top of the source's paint order -- see the note in it.
#
# Needs: Google Chrome (as the rasteriser; there is no rsvg-convert here) and
# sips, both of which macOS has. usage: ./build-backdrop.sh
set -euo pipefail
cd "$(dirname "$0")"
OUT=public
PUB=../public
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
AQ=62   # AVIF quality
JQ=62   # JPEG quality, for the browsers that cannot decode AVIF

rm -rf "$OUT"; mkdir -p "$OUT/svg" "$OUT/png"

# Rasterise an SVG at an exact pixel size. Chrome draws a standalone SVG at its
# intrinsic width/height, so the size goes on a copy of the file rather than
# being left to the window to scale; viewBox is untouched.
render() { # <in.svg> <W> <H> <out.png>
  local tmp; tmp="$(mktemp -d)"
  python3 -I - "$1" "$tmp/sized.svg" "$2" "$3" <<'PY'
import re, sys
src, dst, w, h = sys.argv[1:5]
s = open(src, encoding='utf-8').read()
end = s.index('>', s.index('<svg'))
head = re.sub(r'\s(width|height)="[^"]*"', '', s[:end]) + f' width="{w}" height="{h}"'
open(dst, 'w', encoding='utf-8').write(head + s[end:])
PY
  "$CHROME" --headless --disable-gpu --no-sandbox --force-device-scale-factor=1 \
    --hide-scrollbars --default-background-color=00000000 \
    --window-size="$2,$3" --screenshot="$4" "file://$tmp/sized.svg" >/dev/null 2>&1
  rm -rf "$tmp"
  [ -s "$4" ] || { echo "FAILED to render $4" >&2; exit 1; }
}

# Encode a landscape master to the 1x/2x AVIF pair and a JPEG fallback.
# Dimensions must stay EVEN: sips writes a black AVIF at an odd width, because
# 4:2:0 chroma cannot halve it, and image-set() picks by format support rather
# than by whether the file decodes -- which is how the phone backdrop once
# shipped as a black screen on every AVIF-capable handset.
enc_desktop() { # <master.png> <name>
  sips -s format avif -s formatOptions $AQ "$1" --out "$OUT/$2-2x.avif" >/dev/null
  sips -z 1080 1920 "$1" --out "$OUT/_1x.png" >/dev/null
  sips -s format avif -s formatOptions $AQ "$OUT/_1x.png" --out "$OUT/$2.avif" >/dev/null
  sips -s format jpeg -s formatOptions $JQ "$OUT/_1x.png" --out "$OUT/$2.jpg" >/dev/null
  rm -f "$OUT/_1x.png"
}
# 1290x2796 is a phone's own pixel grid and already the master, so there is no
# 2x tier here -- this is the ceiling.
enc_mobile() { # <master.png> <name>
  sips -s format avif -s formatOptions $AQ "$1" --out "$OUT/$2.avif" >/dev/null
  sips -s format jpeg -s formatOptions $JQ "$1" --out "$OUT/$2.jpg" >/dev/null
}

echo "splitting"
python3 -I split.py celestial-ink-desktop.svg "$OUT/svg/sky-desktop.svg" "$OUT/svg/overlay-desktop.svg"
python3 -I split.py celestial-ink-mobile.svg  "$OUT/svg/sky-mobile.svg"  "$OUT/svg/overlay-mobile.svg"

echo "rendering"
render celestial-ink-desktop.svg  3840 2160 "$OUT/png/full-desktop.png"
render celestial-ink-mobile.svg   1290 2796 "$OUT/png/full-mobile.png"
render "$OUT/svg/sky-desktop.svg" 3840 2160 "$OUT/png/sky-desktop.png"
render "$OUT/svg/sky-mobile.svg"  1290 2796 "$OUT/png/sky-mobile.png"

echo "encoding"
enc_desktop "$OUT/png/full-desktop.png" celestial-desktop
enc_mobile  "$OUT/png/full-mobile.png"  celestial-mobile
enc_desktop "$OUT/png/sky-desktop.png"  celestial-sky-desktop
enc_mobile  "$OUT/png/sky-mobile.png"   celestial-sky-mobile

echo "installing into $PUB"
# Clear the previous generation first. The names carry a content hash, so new
# art lands under new names and the old files would otherwise pile up forever.
rm -f "$PUB"/celestial-*.avif "$PUB"/celestial-*.jpg "$PUB"/celestial-overlay-*.svg
cp "$OUT"/*.avif "$OUT"/*.jpg "$PUB/"
cp "$OUT/svg/overlay-desktop.svg" "$PUB/celestial-overlay-desktop.svg"
cp "$OUT/svg/overlay-mobile.svg"  "$PUB/celestial-overlay-mobile.svg"

echo "hashing"
# Names every file after its own contents and rewrites style.css and sky.js to
# match. Not cosmetic: without it, new art under an old name meets a cached old
# file in returning visitors' browsers and the sky comes apart. See the note at
# the top of hash-assets.py.
python3 -I hash-assets.py "$PUB"

echo
echo "Check before committing: every AVIF must decode to something other than"
echo "black, and every width must be even."
for f in "$PUB"/celestial-*.avif "$PUB"/celestial-*.jpg; do
  printf "  %-34s %9s B  " "$(basename "$f")" "$(stat -f%z "$f")"
  sips -g pixelWidth -g pixelHeight "$f" 2>/dev/null | tail -2 | tr -d ' \n' | sed 's/pixelWidth:/ /;s/pixelHeight:/ x /'
  echo
done
