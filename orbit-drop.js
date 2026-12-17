// Orbital Drop, part 2: the skydive, played like a battle-royale drop. After a won ascent the student jumps from
// orbit onto the same NASA Blue Marble globe the World Atlas uses (atlas/tiles, MapLibre from vendor/, loaded only
// when the jump starts). The camera rides behind and above a small full-body skydiver: as they fall it tilts from a
// straight-down globe view toward the horizon and turns with their heading. Left/right (A/D, or a sideways drag) turn,
// up (W, drag up) dives faster, down (S, drag down) slows. Wind streaks while diving, clouds rush past in the
// troposphere, outfits change at 60, 15 and 2 km, the parachute opens on its own near the ground, and the landing
// opens that country in the Atlas. A water landing names the nearest country and how far off its coast they came down.
// No live outside tiles here (Blue Marble only, zoom 0-5), so the dive stays smooth on a tablet.
//   PAPT_DROP.start({ pilot, whoosh }) -> Promise<null | { q, name, ocean?, km? } | { ocean: true }>
// pilot: an entry from assets/characters/manifest.json (or null). A full-body pilot jumps as themselves; everyone
// else jumps in the four flight outfits, with the pilot's face on a badge by the altitude.
(function () {
  'use strict';
  const BASE = location.origin + location.pathname.replace(/[^/]*$/, '');   // string join, never new URL(): it would encode {z}
  const TILES = BASE + 'atlas/tiles/bluemarble/{z}/{x}/{y}.webp';
  const DROP_MS = 30000, PITCH = 58, PREFETCH_MS = 10000;   // a 30-second jump; facts fetched 10 s before touchdown
  const FREE = 0.8, CHUTE_KM = 1.5;   // 24 s of free fall, then 6 s of slow canopy descent from 1.5 km
  let Z_TOP = 1.3, Z_GROUND = 5.4, SPEED = 230;   // set per screen in start(): a bigger screen starts closer so the globe fills it
  const tx = (s, v) => (window.PAPT_I18N ? window.PAPT_I18N.tx(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
  // Every outfit is drawn from behind, so the diver always faces the way the camera looks (the front-view parka sits out).
  const SUITS = ['art/od-diver-space.webp', 'art/od-diver-hoodie.webp', 'art/od-diver-ground.webp'];
  const STAGES = [
    { km: 60, suit: null, note: () => tx('60 km: still far below freezing out here. Good thing the spacesuit is warm!') },
    { km: 15, suit: 1, note: () => tx('15 km: hoodie on. You are in the troposphere now, where clouds and weather live.') },
    { km: 2, suit: 2, note: () => tx('2 km: everyday clothes. Almost home, parachute coming up!') },
  ];
  let map = null, wrap = null, opts = null, done = null, phase = 'off', target = null, targetQ = '', lastLanding = null;
  let center = null, heading = 0, t0 = 0, lastT = 0, raf = 0, stage = 0, chuted = false, keys = new Set(), drag = null;
  let anim = null, noteTimer = 0, nextCloud = 0, shapes = null, prefetched = [];
  let yawRate = 0, speed = 0, camBear = 0, pitchNow = 0;   // eased physics: nothing snaps

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const lang = () => (window.PAPT_I18N && window.PAPT_I18N.lang()) || 'en';
  const nameOf = p => p[lang()] || p.en;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => t * t * (3 - 2 * t);

  function canWebGL() { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
  function loadCss(href) { if (document.querySelector('link[href="' + href + '"]')) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); }

  function css() {
    if ($('odCss')) return;
    const st = document.createElement('style'); st.id = 'odCss';
    st.textContent = `
.od{position:fixed;inset:0;z-index:9000;background:#02040c;color:#fff;font-family:var(--body,system-ui);animation:odIn .6s ease-out both;touch-action:none;overscroll-behavior:contain;overflow:hidden}
@keyframes odIn{from{opacity:0}to{opacity:1}}
#odMap{position:absolute!important;inset:0;width:100%;height:100%}   /* maplibre-gl.css sets .maplibregl-map{position:relative}, which would collapse it */
/* The skydiver: small and full body, placed every frame on the spot they will land on. */
.od-diver{position:absolute;left:0;top:0;width:clamp(56px,11vh,140px);pointer-events:none;z-index:2;will-change:transform}
.od-fig{position:relative;width:100%;aspect-ratio:5/7;transform-origin:50% 30%}
.od-fig .who{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 8px 10px rgba(0,0,0,.6))}
/* The canopy hangs above the shoulders: its lines meet at the bottom of the picture, placed at the top of the figure. */
.od-fig .chute{position:absolute;left:50%;bottom:90%;width:230%;transform:translateX(-50%) scale(.1,.05);transform-origin:50% 100%;opacity:0;transition:transform .9s cubic-bezier(.2,1.4,.4,1),opacity .2s}
.od-diver.open .chute{transform:translateX(-50%) scale(1);opacity:1}
.od-fig .puff{position:absolute;left:50%;top:40%;width:180%;transform:translate(-50%,-50%) scale(.3);opacity:0}
.od-fig .puff.go{animation:odPuff .8s ease-out}
@keyframes odPuff{0%{opacity:.95;transform:translate(-50%,-50%) scale(.4)}100%{opacity:0;transform:translate(-50%,-110%) scale(1.6)}}
.od-shadow{position:absolute;left:50%;top:100%;width:70%;height:10px;margin-top:4px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.45),transparent);opacity:0;transition:opacity .4s}
.od-diver.low .od-shadow{opacity:1}
/* Speed: wind streaks around the edges while free-falling, clouds rushing past in the troposphere. */
.od-wind{position:absolute;inset:-10%;z-index:1;pointer-events:none;opacity:0;
  background:repeating-conic-gradient(from 0deg at 50% 62%,transparent 0deg 3.2deg,rgba(255,255,255,.55) 3.4deg 3.6deg,transparent 3.8deg 7.5deg);
  -webkit-mask-image:radial-gradient(ellipse at 50% 62%,transparent 34%,#000 78%);mask-image:radial-gradient(ellipse at 50% 62%,transparent 34%,#000 78%);
  animation:odWind .22s linear infinite}
@keyframes odWind{0%{transform:scale(1) rotate(0deg)}50%{transform:scale(1.06) rotate(.8deg)}100%{transform:scale(1) rotate(0deg)}}
.od-cloud{position:absolute;left:0;top:0;width:34vmin;z-index:1;pointer-events:none;opacity:0;will-change:transform,opacity;animation:odFly 1.25s cubic-bezier(.4,0,1,1) forwards}
@keyframes odFly{0%{opacity:0;transform:translate3d(var(--x0),var(--y0),0) scale(.25)}25%{opacity:.85}100%{opacity:0;transform:translate3d(var(--x1),var(--y1),0) scale(3.2)}}
.od-top{position:absolute;top:12px;left:12px;right:12px;z-index:3;display:flex;flex-wrap:wrap;align-items:flex-start;gap:10px;pointer-events:none}
.od .maplibregl-ctrl-bottom-right{top:auto;bottom:auto;top:66px;inset-inline-start:auto}
.od-km{padding:6px 12px;background:rgba(0,0,0,.6);border:2px solid rgba(255,255,255,.75);border-radius:10px;font:400 clamp(24px,6vw,34px)/1 var(--display,system-ui);letter-spacing:.04em;font-variant-numeric:tabular-nums}
.od-pilot{position:relative;width:46px;height:46px;border-radius:50%;overflow:hidden;border:3px solid #ffd84a;background:#0b1630;box-shadow:0 0 0 2px #000}
.od-pilot img{position:absolute;max-width:none}
.od-note{order:3;flex:1 1 100%;max-width:560px;margin:0;padding:8px 12px;background:rgba(0,0,0,.65);border-inline-start:4px solid #ffd84a;border-radius:8px;font:500 15px/1.35 var(--body,system-ui);animation:odNote .35s ease-out both}
@keyframes odNote{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
.od-skip{pointer-events:auto;margin-inline-start:auto;padding:8px 14px;background:rgba(0,0,0,.55);color:#fff;border:2px solid rgba(255,255,255,.6);border-radius:999px;font:600 14px/1 var(--body,system-ui)}
.od-panel{position:absolute;left:50%;bottom:16px;z-index:3;width:min(560px,calc(100% - 24px));transform:translateX(-50%);padding:14px 16px;background:rgba(6,14,32,.9);border:3px solid #000;border-radius:14px;box-shadow:5px 5px 0 #000;display:flex;flex-direction:column;gap:8px}
.od-panel h2{margin:0;font:400 clamp(24px,6vw,32px)/1.05 var(--display,system-ui);letter-spacing:.04em}
.od-panel p{margin:0;font-size:15px;line-height:1.4;color:#cfe0ff}
.od-row{display:flex;flex-wrap:wrap;gap:10px}
.od-panel p.od-facts{color:#fff;font-weight:600;font-size:15px}
.od-btn{padding:12px 18px;border:3px solid #000;border-radius:10px;box-shadow:4px 4px 0 #000;background:#ffd84a;color:#1a1200;font:400 22px/1 var(--display,system-ui);letter-spacing:.05em;text-decoration:none;cursor:pointer}
.od-btn.alt{background:#2f9bff;color:#fff}
.od-btn.ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.6);box-shadow:none}
.od-aim{position:absolute;z-index:2;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:none;display:none}
.od-aim.arrow::before{content:"";position:absolute;inset:6px;background:#ffd84a;clip-path:polygon(0 15%,100% 50%,0 85%,22% 50%);filter:drop-shadow(0 0 6px rgba(0,0,0,.8))}
.od-aim.ret{border:3px dashed #ffd84a;border-radius:50%;animation:odSpin 3s linear infinite}
@keyframes odSpin{to{transform:rotate(360deg)}}
.od-steer{position:absolute;left:50%;bottom:18px;z-index:3;transform:translateX(-50%);margin:0;padding:6px 14px;background:rgba(0,0,0,.6);border-radius:999px;font-size:14px;white-space:nowrap;max-width:calc(100% - 24px);overflow:hidden;text-overflow:ellipsis}
.od-ripple{position:absolute;left:0;top:0;z-index:1;width:30px;height:30px;margin:-15px 0 0 -15px;border:4px solid #ffd84a;border-radius:50%;pointer-events:none;animation:odRip 1.4s ease-out 2}
@keyframes odRip{from{transform:scale(.3);opacity:1}to{transform:scale(5);opacity:0}}
.od-wait{position:absolute;inset:0;display:grid;place-items:center;font:400 28px/1 var(--display,system-ui);letter-spacing:.05em;z-index:4}
@media (prefers-reduced-motion:reduce){.od,.od-aim.ret,.od-ripple,.od-wind,.od-diver.open .chute{animation:none}.od-cloud{display:none}}`;
    document.head.append(st);
  }

  function build() {
    css();
    wrap = document.createElement('div');
    wrap.className = 'od'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', tx('Orbital Drop skydive'));
    wrap.innerHTML =
      '<div class="od-map" id="odMap"></div>' +
      '<div class="od-wind" id="odWind"></div>' +
      '<div class="od-aim" id="odAim"></div>' +
      '<div class="od-diver" id="odDiver"><div class="od-fig" id="odFig"><img class="chute" src="art/od-chute.webp" alt=""><img class="puff" id="odPuff" src="art/od-cloud.webp" alt=""><img class="who" id="odWho" alt=""><span class="od-shadow"></span></div></div>' +
      '<div class="od-top"><span class="od-km" id="odKm">100 km</span><span class="od-pilot" id="odPilot" hidden><img id="odPilotImg" alt=""></span><p class="od-note" id="odNote" hidden></p><button class="od-skip" type="button" id="odSkip">' + esc(tx('Skip to results ›')) + '</button></div>' +
      '<div class="od-panel" id="odPick"><h2>' + esc(tx('Pick where to land')) + '</h2><p id="odPickNote">' + esc(tx('Tap a country to aim for it, or jump anywhere.')) + '</p>' +
        '<div class="od-row"><button class="od-btn" type="button" id="odJump">' + esc(tx('🪂 Jump!')) + '</button><button class="od-btn alt" type="button" id="odAny">' + esc(tx('🎲 Jump anywhere')) + '</button></div></div>' +
      '<p class="od-steer" id="odSteer" hidden>' + esc(tx('Left and right to turn, up to dive faster. Or drag your finger.')) + '</p>' +
      '<div class="od-panel" id="odLand" hidden><h2 id="odLandTitle"></h2><p class="od-facts" id="odFacts" hidden></p><p id="odLandNote"></p>' +
        '<div class="od-row"><a class="od-btn" id="odExplore" href="#"></a><button class="od-btn alt" type="button" id="odAgain">' + esc(tx('🚀 Jump again')) + '</button><button class="od-btn ghost" type="button" id="odDone">' + esc(tx('See my results')) + '</button></div></div>' +
      '<div class="od-wait" id="odWait">' + esc(tx('Opening the hatch…')) + '</div>';
    document.body.append(wrap);
    $('odSkip').onclick = () => finish();
    $('odDone').onclick = () => finish();
    $('odAgain').onclick = () => toPick();
    $('odJump').onclick = () => jump();
    $('odAny').onclick = () => { setTarget(null); jump(); };
    wrap.addEventListener('pointerdown', e => { if (phase !== 'drop' || e.target.closest('button,a')) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { wrap.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
    wrap.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { drag.vx = (e.clientX - drag.x) / 80; drag.vy = (e.clientY - drag.y) / 80; } });
    const up = e => { if (drag && e.pointerId === drag.id) drag = null; };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true);
    // The pilot's face on a round badge next to the altitude (busts can't skydive full body).
    const p = opts.pilot;
    if (p) {
      const img = $('odPilotImg'), Z = 3.2;
      img.src = p.src; img.style.width = Z * 100 + '%';
      img.style.left = (50 - p.face[0] * Z * 100).toFixed(1) + '%';
      img.style.top = (50 - p.face[1] * Z * 100 * p.h / p.w).toFixed(1) + '%';
      $('odPilot').hidden = false; $('odPilot').title = p.name;
    }
  }
  const KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'l', d: 'r', w: 'u', s: 'd', A: 'l', D: 'r', W: 'u', S: 'd' };
  function onKey(e) {
    if (phase === 'off') return;
    if (e.key === 'Escape' && e.type === 'keydown') { e.preventDefault(); finish(); return; }
    const k = KEYS[e.key]; if (!k || phase !== 'drop') return;
    e.preventDefault(); if (e.type === 'keydown') keys.add(k); else keys.delete(k);
  }

  function style() {
    return {
      version: 8, projection: { type: 'globe' },
      glyphs: BASE + 'atlas/fonts/{fontstack}/{range}.pbf',
      sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 0.6, 6, 0], 'sky-color': '#5aa9ff', 'horizon-color': '#cfe8ff', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.5, 'fog-color': '#a9cff5', 'fog-ground-blend': 0.6 },
      sources: {
        earth: { type: 'raster', tiles: [TILES], tileSize: 256, maxzoom: 5, attribution: 'Imagery: NASA Blue Marble (public domain)' },
        countries: { type: 'geojson', data: BASE + 'atlas/countries.geojson', attribution: 'Borders: Natural Earth (public domain)' },
        places: { type: 'geojson', data: BASE + 'atlas/labels/ne_places.geojson' },
      },
      layers: [
        { id: 'space', type: 'background', paint: { 'background-color': 'rgba(2,4,12,0)' } },   // see-through: the sky behind (paintSky) shows above the horizon
        { id: 'earth', type: 'raster', source: 'earth', paint: { 'raster-fade-duration': 120 } },
        { id: 'country-hit', type: 'fill', source: 'countries', paint: { 'fill-color': '#000', 'fill-opacity': 0 } },
        { id: 'country-sel', type: 'fill', source: 'countries', filter: ['==', ['get', 'q'], ''], paint: { 'fill-color': '#ffd84a', 'fill-opacity': 0.22 } },
        { id: 'country-sel-line', type: 'line', source: 'countries', filter: ['==', ['get', 'q'], ''], paint: { 'line-color': '#ffe6a3', 'line-width': 2.4 } },
        { id: 'names', type: 'symbol', source: 'places', filter: ['==', ['get', 'kind'], 'country'],
          layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'symbol-sort-key': ['get', 'room'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 5, 13], 'text-max-width': 6, 'text-padding': 2, 'text-pitch-alignment': 'viewport' },
          paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(0,10,25,.85)', 'text-halo-width': 1.6 } },
      ],
    };
  }

  async function start(o) {
    if (phase !== 'off') return null;
    opts = o || {};
    if (!canWebGL()) return null;
    build(); phase = 'loading'; lastLanding = null;
    const fit = Math.max(0, Math.log2(Math.min(innerWidth, innerHeight) / 412));
    Z_TOP = 1.3 + fit; Z_GROUND = Math.min(6, 5.4 + fit * 0.5); SPEED = 230 * Math.pow(2, fit);   // px a second, same feel on every screen
    const prevBack = window.PAPT_onBack;
    window.PAPT_onBack = () => { if (phase !== 'off') { finish(); return true; } return prevBack ? prevBack() : false; };
    const result = new Promise(ok => { done = v => { window.PAPT_onBack = prevBack; ok(v); }; });
    if (!shapes) shapes = fetch(BASE + 'atlas/countries.geojson').then(r => r.json()).catch(() => null);   // for the nearest country after a splashdown
    try {
      if (!window.maplibregl) { loadCss('vendor/maplibre/maplibre-gl.css'); await (document.querySelector('script[src="vendor/maplibre/maplibre-gl.js"]') ? new Promise((ok, no) => { const w = setInterval(() => { if (window.maplibregl) { clearInterval(w); ok(); } }, 50); setTimeout(() => { clearInterval(w); no(new Error('slow')); }, 9000); }) : loadScript('vendor/maplibre/maplibre-gl.js')); }
      map = new window.maplibregl.Map({ container: 'odMap', style: style(), center: [-30, 22], zoom: Z_TOP, minZoom: 1, maxZoom: 6.5, maxPitch: 70,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false });
      map.touchZoomRotate.disableRotation();
      await new Promise((ok, no) => { map.once('load', ok); setTimeout(() => no(new Error('slow')), 9000); });
    } catch (e) { finish(); return result; }
    $('odWait').remove();
    map.on('click', e => {
      if (phase !== 'pick') return;
      const f = map.queryRenderedFeatures(e.point, { layers: ['country-hit'] })[0];
      setTarget(f ? { lngLat: e.lngLat, q: f.properties.q, name: nameOf(f.properties) } : null);
    });
    const at = wrap.querySelector('.maplibregl-ctrl-attrib'); if (at) at.classList.remove('maplibregl-compact-show');   // the credits stay one tap away (ⓘ)
    toPick();
    return result;
  }

  function setTarget(t) {
    target = t ? t.lngLat : null; targetQ = t ? t.q : '';
    map.setFilter('country-sel', ['==', ['get', 'q'], targetQ]); map.setFilter('country-sel-line', ['==', ['get', 'q'], targetQ]);
    $('odPickNote').textContent = t ? tx('Target: {place}. Steer toward the yellow marker on the way down.', { place: t.name }) : tx('Tap a country to aim for it, or jump anywhere.');
    $('odJump').textContent = t ? tx('🪂 Jump to {place}!', { place: t.name }) : tx('🪂 Jump!');
  }

  function dress(i) { $('odWho').src = SUITS[i]; }

  function toPick() {
    phase = 'pick'; cancelAnimationFrame(raf);
    $('odLand').hidden = true; $('odPick').hidden = false; $('odSteer').hidden = true; $('odNote').hidden = true; $('odAim').style.display = 'none';
    $('odWind').style.opacity = 0; paintSky(100);
    const d = $('odDiver'); d.classList.remove('open', 'low'); d.style.visibility = 'hidden';
    wrap.querySelectorAll('.od-ripple,.od-cloud').forEach(r => r.remove());
    ['dragPan', 'scrollZoom', 'touchZoomRotate', 'doubleClickZoom', 'keyboard'].forEach(h => map[h].enable());
    map.easeTo({ zoom: Z_TOP, pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 900 });
    $('odKm').textContent = '100 km';
    setTarget(null);
  }

  function jump() {
    if (phase !== 'pick') return;
    phase = 'drop'; stage = 0; chuted = false; keys.clear(); drag = null; lastT = 0; nextCloud = 0; prefetched = [];
    ['dragPan', 'scrollZoom', 'touchZoomRotate', 'doubleClickZoom', 'keyboard'].forEach(h => map[h].disable());
    map.stop();
    center = map.getCenter();
    heading = target ? bearingTo(center, target) : map.getBearing();   // face the target from the start
    camBear = heading; yawRate = 0; speed = SPEED * 0.3; pitchNow = 0;
    $('odPick').hidden = true; $('odSteer').hidden = false;
    const d = $('odDiver'); d.style.visibility = 'visible'; d.classList.remove('open', 'low');
    dress(0);
    if (window.PAPT_ANIM) { if (anim) anim.destroy(); anim = window.PAPT_ANIM.attach($('odFig'), { state: 'skydive', origin: '50% 40%' }); anim.play('peel'); }
    if (opts.whoosh) opts.whoosh();
    t0 = performance.now(); raf = requestAnimationFrame(tick);
  }

  // Free fall (fast high up, slower lower down), then a steady canopy descent for the last 6 seconds.
  const altAt = t => t < FREE ? CHUTE_KM + (100 - CHUTE_KM) * Math.pow(1 - t / FREE, 1.6) : CHUTE_KM * (1 - (t - FREE) / (1 - FREE));
  const zoomAt = km => Z_TOP + (Z_GROUND - Z_TOP) * Math.pow(clamp(1 - km / 100, 0, 1), 1.35);
  const pitchAt = km => PITCH * smooth(clamp((92 - km) / 62, 0, 1));   // straight down over the globe, then toward the horizon
  function bearingTo(a, b) {   // initial great-circle bearing, degrees clockwise from north
    const r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
    const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
    return Math.atan2(y, x) / r;
  }
  const wrapDeg = d => ((d + 540) % 360) - 180;
  // Sky above the horizon: black space up high, blue sky with a pale horizon in the troposphere.
  const mixRgb = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
  function paintSky(km) {
    const s = smooth(clamp((72 - km) / 52, 0, 1));
    wrap.style.background = 'linear-gradient(' + mixRgb([2, 4, 12], [47, 111, 207], s) + ' 0%,' + mixRgb([4, 8, 24], [150, 200, 245], s) + ' 55%,' + mixRgb([6, 12, 30], [205, 232, 255], s) + ' 100%)';
  }

  function tick(now) {
    if (phase !== 'drop') return;
    const t = clamp((now - t0) / DROP_MS, 0, 1), dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016); lastT = now;
    const km = altAt(t), zoom = zoomAt(km);
    const ease = r => Math.min(1, dt * r);
    pitchNow += ((chuted ? PITCH - 8 : pitchAt(km)) - pitchNow) * ease(2);
    const pitch = pitchNow;
    const W = wrap.clientWidth, H = wrap.clientHeight;
    paintSky(km);
    // Input: turn (-1..1) and dive (-1 slow .. 1 fast) from keys or a drag.
    let turn = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), dive = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0);
    if (drag && drag.vx !== undefined) { turn = clamp(drag.vx, -1, 1); dive = clamp(-drag.vy, -1, 1); }
    // Aim assist: with no turning input, ease the heading toward the target, harder near the ground.
    if (target) {
      const diff = wrapDeg(bearingTo(center, target) - heading), pull = 0.45 + 0.55 * (1 - km / 100);
      if (Math.abs(turn) < 0.15) turn += clamp(diff / 35, -1, 1) * pull;
      paintAim(W, H);
    }
    // Turning has weight: the turn rate eases toward the stick, so turns start and stop smoothly (gentler under the canopy).
    const maxYaw = chuted ? 45 : 85;
    yawRate += (clamp(turn, -1, 1) * maxYaw - yawRate) * ease(chuted ? 1.8 : 3);
    heading = wrapDeg(heading + yawRate * dt);
    // Forward speed in screen px a second eases too: glide, dive faster, brake; the canopy is slow and steady.
    const want = chuted ? SPEED * (0.16 + Math.max(0, dive) * 0.06) : SPEED * (0.3 + (dive > 0 ? dive * 0.6 : dive * 0.18));
    speed += (want - speed) * ease(chuted ? 2.5 : 1.4);
    const v = speed;
    const deg = 360 / (512 * Math.pow(2, zoom)), step = v * dt * deg, h = heading * Math.PI / 180;
    const lat = clamp(center.lat + Math.cos(h) * step, -78, 78);
    let lng = center.lng + Math.sin(h) * step / Math.max(0.25, Math.cos(lat * Math.PI / 180));
    if (lng > 180) lng -= 360; if (lng < -180) lng += 360;
    center = new window.maplibregl.LngLat(lng, lat);
    // Camera behind and above: the landing spot sits low on the screen, the horizon ahead.
    const padTop = Math.round(H * 0.42 * (pitch / PITCH));
    camBear = wrapDeg(camBear + wrapDeg(heading - camBear) * ease(2.6));   // the camera swings round a beat behind the diver
    map.jumpTo({ center, zoom, pitch, bearing: camBear, padding: { top: padTop, bottom: 0, left: 0, right: 0 } });
    const p = map.project(center), d = $('odDiver');
    d.style.transform = 'translate3d(' + (p.x - d.offsetWidth / 2).toFixed(1) + 'px,' + (p.y - d.offsetHeight * 0.55).toFixed(1) + 'px,0)';
    d.classList.toggle('low', km < 6);
    // The body banks into the turn (from the real turn rate, not the raw stick) and pitches forward when diving.
    if (anim) anim.steer(yawRate / 85 + wrapDeg(heading - camBear) / 60, chuted ? 0 : -dive * 0.5);
    // Wind streaks while free-falling fast; clouds rushing past between 14 and 2.5 km.
    $('odWind').style.opacity = chuted || km > 96 ? 0 : (0.3 + 0.55 * clamp(v / (SPEED * 0.9), 0, 1)).toFixed(2);
    if (!chuted && km < 14 && km > 2.5 && now > nextCloud) { cloud(p, W, H); nextCloud = now + 260 + Math.random() * 260; }
    $('odKm').textContent = (km < 10 ? km.toFixed(1) : Math.round(km)) + ' km';
    // 10 s before touchdown: guess where they'll land and get that country's facts ready (again at 4 s if the guess changed).
    const left = DROP_MS * (1 - t);
    if ((left < PREFETCH_MS && prefetched.length === 0) || (left < 4000 && prefetched.length === 1)) predictAndFetch(left, v, deg, h);
    while (stage < STAGES.length && km <= STAGES[stage].km) change(++stage);
    if (!chuted && t >= FREE) { chuted = true; d.classList.add('open'); if (anim) anim.play('peel'); if (opts.whoosh) opts.whoosh(); }
    if (t >= 1) { land(p); return; }
    raf = requestAnimationFrame(tick);
  }

  // Where the diver will be in `ms` at today's speed and heading, the country there (or the nearest), and its facts.
  async function predictAndFetch(ms, v, deg, h) {
    const n = prefetched.length; prefetched.push(null);
    const dist = v * (ms / 1000) * deg * 0.62;   // shorter: the last 6 s are under the slow canopy
    const lat = clamp(center.lat + Math.cos(h) * dist, -78, 78);
    const ll = { lng: wrapDeg(center.lng + Math.sin(h) * dist / Math.max(0.25, Math.cos(lat * Math.PI / 180))), lat };
    const c = countryAt(ll, await shapes);
    if (!c || prefetched.some(x => x && x.q === c.q)) return;
    prefetched[n] = { q: c.q, d: null };
    const d = await facts(c.q);
    if (d && prefetched[n]) prefetched[n].d = d;
  }
  function relayLink() {   // the same relay and family code the Atlas uses
    try { const a = JSON.parse(localStorage.getItem('papt-app-v1') || '{}') || {}; return a.relay && a.code ? { url: String(a.relay).replace(/\/+$/, ''), code: a.code } : null; } catch (e) { return null; }
  }
  const factCache = {};
  function facts(q) {
    const r = relayLink(), l = lang(), k = q + ':' + l;
    if (!r) return Promise.resolve(null);
    if (!factCache[k]) factCache[k] = fetch(r.url + '/atlas/country?q=' + q + '&lang=' + l, { headers: { 'x-family-code': r.code } })
      .then(res => res.ok ? res.json() : null).then(d => (d && !d.error ? d : null)).catch(() => null);
    return factCache[k];
  }
  // Ray casting: is the point inside this country's shape? Else the nearest coastline.
  function inside(ll, ring) {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > ll.lat) !== (yj > ll.lat) && ll.lng < (xj - xi) * (ll.lat - yi) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }
  function countryAt(ll, gj) {
    if (!gj || !gj.features) return null;
    for (const f of gj.features) {
      const g = f.geometry; if (!g) continue;
      const polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
      for (const poly of polys) if (inside(ll, poly[0]) && !poly.slice(1).some(r => inside(ll, r))) return f.properties;
    }
    const n = nearest(ll, gj); return n ? n.p : null;
  }
  // A few quick facts for the landing card, from the facts fetched on the way down.
  function quickFacts(d) {
    if (!d || !d.facts) return '';
    const f = d.facts, l = lang();
    return [f.capital && f.capital[0] ? '🏛️ ' + f.capital[0] : '', f.languages && f.languages[0] ? '🗣️ ' + f.languages.slice(0, 2).join(', ') : '',
      f.population ? '👥 ' + Number(f.population).toLocaleString(l === 'he' ? 'he-IL' : l === 'es' ? 'es' : 'en-US') : ''].filter(Boolean).join('  ·  ');
  }

  function cloud(p, W, H) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('img'); c.className = 'od-cloud'; c.src = 'art/od-cloud.webp'; c.alt = '';
    const ang = Math.random() * Math.PI * 2, r0 = 30 + Math.random() * 60, r1 = Math.max(W, H) * (0.7 + Math.random() * 0.4);
    const cx = p.x - W * 0.17, cy = p.y - H * 0.25;   // start just ahead of the diver, fly outward past the camera
    c.style.setProperty('--x0', (cx + Math.cos(ang) * r0) + 'px'); c.style.setProperty('--y0', (cy + Math.sin(ang) * r0 - H * 0.1) + 'px');
    c.style.setProperty('--x1', (cx + Math.cos(ang) * r1) + 'px'); c.style.setProperty('--y1', (cy + Math.sin(ang) * r1) + 'px');
    c.addEventListener('animationend', () => c.remove());
    wrap.insertBefore(c, $('odAim'));
  }

  function paintAim(W, H) {
    const a = $('odAim'), inset = 40, p = map.project(target), behind = Math.abs(wrapDeg(bearingTo(center, target) - heading)) > 100;
    a.style.display = 'block';
    if (!behind && p.x > inset && p.x < W - inset && p.y > inset && p.y < H - inset) {
      a.className = 'od-aim ret'; a.style.left = p.x + 'px'; a.style.top = p.y + 'px'; a.style.transform = '';
    } else {   // off screen or behind: an arrow at the edge, pointing the way to turn
      const rel = wrapDeg(bearingTo(center, target) - heading) * Math.PI / 180, ang = rel - Math.PI / 2;
      const rx = W / 2 - 40, ry = H / 2 - 80;
      a.className = 'od-aim arrow'; a.style.left = (W / 2 + Math.cos(ang) * rx) + 'px'; a.style.top = (H / 2 + Math.sin(ang) * ry) + 'px';
      a.style.transform = 'rotate(' + ang + 'rad)';
    }
  }

  function change(i) {
    const s = STAGES[i - 1];
    const puff = $('odPuff'); puff.classList.remove('go'); void puff.offsetWidth; puff.classList.add('go');
    if (s.suit !== null) setTimeout(() => dress(s.suit), 160);
    if (anim) anim.play('peel');
    if (opts.whoosh) opts.whoosh();
    const n = $('odNote'); n.textContent = s.note(); n.hidden = false; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = '';
    clearTimeout(noteTimer); noteTimer = setTimeout(() => { n.hidden = true; }, 2600);
  }

  // The nearest country to a point (shortest distance to any border segment), for a landing in the water.
  function nearest(ll, gj) {
    if (!gj || !gj.features) return null;
    const k = Math.cos(ll.lat * Math.PI / 180), KM = 111.32;
    const X = lng => wrapDeg(lng - ll.lng) * k * KM, Y = lat => (lat - ll.lat) * KM;
    let best = Infinity, bp = null;
    for (const f of gj.features) {
      const g = f.geometry; if (!g) continue;
      const polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
      for (const poly of polys) for (const ring of poly) {
        for (let i = 1; i < ring.length; i++) {
          const wa = wrapDeg(ring[i - 1][0] - ll.lng), wb = wrapDeg(ring[i][0] - ll.lng);
          if (Math.abs(wa - wb) > 90) continue;   // a border on the far side of the globe wraps around: never the nearest
          const ax = X(ring[i - 1][0]), ay = Y(ring[i - 1][1]), bx = X(ring[i][0]), by = Y(ring[i][1]);
          const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, s = L ? clamp(-(ax * dx + ay * dy) / L, 0, 1) : 0;
          const ex = ax + s * dx, ey = ay + s * dy, dd = Math.sqrt(ex * ex + ey * ey);
          if (dd < best) { best = dd; bp = f.properties; }
        }
      }
    }
    return bp ? { p: bp, km: best } : null;
  }

  async function land(p) {
    phase = 'land'; lastT = 0;
    $('odSteer').hidden = true; $('odAim').style.display = 'none'; $('odKm').textContent = '0 km'; $('odWind').style.opacity = 0;
    if (anim) anim.set('still').play('land');
    const rip = document.createElement('div'); rip.className = 'od-ripple'; rip.style.left = p.x + 'px'; rip.style.top = p.y + 'px'; wrap.append(rip);
    const f = map.queryRenderedFeatures([p.x, p.y], { layers: ['country-hit'] })[0];
    const a = $('odExplore');
    let props = f ? f.properties : null, km = 0;
    if (!props) { const n = nearest(center, await shapes); if (n) { props = n.p; km = n.km; } }
    if (phase !== 'land') return;   // closed while looking it up
    if (props) {
      const name = nameOf(props);
      lastLanding = f ? { q: props.q, name } : { q: props.q, name, ocean: true, km: Math.round(km) };
      // Wherever they come down is the destination: the same card as a chosen landing (decided Dec 16 2026).
      $('odLandTitle').textContent = f ? tx('You landed in {place}!', { place: name }) : tx('Splashdown near {place}!', { place: name });
      $('odLandNote').textContent = f ? tx('Want to find out what it is like here?')
        : km < 10 ? tx('You came down in the water just off the coast. Want to find out what it is like there?')
        : tx('You came down in the water about {km} km off the coast. Want to find out what it is like there?', { km: Math.round(km) });
      a.hidden = false; a.href = 'atlas.html?country=' + encodeURIComponent(props.q); a.textContent = tx('🌍 Explore {place}', { place: name });
      const qf = $('odFacts'); qf.textContent = ''; qf.hidden = true;
      const showFacts = d => {
        if (!d || phase !== 'land' || !lastLanding || lastLanding.q !== props.q) return;
        qf.textContent = quickFacts(d); qf.hidden = !qf.textContent;
        try { sessionStorage.setItem('papt-atlas-handoff', JSON.stringify({ q: props.q, lang: lang(), d, at: Date.now() })); } catch (e) { /* the Atlas fetches it (cached on the relay) */ }
      };
      const ready = prefetched.find(x => x && x.q === props.q && x.d);
      if (ready) showFacts(ready.d); else facts(props.q).then(showFacts);
    } else {
      lastLanding = { ocean: true };
      $('odLandTitle').textContent = tx('Splashdown in the ocean!');
      $('odLandNote').textContent = tx('Most of Earth is ocean, so this happens a lot. Jump again to land on a country.');
      a.hidden = true;
    }
    setTimeout(() => { if (phase === 'land') $('odLand').hidden = false; }, 900);
  }

  function finish() {
    if (phase === 'off') return;
    phase = 'off'; cancelAnimationFrame(raf); clearTimeout(noteTimer);
    removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true);
    if (anim) { anim.destroy(); anim = null; }
    if (map) { try { map.remove(); } catch (e) { /* already gone */ } map = null; }
    if (wrap) wrap.remove(); wrap = null;
    const d = done; done = null; if (d) d(lastLanding);
  }

  // Called while the rocket climbs: load the map engine and the country shapes now, so the hatch opens at once.
  function warm() {
    if (!shapes) shapes = fetch(BASE + 'atlas/countries.geojson').then(r => r.json()).catch(() => null);
    if (!window.maplibregl && !warm.busy && canWebGL()) { warm.busy = true; loadCss('vendor/maplibre/maplibre-gl.css'); loadScript('vendor/maplibre/maplibre-gl.js').catch(() => { warm.busy = false; }); }
  }

  window.PAPT_DROP = { start, warm, isOpen: () => phase !== 'off', nearest, countryAt };
})();
