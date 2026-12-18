// PAPT World Atlas v1.5, Slice A: the 3D globe (MapLibre GL JS v5) on top of the flat d3 map.
// The globe always works from this site alone: the MapLibre library (vendor/maplibre), NASA Blue Marble tiles (atlas/tiles),
// Natural Earth place names (atlas/labels) and Noto Sans letters (atlas/fonts).
// One live extra, and the only one: EOX Sentinel-2 cloudless 2016 (CC BY 4.0, commercial-safe) streams in on top from
// zoom 4 so close-ups stay sharp. Offline or if EOX is slow, Blue Marble simply shows underneath.
// If the device has no WebGL, or the tiles don't load within a few seconds, the flat map stays (it works offline).
// atlas.js owns the era buttons, the list and the drawer; it talks to this file through window.PAPT_GLOBE.
(function () {
  'use strict';
  const PREF = 'papt-atlas-view-v1';   // 'globe' (default) or 'flat', saved on this device
  const BASE = location.origin + location.pathname.replace(/[^/]*$/, '');   // string join, never new URL(): it would encode {z}/{fontstack}
  const TILES = BASE + 'atlas/tiles/bluemarble/{z}/{x}/{y}.webp';
  const MAX_TILE_Z = 5;
  // EOX Sentinel-2 cloudless, the 2016 layer only: CC BY 4.0. (2018 and later are non-commercial; don't switch without a license.)
  const S2_TILES = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg';
  const S2_MAX_Z = 13, MAX_ZOOM = 14;   // 10 m pixels: sharp to about 13, one level of enlarging allowed
  // Required wording. The address is plain text, not a link: nothing in the Atlas leads out of PAPT.
  const S2_CREDIT = 'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)';
  // Where each era opens (lon, lat, zoom). A ?event= link wins over these.
  const VIEWS = {
    all: { center: [20, 28], zoom: 1.6 },
    ancient: { center: [45, 34], zoom: 2.1 },
    medieval: { center: [68, 42], zoom: 2.0 },
    early_modern: { center: [-40, 35], zoom: 1.5 },
    modern: { center: [-20, 40], zoom: 1.5 },
  };
  const $ = id => document.getElementById(id);
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };

  const api = { active: false, ready: false };
  window.PAPT_GLOBE = api;
  let map = null, era = 'all', events = [];

  function canWebGL() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  // Fetch one tile with a time limit: offline, a cold start on slow Wi-Fi, or a missing file all mean "use the flat map".
  async function tilesReachable(ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(BASE + 'atlas/tiles/bluemarble/0/0/0.webp', { signal: ctl.signal }); return r.ok; } catch (e) { return false; } finally { clearTimeout(t); }
  }
  function loadScript(src) {
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  }
  function loadCss(href) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); }

  // Theme colors: MapLibre can't read CSS variables, so resolve them to rgb() through a hidden element.
  function color(v) {
    const p = document.createElement('span'); p.style.color = 'var(' + v + ')'; p.style.display = 'none'; document.body.append(p);
    const c = getComputedStyle(p).color; p.remove(); return c || '#2f9bff';
  }
  function applyTheme() {
    if (!map || !map.getLayer('pin-dot')) return;
    const accent = color('--accent'), bg = color('--bg'), ink = color('--ink');
    map.setPaintProperty('pin-halo', 'circle-color', accent);
    map.setPaintProperty('pin-dot', 'circle-color', accent);
    map.setPaintProperty('pin-dot', 'circle-stroke-color', bg);
    map.setPaintProperty('cluster-dot', 'circle-color', accent);
    map.setPaintProperty('cluster-dot', 'circle-stroke-color', bg);
    map.setPaintProperty('cluster-count', 'text-color', bg);
    map.setPaintProperty('pin-name', 'text-color', ink);
    map.setPaintProperty('pin-name', 'text-halo-color', bg);
    map.setPaintProperty('stop-dot', 'circle-stroke-color', bg);
    map.setPaintProperty('stop-name', 'text-halo-color', bg);
    $('globe').style.background = 'radial-gradient(circle at 50% 45%, ' + color('--panel2') + ' 0%, ' + bg + ' 70%)';
  }

  function pinData() {
    return { type: 'FeatureCollection', features: events.filter(ev => era === 'all' || ev.eras.includes(era)).map(ev => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [ev.coords.lng, ev.coords.lat] },
      properties: { id: ev.id, title: ev.title, min_zoom: ev.min_zoom, start_year: ev.start_year } })) };
  }
  // Routes (Slice C): one line per route through its sourced stops, plus small dots for the stops. Era filter as pins.
  function shownEvents() { return events.filter(ev => era === 'all' || ev.eras.includes(era)); }
  function routeData() {
    return { type: 'FeatureCollection', features: shownEvents().flatMap(ev => (ev.routes || []).map(r => ({
      type: 'Feature', geometry: { type: 'LineString', coordinates: r.stops.map(st => [st.lng, st.lat]) },
      properties: { id: ev.id, route: r.id, name: r.name } }))) };
  }
  function stopData() {
    return { type: 'FeatureCollection', features: shownEvents().flatMap(ev => (ev.routes || []).flatMap(r => r.stops.map(st => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [st.lng, st.lat] }, properties: { id: ev.id, name: st.name, stop: st.id || '' } })))) };
  }
  // Country names: every country and territory in the same layer, by the same rule. A name shows as soon as there is
  // room for it; larger countries are placed first only because they take more room. Zoom in and every name appears.
  function countryLayer() {
    return { id: 'names-countries', type: 'symbol', source: 'places', filter: ['==', ['get', 'kind'], 'country'],
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'symbol-sort-key': ['get', 'room'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 8, 3, 10, 5, 12, 7, 14], 'text-max-width': 6, 'text-padding': 1,
        'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.4 },
      paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,10,25,.85)', 'text-halo-width': 1.6 } };
  }
  function waterLayer(id, kind, minzoom) {
    return { id, type: 'symbol', source: 'places', minzoom, filter: ['==', ['get', 'kind'], kind],
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': kind === 'ocean' ? 15 : 12,
        'text-letter-spacing': kind === 'ocean' ? 0.12 : 0.02, 'text-max-width': 7, 'text-transform': kind === 'ocean' ? 'uppercase' : 'none' },
      paint: { 'text-color': '#bfe3ff', 'text-halo-color': 'rgba(0,10,25,.85)', 'text-halo-width': 1.6, 'text-opacity': 0.9 } };
  }
  function style() {
    return {
      version: 8,
      projection: { type: 'globe' },
      glyphs: BASE + 'atlas/fonts/{fontstack}/{range}.pbf',
      sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 0.6, 6, 0] },
      sources: {
        earth: { type: 'raster', tiles: [TILES], tileSize: 256, maxzoom: MAX_TILE_Z, attribution: 'Imagery: NASA Blue Marble (public domain)' },
        s2: { type: 'raster', tiles: [S2_TILES], tileSize: 256, minzoom: 3, maxzoom: S2_MAX_Z, attribution: S2_CREDIT },
        places: { type: 'geojson', data: BASE + 'atlas/labels/ne_places.geojson', attribution: 'Names: Natural Earth (public domain)' },
        // With 100+ events, nearby pins merge into a numbered bubble until you zoom in (tap a bubble to zoom).
        pins: { type: 'geojson', data: pinData(), cluster: true, clusterRadius: 38, clusterMaxZoom: 4 },
        routes: { type: 'geojson', data: routeData() },
        stops: { type: 'geojson', data: stopData() },
        // Every country as a tap target (Natural Earth 1:50m, same household rules as the names).
        countries: { type: 'geojson', data: BASE + 'atlas/countries.geojson', attribution: 'Borders: Natural Earth (public domain)' },
      },
      layers: [
        { id: 'space', type: 'background', paint: { 'background-color': '#06101d' } },
        { id: 'earth', type: 'raster', source: 'earth', paint: { 'raster-fade-duration': 150 } },
        // Sharp imagery fades in between zoom 4 and 5, above Blue Marble and below every name and pin
        // (and below the historical map overlays that Slice B adds).
        { id: 'sentinel2', type: 'raster', source: 's2', minzoom: 4,
          paint: { 'raster-fade-duration': 250, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0, 5, 1] } },
        // Countries: invisible until one is picked, then a soft fill and outline show which one is open.
        { id: 'country-hit', type: 'fill', source: 'countries', paint: { 'fill-color': '#000', 'fill-opacity': 0 } },
        { id: 'country-sel', type: 'fill', source: 'countries', filter: ['==', ['get', 'q'], ''], paint: { 'fill-color': '#f2c94c', 'fill-opacity': 0.16 } },
        { id: 'country-sel-line', type: 'line', source: 'countries', filter: ['==', ['get', 'q'], ''], paint: { 'line-color': '#ffe6a3', 'line-width': 2.2 } },
        waterLayer('names-oceans', 'ocean', 0),
        waterLayer('names-seas', 'sea', 2.5),
        countryLayer(),
        // Routes sit under the pins: a dashed caravan line, an invisible wide line for taps, and named stops.
        { id: 'route-hit', type: 'line', source: 'routes', filter: ['in', ['geometry-type'], ['literal', ['LineString', 'MultiLineString']]], paint: { 'line-width': 24, 'line-opacity': 0 } },
        { id: 'route-line', type: 'line', source: 'routes', filter: ['in', ['geometry-type'], ['literal', ['LineString', 'MultiLineString']]],
          layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#f2c94c', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.5, 6, 5], 'line-dasharray': [2, 1.2], 'line-opacity': 0.95 } },
        { id: 'stop-hit', type: 'circle', source: 'stops', paint: { 'circle-radius': 16, 'circle-opacity': 0, 'circle-stroke-opacity': 0 } },
        { id: 'stop-dot', type: 'circle', source: 'stops', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 5, 7], 'circle-color': '#f2c94c', 'circle-stroke-width': 1.5, 'circle-stroke-color': '#07111f' } },
        { id: 'stop-name', type: 'symbol', source: 'stops', minzoom: 2.6,
          layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 0.6] },
          paint: { 'text-color': '#ffe6a3', 'text-halo-color': '#07111f', 'text-halo-width': 1.8 } },
        // Bubbles: several events close together. The number says how many; a tap zooms in until they split apart.
        { id: 'cluster-hit', type: 'circle', source: 'pins', filter: ['has', 'point_count'], paint: { 'circle-radius': 26, 'circle-opacity': 0, 'circle-stroke-opacity': 0 } },
        { id: 'cluster-dot', type: 'circle', source: 'pins', filter: ['has', 'point_count'],
          paint: { 'circle-radius': ['step', ['get', 'point_count'], 15, 5, 18, 15, 22], 'circle-color': '#2f9bff', 'circle-opacity': 0.9, 'circle-stroke-width': 3, 'circle-stroke-color': '#07111f' } },
        { id: 'cluster-count', type: 'symbol', source: 'pins', filter: ['has', 'point_count'],
          layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-allow-overlap': true, 'text-ignore-placement': true },
          paint: { 'text-color': '#07111f' } },
        // Pins: an invisible 22 px hit circle under each dot so small fingers can hit it.
        { id: 'pin-hit', type: 'circle', source: 'pins', filter: ['!', ['has', 'point_count']], paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-stroke-opacity': 0 } },
        { id: 'pin-halo', type: 'circle', source: 'pins', filter: ['!', ['has', 'point_count']], paint: { 'circle-radius': 14, 'circle-color': '#2f9bff', 'circle-opacity': 0.3, 'circle-blur': 0.4 } },
        { id: 'pin-dot', type: 'circle', source: 'pins', filter: ['!', ['has', 'point_count']], paint: { 'circle-radius': 8, 'circle-color': '#2f9bff', 'circle-stroke-width': 2.5, 'circle-stroke-color': '#07111f' } },
        { id: 'pin-name', type: 'symbol', source: 'pins', filter: ['!', ['has', 'point_count']], 
          // Event names win over place names; when two event names would overlap, one waits until you zoom in.
          layout: { 'text-field': ['get', 'title'], 'text-font': ['Noto Sans Regular'], 'text-size': 15, 'text-anchor': 'left', 'text-offset': [1.1, 0], 'text-max-width': 12, 'symbol-sort-key': ['get', 'start_year'] },
          paint: { 'text-color': '#eaf4ff', 'text-halo-color': '#07111f', 'text-halo-width': 2.2 } },
      ],
    };
  }

  function startView() {
    const want = new URLSearchParams(location.search).get('event');
    const ev = want && events.find(e => e.id === want);
    return ev ? { center: [ev.coords.lng, ev.coords.lat], zoom: 5 } : VIEWS[era] || VIEWS.all;
  }

  function show(globe) {
    api.active = globe;
    $('globe').hidden = !globe;
    $('map').toggleAttribute('hidden', globe);   // the flat map is an <svg>: it has no .hidden property
    const t = $('viewToggle');
    if (t) { t.hidden = !api.ready; t.textContent = globe ? tx('🗺️ Flat map') : tx('🌍 Globe'); t.setAttribute('aria-label', globe ? tx('Switch to the flat map') : tx('Switch to the 3D globe')); }
    if (globe && map) map.resize();
  }
  function fallback(why) {
    api.ready = false;
    if (map) { try { map.remove(); } catch (e) { /* already gone */ } map = null; }
    show(false);
    if (window.console) console.info('Atlas: flat map (' + why + ')');
  }

  async function init() {
    events = (window.PAPT_ATLAS && window.PAPT_ATLAS.events) || [];
    const t = $('viewToggle');
    if (t) t.addEventListener('click', () => { const g = !api.active; set(PREF, g ? 'globe' : 'flat'); show(g); });
    if (!canWebGL()) return fallback('no WebGL');
    if (!(await tilesReachable(3000))) return fallback('tiles did not load');
    try {
      loadCss('vendor/maplibre/maplibre-gl.css');
      await loadScript('vendor/maplibre/maplibre-gl.js');
    } catch (e) { return fallback('MapLibre did not load'); }
    const ml = window.maplibregl;
    let loaded = false;
    try {
      map = new ml.Map(Object.assign({
        container: 'globe', style: style(), minZoom: 0.6, maxZoom: MAX_ZOOM,
        dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false,
        fadeDuration: 150, maxTileCacheZoomLevels: 6,
      }, startView()));
    } catch (e) { return fallback('MapLibre could not start'); }
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new ml.AttributionControl({ compact: false, customAttribution: 'Map engine: MapLibre' }), 'bottom-right');
    // The base imagery must come up; one missing place-name or letter file is fine.
    const watchdog = setTimeout(() => { if (!loaded) fallback('globe did not finish loading'); }, 12000);
    map.on('error', e => { if (!loaded && e && e.sourceId === 'earth') { clearTimeout(watchdog); fallback('base tiles failed'); } });
    map.getCanvas().addEventListener('webglcontextlost', () => fallback('WebGL context lost'));
    map.on('load', () => {
      loaded = true; clearTimeout(watchdog);
      api.ready = true;
      applyTheme();
      show(get(PREF, 'globe') !== 'flat');
    });
    // One tap handler: the nearest thing under the finger opens; the view stays where it is.
    // Priority: pin, then Silk Road stop, then route, then the country underneath (so one tap never opens two panels).
    const first = (pt, layer) => map.queryRenderedFeatures(pt, { layers: [layer] })[0];
    const hitAt = pt => {
      const cl = first(pt, 'cluster-hit'); if (cl) return { kind: 'cluster', f: cl };
      const pin = first(pt, 'pin-hit'); if (pin) return { kind: 'event', f: pin };
      const stop = first(pt, 'stop-hit'); if (stop && stop.properties.stop) return { kind: 'stop', f: stop };
      const route = first(pt, 'route-hit'); if (route) return { kind: 'event', f: route };
      const c = first(pt, 'country-hit'); if (c) return { kind: 'country', f: c };
      return null;
    };
    map.on('click', e => {
      const hit = hitAt(e.point);
      if (!hit) return;
      const p = hit.f.properties;
      if (hit.kind === 'cluster') {
        const c = hit.f.geometry.coordinates;
        Promise.resolve(map.getSource('pins').getClusterExpansionZoom(p.cluster_id))
          .then(z => map.easeTo({ center: c, zoom: Math.min(z + 0.3, 7), duration: 700 }), () => map.easeTo({ center: c, zoom: map.getZoom() + 1.5, duration: 700 }));
      } else if (hit.kind === 'event' && window.PAPT_ATLAS_OPEN) window.PAPT_ATLAS_OPEN(p.id);
      else if (hit.kind === 'stop' && window.PAPT_PLACES) window.PAPT_PLACES.openStop(p.id, p.stop);
      else if (hit.kind === 'country' && window.PAPT_PLACES) window.PAPT_PLACES.openCountry(p.q, { en: p.en, es: p.es, he: p.he });
    });
    map.on('mousemove', e => { const h = hitAt(e.point); map.getCanvas().style.cursor = h && h.kind !== 'country' ? 'pointer' : ''; });
    map.on('sourcedata', e => {
      if (e.sourceId !== 'countries' || !e.isSourceLoaded || api.namesSent || !window.PAPT_PLACES) return;
      const feats = map.querySourceFeatures('countries');
      if (feats.length) { api.namesSent = true; window.PAPT_PLACES.setNames(feats.map(f => f.properties)); }
    });
    new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // ---- what atlas.js calls
  api.setEra = k => {
    era = k;
    if (!map || !api.ready) return;
    map.getSource('pins').setData(pinData());
    map.getSource('routes').setData(routeData());
    map.getSource('stops').setData(stopData());
    map.flyTo(Object.assign({ duration: 1100, essential: false }, VIEWS[k] || VIEWS.all));
  };
  api.focus = id => {
    const ev = events.find(e => e.id === id);
    if (map && api.ready && api.active && ev) map.flyTo({ center: [ev.coords.lng, ev.coords.lat], zoom: Math.max(map.getZoom(), 5), duration: 1100 });
  };
  // The place panel shows which country is open.
  api.select = q => {
    if (!map || !api.ready) return;
    const f = ['==', ['get', 'q'], q || ''];
    map.setFilter('country-sel', f); map.setFilter('country-sel-line', f);
  };
  api.flyTo = (lng, lat) => { if (map && api.ready && api.active) map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 3), duration: 900 }); };
  api.screen = (lng, lat) => map ? map.project([lng, lat]) : null;   // for tests
  api.map = () => map;                                                // for tests
  api.zoom = dir => { if (map) dir > 0 ? map.zoomIn() : map.zoomOut(); };
  api.reset = () => { if (map) map.flyTo(Object.assign({ duration: 1000, bearing: 0, pitch: 0 }, VIEWS[era] || VIEWS.all)); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
