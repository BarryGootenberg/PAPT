#!/usr/bin/env python3
"""Add a character's turnaround drawings so turn.js spins them all the way round.

    python3 scripts/add_turn.py c-ace path/to/ace-turn/

The folder holds 0.png … N-1.png (transparent, same canvas size, feet on the same line),
0 = front, then clockwise as seen from above (N/2 = back). All frames are cropped with ONE
shared box so the character never jumps or changes size while turning, then saved as
assets/characters/turn/<id>/<k>.webp (longest side <= 512). The manifest row gets "turn": N.
"""
import json, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
cid, folder = sys.argv[1], Path(sys.argv[2])
files = sorted(folder.glob('*.png'), key=lambda f: int(f.stem))
if len(files) < 2: sys.exit('need at least 2 frames named 0.png, 1.png, …')
ims = [Image.open(f).convert('RGBA') for f in files]
if len({im.size for im in ims}) > 1: sys.exit('all frames must be the same canvas size')
for im in ims: im.putalpha(im.split()[3].point(lambda v: 0 if v < 8 else v))
boxes = [im.getbbox() for im in ims]
bb = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
w, h = bb[2] - bb[0], bb[3] - bb[1]; s = 508 / max(w, h)
out = ROOT / 'assets' / 'characters' / 'turn' / cid; out.mkdir(parents=True, exist_ok=True)
for old in out.glob('*.webp'): old.unlink()
for k, im in enumerate(ims):
    fr = im.crop(bb).resize((round(w * s), round(h * s)), Image.LANCZOS)
    pad = Image.new('RGBA', (fr.width + 4, fr.height + 4), (0, 0, 0, 0)); pad.paste(fr, (2, 2), fr)
    pad.save(out / f'{k}.webp', 'WEBP', quality=88, method=6)
p = ROOT / 'assets' / 'characters' / 'manifest.json'; man = json.loads(p.read_text())
row = next((c for c in man['characters'] if c['id'] == cid), None)
if row is None: sys.exit('no manifest row for ' + cid)
row['turn'] = len(ims)
p.write_text(json.dumps(man, indent=1, ensure_ascii=False) + '\n')
print(cid, len(ims), 'frames', pad.size)
