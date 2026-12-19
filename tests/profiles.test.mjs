// Child profiles: migration from the single grade, server-side grade on every request, subject Levels,
// each child's own data folder, the shared parent inbox, and parent-only profile changes.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../relay/worker.js';
import * as PF from '../relay/profiles.js';
import { ROSTER } from '../relay/progress.js';
ROSTER.allOpen = false;   // these checks cover the unlock path, which is switched off for now
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

// ---- bands
ok(['K', 0, 1, 2].every(g => PF.gradeToBand(g === 'K' ? 0 : g) === '1-2'), 'K, 1 and 2 share the 1-2 band');
ok(PF.gradeToBand(3) === '3-5' && PF.gradeToBand(5) === '3-5' && PF.gradeToBand(6) === '6-8' && PF.gradeToBand(8) === '6-8' && PF.gradeToBand(9) === '9-12' && PF.gradeToBand(12) === '9-12', '3-5, 6-8 and 9-12 bands');
ok(PF.subjectKey('Math') === 'math' && PF.subjectKey('Language Arts') === 'ela' && PF.subjectKey('Civics') === 'social' && PF.subjectKey('science') === 'science' && PF.subjectKey('Hebrew') === '', 'subject names map to the four Level subjects');

// ---- fakes: KV, GitHub data repo, K-12 library
const kv = new Map([['setting:grade', '7']]);
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Big brother' }, xp: 10, sessions: 3, mistakes: [], strategies: [] }) };
const ghPaths = [];
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
const FX = new URL('./fixtures/k12/', import.meta.url);
const db = new DatabaseSync(':memory:');
for (const f of ['k12_standards', 'k12_practice', 'k12_chunks']) db.exec(readFileSync(new URL(f + '_seed.sql', FX), 'utf8'));
const K12 = { prepare(sql) { const st = db.prepare(sql); let a = []; const s = { bind: (...x) => { a = x; return s; }, all: async () => ({ results: st.all(...a) }), first: async () => st.get(...a) ?? null }; return s; } };
const KR2 = { get: async (key, o) => { const b = readFileSync(new URL('r2/' + key, FX)).subarray(o.range.offset, o.range.offset + o.range.length); return { text: async () => b.toString('utf8') }; } };
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) {
    const path = decodeURIComponent(m[1]); ghPaths.push((init.method || 'GET') + ' ' + path);
    if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' + path.length }), { status: 200 });
    files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8');
    return new Response('{}', { status: 200 });
  }
  if (url.includes('api.anthropic.com')) return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi!' }] }), { status: 200 });
  throw new Error('unexpected ' + url);
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', PARENT_SECRET: 'dad', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data', KV, K12, KR2 };
const call = async (path, { method = 'GET', body, secret, kid } = {}) => {
  const h = { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' };
  if (secret) h['x-parent-secret'] = secret;
  if (kid) h['x-profile-id'] = kid;
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, body: await r.json() };
};

// ---- migration: the old single grade becomes the first child, once
let r = await call('/ping');
ok(r.body.profile && r.body.profile.id === 'main' && r.body.profile.grade === 7 && r.body.children === 1, 'the old grade setting (7) becomes the first child profile');
ok(JSON.parse(kv.get('profiles')).migrated, 'the migration is saved once in KV');
r = await call('/profiles');
ok(r.body.profiles.length === 1 && !('archived' in r.body.profiles[0]) && r.body.profiles[0].band === '6-8', 'the picker list is names, avatars and grades only');

// ---- parent-only changes
r = await call('/parent/profiles', { method: 'POST', body: { action: 'add', name: 'Little sis', grade: 'K' } });
ok(r.status === 401, 'adding a child needs the parent password');
r = await call('/parent/profiles', { method: 'POST', body: { action: 'add', name: 'Little sis', grade: 'K', avatar: '🦄' }, secret: 'dad' });
ok(r.status === 200 && r.body.profiles.length === 2, 'the parent adds a Kindergarten child');
const sis = r.body.profiles.find(p => p.name === 'Little sis');
ok(sis && sis.grade === 0 && sis.band === '1-2' && sis.gradeName === 'Kindergarten' && sis.avatar === '🦄', 'Kindergarten is grade 0 in the 1-2 band');
r = await call('/parent/profiles', { method: 'POST', body: { action: 'add', name: 'Too old', grade: 13 }, secret: 'dad' });
ok(r.status === 400, 'grades outside K-12 are refused');
r = await call('/parent/profiles', { method: 'POST', body: { action: 'update', id: 'main', levels: { math: 9, science: '', bogus: 4 } }, secret: 'dad' });
ok(r.status === 200 && JSON.stringify(r.body.profiles.find(p => p.id === 'main').levels) === '{"math":9}', 'a per-subject Level is saved; empty and unknown subjects are dropped');

// ---- server-side grade on every request
r = await call('/ping', { kid: sis.id });
ok(r.body.grade === 0 && r.body.profile.name === 'Little sis', 'the profile id picks the child; the relay looks up her grade');
r = await call('/ping', { kid: 'nobody' });
ok(r.body.profile.id === 'main', 'an unknown profile id falls back to the first child');
r = await call('/k12/standards?grade=12', { kid: sis.id });
ok(r.body.grade === 0, 'a grade sent by the app is ignored (K child asking for grade 12 gets K)');
r = await call('/k12/practice?subject=math&n=5', { kid: 'main' });
ok(r.body.grade === 9, 'Math uses his Math Level (9)');
r = await call('/k12/practice?subject=science&n=5', { kid: 'main' });
ok(r.body.grade === 7, 'Science with no Level uses his grade (7)');

// ---- the Parent screen grade box changes the picked child only
r = await call('/parent/grade', { method: 'POST', body: { grade: 1 }, secret: 'dad', kid: sis.id });
ok(r.status === 200 && JSON.parse(kv.get('profiles')).list.find(p => p.id === sis.id).grade === 1, 'the grade box updates the picked child');
ok(JSON.parse(kv.get('profiles')).list.find(p => p.id === 'main').grade === 7 && kv.get('setting:grade') === '7', 'the first child is untouched; setting:grade stays in step with him');

// ---- each child's own data folder; the inbox is shared
ghPaths.length = 0;
r = await call('/state', { kid: 'main' });
ok(r.body.state && r.body.state.profile.nickname === 'Big brother' && ghPaths.includes('GET state.json'), 'the first child keeps his existing state.json');
ghPaths.length = 0;
r = await call('/state', { kid: sis.id });
ok(r.body.state === null && ghPaths.includes('GET kids/' + sis.id + '/state.json'), 'a new child reads her own kids/<id>/state.json');
await call('/state', { method: 'PUT', body: { profile: { nickname: 'Sis' } }, kid: sis.id });
ok(JSON.parse(files['kids/' + sis.id + '/state.json']).profile.nickname === 'Sis' && JSON.parse(files['state.json']).profile.nickname === 'Big brother', 'saving her profile never touches his');
await call('/atlas/report', { method: 'POST', body: { event: 'silk-road', item: 'img1', reason: 'scary' }, kid: sis.id }).catch(() => null);
const inboxPaths = ghPaths.filter(p => /inbox\.json/.test(p));
ok(inboxPaths.every(p => / inbox\.json$/.test(p)), 'the parent inbox stays one shared file');

// ---- archive, never delete
r = await call('/parent/profiles', { method: 'POST', body: { action: 'archive', id: sis.id }, secret: 'dad' });
ok(r.status === 200 && r.body.profiles.find(p => p.id === sis.id).archived === true, 'a child is archived, not deleted');
r = await call('/profiles');
ok(r.body.profiles.length === 1, 'archived children leave the picker');
r = await call('/parent/profiles', { method: 'POST', body: { action: 'archive', id: 'main' }, secret: 'dad' });
ok(r.status === 400, 'the last child cannot be archived');
r = await call('/parent/profiles', { method: 'POST', body: { action: 'restore', id: sis.id }, secret: 'dad' });
ok(r.body.profiles.filter(p => !p.archived).length === 2, 'an archived child can be brought back');

// ---- tutor prompt names the child and her Levels, never "behind"
const line = PF.promptLine(PF.applyTo(env, JSON.parse(kv.get('profiles')), 'main'));
ok(/Math at the 9th grade Level/.test(line) && /never call it being behind/.test(line), 'the tutor is told about Levels without "behind grade" wording');

// ---- fighter unlocks: the original profile keeps all 30, a new child starts on the unlock path
{
  const day = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
  const fight = (id, o) => Object.assign({ id, date: day, subject: 'math', hero: 'volt', boss: 'pip', tier: 'rookie', total: 5, firsts: 5, clears: 0, shieldsLeft: 3, won: true, secs: 600 }, o);
  let g = await call('/state', { kid: 'main' });
  ok(!g.body.state.arena || g.body.state.arena.roster === undefined || g.body.state.arena.roster.mode === 'all', 'his original profile is never sent the starter picker');
  g = await call('/state', { kid: sis.id });
  ok(g.body.state.arena && g.body.state.arena.roster.mode === 'starter' && g.body.state.arena.roster.unlocked.length === 0, 'a new child is sent the starter picker before any fight');
  const M = ['volt', 'kai', 'rio', 'shade', 'blaze', 'vesper', 'pip', 'ace'], F = ['scarlet', 'celestine', 'amethyst', 'rena', 'sunny', 'noctis', 'rivet', 'zahra'];
  let a = await call('/arena', { method: 'POST', kid: sis.id, body: { roster: { starters: M.concat(F.slice(0, 7)) } } });
  ok(a.body.roster === false, 'a starter squad of 8 + 7 is refused by the relay');
  a = await call('/arena', { method: 'POST', kid: sis.id, body: { roster: { starters: M.concat(F), next: 'theo' } } });
  ok(a.body.roster === true && a.body.state.arena.roster.unlocked.length === 16 && a.body.state.arena.roster.next === 'theo', 'starters and the next pick are saved for the child');
  a = await call('/arena', { method: 'POST', kid: sis.id, body: { fights: [fight('fight-kid-0001')] } });
  ok(!a.body.unlocked.length && a.body.state.arena.roster.work.mins === 10, '10 minutes of fighting: not unlocked yet');
  a = await call('/arena', { method: 'POST', kid: sis.id, body: { fights: [fight('fight-kid-0002', { secs: 660 })] } });
  ok(a.body.unlocked.join() === 'theo' && a.body.state.arena.roster.unlocked.includes('theo'), '21 minutes in a day unlocks the picked fighter');
  a = await call('/arena', { method: 'POST', kid: 'main', body: { fights: [fight('fight-main-0001', { secs: 3000 })] } });
  ok(!a.body.unlocked.length && (a.body.state.arena.roster || { mode: 'all' }).mode === 'all', 'fights on his original profile never touch the roster');
}

// ---- Hebrew boy/girl: saved on the profile, sent to the app, and the tutor uses feminine Hebrew for a girl
{
  let r = await call('/parent/profiles', { method: 'POST', body: { action: 'update', id: sis.id, gender: 'girl' }, secret: 'dad' });
  ok(r.status === 200 && r.body.profiles.find(p => p.id === sis.id).gender === 'girl', 'the parent sets "Hebrew talks to a girl"');
  r = await call('/parent/profiles', { method: 'POST', body: { action: 'update', id: 'main', gender: 'alien' }, secret: 'dad' });
  ok(r.body.profiles.find(p => p.id === 'main').gender === '', 'anything else is "not set"');
  r = await call('/profiles');
  ok(r.body.profiles.find(p => p.id === sis.id).gender === 'girl', 'the app hears it');
  const PFm = PF.applyTo(env, JSON.parse(kv.get('profiles')), sis.id);
  ok(/She is a girl/.test(PF.promptLine(PFm)), 'the tutor prompt says she/her for a girl');
}

// ---- Parent Center: open a fighter (or all) for a child right away
{
  let r = await call('/parent/roster', { kid: sis.id });
  ok(r.status === 401 || r.status === 403, 'the fighter controls need the parent password');
  r = await call('/parent/roster', { kid: sis.id, secret: 'dad' });
  ok(r.status === 200 && r.body.mode === 'starter' && !r.body.needsStarters && r.body.locked.length === 83, 'the parent sees the child\'s locked fighters');
  const pick = r.body.locked.find(f => f.id !== 'theo').id;
  r = await call('/parent/roster', { method: 'POST', kid: sis.id, secret: 'dad', body: { fighter: pick } });
  ok(r.status === 200 && r.body.unlocked.includes(pick) && r.body.locked.length === 82, 'one fighter opens right away');
  r = await call('/parent/roster', { method: 'POST', kid: sis.id, secret: 'dad', body: { fighter: 'nobody' } });
  ok(r.status === 400, 'an unknown fighter is refused');
  r = await call('/parent/roster', { method: 'POST', kid: sis.id, secret: 'dad', body: { fighter: 'all' } });
  ok(r.status === 200 && r.body.mode === 'all' && r.body.locked.length === 0, 'Unlock all opens every fighter');
}
