"""Builds atlas/labels/ne_places.geojson: country and ocean/sea names for the MapLibre globe.

Source: Natural Earth (public domain) 1:50m admin_0_countries + 1:110m geography_marine_polys GeoJSON
from github.com/nvkelso/natural-earth-vector.
Every country and territory in Natural Earth gets a label, treated the same way: no importance ranking.
Household decision (Dec 16 2026): the Palestine label is left out (LEAVE_OUT below).
Each name shows as soon as there is room for it on screen; "area" only says how much room a country has,
so larger countries are placed first and smaller ones appear as you zoom in.

Run:  python scripts/build-atlas-labels.py ne_50m_admin_0_countries.geojson ne_110m_geography_marine_polys.geojson
Needs: pip install shapely
"""
import json, os, sys
from shapely.geometry import shape

LEAVE_OUT = {'Siachen Glacier',   # a glacier, not a country or territory
             'Palestine'}         # household decision, Dec 16 2026

def title(s):
    return s.title() if s.isupper() else s

def main(countries, marine):
    feats = []
    for f in json.load(open(countries, encoding='utf-8'))['features']:
        p = f['properties']
        name = p.get('NAME') or p.get('NAME_EN')   # short names for kids: 'China', not 'People's Republic of China'
        if name and '.' in name:                      # but no abbreviations: 'Dem. Rep. Congo' -> the full name
            name = p.get('NAME_LONG') or name
            if '.' in name:                           # Natural Earth's long name can still be short-handed
                name = p.get('NAME_EN') or name
        if not name or p.get('LABEL_X') is None or p.get('NAME') in LEAVE_OUT or name in LEAVE_OUT:
            continue
        area = shape(f['geometry']).area
        feats.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(p['LABEL_X'], 3), round(p['LABEL_Y'], 3)]},
                      'properties': {'name': name, 'kind': 'country', 'minz': 0, 'room': round(-area, 3)}})
    for f in json.load(open(marine, encoding='utf-8'))['features']:
        p = f['properties']
        if p.get('featurecla') not in ('ocean', 'sea', 'gulf', 'bay') or not p.get('name'):
            continue
        g = shape(f['geometry'])
        g = max(g.geoms, key=lambda x: x.area) if g.geom_type == 'MultiPolygon' else g
        pt = g.representative_point()
        feats.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(pt.x, 3), round(pt.y, 3)]},
                      'properties': {'name': title(p['name']), 'kind': 'ocean' if p['featurecla'] == 'ocean' else 'sea',
                                     'minz': 1.0 if p['featurecla'] == 'ocean' else 2.5, 'room': 0}})
    out = os.path.join(os.path.dirname(__file__), '..', 'atlas', 'labels', 'ne_places.geojson')
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump({'type': 'FeatureCollection', 'attribution': 'Natural Earth (public domain)', 'features': feats}, fh, ensure_ascii=False, separators=(',', ':'))
    print('%d labels -> %s' % (len(feats), os.path.abspath(out)))

if __name__ == '__main__':
    main(*sys.argv[1:3])
