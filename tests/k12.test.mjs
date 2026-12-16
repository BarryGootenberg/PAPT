// Curated K-12 library, standards tree and live Wikipedia summaries, through the real relay router.
// Data: tests/fixtures/k12 (made by scripts/ingest_curated_k12.py from small fixtures) in a real SQLite with FTS5.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../relay/worker.js';
import * as K from '../relay/k12.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const FX = new URL('./fixtures/k12/', import.meta.url);

function fakeD1(db) {
  return { prepare(sql) { const st = db.prepare(sql); let a = []; const s = { bind: (...x) => { a = x; return s; }, all: async () => ({ results: st.all(...a) }), first: async () => st.get(...a) ?? null }; return s; } };
}
const db = new DatabaseSync(':memory:');
for (const f of ['k12_standards', 'k12_practice', 'k12_chunks']) db.exec(readFileSync(new URL(f + '_seed.sql', FX), 'utf8'));
let r2Reads = 0;
const KR2 = { get: async (key, o) => { r2Reads++; const b = readFileSync(new URL('r2/' + key, FX)).subarray(o.range.offset, o.range.offset + o.range.length); return { text: async () => b.toString('utf8') }; } };

// ---- fake Wikipedia (REST summary + title search) and Anthropic
const wikiCalls = []; const claude = []; let script = [];
const summary = (title, extract, extra = {}) => ({ type: 'standard', title, description: 'a thing', extract, timestamp: '2026-12-01T00:00:00Z', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/' + title.replace(/ /g, '_') } }, ...extra });
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) { claude.push(JSON.parse(init.body)); return new Response(JSON.stringify(script.shift()), { status: 200 }); }
  if (url.includes('wikipedia.org')) {
    wikiCalls.push({ url, ua: (init.headers || {})['user-agent'] });
    const page = decodeURIComponent((url.match(/page\/summary\/([^?]+)/) || [])[1] || '');
    if (page === 'Artemis_II') return new Response(JSON.stringify(summary('Artemis II', 'Artemis II is a crewed lunar flyby mission.')), { status: 200 });
    if (page === 'Mercury') return new Response(JSON.stringify(summary('Mercury', 'Mercury may refer to:', { type: 'disambiguation' })), { status: 200 });
    if (page === 'Pornography') return new Response(JSON.stringify(summary('Pornography', 'Pornography is ...')), { status: 200 });
    if (page === 'Photosynthesis') return new Response(JSON.stringify(summary('Photosynthesis', 'Photosynthesis is how plants make sugar from light.')), { status: 200 });
    if (url.includes('/search/title') && url.includes('photosynth')) return new Response(JSON.stringify({ pages: [{ key: 'Photosynthesis', title: 'Photosynthesis' }] }), { status: 200 });
    if (url.includes('/search/title')) return new Response(JSON.stringify({ pages: [] }), { status: 200 });
    if (url.includes('api.php')) return new Response(JSON.stringify({ query: { pages: [] } }), { status: 200 });
    return new Response('{}', { status: 404 });
  }
  throw new Error('unexpected ' + url);
};

const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', K12: fakeD1(db), KR2, STUDENT_GRADE: '7' };
const get = async (path, e = env) => { const r = await worker.fetch(new Request('https://relay' + path, { headers: { Origin: 'https://x.io', 'x-family-code': 'fam' } }), e); return { status: r.status, body: await r.json() }; };
const post = (path, body, e = env) => worker.fetch(new Request('https://relay' + path, { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: JSON.stringify(body) }), e);

let r = await get('/ping');
// The app cannot pick the grade: a grade=12 it sends is replaced by the child's own grade (3 here).
r = await get('/k12/search?q=numerators&grade=12', { ...env, STUDENT_GRADE: '3' });
ok(r.status === 200 && r.body.grade === 3 && r.body.results.length === 0, 'a grade sent by the app is ignored; the relay uses the saved grade');
r = await get('/ping');
ok(r.body.k12 === true, '/ping reports the K-12 library');

// ---- search: grade window, subject filter, textbook first, hostile text
r = await get('/k12/search?q=numerators', { ...env, STUDENT_GRADE: '7' });
ok(r.body.results[0] && /Add and Subtract Fractions/.test(r.body.results[0].title) && r.body.results[0].source === 'openstax', 'grade 7 search finds the OpenStax prealgebra section');
r = await get('/k12/search?q=numerators', { ...env, STUDENT_GRADE: '3' });
ok(r.body.results.length === 0, 'a grade 3 search does not get a 6-8 textbook section');
r = await get('/k12/search?q=liquid', { ...env, STUDENT_GRADE: '4' });
ok(r.body.results.length === 0, 'K-5: untagged chunks stay hidden until the age tagger has checked them (fail closed)');
db.exec("INSERT OR REPLACE INTO chunk_suitability(chunk_id, min_grade, blocked) SELECT id, 0, 0 FROM k12_chunks WHERE source = 'scienceqa'");
r = await get('/k12/search?q=liquid', { ...env, STUDENT_GRADE: '4' });
ok(r.body.results.some(x => x.source === 'scienceqa'), 'grade 4 gets the ScienceQA states-of-matter lesson');
r = await get('/k12/search?q=quadratic&subject=math', { ...env, STUDENT_GRADE: '10' });
ok(r.body.results.length && r.body.results.every(x => x.subject === 'math' && x.grade_max >= 9), 'subject + high-school filter');
r = await get('/k12/search?q=quadratic&subject=science', { ...env, STUDENT_GRADE: '10' });
ok(r.body.results.length === 0, 'subject filter excludes other subjects');
r = await get('/k12/search?q=%22)%3B%20DROP%20TABLE%20k12_chunks%3B--', { ...env, STUDENT_GRADE: '7' });
ok(r.status === 200 && Array.isArray(r.body.results) && db.prepare('SELECT COUNT(*) n FROM k12_chunks').get().n > 0, 'hostile search text is harmless');

const id = (await get('/k12/search?q=numerators', { ...env, STUDENT_GRADE: '7' })).body.results[0].id;
// Age tags: a 9-12-only chunk is hidden from a 7th grader, a blocked one from everyone, and /k12/chunk follows the same rule.
db.prepare('INSERT OR REPLACE INTO chunk_suitability(chunk_id, min_grade, blocked) VALUES (?, 9, 0)').run(id);
ok((await get('/k12/search?q=numerators', { ...env, STUDENT_GRADE: '7' })).body.results.every(x => x.id !== id), 'a chunk tagged 9-12 is hidden from a 7th grader');
ok((await get('/k12/chunk?id=' + id, { ...env, STUDENT_GRADE: '7' })).body.found === false, '...and cannot be opened by id either');
db.prepare('INSERT OR REPLACE INTO chunk_suitability(chunk_id, min_grade, blocked) VALUES (?, 99, 1)').run(id);
ok((await get('/k12/chunk?id=' + id, { ...env, STUDENT_GRADE: '12' })).body.found === false, 'a blocked chunk is hidden from every grade');
db.prepare('DELETE FROM chunk_suitability WHERE chunk_id = ?').run(id);
const before = r2Reads;
r = await get('/k12/chunk?id=' + id);
ok(r.body.found && /numerators/.test(r.body.text) && r2Reads === before + 1 && /CC BY-NC-SA/.test(r.body.license), 'a chunk is one ranged R2 read and carries its license');

// ---- practice items
r = await get('/k12/practice?subject=science&n=5', { ...env, STUDENT_GRADE: '4' });
ok(r.body.items.length >= 1 && r.body.items.every(i => i.source === 'scienceqa' && i.grade_min <= 4 && Array.isArray(i.choices)), 'grade 4 science practice comes from ScienceQA with choices');
r = await get('/k12/practice?subject=math&n=5', { ...env, STUDENT_GRADE: '7' });
ok(r.body.items.length === 1 && r.body.items[0].source === 'gsm8k' && r.body.items[0].answer === '32.1', 'grade 7 math practice gets the multi-step GSM8K problem');
r = await get('/k12/practice?subject=math&topic=percent', { ...env, STUDENT_GRADE: '7' });
ok(r.body.items.length === 1, 'topic filter');

// ---- standards
r = await get('/k12/standards?code=MA.7.AR.2.2');
ok(r.body.standard && r.body.standard.grade_min === 7 && /two-step/.test(r.body.standard.description), 'look up a benchmark by code');
r = await get('/k12/standards', { ...env, STUDENT_GRADE: '7' });
ok(r.body.jurisdiction === 'Florida' && r.body.standards.map(s => s.code).includes('MA.7.AR.2.2') && !r.body.standards.some(s => s.code === 'MA.7.AR'), 'grade 7 Florida skills, without strand groupings');

// ---- live Wikipedia summary
r = await get('/wiki/summary?topic=Artemis%20II');
ok(r.body.found && r.body.title === 'Artemis II' && r.body.updated === '2026-12-01' && /CC BY-SA/.test(r.body.license), 'REST summary for a current topic, with its update date');
ok(wikiCalls[0].url.startsWith('https://en.wikipedia.org/api/rest_v1/page/summary/Artemis_II') && /PAPT-family-tutor\/1\.1 \(https:\/\/x\.io/.test(wikiCalls[0].ua), 'uses rest_v1/page/summary with a User-Agent that has contact details');
r = await get('/wiki/summary?topic=photosynth');
ok(r.body.found && r.body.title === 'Photosynthesis', 'not an exact title: Wikipedia title search, then the summary');
r = await get('/wiki/summary?topic=Mercury');
ok(r.body.found && r.body.disambiguation === true, 'disambiguation pages are flagged');
r = await get('/wiki/summary?topic=Pornography');
ok(!r.body.found && r.body.reason === 'not for the tutor', 'adult topics are blocked');
r = await get('/wiki/summary?topic=zzqqxx');
ok(!r.body.found, 'nothing found is a clean "not found"');

// ---- the tutor's look_up tool: library shelf first, live summary on the encyclopedia shelf
const use = (shelf, query) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'look_up', input: { shelf, query } }] });
const done = text => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });
script = [use('library', 'adding fractions numerators'), done('Same-size pieces: add the tops.')];
let res = await (await post('/chat', { messages: [{ role: 'user', content: 'how do I add 1/4 + 2/4' }], state: { profile: {} } })).json();
const toolText = claude[1].messages.at(-1).content[0].content;
ok(/Tutr library/.test(toolText) && /numerators/.test(toolText) && res.sources[0].name === 'OpenStax', 'look_up library returns the textbook passage and credits OpenStax');
ok(claude[0].tools.find(t => t.name === 'look_up').input_schema.properties.shelf.enum[0] === 'library', 'library is the first shelf offered');
ok(/try this FIRST for anything from school/.test(claude[0].system[0].text), 'tutor is told to use the library first');
script = [use('encyclopedia', 'Artemis II'), done('It is a Moon flyby.')];
res = await (await post('/chat', { messages: [{ role: 'user', content: 'what is Artemis II' }], state: { profile: {} } })).json();
ok(/Artemis II is a crewed lunar flyby/.test(claude[3].messages.at(-1).content[0].content) && /updated 2026-12-01/.test(claude[3].messages.at(-1).content[0].content), 'encyclopedia shelf uses the live REST summary');
script = [use('library', 'fractions'), done('ok')];
await (await post('/chat', { messages: [{ role: 'user', content: 'x' }], state: { profile: {} } }, { ...env, K12: undefined })).json();
ok(/not loaded yet/.test(claude[5].messages.at(-1).content[0].content), 'library shelf without data tells the tutor to use another shelf');

// ---- FSRS across grades: the wrap-up uses the standards tree when it is loaded
const sdb = new DatabaseSync(':memory:');
sdb.exec(readFileSync(new URL('k12_standards_seed.sql', FX), 'utf8'));
const ins = sdb.prepare("INSERT INTO k12_standards(id,code,framework,jurisdiction,subject,grade_min,grade_max,description,is_target) VALUES (?,?,?,?,?,?,?,?,1)");
for (let i = 1; i <= 24; i++) ins.run('g7-' + i, 'SC.7.X.' + i, 'Science', 'Florida', 'science', 7, 7, 'Science skill number ' + i + '. More detail here.');
ins.run('g5-1', 'MA.5.FR.2.1', 'Florida B.E.S.T. Standards: Mathematics', 'Florida', 'math', 5, 5, 'Add and subtract fractions with unlike denominators, including mixed numbers.');
const files = { 'state.json': JSON.stringify({ profile: {}, xp: 0, sessions: 0, mistakes: [], strategies: [] }) };
const envS = { ...env, K12: fakeD1(sdb), GITHUB_TOKEN: 't', DATA_REPO: 'fam/data' };
const prevFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const m = String(url).match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) {
    const path = decodeURIComponent(m[1]);
    if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: Buffer.from(files[path]).toString('base64'), sha: 's' }), { status: 200 });
    files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8'); return new Response('{}', { status: 200 });
  }
  return prevFetch(url, init);
};
const save = skills => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'w', name: 'save_session', input: { class_name: 'Math', mode: 'Learn it', topic: 'fractions', questions: 3, first_try: 1, after_hint: 1, missed: 1, xp: 10, summary: 'ok', flagged: '', strategies: [], mistakes: [], clicked: [], skills } }] });
script = [save([
  { code: 'MA.7.AR.2.2', class_name: 'Math', rating: 'good' },              // built-in grade 7 code
  { code: 'MA.5.FR.2.1', class_name: 'Math', rating: 'hard' },              // earlier-grade gap: real benchmark from the tree
  { code: 'MA.9.FAKE.1', class_name: 'Math', rating: 'good' },              // not a real benchmark: ignored
])];
const n0 = claude.length;
res = await (await post('/wrapup', { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hey' }], minutes: 10 }, envS)).json();
const wr = claude[n0];
const st = JSON.parse(files['state.json']);
ok(/SC\.7\.X\.1\|Science skill number 1/.test(wr.messages.at(-1).content[0].text), 'wrap-up SKILL LIST comes from the standards tree for grade 7');
ok(!wr.tools[0].input_schema.properties.skills.items.properties.code.enum, 'with the tree, codes are checked afterwards instead of a fixed list');
ok(st.skills['MA.5.FR.2.1'] && /Add and subtract fractions with unlike denominators/.test(st.skills['MA.5.FR.2.1'].name) && st.skills['MA.5.FR.2.1'].due, 'a grade 5 gap is tracked by FSRS under its real code');
ok(st.skills['MA.7.AR.2.2'] && !st.skills['MA.9.FAKE.1'] && res.record.skillsSaved === 2, 'made-up codes are still ignored');

// ---- Learn It is grounded in the library: the best passages go in as notes, credited; other modes are unchanged
{
  const n0 = claude.length;
  script = [done('Add the tops, keep the bottom.')];
  let r = await (await post('/chat', { mode: 'learn', messages: [{ role: 'user', content: 'how do I add fractions with numerators' }], state: { profile: {} } })).json();
  const sys = JSON.stringify(claude[n0].system);
  ok(/LIBRARY NOTES/.test(sys) && /numerators/.test(sys) && r.sources.some(x => x.name === 'OpenStax'), 'Learn It: library passages at his level go in as notes, credited to OpenStax');
  script = [done('ok')];
  await (await post('/chat', { mode: 'stuck', messages: [{ role: 'user', content: 'how do I add fractions with numerators' }], state: { profile: {} } })).json();
  ok(!/LIBRARY NOTES/.test(JSON.stringify(claude[n0 + 1].system)), 'other modes do not get notes');
  script = [done('ok')];
  await (await post('/chat', { mode: 'learn', messages: [{ role: 'user', content: 'ok' }], state: { profile: {} } })).json();
  ok(!/LIBRARY NOTES/.test(JSON.stringify(claude[n0 + 2].system)), 'a one-word reply does not trigger a library search');
}
