// Parent setup for every child: the Parent Center edits whichever child is picked at the top (not only the first),
// new "doesn't like" and "gets aggravated by" fields from the parent and from the child, the parent form never wipes
// the child's own lists, the tutor's prompt carries all of it, and class lists follow each child's grade.
import { readFileSync } from 'node:fs';
import worker from '../relay/worker.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

const kv = new Map([['profiles', JSON.stringify({ v: 1, list: [
  { id: 'main', name: 'Ari', avatar: '🦊', grade: 7, levels: {}, archived: false },
  { id: 'kid2', name: 'Noa', avatar: '🐯', grade: 9, levels: {}, archived: false },
] })]]);
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Ari', interests: 'basketball', myInterests: ['Chess'] }, xp: 10, sessions: 3, mistakes: [], strategies: [] }) };
let lastSystem = '';
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) {
    const path = decodeURIComponent(m[1]);
    if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: Buffer.from(files[path]).toString('base64'), sha: 's' + files[path].length }), { status: 200 });
    files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8');
    return new Response('{}', { status: 200 });
  }
  if (url.includes('api.anthropic.com')) {
    const b = JSON.parse(init.body); lastSystem = JSON.stringify(b.system);
    return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi!' }] }), { status: 200 });
  }
  return new Response('{}', { status: 404 });
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', PARENT_SECRET: 'dad-pass', ALLOWED_ORIGIN: 'https://x.io', SIGNIN: 'on', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data', KV };
const call = async (path, { method = 'GET', body, session, kid } = {}) => {
  const h = { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json', 'CF-Connecting-IP': '5.5.5.5' };
  if (session) h['x-session'] = session;
  if (kid) h['x-profile-id'] = kid;
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {} });
  return { status: r.status, body: await r.json().catch(() => null) };
};

// ---- the parent signs in and opens the second child, who has never been set up
const par = (await call('/signin/parent', { method: 'POST', body: { password: 'dad-pass' } })).body.token;
ok(Boolean(par), 'parent signs in');
const s2 = await call('/state', { session: par, kid: 'kid2' });
ok(s2.status === 200 && s2.body.state === null, 'second child has no setup yet (the app opens Parent setup for them)');
const ping2 = await call('/ping', { session: par, kid: 'kid2' });
ok(ping2.body.profile.id === 'kid2' && ping2.body.profile.grade === 9, 'parent viewing the second child gets that child and grade');

// ---- parent saves the second child's setup, with the new fields
const prof = { nickname: 'Noa', tutorName: 'Genie', math: 'Geometry Honors', science: 'Biology Honors', ela: 'English 1 Honors', civics: 'World History', interests: 'volleyball, K-pop', bores: 'worksheets', frustrates: 'being corrected in front of others', dislikes: 'spiders, horror', annoys: 'long explanations, being rushed', notes: '' };
const put = await call('/state', { method: 'PUT', session: par, kid: 'kid2', body: { profile: prof } });
ok(put.status === 200 && put.body.state.profile.nickname === 'Noa', 'parent saves the second child\'s setup');
const saved2 = JSON.parse(files['kids/kid2/state.json'] || '{}');
ok(saved2.profile && saved2.profile.dislikes === 'spiders, horror' && saved2.profile.annoys === 'long explanations, being rushed', 'doesn\'t-like and aggravates fields are saved for that child');
ok(JSON.parse(files['state.json']).profile.nickname === 'Ari' && !JSON.parse(files['state.json']).profile.dislikes, 'the first child\'s setup is untouched');

// ---- the child adds her own lists on My Profile
const kidTok = (await call('/signin/student/create', { method: 'POST', body: { id: 'kid2', pin: '2468', hint: 'even' } })).body.token;
const mine = await call('/me/interests', { method: 'PUT', session: kidTok, body: { dislikes: ['Bugs', 'Word problems'] } });
ok(mine.status === 200 && mine.body.dislikes.join() === 'Bugs,Word problems', 'child adds things she doesn\'t like');
const mad = await call('/me/interests', { method: 'PUT', session: kidTok, body: { annoys: ['Being rushed'] } });
ok(mad.body.annoys.join() === 'Being rushed' && mad.body.dislikes.join() === 'Bugs,Word problems', 'adding to one list keeps the others');
ok((await call('/me/interests', { method: 'PUT', session: kidTok, body: { interests: ['Volleyball'] } })).body.interests.join() === 'Volleyball', 'likes still save as before');
ok((await call('/me/interests', { method: 'PUT', session: kidTok, body: {} })).status === 400, 'an empty save is refused');

// ---- the parent's form never wipes what the child added
await call('/state', { method: 'PUT', session: par, kid: 'kid2', body: { profile: Object.assign({}, prof, { notes: 'Lead with a win.' }) } });
const p2 = JSON.parse(files['kids/kid2/state.json']).profile;
ok(p2.myDislikes.join() === 'Bugs,Word problems' && p2.myAnnoys.join() === 'Being rushed' && p2.myInterests.join() === 'Volleyball' && p2.notes === 'Lead with a win.', 'parent save keeps the child\'s three lists');

// ---- the tutor sees all of it
await call('/chat', { method: 'POST', session: kidTok, body: { messages: [{ role: 'user', content: 'hi' }], mode: 'stuck' } });
ok(lastSystem.includes('spiders, horror') && lastSystem.includes('long explanations, being rushed'), 'tutor prompt has the parent\'s doesn\'t-like and aggravates lines');
ok(lastSystem.includes('Bugs, Word problems') && lastSystem.includes('Being rushed'), 'tutor prompt has the child\'s own lists');
ok(!lastSystem.includes('basketball'), 'the second child\'s tutor never sees the first child\'s setup');

// ---- the app: child picker at the top of the Parent Center, new fields, grade-based classes, kid lists
const home = readFileSync('index.html', 'utf8'), card = readFileSync('card.html', 'utf8');
ok(home.includes('id="p-kidPick"') && /\$\('p-kidPick'\)\.addEventListener\('change', e => switchParentKid/.test(home), 'Parent Center has a child picker at the top that switches the whole screen');
ok(/\$\('r-kidPick'\)\.addEventListener\('change'[^\n]*switchParentKid/.test(home), 'the Children card picker switches the setup form too');
ok(home.includes('id="p-dislikes"') && home.includes('id="p-annoys"') && /const FIELDS = \[[^\]]*'dislikes', 'annoys'/.test(home), 'parent form has doesn\'t-like and aggravates fields');
ok(home.includes("$('setupForm').reset()"), 'switching children clears the form first (no carry-over)');
const cl = new Function(home.match(/function classLists\(g\) \{[\s\S]*?\n\}/)[0] + '; return classLists;')();
ok(cl(9).math.includes('Algebra 1') && cl(9).science.includes('Biology') && cl(9).ela[0] === 'English 1', '9th grade gets high-school classes');
ok(cl(7).math[0] === 'Grade 7 Math' && cl(7).civics[0] === 'Civics', '7th grade keeps the classes it had');
ok(cl(0).math[0] === 'Kindergarten Math' && cl(3).ela[0] === 'Grade 3 Reading and ELA' && cl(12).civics.includes('Economics'), 'K-5 and 12th grade lists');
ok(card.includes('data-l="dislike"') && card.includes('data-l="annoy"') && card.includes("key: 'dislikes'") && card.includes("key: 'annoys'"), 'My Profile has I like / I don\'t like / Gets me mad lists');

// ---- grade can be changed right above the classes, and the classes follow it without a reload
ok(home.includes('id="p-grade"') && /\$\('p-grade'\)\.addEventListener\('change'[\s\S]{0,400}action: 'update'[\s\S]{0,200}afterGradeChange\(\)/.test(home), 'Grade picker sits next to the child picker and refreshes the classes');
ok(/if \(body\.action === 'update' && body\.id === PAPT_PROFILE\.id\) await afterGradeChange\(\)/.test(home), 'a grade saved in the Children card refreshes the classes too');
ok(/OTHER_GRADE_CLASSES\.has\(cur\)\) \{ cur = ''; swapped = true; \}/.test(home), 'a saved class from another grade (Grade 7 Math for a 9th grader) is swapped for this grade\'s classes');
const chg = await call('/parent/profiles', { method: 'POST', session: par, kid: 'kid2', body: { action: 'update', id: 'kid2', grade: 10 } });
ok(chg.status === 200 && (await call('/ping', { session: par, kid: 'kid2' })).body.profile.grade === 10, 'parent session changes a child\'s grade and the next ping has it');

// ---- every inline script on the two pages still parses (a broken page shows nothing); node --check catches a stray return
import { writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
const tmp = mkdtempSync(tmpdir() + '/papt-');
for (const [name, src] of [['index.html', home], ['card.html', card]]) {
  let n = 0;
  for (const m of src.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)) {
    const f = tmp + '/' + name + '-' + (n++) + '.mjs'; writeFileSync(f, m[1]);
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status !== 0) console.log(r.stderr.split('\n').slice(0, 4).join('\n'));
    ok(r.status === 0, name + ': inline script ' + n + ' parses');
  }
}
