// World Atlas: "tap any country". Built on the relay the first time a country is opened, then kept 30 days in KV.
//   GET /atlas/country?q=Q79&lang=en   facts (Wikidata) + a kid-friendly tour written by Claude from Wikipedia's
//                                       "History of …" article (eras, key events, stories, places, gifts to the world)
//   GET /atlas/today?q=Q79&lang=en     "This year in Egypt": calm, kid-safe items from Wikipedia's "2026 in Egypt" (3 days)
//   GET /atlas/item?t=Title&lang=es    a short summary of one event, story or place (Spanish/Hebrew Wikipedia when there is one)
//   POST /atlas/country/report         🚩 hides one item for good and tells the parent
// Safety: Claude may only use facts from the article text it is given, writes calm non-graphic wording, and every title it
// names must be a real Wikipedia article (checked) that passes the kid filter. Nothing here links out of PAPT: the app
// shows sources as plain text.
import { wikiAgent, wikiSummary } from './k12.js';

export const LANGS = ['en', 'es', 'he'];
const DAY = 86400;
const TOUR_TTL = 30 * DAY, FACTS_TTL = 30 * DAY, TODAY_TTL = 3 * DAY;
const V = 'v2';   // v2: whole history up to today; kid-rewritten item summaries
const HIDDEN_KEY = 'atlas:country-hidden';
// Kid filter for titles and text (same spirit as the Atlas build's BLOCK_WORDS and the Encyclopedia's KID_BLOCK).
export const TEXT_BLOCK = /\b(porn\w*|erotic\w*|sex(ual|ually)?|nude|nudity|naked|prostitut\w*|brothel|rape[ds]?|raping|torture[ds]?|mutilat\w*|behead\w*|decapitat\w*|disembowel\w*|massacre[ds]?|genocide|gore|corpses?|cannibal\w*|suicide|self-harm|serial killer|terroris[mt]s?|bombing|drugs? trafficking|cocaine|heroin|opium|murder(ed|s)?)\b/i;
// Spanish and Hebrew backstops (Claude already writes calmly; these catch anything that slips through).
export const ES_BLOCK = /\b(porno\w*|sexual\w*|desnud\w*|prostitu\w*|violaci[oó]n|violad[oa]s?|tortura\w*|masacre\w*|genocidio|decapit\w*|cad[aá]ver\w*|suicidio|terroris\w*|asesinat\w*|drogas?)\b/i;
export const HE_BLOCK = /(פורנו|מיני(ת|ות|ים)?\b|עירום|זנות|אונס|עינוי|טבח|רצח עם|ג'נוסייד|עריפת|גופות|התאבדות|טרור|סמים)/;
export const bad = s => { s = String(s || ''); return TEXT_BLOCK.test(s) || ES_BLOCK.test(s) || HE_BLOCK.test(s); };
const DROP_SECTIONS = /^(see also|references|notes|sources|further reading|external links|bibliography|citations|footnotes|works cited|general and cited (references|sources))$/i;
const KINDS = ['war', 'revolution', 'independence', 'treaty', 'discovery', 'invention', 'culture', 'leader', 'empire', 'building', 'other'];

const okQ = q => /^Q\d{1,10}$/.test(String(q || ''));
const okLang = l => LANGS.includes(l) ? l : 'en';
const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

async function getJson(env, url, ms = 9000) {
  const r = await fetch(url, { headers: { 'user-agent': wikiAgent(env), 'api-user-agent': wikiAgent(env), accept: 'application/json, application/sparql-results+json' }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) return null;
  return r.json();
}
async function kvGet(env, key) { if (!env.KV) return null; try { return await env.KV.get(key, 'json'); } catch (e) { return null; } }
async function kvPut(env, key, val, ttl) { if (env.KV) await env.KV.put(key, JSON.stringify(val), { expirationTtl: ttl }); }
export async function hiddenList(env) { return (await kvGet(env, HIDDEN_KEY)) || []; }

// ---------------------------------------------------------------- facts (Wikidata)
const T = u => u ? decodeURIComponent(String(u).split('/wiki/')[1] || '').replace(/_/g, ' ') : '';
export function factsQuery(q) {
  // Labels sit inside each branch: a label pattern outside the UNION would match every item in Wikidata.
  const L3 = ['en', 'es', 'he'].map(l => `OPTIONAL{?x rdfs:label ?x_${l} FILTER(lang(?x_${l})='${l}')}`).join(' ');
  const W3 = v => ['en', 'es', 'he'].map(l => `OPTIONAL{?w_${l} schema:about ?${v}; schema:isPartOf <https://${l}.wikipedia.org/>}`).join(' ');
  return `SELECT ?kind ?x ?pop ?links ${['en', 'es', 'he'].map(l => `?x_${l} ?w_${l}`).join(' ')} WHERE {
  VALUES ?c { wd:${q} }
  { BIND("self" AS ?kind) ${W3('c')} OPTIONAL{?c p:P1082 ?ps. ?ps ps:P1082 ?pop; wikibase:rank wikibase:PreferredRank} }
  UNION { BIND("pop" AS ?kind) ?c wdt:P1082 ?pop }
  UNION { BIND("history" AS ?kind) ?c wdt:P2184 ?x . ${W3('x')} }
  UNION { BIND("capital" AS ?kind) ?c wdt:P36 ?x . ${L3} }
  UNION { BIND("language" AS ?kind) ?c p:P37 ?st . ?st ps:P37 ?x . FILTER NOT EXISTS { ?st pq:P518 [] } FILTER NOT EXISTS { ?st pq:P3005 [] } ${L3} }
  UNION { BIND("spoken" AS ?kind) { SELECT ?x ?links WHERE { wd:${q} wdt:P2936 ?x . ?x wikibase:sitelinks ?links } ORDER BY DESC(?links) LIMIT 3 } ${L3} }
  UNION { BIND("money" AS ?kind) ?c wdt:P38 ?x . ${L3} }
  UNION { BIND("continent" AS ?kind) ?c wdt:P30 ?x . ${L3} }
} LIMIT 200`;
}
export function readFacts(rows) {
  const f = { title: {}, history: {}, capital: [], languages: [], money: [], continent: [], population: null };
  let anyPop = null;
  const spoken = [];
  for (const r of rows || []) {
    const v = k => r[k] && r[k].value;
    const kind = v('kind');
    if (kind === 'self') { for (const l of LANGS) if (v('w_' + l)) f.title[l] = T(v('w_' + l)); if (v('pop')) f.population = Math.round(+v('pop')); }
    else if (kind === 'pop') { const p = +v('pop'); if (p > 0 && (anyPop == null || p > anyPop)) anyPop = p; }
    else if (kind === 'history') {
      // Some countries link more than one page here (Israel: "History of Israel" and "List of years in Israel"): the real history article wins.
      const best = /^History of /.test(T(v('w_en'))) && !/^History of /.test(f.history.en || '');
      for (const l of LANGS) if (v('w_' + l) && (!f.history[l] || best)) f.history[l] = T(v('w_' + l));
    }
    else if (kind === 'spoken') spoken.push({ links: +v('links') || 0, en: clean(v('x_en'), 80), es: clean(v('x_es'), 80), he: clean(v('x_he'), 80) });
    else if (['capital', 'language', 'money', 'continent'].includes(kind)) {
      const key = kind === 'language' ? 'languages' : kind;
      const item = { en: clean(v('x_en'), 80), es: clean(v('x_es'), 80), he: clean(v('x_he'), 80) };
      if (item.en && !/^Q\d+$/.test(item.en) && !f[key].some(x => x.en === item.en) && f[key].length < 5) f[key].push(item);
    }
  }
  if (!f.population && anyPop) f.population = Math.round(anyPop);
  // No country-wide official language (the United States, for one): show the most widely known spoken languages.
  if (!f.languages.length) f.languages = spoken.filter(x => x.en && !/^Q\d+$/.test(x.en)).sort((a, b) => b.links - a.links).slice(0, 3).map(({ links, ...x }) => x);
  return f;
}
export async function facts(env, q) {
  const key = 'atlas:facts:' + V + ':' + q;
  const hit = await kvGet(env, key);
  if (hit) return hit;
  const j = await getJson(env, 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(factsQuery(q)), 15000);
  if (!j) return null;
  const f = readFacts(j.results && j.results.bindings);
  if (f.title.en) await kvPut(env, key, f, FACTS_TTL);
  return f;
}

// ---------------------------------------------------------------- Wikipedia text
async function plainText(env, title, host = 'en.wikipedia.org') {
  const j = await getJson(env, 'https://' + host + '/w/api.php?action=query&format=json&redirects=1&prop=extracts&explaintext=1&exsectionformat=wiki&titles=' + encodeURIComponent(title));
  const p = j && j.query && Object.values(j.query.pages || {})[0];
  return p && p.extract ? { title: p.title, text: p.extract } : null;
}
// Top-level sections ("== X =="), each cut to `per` characters, reference sections dropped.
export function sections(text, per = 1600) {
  const out = [];
  const parts = String(text || '').split(/\n(?===\s[^=].*?\s==[ \t]*\n)/);
  const lead = parts[0] && !/^==\s/.test(parts[0]) ? parts.shift() : '';
  if (lead.trim()) out.push({ head: 'Introduction', text: lead.trim().slice(0, per) });
  for (const p of parts) {
    const m = /^==\s(.+?)\s==\s*\n([\s\S]*)$/.exec(p);
    if (!m || DROP_SECTIONS.test(m[1].trim())) continue;
    const body = m[2].replace(/^=+\s.*\s=+\s*$/gm, '').replace(/\n{2,}/g, '\n').trim();
    if (body) out.push({ head: m[1].trim(), text: body.slice(0, per) });
  }
  return out;
}
// For countries with no "History of …" article: the History part of the country article (and its sub-sections).
export function historyPart(text) {
  const m = /\n==\s*History\s*==\s*\n([\s\S]*?)(?=\n==\s[^=])/i.exec(String(text || '') + '\n== End ==\n');
  return m ? m[1] : '';
}
// Check names Claude used: must be real English Wikipedia articles. Returns Map(asked -> canonical title).
export async function realTitles(env, titles) {
  const out = new Map(), list = [...new Set(titles.filter(Boolean).map(t => clean(t, 200)))];
  for (let i = 0; i < list.length; i += 50) {
    const chunk = list.slice(i, i + 50);
    const j = await getJson(env, 'https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=info&titles=' + encodeURIComponent(chunk.join('|')));
    if (!j || !j.query) continue;
    const fix = new Map();
    for (const n of j.query.normalized || []) fix.set(n.from, n.to);
    const red = new Map();
    for (const n of j.query.redirects || []) red.set(n.from, n.to);
    const ok = new Set(Object.values(j.query.pages || {}).filter(p => !('missing' in p) && !('invalid' in p)).map(p => p.title));
    for (const t of chunk) { let c = fix.get(t) || t; c = red.get(c) || c; if (ok.has(c)) out.set(t, c); }
  }
  return out;
}

// ---------------------------------------------------------------- the tour (Claude)
const LANG_NAME = { en: 'English', es: 'Spanish (everyday Latin American Spanish)', he: 'Hebrew (everyday modern Israeli Hebrew, gender-neutral where you can)' };
const ITEM = { type: 'object', properties: {
  title: { type: 'string', description: 'The exact title of the English Wikipedia article about this thing, e.g. "Spanish Civil War". Only things named in the text.' },
  label: { type: 'string', description: 'Short name to show, written in the output language.' },
  year: { type: 'string', description: 'When, e.g. "1868", "3100 BC", "1936–1939". Empty if not in the text.' },
  kind: { type: 'string', enum: KINDS } }, required: ['title', 'label', 'kind'] };
export const TOUR_TOOL = {
  name: 'country_tour',
  description: 'A short, kid-friendly history tour of one country, using only facts from the text given.',
  input_schema: { type: 'object', properties: {
    overview: { type: 'string', description: '2-3 sentences: what the country is like and why its history matters.' },
    eras: { type: 'array', maxItems: 10, description: 'The big periods in time order, one per main part of the history text.', items: { type: 'object', properties: {
      name: { type: 'string' }, years: { type: 'string' },
      text: { type: 'string', description: '2-4 short sentences a 10-year-old understands.' },
      events: { type: 'array', maxItems: 4, items: ITEM } }, required: ['name', 'years', 'text', 'events'] } },
    gifts: { type: 'array', maxItems: 5, items: { type: 'string' }, description: 'Things this country gave the world (inventions, ideas, art, food, sport), one short sentence each.' },
    stories: { type: 'array', maxItems: 6, description: 'Famous stories, myths, books, poems or writers from this country.', items: { type: 'object', properties: {
      title: ITEM.properties.title, label: ITEM.properties.label, text: { type: 'string', description: 'One sentence.' } }, required: ['title', 'label', 'text'] } },
    places: { type: 'array', maxItems: 6, description: 'Famous places, monuments or discoveries (ruins, finds, wonders).', items: { type: 'object', properties: {
      title: ITEM.properties.title, label: ITEM.properties.label, text: { type: 'string', description: 'One sentence.' } }, required: ['title', 'label', 'text'] } },
  }, required: ['overview', 'eras', 'gifts', 'stories', 'places'] },
};
export function tourSystem(lang) {
  return 'You write the World Atlas in Tutr, a learning app for children aged 8 to 14. Write in ' + LANG_NAME[lang] + '. ' +
    'Use ONLY facts found in the article text you are given; never add facts from memory, never guess dates. ' +
    'Simple words, short sentences, warm and curious tone. ' +
    'Cover the WHOLE history in time order, from the earliest period up to the present day: the last era must reach modern times. ' +
    'If there are more periods than eras allowed, merge neighbouring older periods. ' +
    'Wars, revolutions and conflicts: say who, when, why it started and how it ended, calmly. Never describe killing, wounds, cruelty, ' +
    'torture or death tolls in detail; "many people died" is the most you say. No crime details, nothing sexual, nothing frightening. ' +
    'Stay neutral on present-day politics, religions and disputed borders: describe, never take sides. ' +
    'For every event, story and place, "title" must be the exact English Wikipedia article title for it (keep it in English even when writing another language), ' +
    'and it must be something the text actually names. Prefer events kids learn about: big wars and peace treaties, revolutions and independence, ' +
    'discoveries, inventions, empires, famous leaders, great buildings. Call country_tour.';
}
function tourUser(name, hist, extra) {
  return 'Country: ' + name + '\n\nHISTORY ARTICLE (' + hist.title + '):\n' + hist.secs.map(s => '## ' + s.head + '\n' + s.text).join('\n\n') +
    (extra ? '\n\nCOUNTRY ARTICLE (intro and culture):\n' + extra : '');
}

// Drop only the sentences that trip the kid filter, so one word never costs a whole era.
export function scrubText(s, n) {
  const parts = String(s || '').split(/(?<=[.!?。])\s+/);
  return clean(parts.filter(x => !bad(x)).join(' '), n);
}
function scrubItem(it, real, hidden) {
  const title = real.get(clean(it.title, 200));
  if (!title || hidden.has(title) || bad(title + ' ' + (it.label || ''))) return null;
  const o = { title, label: clean(it.label, 90) || title };
  if (it.year) o.year = clean(it.year, 30);
  if (it.kind) o.kind = KINDS.includes(it.kind) ? it.kind : 'other';
  if (it.text) o.text = scrubText(it.text, 300);
  return o;
}
// Some replies send a list as a JSON string; read it either way.
const list = v => { if (Array.isArray(v)) return v; if (typeof v === 'string') { try { const j = JSON.parse(v); return Array.isArray(j) ? j : []; } catch (e) { return []; } } return []; };
export async function tidyTour(env, t, hiddenTitles) {
  t = Object.assign({}, t, { eras: list(t.eras).map(e => Object.assign({}, e, { events: list(e && e.events) })), gifts: list(t.gifts), stories: list(t.stories), places: list(t.places) });
  const all = [...(t.eras || []).flatMap(e => e.events || []), ...(t.stories || []), ...(t.places || [])].map(i => clean(i && i.title, 200));
  const real = await realTitles(env, all);
  const hidden = new Set(hiddenTitles || []);
  const safe = s => !bad(s);
  return {
    overview: scrubText(t.overview, 700),
    eras: (t.eras || []).slice(0, 10).filter(e => e && safe(e.name || '') && scrubText(e.text, 700)).map(e => ({
      name: clean(e.name, 90), years: clean(e.years, 40), text: scrubText(e.text, 700),
      events: (e.events || []).slice(0, 4).map(i => scrubItem(i, real, hidden)).filter(Boolean) })),
    gifts: (t.gifts || []).slice(0, 5).map(g => scrubText(g, 240)).filter(Boolean),
    stories: (t.stories || []).slice(0, 6).map(i => scrubItem(i, real, hidden)).filter(Boolean),
    places: (t.places || []).slice(0, 6).map(i => scrubItem(i, real, hidden)).filter(Boolean),
  };
}

function localName(list, lang) { return list.map(x => x[lang] || x.en).filter(Boolean); }
export function factCard(f, lang) {
  return { capital: localName(f.capital, lang), languages: localName(f.languages, lang), money: localName(f.money, lang),
    continent: localName(f.continent, lang), population: f.population || null };
}

export async function country(env, params, deps) {
  const q = params.get('q'), lang = okLang(params.get('lang'));
  if (!okQ(q)) return { error: 'Unknown country.' };
  const key = 'atlas:country:' + V + ':' + q + ':' + lang;
  const hidden = await hiddenList(env);
  const hit = await kvGet(env, key);
  if (hit) return dropHidden(hit, hidden);
  const f = await facts(env, q);
  if (!f || !f.title.en) return { error: 'Could not find this country right now. Try again in a minute.' };
  const name = f.title[lang] || f.title.en;
  let hist = null;
  if (f.history.en) { const t = await plainText(env, f.history.en); if (t) hist = { title: t.title, secs: sections(t.text) }; }
  const main = await plainText(env, f.title.en);
  if ((!hist || hist.secs.length < 2) && main) {
    const part = historyPart(main.text);
    if (part) hist = { title: main.title + ' (History)', secs: sections('== History ==\n' + part.replace(/^===\s(.+?)\s===\s*$/gm, '\n== $1 ==\n'), 1400) };
  }
  if (!hist || !hist.secs.length) return { error: 'There is no history article for this place yet.' };
  // Keep the prompt a sensible size (about 30,000 characters) by shortening every section, never by dropping the
  // later ones: the tour must reach the present day (Israel's once stopped at the Ottoman period).
  const per = Math.max(500, Math.floor(30000 / Math.max(1, hist.secs.length)));
  hist.secs = hist.secs.map(x => ({ head: x.head, text: x.text.slice(0, per) }));
  const intro = main ? sections(main.text, 1500).filter(s => /^(Introduction|Culture|Literature|Arts?|Science and technology)$/i.test(s.head)).map(s => '## ' + s.head + '\n' + s.text).join('\n\n') : '';
  const ask = () => deps.callClaude(env, { max_tokens: 9000, system: tourSystem(lang), tools: [TOUR_TOOL], tool_choice: { type: 'tool', name: 'country_tour' },
    messages: [{ role: 'user', content: tourUser(f.title.en, hist, intro) + '\n\nUse the country_tour tool.' }] });
  let resp = await ask();
  let use = (resp.content || []).find(b => b.type === 'tool_use' && b.name === 'country_tour');
  if (!use || !use.input) { resp = await ask(); use = (resp.content || []).find(b => b.type === 'tool_use' && b.name === 'country_tour'); }   // one more try
  if (!use || !use.input) { console.error('atlas tour: no tool call', q, lang, resp.stop_reason); return { error: 'The tour could not be written right now. Try again in a minute.', why: 'no tool call (' + resp.stop_reason + '; ' + (resp.content || []).map(b => b.type).join(',') + ')' }; }
  // A reply cut off at the length limit still counts if it has usable eras (lists that were cut are just shorter).
  if (resp.stop_reason === 'max_tokens') console.error('atlas tour: cut at max_tokens', q, lang);
  const tour = await tidyTour(env, use.input, hidden);
  if (!tour.eras.length) { console.error('atlas tour: no usable eras', q, lang, JSON.stringify(use.input).slice(0, 300)); return { error: 'The tour could not be written right now. Try again in a minute.', why: 'no usable eras (' + resp.stop_reason + '; keys ' + Object.keys(use.input).join(',') + '; eras ' + typeof use.input.eras + ')' }; }
  const out = { q, lang, name, facts: factCard(f, lang), ...tour, source: { name: 'Wikipedia', title: hist.title, url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(hist.title.replace(/ \(History\)$/, '').replace(/ /g, '_')), license: 'CC BY-SA 4.0', note: 'Written for kids by Tutr from this article.' }, made: new Date().toISOString().slice(0, 10) };
  await kvPut(env, key, out, TOUR_TTL);
  return out;
}
function dropHidden(o, hidden) {
  if (!hidden.length) return o;
  const h = new Set(hidden), keep = i => !h.has(i.title);
  return Object.assign({}, o, { eras: o.eras.map(e => Object.assign({}, e, { events: e.events.filter(keep) })), stories: o.stories.filter(keep), places: o.places.filter(keep) });
}

// ---------------------------------------------------------------- this year
export const TODAY_TOOL = {
  name: 'this_year', description: 'Calm, kid-safe news items from the text.',
  input_schema: { type: 'object', properties: { items: { type: 'array', maxItems: 6, items: { type: 'object', properties: {
    when: { type: 'string', description: 'Date as written in the text, e.g. "12 March".' },
    text: { type: 'string', description: 'One or two short sentences.' },
    kind: { type: 'string', enum: ['sport', 'science', 'culture', 'government', 'nature', 'economy', 'other'] } }, required: ['when', 'text', 'kind'] } } }, required: ['items'] },
};
export function todaySystem(lang) {
  return 'You pick news for children aged 8 to 14 in the Tutr World Atlas. Write in ' + LANG_NAME[lang] + '. Use ONLY items in the text. ' +
    'Pick up to 6 calm items: sport, science, space, culture, festivals, nature, new buildings, elections or new leaders (one neutral line, no opinions). ' +
    'SKIP anything about killing, attacks, war fighting, crime, accidents or disasters with deaths, terrorism, abuse, scandals, drugs. Simple words. Call this_year.';
}
export async function today(env, params, deps) {
  const q = params.get('q'), lang = okLang(params.get('lang'));
  if (!okQ(q)) return { error: 'Unknown country.' };
  const key = 'atlas:today:' + V + ':' + q + ':' + lang;
  const hit = await kvGet(env, key);
  if (hit) return hit;
  const f = await facts(env, q);
  if (!f || !f.title.en) return { error: 'Could not find this country right now.' };
  const y = new Date().getUTCFullYear();
  let text = '', year = y, title = '';
  for (const yy of [y, y - 1]) {
    const t = await plainText(env, yy + ' in ' + f.title.en);
    if (t && t.text.length > 400) { text += '\n\n### ' + t.title + '\n' + sections(t.text, 6000).filter(s => !/^(Incumbents|Deaths)$/i.test(s.head)).map(s => '## ' + s.head + '\n' + s.text).join('\n').slice(0, 9000); if (!title) { title = t.title; year = yy; } }
    if (text.length > 4000) break;
  }
  if (!text) return { q, lang, items: [], none: true };
  const resp = await deps.callClaude(env, { max_tokens: 2500, system: todaySystem(lang), tools: [TODAY_TOOL], tool_choice: { type: 'tool', name: 'this_year' },
    messages: [{ role: 'user', content: 'Country: ' + f.title.en + '\n' + text + '\n\nUse the this_year tool.' }] });
  const use = (resp.content || []).find(b => b.type === 'tool_use' && b.name === 'this_year');
  const items = ((use && use.input && use.input.items) || []).slice(0, 6).map(i => ({ when: clean(i.when, 40), text: clean(i.text, 300), kind: clean(i.kind, 20) }))
    .filter(i => i.text && !bad(i.text));   // a news item that trips the filter is dropped whole
  const out = { q, lang, year, items, source: { name: 'Wikipedia', title, license: 'CC BY-SA 4.0' }, made: new Date().toISOString().slice(0, 10) };
  await kvPut(env, key, out, TODAY_TTL);
  return out;
}

// ---------------------------------------------------------------- one item
// The Wikipedia summary (the child's language when there is a page, else Simple English, else English), rewritten by
// Claude for a 10-year-old in the chosen language, using only that text. Kept 30 days.
const ITEM_TTL = 30 * DAY;
export function itemSystem(lang) {
  return 'You rewrite encyclopedia text for children aged 8 to 14 in the Tutr World Atlas. Write in ' + LANG_NAME[lang] + '. ' +
    'Use ONLY facts in the text. 3 to 5 short sentences, simple words, explain any hard word. Calm: no details of killing, wounds or cruelty. ' +
    'Neutral on politics and religion. Reply with the rewritten text only, no title, no lists.';
}
export async function item(env, params, deps) {
  const t = clean(params.get('t'), 200), lang = okLang(params.get('lang'));
  if (!t) return { found: false };
  if ((await hiddenList(env)).includes(t) || bad(t)) return { found: false, reason: 'hidden' };
  const key = 'atlas:item:' + V + ':' + lang + ':' + t;
  const hit = await kvGet(env, key);
  if (hit) return hit;
  let src = null;
  if (lang !== 'en') {
    const j = await getJson(env, 'https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=langlinks&lllang=' + lang + '&titles=' + encodeURIComponent(t));
    const p = j && j.query && Object.values(j.query.pages || {})[0];
    const other = p && p.langlinks && p.langlinks[0] && p.langlinks[0]['*'];
    if (other) { const s2 = await wikiSummary(env, other, lang + '.wikipedia.org'); if (s2.found && !s2.disambiguation) src = s2; }
  }
  for (const host of ['simple.wikipedia.org', 'en.wikipedia.org']) {
    if (src) break;
    const s2 = await wikiSummary(env, t, host);
    if (s2.found && !s2.disambiguation) src = s2;
  }
  if (!src) return { found: false };
  let text = '';
  if (deps && deps.callClaude) {
    try {
      const r = await deps.callClaude(env, { max_tokens: 700, system: itemSystem(lang), messages: [{ role: 'user', content: 'Topic: ' + src.title + '\n\nTEXT:\n' + src.extract }] });
      text = scrubText((r.content || []).filter(b => b.type === 'text').map(b => b.text).join(' '), 1200);
    } catch (e) { console.error('atlas item rewrite', e && e.message); }
  }
  if (!text) { if (bad(src.extract)) return { found: false }; text = scrubText(src.extract, 1600); }
  if (!text) return { found: false };
  const out = { found: true, title: src.title, extract: text, lang, source: src.title, license: 'CC BY-SA 4.0', kid: Boolean(deps && deps.callClaude) };
  if (out.kid) await kvPut(env, key, out, ITEM_TTL);
  return out;
}

export async function report(env, body, deps) {
  const t = clean(body && body.t, 200), q = clean(body && body.q, 12);
  if (!t) return { ok: false };
  const list = await hiddenList(env);
  if (!list.includes(t) && env.KV) { list.push(t); await env.KV.put(HIDDEN_KEY, JSON.stringify(list.slice(-500))); }
  await deps.notifyParent(env, 'safety', 'Something was hidden in the World Atlas', 'Your son tapped 🚩 on "' + t + '"' + (q ? ' (country ' + q + ')' : '') + '. It is hidden now everywhere in the Atlas. Tell Claude if it should come back.', 'atlas-country-' + t);
  return { ok: true, hidden: true };
}
