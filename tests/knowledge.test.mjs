// The dictionary + big encyclopedia routes (/dict, /library/search, /library/article) against a real SQLite with FTS5,
// loaded from the same SQL and R2 bundles that scripts/ingest_knowledge.py makes (tests/fixtures/knowledge).
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../relay/worker.js';
import * as K from '../relay/knowledge.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const FX = new URL('./fixtures/knowledge/', import.meta.url);

// ---- a D1 look-alike over node:sqlite (prepare -> bind -> all / first)
function fakeD1(db) {
  return {
    prepare(sql) {
      const st = db.prepare(sql); let args = [];
      const s = { bind: (...a) => { args = a; return s; }, all: async () => ({ results: st.all(...args) }), first: async () => st.get(...args) ?? null };
      return s;
    },
  };
}
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('dictionary_seed.sql', FX), 'utf8'));
db.exec(readFileSync(new URL('encyclopedia_seed.sql', FX), 'utf8'));
let r2Reads = 0;
const ENC = {
  get: async (key, opts) => {
    let buf; try { buf = readFileSync(new URL('r2/' + key, FX)); } catch { return null; }
    r2Reads++;
    const { offset, length } = opts.range;
    const part = buf.subarray(offset, offset + length);
    return { text: async () => part.toString('utf8') };
  },
};

// ---- the query cleaner never lets FTS5 syntax through
ok(K.ftsQuery('black holes') === '"black"* "holes"*', 'words become prefix matches');
ok(K.ftsQuery('"); DROP TABLE x; --') === '"drop"* "table"* "x"*', 'quotes and SQL bits are stripped');
ok(K.ftsQuery('cats AND dogs OR NEAR(x)') === '"cats"* "dogs"* "x"*', 'FTS5 operators are dropped');
ok(K.ftsQuery('   ') === '' && K.ftsQuery('Café') === '"cafe"*', 'empty stays empty, accents are folded');

// ---- through the real relay router, with the family code
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', KB: fakeD1(db), ENC };
const get = async (path, e = env, code = 'fam') => {
  const r = await worker.fetch(new Request('https://relay' + path, { headers: { Origin: 'https://x.io', 'x-family-code': code } }), e);
  return { status: r.status, body: await r.json() };
};

let r = await get('/ping');
ok(r.body.library === true, '/ping tells the app the library is on');

r = await get('/dict?word=COLOR');
ok(r.status === 200 && r.body.entries.length === 1 && r.body.entries[0].ipa === '/ˈkʌl.ɚ/', 'dictionary lookup ignores case and gives the US pronunciation');
ok(r.body.entries[0].example === 'Blue is my favorite color.', 'the example sentence comes along');
r = await get('/dict?word=lorry');
ok(r.body.entries.length === 0, 'a British-only word has no US entry');
r = await get('/dict?word=jerk');
ok(r.body.entries.length === 1 && !/rude/i.test(r.body.entries[0].definition), 'vulgar senses are not in the kid dictionary');

r = await get('/library/search?q=black%20hol');
ok(r.status === 200 && r.body.results[0] && r.body.results[0].title === 'Black hole', 'search finds "Black hole" from a half-typed word');
ok(r.body.results[0].subject === 'science' && r.body.results[0].source === 'simple', 'results carry subject and the simple-English source');
r = await get('/library/search?q=triangles');
ok(r.body.results[0] && r.body.results[0].title === 'Pythagorean theorem' && r.body.results[0].subject === 'math', 'stemming: "triangles" finds the Pythagorean theorem (full Wikipedia, math)');
r = await get('/library/search?q=rights&subject=civics');
ok(r.body.results.length === 1 && /Bill of Rights/.test(r.body.results[0].title), 'subject filter works');
r = await get('/library/search?q=amendments&subject=math');
ok(r.body.results.length === 0, 'subject filter excludes other subjects');
r = await get('/library/search?q=%22)%3B%20DROP%20TABLE%20dictionary%3B--');
ok(r.status === 200 && Array.isArray(r.body.results), 'hostile search text is answered safely');
ok(db.prepare("SELECT COUNT(*) n FROM dictionary").get().n === 4, 'and the dictionary is still there');

const id = (await get('/library/search?q=photosynthesis')).body.results[0].id;
const before = r2Reads;
r = await get('/library/article?id=' + id);
ok(r.status === 200 && r.body.found && r.body.title === 'Photosynthesis' && r2Reads === before + 1, 'an article is one ranged read from its R2 bundle');
ok(/## How it works/.test(r.body.markdown) && !/References|Related pages/.test(r.body.markdown), 'article Markdown has headings and no reference lists');
ok(r.body.chunks.length >= 1 && r.body.chunks[0].chunk_text && /CC BY-SA/.test(r.body.license) && /wikipedia\.org/.test(r.body.url), 'chunks, license and source link come with it');
const pyth = (await get('/library/search?q=pythagorean')).body.results[0].id;
r = await get('/library/article?id=' + pyth);
ok(r.body.found && r.body.title === 'Pythagorean theorem' && r.body.source === 'en', 'an article from the second bundle decodes too');
r = await get('/library/article?id=99999');
ok(r.body.found === false, 'an unknown id is "not found", not an error');
r = await get('/library/article?id=abc');
ok(r.body.found === false, 'a junk id is "not found"');

// ---- before the data is loaded: the app gets "not available", never an error
const empty = new DatabaseSync(':memory:');
r = await get('/dict?word=cat', { ...env, KB: fakeD1(empty) });
ok(r.status === 200 && r.body.available === false, 'empty database: dictionary says not available');
r = await get('/library/search?q=cat', { ...env, KB: fakeD1(empty) });
ok(r.status === 200 && r.body.available === false, 'empty database: search says not available');
r = await get('/library/search?q=cat', { ...env, KB: undefined, ENC: undefined });
ok(r.status === 200 && r.body.available === false, 'no bindings: search says not available');
r = await get('/ping', { ...env, KB: undefined });
ok(r.body.library === false, '/ping reports the library off without its bindings');

// ---- still locked behind the family code, and unknown paths 404
r = await get('/dict?word=color', env, 'nope');
ok(r.status === 401, 'the library needs the family code like everything else');
r = await get('/library/whatever');
ok(r.status === 404, 'unknown library paths are 404');
