#!/usr/bin/env python3
"""Cut the characters out of the existing Boss Fight art for Orbital Drop.

Reads   art/b-*.webp (the final bosses). Never writes to art/. Fighters are not made here any more: all 100
        come from the design agent's turnarounds (scripts/build_fighters100.py) and are kept as they are.
        Skips any cutout the manifest marks "supplied" (delivered full body by the design agent, e.g. c-sable).
Writes  assets/characters/<same slug>.webp  transparent, longest side <= 512 px, cropped tight (2 px pad)
        assets/characters/manifest.json     id, name, kind, subject/style, size, anchor, cut edges, face point
        assets/characters/FLAGS.md          cutouts worth a look by eye (haze left behind, broken pieces, odd size)

The art is full-bleed illustration (no frame or text boxes) on busy backgrounds, so plain thresholding
can't separate the character. This uses rembg's anime model (isnet-anime, CPU, ~3 s a picture):
    pip install --break-system-packages "rembg[cpu]"
    python3 scripts/extract_characters.py            # all 42
    python3 scripts/extract_characters.py c-volt     # just some
The model file (176 MB) downloads once to ~/.rembg; nothing large goes in the repo.

Face points: an anime face detector (lbpcascade_animeface, MIT) is used when it finds one clear face,
otherwise the face is estimated from the cutout's shape (marked "faceGuess": true). Fix any by hand in
scripts/character-faces.json ({"c-volt": [0.48, 0.24]}, as shares of the sprite's width and height).
"""
import json, re, sys
from pathlib import Path

import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
ART, OUT = ROOT / 'art', ROOT / 'assets' / 'characters'
MAX_SIDE, PAD = 512, 2
CASCADE = Path.home() / '.cache' / 'papt' / 'lbpcascade_animeface.xml'
CASCADE_URL = 'https://raw.githubusercontent.com/nagadomi/lbpcascade_animeface/master/lbpcascade_animeface.xml'


def names_from_bossfight():
    """Display names and blurbs straight from bossfight.html, so there is one source of truth."""
    src = (ROOT / 'bossfight.html').read_text(encoding='utf8')
    fighters = {m[1]: {'name': m[2], 'level': m[3], 'style': m[4]}
                for m in re.finditer(r"\['(\w+)', '([^']+)', '(easy|medium|hard)', tx\('((?:[^'\\]|\\.)*)'\)\]", src)}
    finals = {m[1]: {'name': m[2], 'style': m[3]}
              for m in re.finditer(r"^\s*(\w+): \{ name: tx\('([^']+)'\), tag: tx\('((?:[^'\\]|\\.)*)'\)", src, re.M)}
    return fighters, finals


def face_finder():
    try:
        if not CASCADE.exists():
            import urllib.request
            CASCADE.parent.mkdir(parents=True, exist_ok=True)
            urllib.request.urlretrieve(CASCADE_URL, CASCADE)
        c = cv2.CascadeClassifier(str(CASCADE))
        return None if c.empty() else c
    except Exception:
        return None


def clean_alpha(a):
    """Drop leftover haze and specks: weak alpha goes, small loose pieces go, edges stay soft."""
    a = a.astype(np.float32)
    a[a < 48] = 0
    solid = a >= 128
    lab, n = ndi.label(solid)
    if n:
        sizes = ndi.sum(solid, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= max(400, sizes.max() * 0.02)])
        near = ndi.binary_dilation(keep, iterations=3)
        a[~near] = 0
    return a.astype(np.uint8)


def main(only):
    from rembg import new_session, remove
    session = new_session('isnet-anime')
    fighters, finals = names_from_bossfight()
    faces = face_finder()
    overrides = {}
    ov = ROOT / 'scripts' / 'character-faces.json'
    if ov.exists():
        overrides = json.loads(ov.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    man_path = OUT / 'manifest.json'
    old = json.loads(man_path.read_text()) if man_path.exists() else {'characters': []}
    # "supplied": true marks a cutout delivered by the design agent (full body, already transparent). Never redo or drop those.
    supplied = {c['id']: c for c in old['characters'] if c.get('supplied')}
    manifest = old if only else {'characters': list(supplied.values()) + [c for c in old['characters'] if c['id'].startswith('c-') and c['id'] not in supplied]}
    by_id = {c['id']: c for c in manifest['characters']}
    flags = []
    files = sorted(ART.glob('b-*.webp'))
    for f in files:
        slug = f.stem
        if only and slug not in only:
            continue
        if slug in supplied:
            continue
        rgb = Image.open(f).convert('RGB')
        cut = np.asarray(remove(rgb, session=session, post_process_mask=True).convert('RGBA')).copy()
        raw = cut[:, :, 3].copy()
        cut[:, :, 3] = clean_alpha(raw)
        a = cut[:, :, 3]
        h, w = a.shape
        ys, xs = np.where(a > 0)
        if not len(ys):
            flags.append((slug, 'nothing was found to cut out'))
            continue
        y0, y1 = max(0, ys.min() - PAD), min(h, ys.max() + 1 + PAD)
        x0, x1 = max(0, xs.min() - PAD), min(w, xs.max() + 1 + PAD)
        # Which picture edges the character runs off (a bust is cut at the bottom). Orbital Drop fades those edges.
        edge = lambda strip: (strip > 128).mean() > 0.06
        cuts = [k for k, s in (('top', a[0]), ('bottom', a[-1]), ('left', a[:, 0]), ('right', a[:, -1])) if edge(s)]
        # Face point (shares of the cropped sprite).
        face, guess = None, True
        if slug in overrides:
            face, guess = overrides[slug], False
        elif faces is not None:
            g = cv2.equalizeHist(cv2.cvtColor(np.asarray(rgb), cv2.COLOR_RGB2GRAY))
            found = [d for d in faces.detectMultiScale(g, 1.1, 5, minSize=(60, 60)) if d[2] * d[3] > 0.02 * w * h]
            if found:
                fx, fy, fw, fh = max(found, key=lambda d: d[2] * d[3])
                face, guess = [(fx + fw / 2 - x0) / (x1 - x0), (fy + fh / 2 - y0) / (y1 - y0)], False
        if face is None:   # head: middle of the figure's top fifth, a quarter of the way down (busts fill the frame)
            top = a[y0:y0 + max(1, (y1 - y0) // 5), x0:x1] > 128
            cx = np.where(top.any(0))[0]
            face = [((cx.min() + cx.max()) / 2) / (x1 - x0) if len(cx) else 0.5, 0.26]
        face = [round(float(face[0]), 3), round(float(face[1]), 3)]
        sprite = Image.fromarray(cut[y0:y1, x0:x1], 'RGBA')
        s = min(1.0, MAX_SIDE / max(sprite.size))
        if s < 1:
            sprite = sprite.resize((round(sprite.width * s), round(sprite.height * s)), Image.LANCZOS)
        sprite.save(OUT / (slug + '.webp'), 'WEBP', quality=86, method=6)
        # Flags for a look by eye.
        fg = raw > 20
        haze = float(((raw > 20) & (raw < 200)).sum() / max(1, fg.sum()))
        lab, n = ndi.label(a > 128)
        big = sorted(ndi.sum(a > 128, lab, range(1, n + 1)), reverse=True) if n else []
        if haze > 0.18:
            flags.append((slug, 'lots of half-see-through pixels (%d%%): background glow or smoke may be left on the edges' % round(haze * 100)))
        if len(big) > 1 and big[1] > 0.08 * big[0]:
            flags.append((slug, 'the cutout is in %d separate pieces: a prop or effect may have been cut loose' % sum(1 for b in big if b > 0.08 * big[0])))
        cover = (y1 - y0) * (x1 - x0) / (w * h)
        if cover < 0.35:
            flags.append((slug, 'the character fills only %d%% of the picture: check nothing was missed' % round(cover * 100)))
        kind = 'boss' if slug.startswith('b-') else 'fighter'
        key = slug[2:]
        info = finals.get(key, {}) if kind == 'boss' else fighters.get(key, {})
        entry = {
            'id': slug, 'kind': kind, 'name': info.get('name', key.title()),
            'subject': key if kind == 'boss' and key != 'overlord' else None,
            'level': info.get('level'), 'style': info.get('style'),
            'src': 'assets/characters/' + slug + '.webp', 'w': sprite.width, 'h': sprite.height,
            'anchor': 'center' if not cuts else 'bottom', 'cut': cuts, 'fullBody': 'bottom' not in cuts,
            'face': face, 'faceGuess': guess,
        }
        by_id[slug] = entry
        print('%-12s %4dx%-4d cut=%-18s face=%s%s' % (slug, sprite.width, sprite.height, ','.join(cuts) or '-', face, ' (guess)' if guess else ''))
    order = [f.stem for f in files]
    manifest = {'note': 'Made by scripts/extract_characters.py from art/b-*.webp and art/c-*.webp. Do not edit by hand; fix faces in scripts/character-faces.json.',
                'characters': sorted(by_id.values(), key=lambda c: order.index(c['id']) if c['id'] in order else 999)}
    man_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    lines = ['# Character cutouts to check by eye', '',
             'Written by scripts/extract_characters.py. Each line is a guess from numbers, not a verdict: open the sprite and look.', '']
    lines += ['- `%s`: %s' % f for f in flags] or ['Nothing flagged by the numbers.']
    lines += ['', '## Seen by eye (Dec 2026 run)', '',
              '- `c-noctis`: a white cloud is left at the top right.',
              '- `c-seraph`, `c-kai`, `c-scarlet`: bits of the background buildings are left at the edges.',
              '- `c-ivy`: a lab object is left at the top right.',
              '- Only `c-nova` and `b-pe` are drawn full body; every other character is cut off at the bottom of the picture,',
              '  so Orbital Drop fades that edge. Faces marked "faceGuess" are estimates: fix in scripts/character-faces.json.']
    (OUT / 'FLAGS.md').write_text('\n'.join(lines) + '\n', encoding='utf8')
    print('\n%d flagged (assets/characters/FLAGS.md)' % len(flags))


if __name__ == '__main__':
    main(set(sys.argv[1:]))
