// World Atlas "tap any country": Wikidata facts, the Wikipedia history tour written by Claude, kid filter,
// title checking, hidden items, "This year in…", one-item summaries, caching, and the map's country shapes.
import { readFileSync } from 'node:fs';
import * as AC from '../relay/atlas-country.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');

function kv() { const m = new Map(); return { m, async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, async put(k, v) { m.set(k, v); } }; }
const B = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: String(v) }]));
const HIST = 'Egypt has a long history.\n\n== Ancient Egypt ==\nThe Old Kingdom built the Great Pyramid of Giza. Pharaohs ruled the Nile.\n\n== Modern Egypt ==\nThe Egyptian revolution of 1952 ended the monarchy. The Suez Crisis followed in 1956.\n\n== See also ==\nList of things\n\n== References ==\nBooks';
let calls = [];
function fakeFetch(url) {
  url = String(url); calls.push(url);
  const json = o => Promise.resolve(new Response(JSON.stringify(o), { status: 200 }));
  if (url.startsWith('https://query.wikidata.org/')) return json({ results: { bindings: [
    B({ kind: 'self', w_en: 'https://en.wikipedia.org/wiki/Egypt', w_es: 'https://es.wikipedia.org/wiki/Egipto', w_he: 'https://he.wikipedia.org/wiki/%D7%9E%D7%A6%D7%A8%D7%99%D7%9D', pop: '114535772' }),
    B({ kind: 'history', w_en: 'https://en.wikipedia.org/wiki/List_of_years_in_Egypt' }),
    B({ kind: 'history', w_en: 'https://en.wikipedia.org/wiki/History_of_Egypt', w_es: 'https://es.wikipedia.org/wiki/Historia_de_Egipto' }),
    B({ kind: 'capital', x: 'Q85', x_en: 'Cairo', x_es: 'El Cairo', x_he: 'קהיר' }),
    B({ kind: 'language', x: 'Q13955', x_en: 'Arabic', x_es: 'árabe', x_he: 'ערבית' }),
    B({ kind: 'spoken', x: 'Q1860', x_en: 'English', links: '400' }),
    B({ kind: 'money', x: 'Q4', x_en: 'Egyptian pound' }),
    B({ kind: 'continent', x: 'Q15', x_en: 'Africa', x_es: 'África', x_he: 'אפריקה' }),
  ] } });
  if (/prop=extracts/.test(url)) {
    const t = decodeURIComponent(url.split('titles=')[1]);
    if (t === 'History of Egypt') return json({ query: { pages: { 1: { title: t, extract: HIST } } } });
    if (t === 'Egypt') return json({ query: { pages: { 2: { title: 'Egypt', extract: 'Egypt is a country.\n\n== Culture ==\nEgyptian literature is old.' } } } });
    if (/^20\d\d in Egypt$/.test(t)) return json({ query: { pages: { 3: { title: t, extract: '== Events ==\n12 March – A new museum opened in Giza. 4 May – A bombing hurt people. 9 June – The national team won a football cup. ' + 'x'.repeat(400) } } } });
    return json({ query: { pages: { '-1': { title: t, missing: '' } } } });
  }
  if (/prop=info/.test(url)) {
    const ts = decodeURIComponent(url.split('titles=')[1]).split('|');
    const real = new Set(['Great Pyramid of Giza', 'Egyptian revolution of 1952', 'Suez Crisis', 'Book of the Dead', 'Valley of the Kings', 'Massacre at Somewhere']);
    return json({ query: { normalized: ts.filter(t => t === 'suez crisis').map(t => ({ from: t, to: 'Suez crisis' })), redirects: [{ from: 'Suez crisis', to: 'Suez Crisis' }],
      pages: Object.fromEntries(ts.map((t, i) => { const c = t === 'suez crisis' ? 'Suez Crisis' : t; return [i + 1, real.has(c) ? { title: c } : { title: c, missing: '' }]; })) } });
  }
  if (/prop=langlinks/.test(url)) return json({ query: { pages: { 1: { title: 'Suez Crisis', langlinks: [{ lang: 'es', '*': 'Crisis de Suez' }] } } } });
  if (/rest_v1\/page\/summary/.test(url)) {
    const host = url.split('/')[2];
    return json({ title: host.startsWith('es.') ? 'Crisis de Suez' : 'Suez Crisis', extract: host.startsWith('es.') ? 'La crisis de Suez fue en 1956.' : 'The Suez Crisis happened in 1956.', type: 'standard', content_urls: { desktop: { page: 'https://' + host + '/wiki/X' } } });
  }
  return Promise.resolve(new Response('{}', { status: 404 }));
}
globalThis.fetch = fakeFetch;
let claudeAsks = [];
const tour = { overview: 'Egypt sits on the Nile. Its history is very old.', eras: [
  { name: 'Ancient Egypt', years: '3100 BC – 332 BC', text: 'Pharaohs ruled. They built pyramids. A massacre happened once.', events: [
    { title: 'Great Pyramid of Giza', label: 'Great Pyramid', year: '2560 BC', kind: 'building' },
    { title: 'Made Up Battle', label: 'Fake', kind: 'war' },
    { title: 'Massacre at Somewhere', label: 'Massacre', kind: 'war' }] },
  { name: 'Modern Egypt', years: 'since 1952', text: 'A revolution ended the king.', events: [
    { title: 'Egyptian revolution of 1952', label: '1952 revolution', year: '1952', kind: 'revolution' },
    { title: 'suez crisis', label: 'Suez Crisis', year: '1956', kind: 'nonsense' }] }],
  gifts: ['Paper from papyrus.', 'Calendars.'], stories: [{ title: 'Book of the Dead', label: 'Book of the Dead', text: 'Old spells.' }],
  places: [{ title: 'Valley of the Kings', label: 'Valley of the Kings', text: 'Royal tombs.' }] };
const deps = { callClaude: async (env, payload) => {
  claudeAsks.push(payload);
  if (payload.tools[0].name === 'country_tour') return { content: [{ type: 'tool_use', name: 'country_tour', input: JSON.parse(JSON.stringify(tour)) }] };
  return { content: [{ type: 'tool_use', name: 'this_year', input: { items: [{ when: '12 March', text: 'A new museum opened in Giza.', kind: 'culture' }, { when: '4 May', text: 'A bombing hurt people.', kind: 'other' }] } }] };
} };
const P = o => new URLSearchParams(o);

// ---- facts
const f = AC.readFacts((await (await fakeFetch('https://query.wikidata.org/x')).json()).results.bindings);
ok(f.title.en === 'Egypt' && f.title.he === 'מצרים', 'country titles come from Wikidata sitelinks (Hebrew decoded)');
ok(f.history.en === 'History of Egypt' && f.history.es === 'Historia de Egipto', 'the real "History of …" article wins over a list of years');
ok(f.capital[0].es === 'El Cairo' && f.languages.map(x => x.en).join() === 'Arabic' && f.population === 114535772, 'capital, official language and population');
const us = AC.readFacts([B({ kind: 'self', w_en: 'https://en.wikipedia.org/wiki/X' }), B({ kind: 'spoken', x_en: 'Spanish', links: '300' }), B({ kind: 'spoken', x_en: 'English', links: '400' })]);
ok(us.languages.map(x => x.en).join() === 'English,Spanish', 'no country-wide official language: the most known spoken languages show instead');
ok(/VALUES \?c \{ wd:Q79 \}/.test(AC.factsQuery('Q79')) && !/BIND\(wd:/.test(AC.factsQuery('Q79')), 'the facts query pins the country with VALUES (a BIND made Wikidata search every country)');
ok(!/\}\s*OPTIONAL\{\?x rdfs:label[^}]*\}\s*\}\s*LIMIT/.test(AC.factsQuery('Q79')), 'label lookups sit inside each branch, not after the UNION');

// ---- sections
const secs = AC.sections(HIST);
ok(secs.map(s => s.head).join('|') === 'Introduction|Ancient Egypt|Modern Egypt', 'reference sections (See also, References) are dropped');
ok(AC.historyPart('Intro\n== Geography ==\nhills\n== History ==\nOld times.\n=== Middle ===\nKings.\n== Economy ==\nmoney') .includes('Kings.'), 'a country with no history article: the History section and its sub-sections are used');

// ---- the tour
const env = { KV: kv() };
calls = []; claudeAsks = [];
const t1 = await AC.country(env, P({ q: 'Q79', lang: 'en' }), deps);
ok(!t1.error && t1.name === 'Egypt', 'a country tour is made');
ok(claudeAsks.length === 1 && /ONLY facts found in the article/.test(claudeAsks[0].system) && /Never describe killing/.test(claudeAsks[0].system), 'Claude is told to use only the article and keep wars calm');
ok(/HISTORY ARTICLE \(History of Egypt\)/.test(claudeAsks[0].messages[0].content) && !/== References ==|Books/.test(claudeAsks[0].messages[0].content), 'Claude gets the history article without the reference lists');
const evTitles = t1.eras.flatMap(e => e.events.map(x => x.title));
ok(evTitles.includes('Great Pyramid of Giza') && evTitles.includes('Egyptian revolution of 1952'), 'real events are kept');
ok(!evTitles.includes('Made Up Battle'), 'an event that is not a real Wikipedia article is dropped');
ok(!evTitles.includes('Massacre at Somewhere'), 'an event whose title trips the kid filter is dropped');
ok(evTitles.includes('Suez Crisis'), 'titles are matched through Wikipedia normalizing and redirects');
ok(t1.eras[1].events.find(x => x.title === 'Suez Crisis').kind === 'other', 'an unknown kind becomes "other"');
ok(t1.eras[0].text === 'Pharaohs ruled. They built pyramids.', 'only the sentence that trips the filter is dropped, not the whole era');
ok(t1.facts.capital[0] === 'Cairo' && t1.facts.continent[0] === 'Africa', 'facts are in the chosen language');
ok(t1.stories[0].title === 'Book of the Dead' && t1.places[0].title === 'Valley of the Kings' && t1.gifts.length === 2, 'stories, places and gifts come through');
ok(/^https:\/\/en\.wikipedia\.org\/wiki\/History_of_Egypt$/.test(t1.source.url) && t1.source.license === 'CC BY-SA 4.0', 'the source and license are named');
claudeAsks = []; calls = [];
const t2 = await AC.country(env, P({ q: 'Q79', lang: 'en' }), deps);
ok(claudeAsks.length === 0 && calls.length === 0 && t2.name === 'Egypt', 'the second visit comes from the 30-day cache (no Wikipedia, no Claude)');
const tEs = await AC.country(env, P({ q: 'Q79', lang: 'es' }), deps);
ok(tEs.name === 'Egipto' && tEs.facts.capital[0] === 'El Cairo' && /Spanish/.test(claudeAsks[0].system), 'Spanish: Spanish name, facts and a Spanish tour');
await AC.country(env, P({ q: 'Q79', lang: 'he' }), deps);
ok(/Hebrew/.test(claudeAsks[1].system), 'Hebrew tour asked in modern Israeli Hebrew');
ok((await AC.country(env, P({ q: 'DROP TABLE', lang: 'en' }), deps)).error, 'a bad country id is refused');
ok((await AC.country(env, P({ q: 'Q79', lang: 'fr' }), deps)).name === 'Egypt', 'an unknown language falls back to English');

// ---- 🚩 hiding
const notes = [];
const rep = await AC.report(env, { t: 'Suez Crisis', q: 'Q79' }, { notifyParent: async (e, k, title, body) => notes.push(body) });
ok(rep.hidden && /Suez Crisis/.test(notes[0]), '🚩 hides an item and tells the parent');
const t3 = await AC.country(env, P({ q: 'Q79', lang: 'en' }), deps);
ok(!t3.eras.flatMap(e => e.events.map(x => x.title)).includes('Suez Crisis'), 'a hidden item disappears from the cached tour too');
ok((await AC.item(env, P({ t: 'Suez Crisis', lang: 'en' }))).found === false, 'a hidden item will not open');

// ---- one item
const env2 = { KV: kv() };
const es = await AC.item(env2, P({ t: 'Suez Crisis', lang: 'es' }));
ok(es.found && es.lang === 'es' && /crisis de Suez/i.test(es.extract), 'Spanish summary from Spanish Wikipedia through the language link');
const en = await AC.item(env2, P({ t: 'Suez Crisis', lang: 'en' }));
ok(en.found && en.lang === 'en', 'English summary');
ok((await AC.item(env2, P({ t: 'Massacre at Somewhere', lang: 'en' }))).found === false, 'an item with a blocked title will not open');

// ---- this year
claudeAsks = [];
const td = await AC.today(env2, P({ q: 'Q79', lang: 'en' }), deps);
ok(td.items.length === 1 && /museum/.test(td.items[0].text), '"This year": calm items kept, anything that trips the filter dropped');
ok(/SKIP anything about killing/.test(claudeAsks[0].system) && /20\d\d in Egypt/.test(claudeAsks[0].messages[0].content), '"This year" uses Wikipedia\'s "<year> in Egypt" and skips violence');

// ---- filter
ok(AC.TEXT_BLOCK.test('a massacre') && !AC.TEXT_BLOCK.test('Sexenio Democrático') && !AC.TEXT_BLOCK.test('Essex') && !AC.TEXT_BLOCK.test('the heroine'), 'the kid filter matches whole words only');

// ---- worker routes + map shapes
const w = read('relay/worker.js');
ok(/'\/atlas\/country'/.test(w) && /'\/atlas\/today'/.test(w) && /'\/atlas\/item'/.test(w) && /'\/atlas\/country\/report'/.test(w), 'the relay has the four country routes');
const geo = JSON.parse(read('atlas/countries.geojson'));
const names = geo.features.map(x => x.properties.en);
ok(geo.features.length >= 230 && geo.features.every(x => /^Q\d+$/.test(x.properties.q) && x.properties.es && x.properties.he), 'every country shape has a Wikidata id and English, Spanish and Hebrew names');
ok(['Egypt', 'Spain', 'Iceland', 'Israel', 'United States'].every(n => names.includes(n)), 'Egypt, Spain, Iceland, Israel and the United States can be tapped');
ok(!names.includes('Palestine') && !names.includes('Siachen Glacier'), 'household decision kept: no Palestine shape (and no Siachen Glacier), same as the country names');
const flat = read('atlas/countries.js');
ok(/^\/\/ Generated by scripts\/build-atlas-countries\.mjs/.test(flat) && /window\.PAPT_COUNTRIES = \[/.test(flat), 'the flat map gets the same countries as SVG paths');

// Replies that send a list as JSON text, or no tool call at all
{
  const envS = { KV: kv() };
  const strDeps = { callClaude: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'country_tour', input: Object.assign(JSON.parse(JSON.stringify(tour)), { eras: JSON.stringify(tour.eras), stories: JSON.stringify(tour.stories) }) }] }) };
  const s = await AC.country(envS, P({ q: 'Q79', lang: 'en' }), strDeps);
  ok(!s.error && s.eras.length === 2 && s.stories.length === 1, 'lists sent as JSON text are read too');
  let tries = 0;
  const noTool = { callClaude: async () => { tries++; return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Here is a tour.' }] }; } };
  const n = await AC.country({ KV: kv() }, P({ q: 'Q79', lang: 'en' }), noTool);
  ok(n.error && tries === 2 && /no tool call/.test(n.why), 'no tool call: one more try, then a friendly error with the reason for the logs');
}

// v2: every section reaches Claude (shortened, never dropped), and item summaries are rewritten for kids in the chosen language
{
  const long = 'Intro.\n\n' + Array.from({ length: 20 }, (_, i) => '== Period ' + i + ' ==\n' + 'Text. '.repeat(600)).join('\n\n') + '\n\n== Modern State ==\nIndependence came in 1948.';
  const secs = AC.sections(long, 4000);
  ok(secs.at(-1).head === 'Modern State', 'a long history keeps its last section');
  const asks = [];
  const oldFetch = globalThis.fetch;
  globalThis.fetch = (url) => /prop=extracts/.test(String(url)) && /History%20of%20Egypt|History of Egypt/.test(decodeURIComponent(String(url))) ? Promise.resolve(new Response(JSON.stringify({ query: { pages: { 1: { title: 'History of Egypt', extract: long } } } }), { status: 200 })) : oldFetch(url);
  await AC.country({ KV: kv() }, P({ q: 'Q79', lang: 'en' }), { callClaude: async (e, p) => { asks.push(p); return { stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'country_tour', input: tour }] }; } });
  globalThis.fetch = oldFetch;
  ok(/Independence came in 1948/.test(asks[0].messages[0].content) && asks[0].messages[0].content.length < 40000, 'the most recent period always reaches Claude (sections are shortened instead of dropped)');
  ok(/up to the present day/.test(asks[0].system), 'Claude is told the tour must reach the present day');
  const envI = { KV: kv() }; const rw = [];
  const kidDeps = { callClaude: async (e, p) => { rw.push(p); return { content: [{ type: 'text', text: 'La crisis de Suez fue en 1956. Hubo una masacre. Egipto tomó el canal.' }] }; } };
  const k1 = await AC.item(envI, P({ t: 'Suez Crisis', lang: 'es' }), kidDeps);
  ok(k1.found && k1.kid && k1.lang === 'es' && /Spanish/.test(rw[0].system) && /ONLY facts/.test(rw[0].system), 'item summaries are rewritten for kids in the chosen language');
  ok(!/masacre/.test(k1.extract) && /canal/.test(k1.extract), 'a sentence that trips the kid filter is dropped from the rewrite');
  await AC.item(envI, P({ t: 'Suez Crisis', lang: 'es' }), kidDeps);
  ok(rw.length === 1, 'a rewritten summary is kept (no second Claude call)');
}
ok(AC.bad('Hubo una masacre.') && AC.bad('היה טבח בעיר.') && !AC.bad('La crisis de Suez fue en 1956.') && !AC.bad('מצרים היא מדינה באפריקה.') && !AC.bad('מיניאטורה'), 'the kid filter also knows Spanish and Hebrew words (whole words, no false hits)');
