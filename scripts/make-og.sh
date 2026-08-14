#!/bin/bash
# Regenerates og-image.png (1200x630) from og-image.svg.
# qlmanage scales a non-square SVG unpredictably, so the artwork is rendered on a
# square canvas at 1:1 and the middle band is cropped back out.
set -e
cd "$(dirname "$0")/.."
python3 - <<'PY'
art = open('og-image.svg', encoding='utf-8').read()
defs  = art[art.index('<defs>'):art.index('</defs>')+len('</defs>')]
inner = art[art.index('</defs>')+len('</defs>'):art.rindex('</svg>')]
open('_og_square.svg','w',encoding='utf-8').write(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">\n'
  + defs + '\n<rect width="1200" height="1200" fill="#0C1729"/>\n'
  '<g transform="translate(0,285)">' + inner + '</g>\n</svg>\n')
PY
rm -f _og_square.svg.png og-image.png
qlmanage -t -s 1200 -o . _og_square.svg >/dev/null 2>&1
mv _og_square.svg.png og-image.png
sips --cropToHeightWidth 630 1200 og-image.png --out og-image.png >/dev/null
rm -f _og_square.svg
echo "og-image.png regenerated: $(sips -g pixelWidth -g pixelHeight og-image.png | tail -2 | tr -d ' \n')"
