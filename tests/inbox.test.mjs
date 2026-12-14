// Parent inbox: safety flags, milestones, account problems, and that the student's device can never read it.
import worker from '../relay/worker.js';
const today = new Date().toISOString().slice(0, 10);
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Student' }, xp: 95, arenaXp: 0, sessions: 1, mistakes: [], strategies: [],
  skills: { 'MA.7.AR.2.2': { name: 'Write and solve two-step equations', cls: 'Math', s: 20, d: 4, reps: 3, lapses: 0, last: new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10), due: today, rating: 3, status: 'learning' } } }) };
const kv = new Map();
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } };
const b64 = t => Buffer.from(t, 'utf8').toString('base64'); let script = [];
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) { const n = script.shift(); return n instanceof Response ? n : new Response(JSON.stringify(n), { status: 200 }); }
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) { const path = decodeURIComponent(m[1]); if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 }); files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8'); return new Response('{}', { status: 200 }); }
  throw new Error('unexpected ' + url);
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data', PARENT_SECRET: 'dad', KV };
const req = (path, method = 'GET', body, secret) => new Request('https://relay' + path, { method, headers: Object.assign({ Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, secret ? { 'x-parent-secret': secret } : {}), body: body ? JSON.stringify(body) : undefined });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const inbox = () => JSON.parse(files['inbox.json'] || '{"items":[]}').items;

// 1) A safety flag lands in the inbox.
script = [{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Please talk to a parent right now.\n[[SAFETY]]' }] }];
let r = await (await worker.fetch(req('/chat', 'POST', { messages: [{ role: 'user', content: 'test' }] }), env)).json();
ok(r.flagged && inbox().some(i => i.kind === 'safety'), 'safety flag goes to the parent inbox');
ok(!/SAFETY/.test(r.reply), 'the student never sees the tag');

// 2) Mastery and level-up at the end of a session.
script = [{ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'w', name: 'save_session', input: { class_name: 'Math', mode: 'Learn it', topic: 'eq', questions: 3, first_try: 3, after_hint: 0, missed: 0, xp: 30, summary: 'Great.', flagged: '', mistakes: [], strategies: [], skills: [{ code: 'MA.7.AR.2.2', class_name: 'Math', rating: 'easy' }], clicked: [] } }] }];
await worker.fetch(req('/wrapup', 'POST', { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hey' }], minutes: 10 }), env);
ok(inbox().some(i => i.kind === 'milestone' && /Mastered: Write and solve two-step equations/.test(i.title)), 'mastered skill announced');
ok(!inbox().some(i => /Level up/.test(i.title)) && inbox().some(i => i.kind === 'progress' && /right/.test(i.title)), 'no level-up message: the session updates the Progress card instead');

// 3) Out of credit: one inbox message, not one per try.
const before = inbox().length;
for (let i = 0; i < 3; i++) {
  script = [new Response(JSON.stringify({ error: { message: 'Your credit balance is too low' } }), { status: 400 })];
  const res = await worker.fetch(req('/chat', 'POST', { messages: [{ role: 'user', content: 'hi' }] }), env);
  if (i === 0) ok(res.status === 502, 'student sees a clean error');
}
ok(inbox().length === before + 1 && inbox().at(-1).kind === 'credit', 'credit problem reported once');

// 4) Unexpected error is reported once.
script = [new Response('not json', { status: 500 })];
await worker.fetch(req('/chat', 'POST', { messages: [{ role: 'user', content: 'hi' }] }), env);
script = [new Response('not json', { status: 500 })];
await worker.fetch(req('/chat', 'POST', { messages: [{ role: 'user', content: 'hi' }] }), env);
ok(inbox().filter(i => i.kind === 'problem').length === 1, 'busy/error reported once, not every time');

// 5) Parent reads the inbox; the student's device cannot.
let res = await worker.fetch(req('/parent/inbox'), env);
ok(res.status === 401, 'family code alone cannot read the inbox');
r = await (await worker.fetch(req('/parent/inbox', 'GET', null, 'dad'), env)).json();
ok(r.items.length === inbox().length && r.unread === r.items.length && r.items[0].at >= r.items.at(-1).at, 'parent sees all messages, newest first, all unread');
await worker.fetch(req('/parent/inbox/read', 'POST', null, 'dad'), env);
r = await (await worker.fetch(req('/parent/inbox', 'GET', null, 'dad'), env)).json();
ok(r.unread === 0, 'mark all read works');
r = await (await worker.fetch(req('/state'), env)).json();
ok(!JSON.stringify(r).includes('Safety flag') && !('inbox' in (r.state || {})), "the student's /state never contains the inbox");
