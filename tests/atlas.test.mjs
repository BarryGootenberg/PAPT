// World Atlas: event checks (coverage, licenses, blocked words), what the app may see, the map projection,
// the relay's image check + R2 cache, 🚩 hiding, "Did you get it?" grading + Skill Rematch, and the page wiring.
import { readFileSync, readdirSync } from 'node:fs';
import { check, forApp, forRelay, project, IMAGE_HOSTS } from '../scripts/atlas-lib.mjs';
import * as A from '../relay/atlas.js';
import worker from '../relay/worker.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const sample = JSON.parse(read('tests/fixtures/atlas/sample.json'));
const copy = () => JSON.parse(JSON.stringify(sample));

// ---- event checks
ok(check(sample).length === 0, 'the sample event passes every check: ' + check(sample).join('; '));
let e = copy(); e.overview.paragraphs[1] = 'The soldiers left a corpse on the road.';
ok(check(e).some(x => /blocked word/.test(x)), 'a blocked word fails the build');
e = copy(); e.coverage.mk3 = [];
ok(check(e).some(x => /mk3/.test(x)), 'a must-know fact with no passage fails the build');
e = copy(); e.coverage.mk3 = ['ps1'];
ok(check(e).some(x => /mk3.*really covered/.test(x)), 'a passage that does not mention the fact fails the coverage test');
e = copy(); e.images[0].thumb_url = 'https://randomsite.com/x.jpg';
ok(check(e).some(x => /allowed host/.test(x)), 'an image from an unknown site fails');
e = copy(); e.images[0].license = 'CC-BY-NC';
ok(check(e).some(x => /license/.test(x)), 'a non-commercial or unknown license fails');
e = copy(); e.quiz[0].source_ref = 'nowhere';
ok(check(e).some(x => /cites a passage/.test(x)), 'a quiz question must point to a passage in the drawer');
ok(!IMAGE_HOSTS.test('evil-wikimedia.org.example.com') && IMAGE_HOSTS.test('upload.wikimedia.org'), 'image host list matches whole domains only');

// ---- what the app gets
const app = JSON.stringify(forApp(sample, { k: 160, tx: 500, ty: 260 }));
ok(!app.includes('answer_index') && !app.includes('"explain"') && !app.includes('thumb_url') && !app.includes('upload.wikimedia.org'), 'the app never gets quiz answers or image addresses');
const rel = forRelay(sample);
ok(rel.quiz.q1.answer === 1 && rel.images.img1.url.startsWith('https://'), 'the relay keeps the answers and the image list');

// ---- map projection matches d3-geo (checks saved by build-atlas-world.mjs)
const worldSrc = read('atlas/world.js');
const world = JSON.parse(worldSrc.slice(worldSrc.indexOf('=') + 1).trim().replace(/;$/, ''));
ok(world.checks.every(c => { const p = project(world, c.lng, c.lat); return Math.abs(p.x - c.x) < 0.05 && Math.abs(p.y - c.y) < 0.05; }), 'pin positions match the map projection');
ok(world.land.length > 20000 && world.borders.length > 5000, 'the world map has land and borders');

// ---- the real events in the repo
const files = readdirSync(new URL('atlas/events/', root)).filter(f => f.endsWith('.json'));
const real = files.map(f => JSON.parse(read('atlas/events/' + f)));
for (const ev of real) ok(check(ev).length === 0, 'event ' + ev.id + ' passes every check' + (check(ev).length ? ': ' + check(ev).join('; ') : ''));
const built = read('atlas-data.js');
ok(real.every(ev => built.includes('"id":"' + ev.id + '"')), 'atlas-data.js is built from the current events (run node scripts/build-atlas.mjs)');
ok(!/answer_index|thumb_url|"explain"/.test(built), 'atlas-data.js has no answers or image addresses');
const relBuilt = read('relay/atlas-data.js');
ok(real.every(ev => relBuilt.includes('"' + ev.id + '":')), 'relay/atlas-data.js is built from the current events');

// ---- relay: image check + cache (fake KV, R2, image site and Anthropic)
const kv = new Map(), r2 = new Map(), notes = [];
const env = {
  KV: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } },
  KR2: { get: async k => r2.has(k) ? { body: r2.get(k).buf, httpMetadata: r2.get(k).meta } : null, put: async (k, buf, o) => { r2.set(k, { buf, meta: o.httpMetadata }); } },
};
let verdict = { safe: true, reason: 'A map.' }, claudeFails = false, fetches = 0, sentImage = null, textOnly = 0, calls = 0;
globalThis.fetch = async (url, init = {}) => {
  url = String(url); fetches++;
  ok(init.headers && /PAPT-tutor/.test(init.headers['User-Agent']), 'image download sends a User-Agent (' + url.slice(0, 40) + ')');
  return new Response(new Uint8Array([255, 216, 255, 1, 2, 3]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
};
const deps = {
  events: { 'sample-event': rel },
  callClaude: async (env, payload) => {
    if (claudeFails) throw new Error('busy');
    calls++;
    sentImage = payload.messages[0].content[0];
    if (textOnly > 0) { textOnly--; return { content: [{ type: 'text', text: 'This looks like a historical document.' }] }; }
    return { content: [{ type: 'tool_use', name: 'image_verdict', input: verdict }] };
  },
  notifyParent: async (env, kind, title, body) => { notes.push({ kind, title, body }); return true; },
};
const P = (e, i) => new URLSearchParams({ e, i });
let r = await A.image(env, P('sample-event', 'img1'), deps);
ok(r.status === 200 && r.type === 'image/jpeg' && fetches === 1, 'a safe picture is downloaded once and shown');
ok(sentImage && sentImage.type === 'image' && sentImage.source.type === 'base64', 'the picture itself is sent to the safety check');
ok([...r2.keys()].some(k => k.startsWith('atlas/images/sample-event/img1')), 'a safe picture is kept in R2');
r = await A.image(env, P('sample-event', 'img1'), deps);
ok(r.status === 200 && fetches === 1, 'the second view comes from R2 (no new download, no new check)');
verdict = { safe: false, reason: 'Shows a battle.' };
r = await A.image(env, P('sample-event', 'img2'), deps);
ok(r.status === 410 && notes.some(n => n.kind === 'safety' && /blocked/.test(n.title)), 'an unsafe picture is never shown and the parent is told');
ok(![...r2.keys()].some(k => k.includes('img2')), 'an unsafe picture is not stored');
const before = fetches;
r = await A.image(env, P('sample-event', 'img2'), deps);
ok(r.status === 410 && fetches === before, 'a blocked picture stays blocked without downloading it again');
claudeFails = true;
r = await A.image(env, P('sample-event', 'img3'), deps);
ok(r.status === 503 && ![...r2.keys()].some(k => k.includes('img3')), 'no safety answer means no picture (fails closed)');
claudeFails = false; verdict = { safe: true, reason: 'ok' };
// A reply with no verdict (plain text) is not a judgment: retried once, and if still none, hidden this time only.
const notesBefore = notes.length;
textOnly = 2; calls = 0;
r = await A.image(env, P('sample-event', 'img3'), deps);
ok(r.status === 503 && calls === 2 && notes.length === notesBefore && ![...kv.entries()].some(([k, v]) => k.includes(':img3:') && v === 'blocked'), 'no verdict: retried once, then no picture, no permanent block and no parent note');
textOnly = 1; calls = 0;
r = await A.image(env, P('sample-event', 'img3'), deps);
ok(r.status === 200 && calls === 2, 'a second try that gives a verdict shows the picture');
// An old v1 "blocked" (stored back when a missing verdict also blocked) gets one fresh check; an old v1 "ok" is trusted.
r = await A.image(env, P('sample-event', 'img4'), deps);
const v2key4 = [...kv.keys()].find(k => k.startsWith('atlas:verdict2:sample-event:img4:'));
ok(r.status === 200 && v2key4 && kv.get(v2key4) === 'ok', 'a safe picture is stored under the v2 verdict key');
const v1key4 = v2key4.replace('atlas:verdict2:', 'atlas:verdict:');
kv.delete(v2key4); kv.set(v1key4, 'blocked'); calls = 0;
r = await A.image(env, P('sample-event', 'img4'), deps);
ok(r.status === 200 && calls === 1 && kv.get(v2key4) === 'ok', 'an old v1 block gets one fresh safety check and can come back');
kv.set(v1key4, 'ok'); kv.delete(v2key4); calls = 0;
r = await A.image(env, P('sample-event', 'img4'), deps);
ok(r.status === 200 && calls === 0, 'an old v1 ok is still trusted (no extra check)');
r = await A.image(env, P('sample-event', 'nope'), deps);
ok(r.status === 404, 'a picture that is not on the fixed list cannot be fetched');
r = await A.image(env, P('other', 'img1'), deps);
ok(r.status === 404, 'an unknown event cannot be fetched');

// ---- 🚩 hide
const n0 = notes.length;
r = await A.report(env, { e: 'sample-event', i: 'img4' }, deps);
ok(r.hidden && (await A.hiddenList(env)).includes('sample-event/img4') && notes.length === n0 + 1, '🚩 hides the picture and tells the parent');
r = await A.image(env, P('sample-event', 'img4'), deps);
ok(r.status === 410, 'a hidden picture is not served');

// ---- Did you get it?
const logged = [];
const qdeps = { events: deps.events, logMistake: async (env, m) => { logged.push(m); return { ok: true }; } };
r = await A.checkAnswers(env, { e: 'sample-event', answers: { q1: 1, q2: 1, q3: 0 } }, qdeps);
ok(r.score === 2 && r.total === 3 && r.rematch === 1, 'answers are graded on the relay');
ok(logged.length === 1 && logged[0].error_tag === 'concept_gap' && logged[0].mode === 'learn_it' && logged[0].skill_code === 'ATLAS.sample-event.mk4' && logged[0].wrong_answer === 'King George', 'a miss goes to Skill Rematch as a concept gap');
r = await A.checkAnswers(env, { e: 'sample-event', answers: { q1: 1 } }, qdeps);
ok(r.total === 1 && logged.length === 1, 'only answered questions are graded; right answers log nothing');
r = await A.checkAnswers(env, { e: 'sample-event', answers: { q2: 1 } }, { events: deps.events, logMistake: null });
ok(r.rematch === 0 && r.score === 0, 'without Skill Rematch the check still works');

// ---- through the relay
const wenv = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', PARENT_SECRET: 'dad', KV: env.KV };
const req = (path, code, method = 'GET', body) => worker.fetch(new Request('https://relay' + path, { method, headers: Object.assign({ Origin: 'https://x.io', 'content-type': 'application/json' }, code ? { 'x-family-code': code } : {}), body: body ? JSON.stringify(body) : undefined }), wenv);
let res = await req('/atlas/hidden', '');
ok(res.status === 401, 'the Atlas routes need the family code');
res = await req('/atlas/hidden', 'fam');
ok(res.status === 200 && Array.isArray((await res.json()).hidden), '/atlas/hidden answers');
res = await req('/atlas/image?e=nope&i=nope', 'fam');
ok(res.status === 404 && res.headers.get('access-control-allow-origin') === 'https://x.io', '/atlas/image refuses unknown pictures (with CORS)');

// ---- page wiring
const page = read('atlas.html'), js = read('atlas.js'), sw = read('sw.js'), home = read('index.html'), enc = read('encyclopedia.html'), nav = read('nav.js');
ok(['atlas/world.js', 'atlas-data.js', 'voice.js', 'atlas.js', 'nav.js', 'theme.js'].every(f => page.includes('src="' + f + '"')), 'atlas.html loads its scripts');
ok(['atlas.html', 'atlas.js', 'atlas-data.js', 'atlas/world.js'].every(f => sw.includes("'" + f + "'")), 'the Atlas works offline (sw.js)');
ok(home.includes('href="atlas.html"') && nav.includes("'atlas.html'"), 'Home and the Go to menu link to the Atlas');
ok(!nav.includes('pnav-bar') && nav.includes('pnavBack') && nav.includes('pnav-home'), 'no bottom bar: floating Back and Home buttons only');
ok(!/youtube/i.test(page + js), 'no YouTube anywhere in the Atlas');
ok(!/\bXP\b/.test(page + js), 'no XP in the Atlas');
ok(!/innerHTML/.test(js), 'the Atlas page never builds HTML from strings');
ok(/PAPT_onBack/.test(js), 'the big Back button closes the drawer first');
ok(!/<a\b|'a',|el\('a'/.test(js) && !/href="http/.test(page), 'nothing in the Atlas links out of PAPT');

// ---- v1.5 Slice A: the 3D globe (atlas-globe.js), served entirely from this repo
import { existsSync, statSync } from 'node:fs';
import { mangledLinks, MANGLED_LINK } from '../scripts/atlas-lib.mjs';
const globe = read('atlas-globe.js');
e = copy(); e.eras = ['ancient', 'medieval'];
ok(check(e).some(x => /eras/.test(x)), 'eras must include the event\'s main era');
e = copy(); e.eras = [sample.era, 'jurassic'];
ok(check(e).some(x => /eras/.test(x)), 'an unknown era fails the build');
e = copy(); e.eras = [sample.era]; e.min_zoom = 3;
ok(check(e).length === 0, 'eras + min_zoom pass when valid');
e = copy(); e.min_zoom = 0;
ok(check(e).some(x => /min_zoom/.test(x)), 'min_zoom outside 1..8 fails the build');
const appEv = forApp(sample, { k: 160, tx: 500, ty: 260 });
ok(Array.isArray(appEv.eras) && appEv.eras[0] === sample.era && appEv.min_zoom === 1 && typeof appEv.coords.lng === 'number', 'the app gets coords, eras and min_zoom (defaults: main era, zoom 1)');
ok(MANGLED_LINK.test("const u = '[https://x.app/a.pmtiles](https://x.app/a.pmtiles)';") && !MANGLED_LINK.test('({ a: f })[tab](body)'), 'a pasted markdown link is caught; normal JavaScript is not');
ok(mangledLinks([{ name: 'a.js', text: "'[https://x](https://x)'" }]).length === 1, 'the build lists files with pasted markdown links');
ok(real.every(ev => (ev.eras || [ev.era]).includes(ev.era)), 'every live event keeps its main era');
ok(page.includes('src="atlas-globe.js"') && page.includes('id="globe"') && page.includes('id="viewToggle"'), 'atlas.html loads the globe and its Flat map / Globe switch');
ok(/canWebGL/.test(globe) && /tilesReachable\(3000\)/.test(globe) && /fallback\(/.test(globe), 'no WebGL or no tiles within 3 s: the flat map stays');
const hosts = [...globe.replace(/^\s*\/\/.*$/gm, '').matchAll(/https?:\/\/([^/'"\s]+)/g)].map(m => m[1]);
ok(hosts.length && hosts.every(h => h === 'tiles.maps.eox.at' || h === 's2maps.eu'), 'the only outside address is EOX Sentinel-2 (and its credit): ' + [...new Set(hosts)].join(', '));
ok(/s2cloudless_3857\//.test(globe) && !/s2cloudless-20\d\d/.test(globe), 'EOX layer is the 2016 one (CC BY 4.0), not a non-commercial year');
ok(globe.includes("'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)'") && /compact: false/.test(globe), 'EOX credit uses the required wording and stays visible');
ok(/id: 'earth'[\s\S]*id: 'sentinel2'[\s\S]*countryLayer\(\)[\s\S]*id: 'pin-dot'/.test(globe), 'layer order: Blue Marble, Sentinel-2, names, pins');
ok(/type: 'globe'/.test(globe) && /disableRotation/.test(globe) && /'circle-radius': 22/.test(globe), 'globe projection, no tilting/rotating, kid-sized tap circles');
ok(/MutationObserver\(applyTheme\)/.test(globe), 'the globe follows theme changes');
ok(/cluster: true/.test(globe) && /getClusterExpansionZoom/.test(globe) && globe.indexOf("'cluster-hit'") < globe.indexOf("const pin = first(pt, 'pin-hit')"), 'globe: nearby pins merge into a numbered bubble; a tap on it zooms in');
ok((globe.match(/filter: \['!', \['has', 'point_count'\]\]/g) || []).length === 4 && !/'pin-name'[^}]*'text-allow-overlap': true/.test(globe), 'globe: single pins never draw under a bubble, and event names do not pile on top of each other');
ok(/PAPT_ATLAS_OPEN/.test(js) && /PAPT_GLOBE/.test(js), 'globe pins open the same drawer; era buttons and zoom buttons drive the globe');
let tiles = 0;
for (let z = 0; z <= 5; z++) for (let x = 0; x < 2 ** z; x++) for (let y = 0; y < 2 ** z; y++) if (existsSync(new URL(`atlas/tiles/bluemarble/${z}/${x}/${y}.webp`, root))) tiles++;
ok(tiles === 1365, 'all 1,365 Blue Marble tiles (zoom 0-5) are in the repo (' + tiles + ')');
ok(['0-255', '256-511', '8192-8447'].every(r => existsSync(new URL('atlas/fonts/Noto Sans Regular/' + r + '.pbf', root))), 'Noto Sans letters are in the repo');
const places = JSON.parse(read('atlas/labels/ne_places.geojson'));
ok(places.features.length > 150 && places.features.every(f => f.properties.name && typeof f.properties.minz === 'number'), 'Natural Earth place names are in the repo, each with the zoom it first shows');
ok(statSync(new URL('vendor/maplibre/maplibre-gl.js', root)).size > 500000 && /maplibre-gl-js\/blob\/v5\./.test(read('vendor/maplibre/maplibre-gl.js').slice(0, 400)), 'MapLibre GL JS v5 is in the repo (not a CDN)');
// Every country and territory gets a name, by one rule for all: no importance ranking, only room on screen.
const countries = places.features.filter(f => f.properties.kind === 'country');
ok(countries.length >= 230 && ['Israel', 'Lebanon', 'Jordan', 'Bahrain', 'Singapore', 'Vatican', 'Malta'].every(n => countries.some(f => f.properties.name === n)), 'every country is in the names file, small ones included (' + countries.length + ')');
ok(!countries.some(f => f.properties.name === 'Palestine'), 'the Palestine label stays out (household decision, Dec 16 2026)');
ok(countries.every(f => f.properties.minz === 0) && !countries.some(f => /\.\s|\.$/.test(f.properties.name)), 'no country is held back to a later zoom, and no abbreviated names');
ok(/id: 'names-countries'/.test(globe) && !/'names-countries'[^}]*minzoom/.test(globe), 'all country names share one layer with no minimum zoom');

// ---- Slice C: routes through sourced stops, under the pins, tap priority pin -> route
{
  const { check: chk } = await import('../scripts/atlas-lib.mjs');
  const fs = await import('node:fs');
  const silk = JSON.parse(fs.readFileSync(new URL('../atlas/events/silk-road.json', import.meta.url), 'utf8'));
  const r = silk.routes && silk.routes[0];
  ok(r && r.waypoints.map(w => w.name.split(' ')[0]).join(',') === "Chang'an,Dunhuang,Kashgar,Samarkand,Merv,Rayy,Damascus", 'the Silk Road route runs Chang\'an, Dunhuang, Kashgar, Samarkand, Merv, Rayy, Damascus');
  ok(r.waypoints.every(w => /^https:\/\//.test(w.source_url)), 'every stop has its own source');
  const bad = JSON.parse(JSON.stringify(silk)); bad.routes[0].waypoints[2].source_url = '';
  ok(chk(bad).some(e => /stop Kashgar/.test(e)), 'a stop without a source stops the build');
  const app = fs.readFileSync(new URL('../atlas-data.js', import.meta.url), 'utf8');
  ok(/"routes":\[\{"id":"land"/.test(app) && /"name":"Damascus","lat":33.51,"lng":36.29,"x":/.test(app), 'the app data carries the route with flat-map positions');
  const gl = fs.readFileSync(new URL('../atlas-globe.js', import.meta.url), 'utf8');
  const hit = gl.slice(gl.indexOf('const hitAt'), gl.indexOf("map.on('click'"));
  ok(gl.indexOf("id: 'route-line'") < gl.indexOf("id: 'pin-hit'") && hit.indexOf("'pin-hit'") < hit.indexOf("'stop-hit'") && hit.indexOf("'stop-hit'") < hit.indexOf("'route-hit'") && hit.indexOf("'route-hit'") < hit.indexOf("'country-hit'"),
    'globe: routes draw under the pins, and a tap checks pin, then Silk Road stop, then route, then country');
  ok(gl.indexOf("id: 'country-hit'") < gl.indexOf("id: 'route-line'") && /'fill-opacity': 0 \}/.test(gl), 'globe: countries are an invisible tap layer under routes and pins');
  // Stop cards: every stop has what happened, what it gave, what it cost, in three languages, with sources and its country.
  const stops = r.waypoints;
  ok(stops.length === 7 && stops.every(w => w.id && /^Q\d+$/.test(w.country) && ['en', 'es', 'he'].every(l => w.info[l] && w.info[l].happened && w.info[l].gave.length && w.info[l].cost.length) && w.sources.every(x => /^https:\/\//.test(x.url))), 'all 7 Silk Road stops have a full card in English, Spanish and Hebrew');
  ok(stops.every(w => /[א-ת]/.test(w.info.he.happened) && /[áéíóúñ]|\b(la|el|de)\b/.test(w.info.es.happened)), 'the Hebrew and Spanish cards really are in Hebrew and Spanish');
  const bad2 = JSON.parse(JSON.stringify(silk)); bad2.routes[0].waypoints[4].info.es.cost = [];
  ok(chk(bad2).some(e => /stop Merv \(es\)/.test(e)), 'a stop card missing its Spanish "what it cost" stops the build');
  const bad3 = JSON.parse(JSON.stringify(silk)); bad3.routes[0].waypoints[0].info.he.gave.push('נקודה נוספת');
  ok(chk(bad3).some(e => /same number of points/.test(e)), 'translations must match the English point for point');
  const bad4 = JSON.parse(JSON.stringify(silk)); bad4.routes[0].waypoints[3].info.en.cost[0] = 'The city was left bloody.';
  ok(chk(bad4).some(e => /blocked word/.test(e)), 'stop cards go through the blocked-word check too');
  ok(silk.quiz.some(q => q.source_ref === 'stop:samarkand') && /"source_ref":"stop:samarkand"/.test(app) && !/"answer_index"/.test(app), 'quiz questions can cite a stop card (no answers in the app data)');
  ok(/"id":"merv","country":"Q874"/.test(app) && /"he":"מרב"/.test(app), 'the app data carries each stop card and its names');
  ok(/'MultiLineString'/.test(gl), 'route layers match LineString and MultiLineString');
}
