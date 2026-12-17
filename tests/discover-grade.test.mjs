// Encyclopedia Discover list + /wiki/more, the parent-only grade level, and the "coming soon" buttons.
import { readFileSync } from 'node:fs';
import worker from '../relay/worker.js';
import { splitSections } from '../relay/k12.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const root = new URL('../', import.meta.url);

// ---- the discovery list
await import('../discover.js');
const D = globalThis.PAPT_DISCOVER;
const all = D.flatMap(c => c.topics);
ok(all.length >= 400, 'at least 400 discovery topics (' + all.length + ')');
ok(new Set(all).size === all.length, 'no topic is listed twice');
ok(D.every(c => c.key && c.name && c.icon && /^#[0-9a-f]{6}$/i.test(c.c) && c.topics.length >= 15), 'every category has a name, icon, color and 15+ topics');

// ---- article sections
const secs = splitSections('Octopuses are smart.\nThey have eight arms.\n== Body ==\nThree hearts.\n== References ==\nA book.\n== Other websites ==\nlink', 7000);
ok(secs.length === 2 && secs[0].heading === '' && secs[1].heading === 'Body', 'sections keep the lead and real sections');
ok(!JSON.stringify(secs).includes('A book'), 'reference sections are dropped');
ok(splitSections('x'.repeat(50) + '\n' + 'y'.repeat(9000), 100).flatMap(s => s.paras).join('').length < 9100, 'long articles are capped');

// ---- fake Wikipedia, Anthropic and KV
const kv = new Map();
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
const claude = [];
const summary = (title, extract) => ({ type: 'standard', title, description: 'eight-armed sea animal', extract, timestamp: '2026-12-01T00:00:00Z', thumbnail: { source: 'https://upload.wikimedia.org/x/octopus.jpg' }, content_urls: { desktop: { page: 'https://simple.wikipedia.org/wiki/' + title } } });
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) { claude.push(JSON.parse(init.body)); return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi!' }] }), { status: 200 }); }
  if (url.includes('simple.wikipedia.org/api/rest_v1/page/summary/Octopus')) return new Response(JSON.stringify(summary('Octopus', 'An octopus is a sea animal.')), { status: 200 });
  if (url.includes('simple.wikipedia.org/w/api.php') && url.includes('Octopus')) return new Response(JSON.stringify({ query: { pages: [{ title: 'Octopus', extract: 'An octopus is a sea animal.\n== Hearts ==\nIt has three hearts.\n== References ==\nRef.' }] } }), { status: 200 });
  if (url.includes('simple.wikipedia.org')) return new Response(JSON.stringify(url.includes('search/title') ? { pages: [] } : {}), { status: url.includes('search/title') ? 200 : 404 });
  if (url.includes('en.wikipedia.org/api/rest_v1/page/summary/Maglev')) return new Response(JSON.stringify(summary('Maglev', 'Maglev trains float on magnets.')), { status: 200 });
  if (url.includes('en.wikipedia.org/w/api.php')) return new Response(JSON.stringify({ query: { pages: [{ title: 'Maglev', extract: 'Maglev trains float on magnets.\n== Speed ==\nVery fast.' }] } }), { status: 200 });
  if (url.includes('en.wikipedia.org')) return new Response(JSON.stringify({ pages: [] }), { status: 200 });
  throw new Error('unexpected ' + url);
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', PARENT_SECRET: 'dad', KV };
const call = async (path, method = 'GET', body, secret) => {
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: Object.assign({ Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, secret ? { 'x-parent-secret': secret } : {}), body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, body: await r.json() };
};

let r = await call('/wiki/more?topic=Octopus');
ok(r.body.found && r.body.simple && r.body.sections.some(s => s.heading === 'Hearts'), '/wiki/more reads Simple Wikipedia with its sections');
ok(r.body.image === 'https://upload.wikimedia.org/x/octopus.jpg', 'a Wikimedia picture comes along');
ok(!JSON.stringify(r.body.sections).includes('Ref.'), 'references are not shown');
r = await call('/wiki/more?topic=Maglev');
ok(r.body.found && !r.body.simple && r.body.title === 'Maglev', 'falls back to English Wikipedia when Simple has no page');

// ---- grade level: parent only
r = await call('/parent/grade', 'POST', { grade: 5 });
ok(r.status === 401 && !kv.has('setting:grade'), 'the family code alone cannot change the grade');
r = await call('/parent/grade', 'POST', { grade: 13 }, 'dad');
ok(r.status === 400, 'only Kindergarten to 12 is allowed');
r = await call('/parent/grade', 'POST', { grade: 5 }, 'dad');
ok(r.status === 200 && r.body.name === '5th grade' && kv.get('setting:grade') === '5', 'the parent saves the grade');
r = await call('/parent/grade', 'GET', null, 'dad');
ok(r.body.grade === 5, 'the parent screen reads it back');
r = await call('/ping');
ok(r.body.grade === 5, 'the relay uses the saved grade');
await call('/chat', 'POST', { messages: [{ role: 'user', content: 'hi' }] });
const sys = JSON.stringify(claude.at(-1).system);
ok(sys.includes('GRADE LEVEL (set by the parent): 5th grade') && sys.includes('teach at this grade instead'), 'the tutor is told the grade');

// ---- pages
const ency = readFileSync(new URL('encyclopedia.html', root), 'utf8');
const home = readFileSync(new URL('index.html', root), 'utf8');
const sw = readFileSync(new URL('sw.js', root), 'utf8');
ok(!ency.includes('id="dictBtn"') && ency.includes('Coming soon!') && ency.includes("'/dict?word=water'"), 'the Dictionary (its own place, opened from Study Tools and the Go to menu) says Coming soon until words are loaded; no duplicate button on the Encyclopedia');
ok(ency.includes('<script src="discover.js"></script>') && ency.includes("'/wiki/more?topic='"), 'Encyclopedia shows daily discoveries');
ok(!home.includes('data-soon="ai"') && !home.includes('id="soonDialog"'), 'the "Learn how to build with AI" buttons are gone (moved to the Hideout as Work Smart with AI)');
ok(home.includes('id="r-kids" hidden') && home.includes("parentApi('/parent/profiles'") && home.includes('id="r-gradeBox"'), 'grade setting lives in the Children panel behind the parent password');
ok(home.includes('<script src="profile.js"></script>') && home.includes('id="whoDialog"') && home.includes("'x-parent-secret': $('whoPass').value"), "Who's learning picker asks for the parent password");
ok(sw.includes("'discover.js'"), 'discover.js is in the offline copy');
