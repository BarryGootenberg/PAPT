// Guest passes: single-claim /i/<code> invites, clock from first open, hard expiry, call cap, revoke, isolation
// from the family's data, parent-only management, 7-day cleanup.
import { DatabaseSync } from 'node:sqlite';
import worker from '../relay/worker.js';
import * as G from '../relay/guests.js';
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
  return { prepare: stmt, batch: async list => { db.exec('BEGIN'); try { const out = list.map(x => x._run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
const sqlite = new DatabaseSync(':memory:');
const MDB = fakeD1(sqlite);
const kv = new Map([['profiles', JSON.stringify({ v: 1, list: [{ id: 'main', name: 'Ari', avatar: '🦊', grade: 7, levels: {}, archived: false }] })]]);
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', PARENT_SECRET: 'dad', ALLOWED_ORIGIN: 'https://x.io', SIGNIN: 'on', KV, MDB, GITHUB_TOKEN: 'gh', DATA_REPO: 'fam/data', STUDENT_AREA: 'Secret County' };

// Fake Anthropic + GitHub: record what each call carried.
const seen = { claude: [], github: [] };
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) {
    const body = JSON.parse(init.body);
    seen.claude.push(body);
    if (body.tool_choice && body.tool_choice.name === 'save_session') return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'save_session', input: { class_name: 'Math', mode: 'Learn', topic: 'x', questions: 1, first_try: 1, after_hint: 0, missed: 0, xp: 5, summary: 's', flagged: '', mistakes: [], strategies: [], skills: [], clicked: [] } }] }), { status: 200 });
    return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi! Let\'s learn.' }] }), { status: 200 });
  }
  if (url.includes('api.github.com')) { seen.github.push(url); return new Response('{}', { status: 404 }); }
  throw new Error('unexpected ' + url);
};
const call = async (path, { method = 'GET', body, guest, family = false, secret, ip = '1.1.1.1' } = {}) => {
  const h = { Origin: 'https://x.io', 'content-type': 'application/json', 'CF-Connecting-IP': ip };
  if (family) h['x-family-code'] = 'fam';
  if (guest) h['x-guest'] = guest;
  if (secret) h['x-parent-secret'] = secret;
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, body: await r.json().catch(() => null) };
};
const parent = (body) => call('/parent/guests', { method: body ? 'POST' : 'GET', body, family: true, secret: 'dad' });

// ---- codes
const codes = new Set(); for (let i = 0; i < 2000; i++) codes.add(G.newCode());
ok([...codes].every(c => G.CODE_RE.test(c)) && codes.size > 1990, 'codes are 6-char base62 and random');

// ---- only a parent can make or list passes
ok((await call('/parent/guests', { family: true })).status === 401, 'no parent password → no invite list');
ok((await call('/parent/guests', { method: 'POST', body: { action: 'create', duration: '2h' }, family: true })).status === 401, 'no parent password → cannot make invites');
ok((await parent({ action: 'create', duration: '3h' })).status === 400, 'only 2h / 24h / 48h / 7d');
const made = await parent({ action: 'create', duration: '48h', label: 'Leo – 48h demo', max_api_calls: 3, grade: 5 });
ok(made.status === 200 && G.CODE_RE.test(made.body.pass.code) && made.body.pass.status === 'pending' && made.body.pass.max_api_calls === 3, 'parent makes a 48h invite with a label and call cap');
const code = made.body.pass.code;
const row0 = sqlite.prepare('SELECT * FROM guest_passes WHERE code = ?').get(code);
ok(row0.activated_at === null && row0.expires_at === null, 'the clock has not started at creation');
ok(row0.invite_valid_until - row0.created_at === 7 * 86400, 'the unclaimed link lasts 7 days');

// ---- claim: no family code needed, once only
ok((await call('/guest/claim', { method: 'POST', body: { code: 'zzzzzz' } })).body.error === 'invite_not_found', 'unknown code → not found');
const c1 = await call('/guest/claim', { method: 'POST', body: { code } });
ok(c1.status === 200 && c1.body.token && c1.body.label === 'Leo – 48h demo' && c1.body.grade === 5, 'first open claims the invite (no family code)');
ok(!JSON.stringify(c1.body).includes('fam'), 'the guest never gets the family code');
const row1 = sqlite.prepare('SELECT * FROM guest_passes WHERE code = ?').get(code);
ok(row1.status === 'active' && row1.expires_at - row1.activated_at === 2 * 86400, 'clock starts on first open: expires 48h later');
ok(row1.session_token_hash && row1.session_token_hash !== c1.body.token && row1.session_token_hash.length === 64, 'only the SHA-256 of the token is stored');
const c2 = await call('/guest/claim', { method: 'POST', body: { code }, ip: '2.2.2.2' });
ok(c2.status === 410 && c2.body.error === 'invite_claimed', 'second open (another device) → "already claimed"');
const tok = c1.body.token;

// ---- racing claims: exactly one wins
const race = (await parent({ action: 'create', duration: '2h' })).body.pass.code;
const both = await Promise.all([1, 2, 3].map(i => call('/guest/claim', { method: 'POST', body: { code: race }, ip: '3.3.3.' + i })));
ok(both.filter(r => r.status === 200).length === 1, 'three devices racing → one claim wins');

// ---- guest calls
const me = await call('/me', { guest: tok });
ok(me.status === 200 && me.body.role === 'guest' && me.body.profile.id === 'guest_' + code && me.body.profile.grade === 5, 'guest is their own guest_<code> profile at the pass grade');
const st = await call('/guest/status', { guest: tok });
ok(st.status === 200 && st.body.seconds_left > 2 * 86400 - 10 && st.body.max_api_calls === 3, 'status shows time left and the cap');
ok((await call('/me', { guest: tok.slice(0, -2) + 'xx' })).body.error === 'guest_expired', 'a tampered token is refused');
ok((await call('/parent/inbox', { guest: tok, secret: 'dad' })).status === 403, 'a guest cannot open parent routes, even with the password');
ok((await call('/mastery/active', { guest: tok })).body.error === 'guest_not_allowed', 'no Skill Rematch on a guest pass');
ok((await call('/state', { method: 'PUT', body: { profile: {} }, guest: tok })).body.error === 'guest_not_allowed', 'a guest cannot write the family profile');

seen.claude.length = 0; seen.github.length = 0;
const chat = await call('/chat', { method: 'POST', guest: tok, body: { messages: [{ role: 'user', content: 'hi' }], state: { profile: { nickname: 'Leo' } } } });

ok(chat.status === 200 && /learn/.test(chat.body.reply), 'guest can chat');
const sys = JSON.stringify(seen.claude[0].system);
ok(/GUEST PASS/.test(sys) && !/Secret County/.test(sys), 'tutor knows it is a guest and never sees the family district');
ok(!(seen.claude[0].tools || []).some(t => t.name === 'log_mistake'), 'no mistake logging for guests (mastery tables untouched)');
ok(!kv.has('count:' + new Date().toISOString().slice(0, 10)), 'guest chat does not use up the family\'s daily messages');
const wr = await call('/wrapup', { method: 'POST', guest: tok, body: { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'yo' }], state: { profile: {} } } });
ok(wr.status === 200 && wr.body.saved === false, '"Done for today" works but saves nothing');
ok(seen.github.length === 0, 'guests never touch the family data repo');
ok(sqlite.prepare('SELECT api_calls_used FROM guest_passes WHERE code = ?').get(code).api_calls_used === 2, 'billable calls are counted (2)');
ok((await call('/k12/search?q=x', { guest: tok })).body.error !== 'guest_expired', 'free calls do not count');
ok(sqlite.prepare('SELECT api_calls_used FROM guest_passes WHERE code = ?').get(code).api_calls_used === 2, '…still 2');

// ---- call cap
ok((await call('/chat', { method: 'POST', guest: tok, body: { messages: [{ role: 'user', content: 'again' }], state: {} } })).status === 200, '3rd call is the last one under the cap');
const capped = await call('/chat', { method: 'POST', guest: tok, body: { messages: [{ role: 'user', content: 'more' }], state: {} } });
ok(capped.status === 403 && capped.body.error === 'guest_expired' && capped.body.reason === 'calls', '4th billable call → 403 guest_expired (cap)');
ok(sqlite.prepare('SELECT status FROM guest_passes WHERE code = ?').get(code).status === 'expired', 'status set to expired');
ok((await call('/me', { guest: tok })).body.error === 'guest_expired', 'everything stays locked after');

// ---- time runs out
const t2 = (await call('/guest/claim', { method: 'POST', body: { code: (await parent({ action: 'create', duration: '2h' })).body.pass.code } })).body.token;
ok((await call('/me', { guest: t2 })).status === 200, 'new pass works');
sqlite.prepare('UPDATE guest_passes SET expires_at = ? WHERE code = ?').run(Math.floor(Date.now() / 1000) - 1, G.codeOfToken(t2));
const late = await call('/me', { guest: t2 });
ok(late.status === 403 && late.body.error === 'guest_expired' && late.body.reason === 'time', 'past expires_at → 403 guest_expired');

// ---- revoke
const t3 = (await call('/guest/claim', { method: 'POST', body: { code: (await parent({ action: 'create', duration: '7d' })).body.pass.code } })).body.token;
ok((await parent({ action: 'revoke', code: G.codeOfToken(t3) })).status === 200, 'parent revokes a live pass');
const rv = await call('/chat', { method: 'POST', guest: t3, body: { messages: [{ role: 'user', content: 'x' }], state: {} } });
ok(rv.status === 403 && rv.body.reason === 'revoked', 'revoked pass is locked at once');
const pend = (await parent({ action: 'create', duration: '24h' })).body.pass.code;
await parent({ action: 'revoke', code: pend });
ok((await call('/guest/claim', { method: 'POST', body: { code: pend } })).body.error === 'invite_revoked', 'a revoked invite cannot be claimed');

// ---- unclaimed link expires after 7 days
const old = (await parent({ action: 'create', duration: '24h' })).body.pass.code;
sqlite.prepare('UPDATE guest_passes SET invite_valid_until = ? WHERE code = ?').run(Math.floor(Date.now() / 1000) - 5, old);
ok((await call('/guest/claim', { method: 'POST', body: { code: old } })).body.error === 'invite_expired', 'link not opened within 7 days → expired');

// ---- list + live countdown data
const lst = await parent();
const mine = lst.body.passes.find(p => p.code === code);
ok(lst.status === 200 && mine.status === 'expired' && mine.api_calls_used === 3 && mine.label === 'Leo – 48h demo', 'list shows status, usage and label');
ok(!JSON.stringify(lst.body).includes('session_token_hash'), 'list never shows token hashes');

// ---- cleanup 7 days after a pass ends
sqlite.prepare('UPDATE guest_passes SET expires_at = ? WHERE code = ?').run(Math.floor(Date.now() / 1000) - 8 * 86400, code);
const removed = await G.cleanup(MDB);
ok(removed >= 1 && !sqlite.prepare('SELECT 1 FROM guest_passes WHERE code = ?').get(code), 'passes are deleted 7 days after they end');

// ---- the family path is unchanged
ok((await call('/ping', { family: true })).status === 200, 'family code still opens the relay');
ok((await call('/ping')).status === 401, 'no family code and no guest token → refused');

import { readFileSync } from 'node:fs';
// ---- short passes (5 minutes to 2 hours), the guest picks their grade, sign out ends the pass for good
const SHORT = { '5m': 300, '10m': 600, '15m': 900, '30m': 1800, '45m': 2700, '60m': 3600, '75m': 4500, '90m': 5400, '105m': 6300, '2h': 7200 };
let shortOk = true;
for (const [k, sec] of Object.entries(SHORT)) { const r = await parent({ action: 'create', duration: k }); if (r.status !== 200 || r.body.pass.duration_seconds !== sec) shortOk = false; }
ok(shortOk, 'every short duration from 5 to 105 minutes and 2 hours can be made');
ok((await parent({ action: 'create', duration: '20m' })).status === 400, 'an unlisted duration is refused');
const nog = (await parent({ action: 'create', duration: '5m', label: 'Maya' })).body.pass;
ok(nog.grade === null, 'an invite made without a grade leaves the grade to the guest');
const cg = await call('/guest/claim', { method: 'POST', body: { code: nog.code } });
ok(cg.status === 200 && cg.body.grade === null, 'claim tells the app the guest still has to pick a grade');
const sg = cg.body.token;
const rowG = sqlite.prepare('SELECT * FROM guest_passes WHERE code = ?').get(nog.code);
ok(rowG.expires_at - rowG.activated_at === 300, '5-minute pass expires 5 minutes after first open');
const early = await call('/chat', { method: 'POST', guest: sg, body: { messages: [{ role: 'user', content: 'hi' }], state: {} } });
ok(early.status === 409 && early.body.error === 'guest_pick_grade', 'no tutor calls before a grade is picked');
ok(sqlite.prepare('SELECT api_calls_used FROM guest_passes WHERE code = ?').get(nog.code).api_calls_used === 0, '…and that refusal is not billed');
ok((await call('/guest/grade', { method: 'POST', guest: sg, body: { grade: 13 } })).status === 400, 'grade must be K–12');
const pk = await call('/guest/grade', { method: 'POST', guest: sg, body: { grade: 3 } });
ok(pk.status === 200 && pk.body.grade === 3, 'guest picks 3rd grade');
ok((await call('/me', { guest: sg })).body.profile.grade === 3 && (await call('/guest/status', { guest: sg })).body.grade === 3, 'the tutor and status now use the picked grade');
ok((await call('/chat', { method: 'POST', guest: sg, body: { messages: [{ role: 'user', content: 'hi' }], state: {} } })).status === 200, 'chat works once a grade is picked');
ok((await call('/guest/grade', { method: 'POST', guest: sg, body: { grade: 0 } })).body.grade === 0 && (await call('/me', { guest: sg })).body.profile.grade === 0, 'guest can change to Kindergarten later');
ok(sqlite.prepare('SELECT api_calls_used FROM guest_passes WHERE code = ?').get(nog.code).api_calls_used === 1, 'picking a grade is free; only the chat counted');
const out = await call('/guest/end', { method: 'POST', guest: sg, body: {} });
ok(out.status === 200 && out.body.ended === true, 'guest signs out');
const after = sqlite.prepare('SELECT * FROM guest_passes WHERE code = ?').get(nog.code);
ok(after.status === 'expired' && after.expires_at <= Math.floor(Date.now() / 1000), 'signing out ends the pass on the relay');
ok((await call('/me', { guest: sg })).body.error === 'guest_expired', 'the old token no longer works after sign out');
const reuse = await call('/guest/claim', { method: 'POST', body: { code: nog.code }, ip: '4.4.4.4' });
ok(reuse.status === 410 && reuse.body.error === 'invite_claimed', 'the one-time link cannot sign back in after sign out');
ok((await call('/guest/end', { method: 'POST', guest: sg, body: {} })).body.error === 'guest_expired', 'signing out twice is refused cleanly');
const legacy = (await parent({ action: 'create', duration: '30m', grade: 6 })).body.pass;
ok(legacy.grade === 6, 'a grade sent by an older Parent screen is still accepted');

// ---- the app: parent form, invite message, guest grade picker and sign out
const appNew = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const durOpts = [...appNew.matchAll(/<option value="(\d+[mhd])"/g)].map(m => m[1]);
ok(['5m', '10m', '15m', '30m', '45m', '60m', '75m', '90m', '105m', '2h'].every(d => durOpts.includes(d) && G.DURATIONS[d]), 'Parent screen lists every short duration, all known to the relay');
ok(!/id="inv-grade"/.test(appNew) && /\/guest\/grade/.test(appNew) && /askGuestGrade/.test(appNew), 'no grade on the Parent screen; the guest picks it');
ok(/id="inv-msg"/.test(appNew) && /inviteMessage\(/.test(appNew) && /one-time link/i.test(appNew), 'Create invite builds a ready-to-send one-time message');
ok(/id="guestOut"/.test(appNew) && /'\/guest\/end'/.test(appNew), 'guests get a Sign out that ends the pass');

// ---- the app sets the whole device aside (unsent Boss Fight results, XP, saves), and never wipes it with nothing to restore
const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok(/k\.startsWith\('papt-'\)/.test(app) && /homeKeys\(\)/.test(app), 'guest pass sets aside every papt-* key on the device');
ok(app.indexOf("localStorage.setItem(GUEST_STASH") < app.indexOf("'/guest/claim'"), 'family data is saved aside before the invite is claimed');
ok(/if \(!raw\) \{ if \(!TUTR_GUEST\.active\) location\.replace/.test(app), '"Back to my Tutr" with nothing set aside just goes home');
