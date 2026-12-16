// Parent Center sessions: last sign-in, session lengths, one report card per session, and a parent trying the app
// without touching any child's record.
import { DatabaseSync } from 'node:sqlite';
import worker from '../relay/worker.js';
import * as ACT from '../relay/activity.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

function fakeD1(db) {
  const stmt = sql => {
    let a = [];
    const s = {
      bind: (...x) => { a = x.map(v => (v === undefined ? null : v)); return s; },
      all: async () => ({ results: db.prepare(sql).all(...a) }),
      first: async () => db.prepare(sql).get(...a) ?? null,
      run: async () => { const r = db.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
    };
    s._run = () => db.prepare(sql).run(...a);
    return s;
  };
  return { prepare: stmt, batch: async list => list.map(x => x._run()) };
}

// ---------------------------------------------------------------- unit: sessions open, stay open, end when idle
{
  const db = fakeD1(new DatabaseSync(':memory:'));
  const t0 = Date.UTC(2026, 11, 16, 21, 0);          // 4:00 PM in Florida
  const id1 = await ACT.touch(db, 'kid', t0);
  const id1b = await ACT.touch(db, 'kid', t0 + 10 * 60000);
  ok(id1 && id1 === id1b, 'use within 15 minutes keeps the same session');
  await ACT.addEvent(db, 'kid', { k: 'tutor', cls: 'Math', topic: 'Fractions', q: 6, ft: 4, ah: 1, m: 1, min: 20, sum: 'Added unlike fractions.', clicked: ['pizza slices'] }, t0 + 20 * 60000);
  await ACT.addEvent(db, 'kid', { k: 'fight', subject: 'Science', won: true, total: 5, firsts: 3, clears: 1 }, t0 + 30 * 60000);
  await ACT.addEvent(db, 'kid', { k: 'rematch', r: 'right', skill: 'Fractions' }, t0 + 32 * 60000);
  await ACT.addChat(db, 'kid', t0 + 33 * 60000);
  const id2 = await ACT.touch(db, 'kid', t0 + 60 * 60000);
  ok(id2 && id2 !== id1, '15+ minutes idle starts a new session');
  const { results } = await db.prepare('SELECT * FROM kid_sessions WHERE id = ?').bind(id1).all();
  const old = results[0];
  ok(old.ended_at === t0 + 33 * 60000 && old.end_reason === 'idle', 'the idle session ends at the last thing done (idle time never counts)');
  ok(ACT.minutesOf(old) === 33, 'its length is 33 minutes');
  const card = ACT.reportCard(old, { name: 'Ari' });
  ok(/4:00\s?PM.4:33\s?PM \(33 min\)/.test(card.title), 'report card title has Florida start–end time and length: ' + card.title);
  ok(card.body.includes('Right the first time: **8**') && card.body.includes('Right after a hint: **2**') && card.body.includes('Missed: **2**'), 'score adds tutor + fight + rematch answers');
  ok(card.body.includes('Fractions') && card.body.includes('Boss Fight · Science') && card.body.includes('won 🏆') && card.body.includes('Skill Rematch'), 'lists what was done');
  ok(card.body.includes('What clicked: pizza slices'), 'says what clicked (is the teaching working)');
  ok(!/level.?up|\bXP\b/i.test(card.body), 'no level-ups or XP in the report card');

  const posted = [];
  await ACT.end(db, 'kid', t0 + 70 * 60000);
  let n = await ACT.flush(db, async row => { posted.push(row.id); return true; }, t0 + 71 * 60000);
  ok(n === 2 && posted.includes(id1) && posted.includes(id2), 'flush posts one card per ended session');
  n = await ACT.flush(db, async () => true, t0 + 72 * 60000);
  ok(n === 0, 'each card is posted once only');

  await ACT.touch(db, 'kid', t0 + 200 * 60000);
  let tries = 0;
  await ACT.end(db, 'kid', t0 + 205 * 60000);
  await ACT.flush(db, async () => { tries++; return false; }, t0 + 206 * 60000);
  const again = await ACT.flush(db, async () => { tries++; return true; }, t0 + 207 * 60000);
  ok(tries === 2 && again === 1, 'a failed post is tried again next time');

  await ACT.touch(db, 'kid', t0 + 300 * 60000);
  await ACT.end(db, 'kid', t0 + 300 * 60000 + 5000);
  let short = 0;
  await ACT.flush(db, async () => { short++; return true; }, t0 + 302 * 60000);
  ok(short === 0, 'a few seconds with nothing done gets no report card');

  await ACT.signin(db, 'kid', t0 + 400 * 60000);
  const ov = await ACT.overview(db, [{ id: 'kid', name: 'Ari', avatar: '🦊', grade: 7 }], t0 + 401 * 60000);
  ok(ov[0].lastSignin === t0 + 400 * 60000 && ov[0].activeNow === true && ov[0].sessions[0].open, 'overview: last sign-in, active now, newest session first');
  ok(ov[0].sessions.some(s => s.minutes === 33 && s.tally.right === 8), 'overview: each session with its length and score');
}

// ---------------------------------------------------------------- through the relay
const sqlite = new DatabaseSync(':memory:');
const MDB = fakeD1(sqlite);
const kv = new Map([
  ['profiles', JSON.stringify({ v: 1, list: [{ id: 'main', name: 'Ari', avatar: '🦊', grade: 7, levels: {}, archived: false }, { id: 'kid2', name: 'Noa', avatar: '🐼', grade: 9, levels: {}, archived: false }] })],
  ['pin:main', JSON.stringify({ pin: '1234', hint: 'dog', v: 'v1', set: '' })],
]);
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', PARENT_SECRET: 'dad', ALLOWED_ORIGIN: 'https://x.io', SIGNIN: 'on', KV, MDB, GITHUB_TOKEN: 'gh', DATA_REPO: 'fam/data' };

// Fake GitHub contents API (in memory) + fake Anthropic.
const files = new Map(), puts = [];
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) {
    const body = JSON.parse(init.body);
    if (body.tool_choice && body.tool_choice.name === 'save_session') return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'save_session', input: { class_name: 'Math', mode: 'Learn', topic: 'Ratios', questions: 4, first_try: 3, after_hint: 1, missed: 0, xp: 5, summary: 'Worked on unit rates.', flagged: '', mistakes: [], strategies: [], skills: [], clicked: ['grocery prices'] } }] }), { status: 200 });
    return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi!' }] }), { status: 200 });
  }
  if (url.includes('api.github.com')) {
    const path = decodeURIComponent(url.split('/contents/')[1] || '').split('?')[0];
    if ((init.method || 'GET') === 'PUT') { const b = JSON.parse(init.body); files.set(path, b.content); puts.push(path); return new Response(JSON.stringify({ content: { sha: 'x' } }), { status: 200 }); }
    if (!files.has(path)) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify({ content: files.get(path), sha: 'sha-' + path }), { status: 200 });
  }
  throw new Error('unexpected ' + url);
};
const call = async (path, { method = 'GET', body, token, secret, profile } = {}) => {
  const h = { Origin: 'https://x.io', 'content-type': 'application/json', 'CF-Connecting-IP': '1.1.1.1', 'x-family-code': 'fam' };
  if (token) h['x-session'] = token;
  if (secret) h['x-parent-secret'] = secret;
  if (profile) h['x-profile-id'] = profile;
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, body: await r.json().catch(() => null) };
};
const inbox = () => { const t = files.get('inbox.json'); return t ? JSON.parse(Buffer.from(t, 'base64').toString()).items : []; };

const si = await call('/signin/student', { method: 'POST', body: { id: 'main', pin: '1234' } });
ok(si.status === 200 && si.body.token, 'student signs in');
const tok = si.body.token;
let row = sqlite.prepare('SELECT * FROM kid_signins WHERE profile_id = ?').get('main');
ok(row && row.at > 0, 'the sign-in time is recorded');
ok(sqlite.prepare('SELECT COUNT(*) n FROM kid_sessions WHERE profile_id = ? AND ended_at IS NULL').get('main').n === 1, 'signing in opens a session');

await call('/chat', { method: 'POST', token: tok, body: { messages: [{ role: 'user', content: 'hi' }], session: 'x' } });
await call('/wrapup', { method: 'POST', token: tok, body: { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'ok' }], minutes: 12 } });
await call('/activity', { method: 'POST', token: tok });
const s1 = sqlite.prepare('SELECT * FROM kid_sessions WHERE profile_id = ?').get('main');
ok(s1.chats === 1 && ACT.events(s1).some(e => e.k === 'tutor' && e.topic === 'Ratios' && e.ft === 3), 'chat and tutor wrap-up land in the session');

const before = puts.length;
const pChat = await call('/wrapup', { method: 'POST', secret: 'dad', profile: 'main', body: { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'ok' }], minutes: 30 } });
ok(pChat.status === 200 && pChat.body.sandbox === true && pChat.body.saved === false, 'a parent\'s wrap-up comes back as a try-out (not saved)');
ok(puts.length === before, 'a parent\'s session writes nothing to the child\'s files');
const pArena = await call('/arena', { method: 'POST', secret: 'dad', profile: 'main', body: { add: 50, fights: [{ id: 'f-abcdefgh1', total: 5, firsts: 5, clears: 0, won: true, secs: 300 }] } });
ok(pArena.body.sandbox === true && puts.length === before, 'a parent\'s Boss Fight is not saved to the child');
const pXp = await call('/xp', { method: 'POST', secret: 'dad', profile: 'main', body: { add: 99 } });
ok(pXp.body.sandbox === true && puts.length === before, 'a parent\'s XP is not saved to the child');
const pM = await call('/mastery/active', { secret: 'dad', profile: 'main' });
ok(pM.body.available === false, 'Skill Rematch stays the child\'s own');
const s1b = sqlite.prepare('SELECT * FROM kid_sessions WHERE profile_id = ?').get('main');
ok(ACT.events(s1b).filter(e => e.k === 'tutor').length === 1 && sqlite.prepare('SELECT COUNT(*) n FROM kid_sessions').get().n === 1, 'the parent gets no session and adds nothing to the child\'s');

// The session goes idle: back-date it, then the parent opens the Parent Center.
sqlite.prepare('UPDATE kid_sessions SET started_at = started_at - 3600000, last_seen = last_seen - 1800000').run();
const act = await call('/parent/activity', { secret: 'dad' });
ok(act.status === 200 && act.body.kids.length === 2, 'Parent Center lists every child');
const ari = act.body.kids.find(k => k.id === 'main'), noa = act.body.kids.find(k => k.id === 'kid2');
ok(ari.lastSignin && ari.lastActive && ari.activeNow === false && ari.sessions[0].minutes === 30, 'Ari: last sign-in, last active and a 30-minute session');
ok(noa.lastSignin === null && noa.sessions.length === 0, 'Noa: never signed in yet');
const cards = inbox().filter(i => i.kind === 'session');
ok(cards.length === 1 && cards[0].title.startsWith('Ari: Session report') && cards[0].body.includes('Ratios') && cards[0].body.includes('First-try accuracy'), 'one Session report message in the parent inbox: ' + (cards[0] && cards[0].title));
await call('/parent/activity', { secret: 'dad' });
ok(inbox().filter(i => i.kind === 'session').length === 1, 'opening the Parent Center again does not repeat it');
ok((await call('/parent/activity', {})).status === 401, 'activity is parent-only (needs the password or a parent session)');
ok((await call('/parent/activity', { token: tok })).status === 401, 'a student cannot read it');

// Sign out ends the session right away and posts its card.
await call('/chat', { method: 'POST', token: tok, body: { messages: [{ role: 'user', content: 'hi again' }] } });
sqlite.prepare('UPDATE kid_sessions SET started_at = started_at - 300000 WHERE ended_at IS NULL').run();
await call('/activity/end', { method: 'POST', token: tok });
const open = sqlite.prepare('SELECT COUNT(*) n FROM kid_sessions WHERE ended_at IS NULL').get().n;
ok(open === 0 && sqlite.prepare("SELECT end_reason r FROM kid_sessions ORDER BY started_at DESC").get().r === 'signed out', 'Sign out ends the session');
ok(inbox().filter(i => i.kind === 'session').length === 2, 'and its report card is in the inbox');

// The 15-minute cron flushes idle sessions.
await call('/activity', { method: 'POST', token: tok });
sqlite.prepare('UPDATE kid_sessions SET started_at = started_at - 3600000, last_seen = last_seen - 1800000 WHERE ended_at IS NULL').run();
sqlite.prepare("UPDATE kid_sessions SET chats = 3 WHERE ended_at IS NULL").run();
const waits = [];
await worker.scheduled({ cron: '*/15 * * * *', scheduledTime: Date.now() }, env, { waitUntil: p => waits.push(p) });
await Promise.all(waits);
ok(inbox().filter(i => i.kind === 'session').length === 3, 'the 15-minute check posts cards for idle sessions');
