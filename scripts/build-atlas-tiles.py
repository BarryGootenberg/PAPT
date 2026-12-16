"""Cuts the Atlas satellite base map into web map tiles (z0..MAXZ) for the MapLibre globe.

Input: one world image in plate carree (equirectangular, 2:1, -180..180 / 90..-90), e.g. NASA Blue Marble
Next Generation (public domain). Output: atlas/tiles/bluemarble/{z}/{x}/{y}.webp (Web Mercator, 256 px).
The tiles are committed to the repo and served by GitHub Pages, so the globe needs no tile server.

Run:  python scripts/build-atlas-tiles.py path/to/world.jpg [--maxz 5] [--quality 80]
Needs: pip install opencv-python-headless numpy
"""
import argparse, math, os, shutil, sys
import cv2
import numpy as np

T = 256

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('--maxz', type=int, default=5)
    ap.add_argument('--quality', type=int, default=80)
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'atlas', 'tiles', 'bluemarble'))
    a = ap.parse_args()
    src = cv2.imread(a.src, cv2.IMREAD_COLOR)
    if src is None or abs(src.shape[1] - 2 * src.shape[0]) > 2:
        sys.exit('Need a 2:1 equirectangular world image: ' + a.src)
    out = os.path.abspath(a.out)
    if os.path.isdir(out):
        shutil.rmtree(out)
    total = 0
    for z in range(a.maxz + 1):
        n = 2 ** z
        world = T * n
        # Shrink the source first when this zoom needs fewer pixels than it has (sharper than sampling a big image).
        w = min(src.shape[1], world * 2)
        img = src if w == src.shape[1] else cv2.resize(src, (w, w // 2), interpolation=cv2.INTER_AREA)
        H, W = img.shape[:2]
        px = np.arange(T, dtype=np.float64) + 0.5
        for ty in range(n):
            gy = (ty * T + px) / world
            lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * gy))))
            v = ((90 - lat) / 180 * H - 0.5).astype(np.float32)
            for tx in range(n):
                gx = (tx * T + px) / world
                u = (gx * W - 0.5).astype(np.float32)
                mx, my = np.meshgrid(u, v)
                tile = cv2.remap(img, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
                d = os.path.join(out, str(z), str(tx))
                os.makedirs(d, exist_ok=True)
                cv2.imwrite(os.path.join(d, str(ty) + '.webp'), tile, [cv2.IMWRITE_WEBP_QUALITY, a.quality])
                total += 1
        print('z%d: %d tiles' % (z, n * n))
    print('Done: %d tiles in %s' % (total, out))

if __name__ == '__main__':
    main()
