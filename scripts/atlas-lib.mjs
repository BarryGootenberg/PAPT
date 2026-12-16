// Shared by scripts/build-atlas.mjs and tests/atlas.test.mjs: checks an Atlas event file and splits it into
// what the app may see (atlas-data.js) and what only the relay keeps (relay/atlas-data.js: quiz answers, image sources).

export const ERAS = { ancient: 'Ancient', medieval: 'Medieval', early_modern: 'Early Modern', modern: 'Modern' };
export const LICENSES = ['PD', 'CC0', 'CC-BY', 'CC-BY-SA'];
// Images are only fetched from these hosts (the relay refuses anything else).
export const IMAGE_HOSTS = /(^|\.)(wikimedia\.org|loc\.gov|si\.edu|metmuseum\.org|archives\.gov|artic\.edu|nga\.gov|amrevmuseum\.org)$/i;
// Words that must never appear in anything the student reads in the Atlas. A hit fails the build, so a person looks again.
export const BLOCK_WORDS = /\b(nude|nudity|naked|corpse|corpses|scalp(ed|ing|s)?|rape[ds]?|raping|brothel|whore|harlot|drunk(en)?|torture[ds]?|mutilat\w*|disembowel\w*|bloody|gore|cocaine|opium|marijuana|suicide)\b/i;
const STOP = new Set('about after against along among around because before being between british colonies colonists could during every first from great their there these those through under until which while would years american americans war'.split(' '));

// Natural Earth 1 projection, the same formula d3-geo uses; k, tx, ty come from atlas/world.js.
export function project(world, lng, lat) {
  const l = lng * Math.PI / 180, p = lat * Math.PI / 180, p2 = p * p, p4 = p2 * p2;
  const x = l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
  const y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
  return { x: +(world.tx + world.k * x).toFixed(2), y: +(world.ty - world.k * y).toFixed(2) };
}

// The text a coverage reference points to ("overview:p3", or a primary source / book id).
export function refText(ev, ref) {
  const st = /^stop:([a-z0-9-]+)$/.exec(ref);
  if (st) {   // a Silk Road stop card (English text) counts as a passage
    const w = (ev.routes || []).flatMap(r => r.waypoints || []).find(x => x.id === st[1]);
    const i = w && w.info && w.info.en;
    return i ? [i.happened, ...(i.gave || []), ...(i.cost || [])].join(' ') : '';
  }
  const m = /^overview:p(\d+)$/.exec(ref);
  if (m) return (ev.overview && ev.overview.paragraphs || [])[+m[1]] || '';
  const s = [...(ev.primary_sources || []), ...(ev.books || [])].find(x => x.id === ref);
  return s ? s.excerpt || '' : '';
}
function words(t) { return (String(t).toLowerCase().match(/[a-z]{5,}|\b1[0-9]{3}\b/g) || []).filter(w => !STOP.has(w)); }
const stem = w => w.replace(/(ies|es|s|ed|ing)$/, '');

export function check(ev) {
  const errs = [];
  const need = (c, m) => { if (!c) errs.push(ev.id + ': ' + m); };
  need(/^[a-z0-9-]+$/.test(ev.id || ''), 'id');
  need(ev.title && ev.date_display && ERAS[ev.era], 'title, date and era');
  need(ev.coords && Math.abs(ev.coords.lat) <= 90 && Math.abs(ev.coords.lng) <= 180, 'coordinates');
  // v1.5 globe: an event may belong to several eras (its main era first) and has the zoom where its pin first shows.
  if (ev.eras !== undefined) need(Array.isArray(ev.eras) && ev.eras.length && ev.eras.every(k => ERAS[k]) && ev.eras.includes(ev.era) && new Set(ev.eras).size === ev.eras.length, 'eras is a list of known eras that includes its main era');
  if (ev.min_zoom !== undefined) need(Number.isInteger(ev.min_zoom) && ev.min_zoom >= 1 && ev.min_zoom <= 8, 'min_zoom is a whole number from 1 to 8');
  // Routes (v1.5 Slice C): named lines through real places, every stop with its own https source.
  for (const r of ev.routes || []) {
    need(/^[a-z0-9-]+$/.test(r.id || '') && r.name && Array.isArray(r.waypoints) && r.waypoints.length >= 2, 'route ' + (r.id || '?') + ' has id, name and 2+ stops');
    for (const w of r.waypoints || []) need(w.name && Math.abs(w.lat) <= 90 && Math.abs(w.lng) <= 180 && /^https:\/\//.test(w.source_url || ''), 'route ' + r.id + ' stop ' + (w.name || '?') + ' has a name, coordinates and an https source');
    // Stop cards: what happened there, what the route gave it, what it cost it, in English, Spanish and Hebrew, with sources.
    for (const w of (r.waypoints || []).filter(x => x.info)) {
      need(/^[a-z0-9-]+$/.test(w.id || '') && /^Q\d+$/.test(w.country || ''), 'stop ' + w.name + ' has an id and its country');
      for (const l of ['en', 'es', 'he']) {
        const i = w.info[l] || {};
        need(i.happened && i.happened.length >= 60 && Array.isArray(i.gave) && i.gave.length && Array.isArray(i.cost) && i.cost.length, 'stop ' + w.name + ' (' + l + ') has what happened, what it gave and what it cost');
      }
      need(['es', 'he'].every(l => w.info[l] && w.info[l].gave.length === w.info.en.gave.length && w.info[l].cost.length === w.info.en.cost.length), 'stop ' + w.name + ': translations have the same number of points');
      need(Array.isArray(w.sources) && w.sources.length && w.sources.every(x => x.name && /^https:\/\//.test(x.url || '')), 'stop ' + w.name + ' names https sources');
    }
  }
  const ov = ev.overview || {};
  need(Array.isArray(ov.paragraphs) && ov.paragraphs.length >= 3, 'overview has 3+ paragraphs');
  need(ov.url && ov.license && ov.license_url, 'overview credit and license');
  const mk = ev.must_know || [];
  need(mk.length >= 5, '5+ must-know facts');
  const srcs = [...(ev.primary_sources || []), ...(ev.books || [])];
  need((ev.primary_sources || []).length >= 3, '3+ primary sources');
  for (const s of srcs) need(s.id && s.title && s.excerpt && s.excerpt.length >= 60 && /^https:\/\//.test(s.source_url || ''), 'source ' + (s.id || '?') + ' has title, excerpt and https link');
  const ids = srcs.map(s => s.id);
  need(new Set(ids).size === ids.length, 'source ids are unique');
  // Coverage: every must-know fact is taught by at least one real passage that shares its key words.
  for (const f of mk) {
    const refs = (ev.coverage || {})[f.id] || [];
    const texts = refs.map(r => refText(ev, r)).filter(Boolean);
    need(texts.length && texts.length === refs.length, 'must-know ' + f.id + ' points to passages that exist');
    const key = new Set(words(f.fact).map(stem));
    const hit = texts.some(t => words(t).some(w => key.has(stem(w))));
    need(hit, 'must-know ' + f.id + ' ("' + f.fact + '") is really covered by its passages');
  }
  const imgs = ev.images || [];
  need(imgs.length >= 4 && imgs.length <= 10, '4 to 10 images');
  for (const im of imgs) {
    let host = '';
    try { host = new URL(im.thumb_url).hostname; } catch (e) { /* bad url */ }
    need(im.id && im.title && im.caption && im.credit, 'image ' + (im.id || '?') + ' has title, caption, credit');
    need(LICENSES.includes(im.license) && /^https:\/\//.test(im.license_url || ''), 'image ' + im.id + ' license');
    need(IMAGE_HOSTS.test(host), 'image ' + im.id + ' comes from an allowed host (' + host + ')');
    need(/^https:\/\//.test(im.source_url || ''), 'image ' + im.id + ' links its record page');
  }
  const quiz = ev.quiz || [];
  need(quiz.length >= 3, '3+ quiz questions');
  for (const q of quiz) {
    need(q.id && q.q && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answer_index) && q.answer_index >= 0 && q.answer_index < q.options.length, 'quiz ' + (q.id || '?') + ' is complete');
    need(mk.some(f => f.id === q.mk), 'quiz ' + q.id + ' is tied to a must-know fact');
    need(q.source_ref === 'overview' || ids.includes(q.source_ref) || (/^stop:/.test(q.source_ref) && refText(ev, q.source_ref)), 'quiz ' + q.id + ' cites a passage in the drawer');
  }
  // Nothing the student reads may contain a blocked word.
  const stopText = (ev.routes || []).flatMap(r => r.waypoints || []).filter(w => w.info).flatMap(w => ['en', 'es', 'he'].flatMap(l => { const i = w.info[l] || {}; return [i.happened, ...(i.gave || []), ...(i.cost || []), i.goods]; }));
  const read = [ev.title, ...stopText, ...(ov.paragraphs || []), ...mk.map(f => f.fact), ...srcs.flatMap(s => [s.title, s.excerpt]), ...imgs.flatMap(i => [i.title, i.caption]), ...quiz.flatMap(q => [q.q, ...q.options, q.explain])];
  const bad = read.filter(t => BLOCK_WORDS.test(String(t || '')));
  need(!bad.length, 'blocked word in: ' + bad.map(t => String(t).slice(0, 60)).join(' | '));
  return errs;
}

// What the app gets: no quiz answers and no image source addresses.
export function forApp(ev, world) {
  return {
    id: ev.id, title: ev.title, category: ev.category, era: ev.era, start_year: ev.start_year, end_year: ev.end_year,
    date_display: ev.date_display, region: ev.region, ss_codes: ev.ss_codes || [], pin: project(world, ev.coords.lng, ev.coords.lat),
    coords: { lat: ev.coords.lat, lng: ev.coords.lng }, eras: ev.eras || [ev.era], min_zoom: ev.min_zoom || 1,
    routes: (ev.routes || []).map(r => ({ id: r.id, name: r.name, note: r.note || '', stops: r.waypoints.map(w => Object.assign({ name: w.name, lat: w.lat, lng: w.lng, ...project(world, w.lng, w.lat) },
      w.info ? { id: w.id, country: w.country, names: w.names || {}, info: w.info, sources: w.sources } : {})) })),
    overview: ev.overview, must_know: ev.must_know, primary_sources: ev.primary_sources, books: ev.books || [],
    images: ev.images.map(i => ({ id: i.id, kind: i.kind, title: i.title, caption: i.caption, year: i.year, credit: i.credit, license: i.license,
      license_url: i.license_url, source_url: i.source_url, museum_name: i.museum_name || null, museum_city: i.museum_city || null, accession_number: i.accession_number || null })),
    quiz: ev.quiz.map(q => ({ id: q.id, q: q.q, options: q.options, source_ref: q.source_ref })),
  };
}
// What only the relay keeps.
export function forRelay(ev) {
  return {
    title: ev.title, ss_codes: ev.ss_codes || [],
    must_know: Object.fromEntries(ev.must_know.map(f => [f.id, f.fact])),
    images: Object.fromEntries(ev.images.map(i => [i.id, { url: i.thumb_url, title: i.title }])),
    quiz: Object.fromEntries(ev.quiz.map(q => [q.id, { q: q.q, options: q.options, answer: q.answer_index, explain: q.explain || '', mk: q.mk }])),
  };
}

// Copy-paste between chats can turn a plain address into a markdown link ("[https://x](https://x)").
// Any such link in the Atlas's own code or data stops the build, so a broken address never ships.
// (A bare "](" is legal JavaScript, e.g. handlers[tab](body), so only "[http…](" counts.)
export const MANGLED_LINK = /\[(https?:\/\/|pmtiles:\/\/)[^\]\s]*\]\(/;
export function mangledLinks(files) {
  return files.filter(f => MANGLED_LINK.test(f.text)).map(f => f.name + ' has a pasted markdown link "[http…](…)"');
}
