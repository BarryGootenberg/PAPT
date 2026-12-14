// Parent inbox archive: opened messages move to archive/YYYY-MM.json, nothing is ever deleted, the student can't read it.
import worker from '../relay/worker.js';
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
const old = (n, title) => ({ at: '2026-11-0' + n + 'T10:00:00.000Z', kind: 'milestone', title, body: 'older message, saved before messages had ids' });
const files = {
  'state.json': JSON.stringify({ profile: { nickname: 'Student' }, xp: 0, arenaXp: 0, sessions: 0, mistakes: [], strategies: [] }),
  'inbox.json': JSON.stringify({ items: [old(1, 'Old one'), old(2, 'Old two')], readUpTo: '' }),
};
globalThis.fetch = async (url, init = {}) => {
  const m = String(url).match(/repos\/fam\/data\/contents\/(.*)$/);
  if (!m) throw new Error('unexpected ' + url);
  const path = decodeURIComponent(m[1]);
  if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 });
  files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8');
  return new Response('{}', { status: 200 });
};
const kv = new Map();
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data', PARENT_SECRET: 'dad', KV: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
const call = async (path, method = 'GET', body, secret = 'dad') => {
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: Object.assign({ Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, secret ? { 'x-parent-secret': secret } : {}), body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, data: await r.json().catch(() => null) };
};
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const all = () => {   // every message anywhere: inbox plus every archive month
  const a = JSON.parse(files['inbox.json']).items.map(i => i.title);
  for (const [k, v] of Object.entries(files)) if (/^archive\/\d{4}-\d{2}\.json$/.test(k)) a.push(...JSON.parse(v).items.map(i => i.title));
  return a;
};

// Older messages get stable ids, so they can be opened.
let r = await call('/parent/inbox');
ok(r.data.items.length === 2 && r.data.items.every(i => /^m-/.test(i.id)) && r.data.unread === 2, 'old messages show with ids, all unopened');
const firstIds = r.data.items.map(i => i.id);
ok((await call('/parent/inbox')).data.items.map(i => i.id).join() === firstIds.join(), 'ids stay the same between loads');

// Opening one moves it to the archive for its month, with the time it was opened.
const two = r.data.items.find(i => i.title === 'Old two');
r = await call('/parent/inbox/open', 'POST', { id: two.id });
ok(r.data.archived === 1, 'opening a message archives it');
const nov = JSON.parse(files['archive/2026-11.json']).items;
ok(nov.length === 1 && nov[0].title === 'Old two' && nov[0].opened && nov[0].body.includes('older'), 'it is in archive/2026-11.json, whole, with when it was opened');
ok(JSON.parse(files['inbox.json']).items.map(i => i.title).join() === 'Old one', 'and gone from the inbox only');
r = await call('/parent/inbox/open', 'POST', { id: two.id });
ok(r.data.archived === 0 && JSON.parse(files['archive/2026-11.json']).items.length === 1, 'opening it again changes nothing (no duplicates)');

// The archive view by month.
r = await call('/parent/archive');
ok(r.data.months.join() === '2026-11' && r.data.month === '2026-11' && r.data.items[0].title === 'Old two', 'the archive lists months and their messages');

// A Progress card that was opened, then updated later the same day: the opened version stays in the archive.
const today = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const fight = (id, n) => ({ id, date: today, subject: 'math', total: n, firsts: n, clears: 0, shieldsLeft: 3, won: true, log: Array.from({ length: n }, () => ({ k: 'MA.7.AR.2.2', n: 'x', c: 'Math', r: 'first', s: 20, w: 0, v: 0 })) });
const post = (path, body) => call(path, 'POST', body, null);
await post('/arena', { fights: [fight('fight-arch-0001', 3)] });
let prog = JSON.parse(files['inbox.json']).items.filter(i => i.kind === 'progress');
ok(prog.length === 1 && /3 right/.test(prog[0].title), 'a Progress card arrives');
await call('/parent/inbox/open', 'POST', { id: prog[0].id });
await post('/arena', { fights: [fight('fight-arch-0002', 2)] });
prog = JSON.parse(files['inbox.json']).items.filter(i => i.kind === 'progress');
const month = today.slice(0, 7), arch = files['archive/' + month + '.json'] || files['archive/' + new Date().toISOString().slice(0, 7) + '.json'];
ok(prog.length === 1 && /5 right/.test(prog[0].title) && /3 right/.test(arch), 'the updated card is new in the inbox; the version he read stays in the archive');

// Archive all.
const before = all().length;
r = await call('/parent/inbox/read', 'POST');
ok(JSON.parse(files['inbox.json']).items.length === 0 && all().length === before, '"Archive all" empties the inbox and loses nothing');

// Nothing is ever deleted: 450 new messages, the inbox keeps the newest 400, the oldest go to the archive unopened.
const box = JSON.parse(files['inbox.json']);
for (let i = 0; i < 449; i++) box.items.push({ id: 'm-bulk-' + i, at: '2026-10-01T00:00:' + String(i % 60).padStart(2, '0') + '.' + String(i).padStart(3, '0') + 'Z', kind: 'milestone', title: 'Bulk ' + i, body: '' });
files['inbox.json'] = JSON.stringify(box);
const total = all().length;
kv.clear();
await call('/parent/inbox', 'GET');
// one more message through the relay's own path (an out-of-credit notice) pushes it over the limit
const { status } = await worker.fetch(new Request('https://relay/parent/report', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'x-parent-secret': 'dad' } }), env).then(r => ({ status: r.status })).catch(() => ({ status: 0 }));
const inboxNow = JSON.parse(files['inbox.json']).items.length;
ok(inboxNow <= 400 && all().length >= total + 1, 'past 400 unopened, the oldest move to the archive: nothing is dropped (inbox ' + inboxNow + ', all ' + all().length + ' of ' + (total + 1) + ')');
ok(JSON.parse(files['archive/2026-10.json']).items.every(i => i.opened === null), 'messages moved for space are marked as not opened');

// The student's device can't read the inbox or the archive.
ok((await call('/parent/archive', 'GET', null, null)).status === 401 && (await call('/parent/inbox/open', 'POST', { id: 'x' }, 'wrong')).status === 401, 'no parent password, no archive');
