#!/bin/bash
# Renders the two link-preview cards from card.html.
#
# There is no image library in this project and no runtime dependency worth
# adding for two pictures that change about once a year. Headless Chrome is
# already how the wallpaper gets rasterised (see celestial-ink/build-backdrop.sh),
# so the cards are built the same way and committed as plain files.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PUB="$HERE/../public"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
[ -x "$CHROME" ] || { echo "Google Chrome not found at $CHROME" >&2; exit 1; }

shoot() {
  local state="$1" out="$2"
  "$CHROME" --headless --disable-gpu --no-sandbox --hide-scrollbars \
    --allow-file-access-from-files --force-device-scale-factor=1 \
    --default-background-color=FF050506 --window-size=1200,630 \
    --screenshot="$out.png" "file://$HERE/card.html?state=$state" >/dev/null 2>&1
  [ -s "$out.png" ] || { echo "render failed: $state" >&2; exit 1; }
  # Scrapers want a raster they can cache; JPEG at 86 keeps the gradients
  # clean without the file getting silly.
  sips -s format jpeg -s formatOptions 86 "$out.png" --out "$out" >/dev/null
  rm -f "$out.png"
  printf '  %-22s %s bytes\n' "$(basename "$out")" "$(stat -f%z "$out")"
}

shoot live    "$PUB/og-live.jpg"
shoot offline "$PUB/og-offline.jpg"
echo "done"
