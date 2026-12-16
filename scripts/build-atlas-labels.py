"""Builds atlas/labels/ne_places.geojson: country and ocean/sea names for the MapLibre globe.

Source: Natural Earth 1:110m (public domain) admin_0_countries + geography_marine_polys GeoJSON
from github.com/nvkelso/natural-earth-vector. Each label is a point with name, kind and minz
(the zoom where it first shows, from Natural Earth's own MIN_LABEL), so the globe isn't buried in text.

Run:  python scripts/build-atlas-labels.py countries.geojson marine.geojson
Needs: pip install shapely
"""
import json, os, sys
from shapely.geometry import shape

def title(s):
    return s.title() if s.isupper() else s

def main(countries, marine):
    feats = []
    for f in json.load(open(countries, encoding='utf-8'))['features']:
        p = f['properties']
        name = p.get('NAME') or p.get('NAME_EN')   # short names for kids: 'China', not 'People's Republic of China'
        if not name or p.get('LABEL_X') is None:
            continue
        feats.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(p['LABEL_X'], 3), round(p['LABEL_Y'], 3)]},
                      'properties': {'name': name, 'kind': 'country', 'minz': max(1.0, float(p.get('MIN_LABEL') or 3) - 0.5)}})
    for f in json.load(open(marine, encoding='utf-8'))['features']:
        p = f['properties']
        if p.get('featurecla') not in ('ocean', 'sea', 'gulf', 'bay') or not p.get('name'):
            continue
        g = shape(f['geometry'])
        g = max(g.geoms, key=lambda x: x.area) if g.geom_type == 'MultiPolygon' else g
        pt = g.representative_point()
        feats.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(pt.x, 3), round(pt.y, 3)]},
                      'properties': {'name': title(p['name']), 'kind': 'ocean' if p['featurecla'] == 'ocean' else 'sea',
                                     'minz': 1.0 if p['featurecla'] == 'ocean' else 2.5}})
    out = os.path.join(os.path.dirname(__file__), '..', 'atlas', 'labels', 'ne_places.geojson')
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump({'type': 'FeatureCollection', 'attribution': 'Natural Earth (public domain)', 'features': feats}, fh, ensure_ascii=False, separators=(',', ':'))
    print('%d labels -> %s' % (len(feats), os.path.abspath(out)))

if __name__ == '__main__':
    main(*sys.argv[1:3])
