#!/usr/bin/env python3
"""Bring in the Tutr-100 turnaround pack: all 100 fighters, 8 views each.

    python3 scripts/build_fighters100.py path/to/Tutr-100-Turnarounds [--cards-only]

For every c-<id>/ folder (0.png … 7.png, 512x576 transparent, 0 = front, clockwise from above):
  assets/characters/turn/c-<id>/k.webp   turnaround frames, one shared crop box (same as add_turn.py)
  assets/characters/c-<id>.webp          full-body cut-out from the front view, 512 tall
  manifest.json row                      turn: 8, fullBody, supplied (extract_characters.py leaves it alone)
For fighters with no painted card yet (the 69 new ones) it also makes
  art/c-<id>.webp  480x714 card: three-quarter figure on a neon backdrop in the fighter's own color
  art/t-<id>.webp  220x328 small card: head and shoulders, face centered (tutor avatar)
Painted legacy cards (art/c-<id>.webp already in git) are never overwritten.
"""
import colorsys, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
from fighters100 import NEW

src = Path(sys.argv[1])
_rp = src.parent / 'assets' / 'characters' / 'roster.json'
roster = {r['id']: r for r in json.loads(_rp.read_text())} if _rp.exists() else {}
if not roster: sys.exit('roster.json (names) not found next to the pack')
CH = ROOT / 'assets' / 'characters'
man_p = CH / 'manifest.json'
man = json.loads(man_p.read_text())
rows = {c['id']: c for c in man['characters']}

def load(p):
    im = Image.open(p).convert('RGBA')
    im.putalpha(im.split()[3].point(lambda v: 0 if v < 8 else v))
    return im

def accent(im):
    """The fighter's signature color: the strongest saturated hue on the front view."""
    a = np.asarray(im.resize((128, 144)), dtype=np.float32) / 255
    m = a[..., 3] > .5
    rgb = a[..., :3][m]
    hsv = np.array([colorsys.rgb_to_hsv(*p) for p in rgb[::3]])
    w = hsv[:, 1] ** 2 * hsv[:, 2]
    hist = np.zeros(36)
    np.add.at(hist, (hsv[:, 0] * 36).astype(int) % 36, w)
    hist = np.convolve(np.r_[hist[-1], hist, hist[0]], [1, 2, 1], 'valid')
    h = (hist.argmax() + .5) / 36
    return tuple(int(c * 255) for c in colorsys.hsv_to_rgb(h, .85, 1.0))

def backdrop(w, h, col, seed):
    """Street-art / cyberpunk card ground: navy, a glow in the fighter's color, speed lines, halftone, grid."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    base = np.array([10, 14, 34], np.float32) + (np.array([26, 18, 58], np.float32) - [10, 14, 34]) * (y / h)[..., None]
    c = np.array(col, np.float32)
    r = np.hypot((x - w * .5) / w, (y - h * .42) / h)
    glow = np.clip(1 - r / .62, 0, 1) ** 1.6
    img = base * (1 - glow[..., None] * .85) + c * glow[..., None] * .85
    # violet/cyan rim from the app palette
    rim = np.clip(1 - np.hypot((x - w) / w, (y) / h) / .7, 0, 1) ** 2
    img += np.array([60, 200, 255], np.float32) * rim[..., None] * .25
    # halftone dots, bigger toward the bottom corners
    cell = max(6, w // 40)
    cx, cy = (x % cell) - cell / 2, (y % cell) - cell / 2
    rad = cell * .42 * np.clip((y / h) * 1.2 - .25, 0, 1) * np.clip(np.abs(x / w - .5) * 2.4, 0, 1)
    dots = (np.hypot(cx, cy) < rad).astype(np.float32)
    img = img * (1 - dots[..., None] * .35) + c * dots[..., None] * .35 * .6
    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    d = ImageDraw.Draw(out, 'RGBA')
    # diagonal speed lines
    for _ in range(int(w * .055)):
        x0 = rng.uniform(-w * .3, w * 1.1); y0 = rng.uniform(-h * .1, h)
        ln = rng.uniform(.15, .55) * h; t = rng.uniform(1, 3.2) * w / 480
        a = rng.integers(14, 52)
        cc = tuple(int(v) for v in (c if rng.random() < .8 else (190, 230, 255)))
        d.line([(x0, y0), (x0 + ln * .42, y0 - ln)], fill=cc + (a,), width=max(1, int(t)))
    # faint perspective grid at the floor
    g = Image.new('RGBA', (w, h)); gd = ImageDraw.Draw(g)
    hz = int(h * .78)
    for i in range(-10, 11):
        gd.line([(w / 2 + i * w * .02, hz), (w / 2 + i * w * .22, h)], fill=(120, 220, 255, 55), width=1)
    for k in range(1, 7):
        yy = hz + (h - hz) * (k / 7) ** 1.7
        gd.line([(0, yy), (w, yy)], fill=(120, 220, 255, 45), width=1)
    out.alpha_composite(g)
    return out

def sharpen(im):
    rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=2))
    rgb.putalpha(im.split()[3]); return rgb

def place(card, fig, box_w, box_h, top_frac, bottom_frac, cx, y_off=0.0):
    """Crop the figure from top_frac to bottom_frac of its height, scale to fill box_h, center on cx."""
    fw, fh = fig.size
    t, b = int(fh * top_frac), int(fh * bottom_frac)
    crop = fig.crop((0, t, fw, b))
    s = box_h / crop.height
    crop = sharpen(crop.resize((round(fw * s), round(crop.height * s)), Image.LANCZOS))
    shadow = Image.new('RGBA', crop.size, (0, 0, 0, 0)); shadow.putalpha(crop.split()[3].point(lambda v: int(v * .55)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(6))
    x = int(cx - crop.width / 2); y = int(card.height - crop.height + y_off)
    card.alpha_composite(shadow, (x + 6, y + 6)); card.alpha_composite(crop, (x, y))
    return card

def head_box(fig):
    """(x of the head as a 0-1 fraction, top of the head as a 0-1 fraction). Finds the torso first, then the
    highest solid run of pixels straight above it, so a staff, kite or flag held up high does not count as the head."""
    a = np.asarray(fig.split()[3], np.float32) / 255
    h, w = a.shape; xs = np.arange(w)
    band = a[int(h * .2): int(h * .36)]
    tx = (band.sum(0) * xs).sum() / max(band.sum(), 1)
    hw = max(4, int(h * .05))
    col = a[:, max(0, int(tx) - hw): int(tx) + hw]
    fill = (col > .5).mean(1)
    top = next((y for y in range(h) if fill[y:y + int(h * .03)].mean() > .55), 0)
    x0, x1 = max(0, int(tx - h * .09)), min(w, int(tx + h * .09))
    head = a[top: top + int(h * .1), x0:x1]
    hx = x0 + (head.sum(0) * np.arange(x1 - x0)).sum() / max(head.sum(), 1)
    return hx / w, top / h

# Heads the finder can't see past (a prop drawn over the head): (x, top) as fractions, set by eye.
HEAD_FIX = {'maeve': (0.56, 0.11)}

made_cards, turned = [], []
for d in sorted(p for p in src.iterdir() if p.is_dir() and p.name.startswith('c-')):
    cid = d.name; fid = cid[2:]
    files = sorted(d.glob('*.png'), key=lambda f: int(f.stem))
    if len(files) != 8: sys.exit(cid + ': expected 8 frames')
    ims = [load(f) for f in files]
    if '--cards-only' not in sys.argv:
        # 1) turnaround frames: one shared box, longest side 508 + 2 px pad (same as add_turn.py)
        boxes = [im.getbbox() for im in ims]
        bb = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
        w, h = bb[2] - bb[0], bb[3] - bb[1]; s = 508 / max(w, h)
        out = CH / 'turn' / cid; out.mkdir(parents=True, exist_ok=True)
        for old in out.glob('*.webp'): old.unlink()
        for k, im in enumerate(ims):
            fr = im.crop(bb).resize((round(w * s), round(h * s)), Image.LANCZOS)
            pad = Image.new('RGBA', (fr.width + 4, fr.height + 4), (0, 0, 0, 0)); pad.paste(fr, (2, 2), fr)
            pad.save(out / f'{k}.webp', 'WEBP', quality=86, method=4)
        turned.append(cid)
    # 2) full-body cut-out from the front view, 512 tall
    fig = ims[0].crop(ims[0].getbbox())
    cs = 512 / fig.height
    cut = fig.resize((max(1, round(fig.width * cs)), 512), Image.LANCZOS)
    if '--cards-only' not in sys.argv: cut.save(CH / f'{cid}.webp', 'WEBP', quality=88, method=4)
    hx, ht = HEAD_FIX.get(fid) or head_box(fig)
    row = rows.get(cid) or {'id': cid, 'kind': 'fighter', 'subject': None}
    new = NEW.get(fid)
    rr = roster.get(fid, {})
    row.update({
        'name': row.get('name') or rr.get('name') or fid.title(),
        'level': row.get('level') or (new[1] if new else rr.get('tier')),
        'style': row.get('style') or (new[2] if new else rr.get('style')),
        'src': f'assets/characters/{cid}.webp', 'w': cut.width, 'h': 512, 'anchor': 'bottom', 'cut': [],
        'fullBody': True, 'face': [round(hx, 3), round(min(.5, ht + .06), 3)], 'faceGuess': True, 'supplied': True, 'turn': 8,
    })
    if cid not in rows: man['characters'].append(row); rows[cid] = row
    # 3) the fighter's pictures: the character only, transparent, no backdrop or frame (Dec 18 2026, all 100)
    #    art/c-<id>.webp  480x714, whole figure, feet on the bottom edge
    #    art/t-<id>.webp  220x328, head and shoulders (small card, tutor avatar)
    fw, fh = fig.size
    s1 = min(480 * .98 / fw, 714 * .98 / fh)
    big = fig.resize((round(fw * s1), round(fh * s1)), Image.LANCZOS)
    card = Image.new('RGBA', (480, 714), (0, 0, 0, 0))
    card.alpha_composite(big, (round(240 - big.width / 2), 714 - big.height))
    card.save(ROOT / 'art' / f'{cid}.webp', 'WEBP', quality=90, method=4, exact=True)
    t0 = max(0, ht - .02); top, bot = int(fh * t0), int(fh * min(1, t0 + .30))
    up = fig.crop((0, top, fw, bot)); s2 = 328 / up.height
    up = sharpen(up.resize((round(fw * s2), 328), Image.LANCZOS))
    sm = Image.new('RGBA', (220, 328), (0, 0, 0, 0))
    sm.paste(up, (round(110 - hx * up.width), 0), up)
    sm.save(ROOT / 'art' / f't-{fid}.webp', 'WEBP', quality=90, method=4, exact=True)
    made_cards.append(fid)

man_p.write_text(json.dumps(man, indent=1, ensure_ascii=False) + '\n')
print(len(turned), 'turned;', len(made_cards), 'character pictures;', len(man['characters']), 'manifest rows')
