#!/usr/bin/env python3
"""Put a design-agent full-body picture (transparent PNG) in as a fighter's or boss's cut-out.

    python3 scripts/add_fullbody.py c-ace path/to/ace.png 520 150
args: manifest id, the PNG, and the face centre in the PNG's own pixels (x y).
Writes assets/characters/<id>.webp (longest side <= 512 incl. 2 px pad) and marks the manifest row
"supplied": true + "fullBody": true, so scripts/extract_characters.py never redoes it.
"""
import json, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
cid, png, fx, fy = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
src = Image.open(png).convert('RGBA')
src.putalpha(src.split()[3].point(lambda v: 0 if v < 8 else v))
bb = src.getbbox(); fig = src.crop(bb)
s = 508 / max(fig.size)
cut = fig.resize((round(fig.width * s), round(fig.height * s)), Image.LANCZOS)
out = Image.new('RGBA', (cut.width + 4, cut.height + 4), (0, 0, 0, 0)); out.paste(cut, (2, 2), cut)
out.save(ROOT / 'assets' / 'characters' / (cid + '.webp'), 'WEBP', quality=90, method=6)
p = ROOT / 'assets' / 'characters' / 'manifest.json'; man = json.loads(p.read_text())
row = next((c for c in man['characters'] if c['id'] == cid), None)
if row is None: sys.exit('no manifest row for ' + cid)
row.update({'w': out.width, 'h': out.height, 'cut': [], 'fullBody': True, 'anchor': 'bottom', 'supplied': True, 'faceGuess': False,
            'face': [round((fx - bb[0]) / fig.width, 3), round((fy - bb[1]) / fig.height, 3)]})
p.write_text(json.dumps(man, indent=1, ensure_ascii=False) + '\n')
print(cid, out.size, row['face'])
