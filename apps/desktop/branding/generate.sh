#!/usr/bin/env bash
# Regenerates every Markly icon and Store asset from the brand sources.
# Needs: python3, ImageMagick (convert), xvfb-run, and the repo's Electron.
set -euo pipefail
cd "$(dirname "$0")"
python3 build.py
TMP=$(mktemp -d); R=../resources; A=$R/appx; S=../store/logos
cat > "$TMP/jobs.json" <<JSON
[
 {"svg":"svg/icon.svg","out":"$TMP/icon.png","w":1024,"h":1024},
 {"svg":"svg/tile.svg","out":"$TMP/tile.png","w":1240,"h":1240},
 {"svg":"svg/wide.svg","out":"$TMP/wide.png","w":1240,"h":600},
 {"svg":"svg/tray-template.svg","out":"$TMP/tmpl.png","w":512,"h":512},
 {"svg":"svg/box-art.svg","out":"$TMP/box.png","w":2160,"h":2160},
 {"svg":"svg/poster-art.svg","out":"$TMP/poster.png","w":1440,"h":2160}
]
JSON
JOBS="$TMP/jobs.json" xvfb-run -a npx electron render.cjs --no-sandbox >/dev/null 2>&1
rs() { convert "$1" -filter Lanczos -resize "$2" -strip "$3"; }
cp "$TMP/icon.png" $R/icon.png
rs "$TMP/icon.png" 32x32 $R/tray.png
rs "$TMP/tmpl.png" 16x16 $R/trayTemplate.png
rs "$TMP/tmpl.png" 32x32 $R/trayTemplate@2x.png
for s in "Square44x44Logo 44" "StoreLogo 50"; do set -- $s
  rs "$TMP/icon.png" "${2}x${2}" "$A/$1.png"; rs "$TMP/icon.png" "$((2*$2))x$((2*$2))" "$A/$1.scale-200.png"; done
for s in "SmallTile 71" "Square150x150Logo 150" "LargeTile 310"; do set -- $s
  rs "$TMP/tile.png" "${2}x${2}" "$A/$1.png"; rs "$TMP/tile.png" "$((2*$2))x$((2*$2))" "$A/$1.scale-200.png"; done
rs "$TMP/wide.png" 310x150 "$A/Wide310x150Logo.png"; rs "$TMP/wide.png" 620x300 "$A/Wide310x150Logo.scale-200.png"
convert "$TMP/box.png" -background "#0F0C1C" -flatten -alpha off -strip $S/box-art-1x1.png
convert "$TMP/poster.png" -background "#0F0C1C" -flatten -alpha off -strip $S/poster-art-9x16.png
rm -rf "$TMP"; echo "icons regenerated"
