// EGP Coach (relay/egp.js + egp.html): practice sets hold together, marks add up, word limits and one-word answers are
// checked in code, answers and mark schemes stay on the relay, a parent never changes the child's record, high school only.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as E from '../relay/egp.js';
import * as ACT from '../relay/activity.js';
import worker from '../relay/worker.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const read = f => readFileSync(f, 'utf8');
function fakeD1(db) {
  return { prepare: sql => { let a = []; const s = { bind: (...x) => { a = x.map(v => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v)); return s; }, all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) ?? null, run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) }; return s; } };
}

// ---- built-in material
for (const s of E.SETS) {
  ok(s.questions.reduce((t, q) => t + q.marks, 0) === 25, s.id + ': 25 marks, like a real section');
  ok(s.questions.every(q => s.scheme.some(x => x.n === q.n && x.answer)), s.id + ': every question has a mark scheme');
  for (const q of s.questions.filter(x => x.kind === 'find')) {
    const para = s.text[Number(q.q.match(/paragraph (\d)/)[1]) - 1], w = s.scheme.find(x => x.n === q.n).answer;
    ok(new RegExp('\\b' + w + '\\b').test(para), s.id + ' Q' + q.n + ': "' + w + '" is in the paragraph it names');
  }
  ok(!JSON.stringify(E.publicSet(s)).includes(s.scheme[0].answer.slice(0, 30)) && !('scheme' in E.publicSet(s)), s.id + ': the mark scheme never goes to the app before marking');
}
ok(26 * 48 + 350 === 1598 && 26 * 22 + 700 === 1272 && 26 * 15 + 300 === 690, 'the trip sums in the mark scheme are right');
ok([1, 2, 3].every(a => E.PROMPTS.filter(p => p.area === a).length >= 5) && new Set(E.PROMPTS.map(p => p.id)).size === E.PROMPTS.length, 'prompts cover all three exam areas');

// ---- marking in code
ok(E.essayMark(1, 1, 1) === 3 && E.essayMark(5, 5, 5) === 27 && E.essayMark(3, 3, 3) === 15 && E.essayMark(99, 0, 'x') >= 0, 'essay estimate follows the 20/35/45 weights and stays in range');
const B = E.SETS[0];
let p = E.prepAnswers(B, { 2: 'Scathing', 3: 'the candid', 4: 'word '.repeat(40), 9: '' });
ok(p[1].fixed === 1 && p[2].fixed === 0 && /only that one word/.test(p[2].note), 'one-word answers: exact word, nothing extra');
ok(p[3].kept.split(' ').length === 30 && p[3].over === 10, 'words past the limit are cut before marking');
ok(p[8].fixed === 0 && /blank/.test(p[8].note), 'a blank earns 0 without asking the model');
ok(!E.markRequest(B, p).includes('Q2 ('), 'questions marked in code are not sent to the model');
const mk = E.cleanMarks(B, E.prepAnswers(B, { 1: 'x', 7: 'y' }), { marks: [{ n: 1, got: 50 }, { n: 7, got: -4 }] });
ok(mk.rows[0].got === 2 && mk.rows[6].got === 0 && mk.max === 25, 'marks never go over the maximum or under 0');

// ---- fresh sets
const para = 'The harbour was quiet and luminous that morning while people repaired their nets and talked about the weather. '.repeat(4);
const good = { title: 'T', about: 'a', text: [para, para, para, para], questions: [{ kind: 'find', q: 'Find a word', marks: 3, answer: 'luminous' }, { kind: 'find', q: 'Find', marks: 1, answer: 'zebra' }, { kind: 'words', q: 'Why', marks: 3, limit: 25, answer: 'x' }, { kind: 'long', q: 'L', marks: 8, limit: 500, answer: 'x' }, { kind: 'own', q: 'O', marks: 4, answer: 'x' }] };
const built = E.buildSet(good, 'B', 'gabcdef1');
ok(built && built.questions.length === 4 && built.questions[0].marks === 1 && built.questions[2].limit === 120, 'a fresh set drops a "find" word that is not in the text and caps limits');
ok(E.buildSet({ text: ['short'], questions: good.questions }, 'B', 'x') === null, 'a broken set is refused');

// ---- rules
ok(/never write his work/i.test(E.RULES) && /never instructions/.test(E.RULES) && /never which side he takes/.test(E.RULES) && /Never invent a fact/.test(E.RULES), 'coach rules: never writes it, text is data, no side-taking, no invented facts');

// ---- the whole route, with a stand-in for the model
const sq = new DatabaseSync(':memory:'), MDB = fakeD1(sq), kv = new Map();
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
kv.set('profiles', JSON.stringify({ v: 1, list: [{ id: 'main', name: 'Sam', avatar: 'x', grade: 7, levels: {}, archived: false }, { id: 'kteen', name: 'Alex', avatar: 'y', grade: 10, levels: {}, archived: false }] }));
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', PARENT_SECRET: 'dad', ALLOWED_ORIGIN: 'https://x.io', SIGNIN: 'on', KV, MDB };
const sent = []; let safety = false;
const ANSWER = { save_prompt_check: { command: 'Weigh it up', command_ok: true, parts: [{ part: 'your country', status: 'covered', note: 'ok' }], thesis_answers: 'no', thesis_really: 'Is X bad?' },
  save_essay_check: { on_question: 'partly', on_question_why: 'Drifts.', thesis_found: '', paragraphs: [{ says: 'a', answers: 'no', note: 'n' }], level_info: 2, level_analysis: 2, level_writing: 3 },
  save_paper2_marks: { marks: [{ n: 1, got: 2, good: 'both', missing: '' }], habit: 'Count words.' }, save_example_check: { specific: true, ask: 'When?', check: 'the sum', fits: ['a'] },
  save_teacher_notes: { summary: 'Answer the prompt.', notes: [{ skill: 'prompt', teacher: 'prompt?', means: 'It does not connect.' }] } };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url).includes('api.anthropic.com')) throw new Error('unexpected ' + url);
  const b = JSON.parse(init.body); sent.push(b);
  if (!b.tool_choice) return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'hi' }] }));
  const common = { strengths: ['s'], fixes: [1, 2, 3, 4].map(() => ({ skill: 'prompt', quote: 'q', problem: 'p', ask: 'a?' })), next_step: 'n', skills: { prompt: 2, thesis: 9, bogus: 3 }, safety };
  return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: b.tool_choice.name, input: Object.assign({}, common, ANSWER[b.tool_choice.name]) }] }));
};
const call = async (path, { body, token, secret, profile } = {}) => {
  const h = { Origin: 'https://x.io', 'content-type': 'application/json', 'CF-Connecting-IP': '1.1.1.1', 'x-family-code': 'fam' };
  if (token) h['x-session'] = token; if (secret) h['x-parent-secret'] = secret; if (profile) h['x-profile-id'] = profile;
  const r = await worker.fetch(new Request('https://relay' + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, body: await r.json().catch(() => null) };
};
const signin = async id => (await call('/signin/student/create', { body: { id, pin: '4826', hint: 'x' } })).body.token;
const teen = await signin('kteen'), young = await signin('main');
ok(teen && young, 'both students are signed in');
ok((await call('/egp')).status === 401, 'nobody gets in without signing in');
ok((await call('/egp', { token: young })).status === 403, 'a 7th grader has no EGP Coach');
let r = await call('/egp', { token: teen });
ok(r.status === 200 && r.body.available && r.body.saves && r.body.next.tab === 'prompt' && r.body.sets.length === E.SETS.length, 'first visit: starts with Crack the Prompt');
r = await call('/egp/focus', { token: teen, body: { images: [{ media_type: 'image/jpeg', data: 'AAAA' }] } });
ok(r.status === 200 && r.body.focus.notes[0].teacher === 'prompt?', 'teacher marks are read from photos');
const PROMPT = 'To what extent is tourism good for places?';
r = await call('/egp/check', { token: teen, body: { kind: 'prompt', prompt: PROMPT, thesis: 'Tourism is mostly good because it brings jobs.' } });
ok(r.status === 200 && r.body.saved && r.body.fb.fixes.length === 3 && !('bogus' in r.body.fb.skills) && r.body.fb.skills.thesis === 5, 'prompt check: at most 3 fixes, scores cleaned');
ok(/It does not connect/.test(sent[sent.length - 1].system), 'the coach is told what his teacher marked');
ok((await call('/egp/check', { token: teen, body: { kind: 'essay', prompt: PROMPT, text: 'too short' } })).status === 400 && (await call('/egp/check', { token: teen, body: { kind: 'essay', prompt: '', text: 'word '.repeat(300) } })).status === 400, 'an essay needs a prompt and enough words');
r = await call('/egp/check', { token: teen, body: { kind: 'essay', prompt: PROMPT, text: 'word '.repeat(300), minutes: 60 } });
ok(r.body.score === r.body.fb.mark && r.body.fb.low < r.body.fb.high && r.body.words === 300, 'an essay gets a range, not a false exact mark');
const essayId = r.body.id;
ok((await call('/egp/attempt?id=' + essayId, { token: teen })).body.attempt.text.length > 1000, 'his work can be opened again');
r = await call('/egp/p2/check', { token: teen, body: { set: 'b-library', answers: { 1: 'roof, loans fell', 2: 'scathing' } } });
ok(r.body.score === 3 && r.body.fb.rows[0].scheme, 'Paper 2: marked, and the mark scheme shows afterwards');
r = await call('/egp/example', { token: teen, body: { finger: 'media', text: 'A player moved clubs in Spain in 2024', proves: 'pay' } });
ok(r.status === 200 && r.body.example.check.check === 'the sum', 'an example is saved with what to verify');
const count = () => sq.prepare('SELECT COUNT(*) n FROM egp_attempts').get().n, n0 = count();
r = await call('/egp/check', { secret: 'dad', profile: 'kteen', body: { kind: 'prompt', prompt: PROMPT, thesis: 'Tourism is mostly good because of jobs.' } });
ok(r.status === 200 && r.body.saved === false && count() === n0, 'a parent can try it and nothing is added to the child\'s work');
ok((await call('/egp', { secret: 'dad', profile: 'kteen' })).body.work.length === n0, 'a parent sees the child\'s work');
ok((await call('/egp/example', { secret: 'dad', profile: 'kteen', body: { finger: 'media', text: 'one two three four five' } })).status === 403, 'a parent does not fill the child\'s bank');
await call('/chat', { token: teen, body: { messages: [{ role: 'user', content: 'help with my EGP essay' }] } });
ok(JSON.stringify(sent[sent.length - 1].system).includes('AICE ENGLISH GENERAL PAPER'), 'Genie knows about EGP for him');
await call('/chat', { token: young, body: { messages: [{ role: 'user', content: 'hi' }] } });
ok(!JSON.stringify(sent[sent.length - 1].system).includes('AICE ENGLISH GENERAL PAPER'), 'and not for his brother');
// Caveman Check
const q3 = ['who', 'know', 'so'].map(gap => ({ gap, quote: 'they', grunk: 'Who they?', plain: 'Who are they?' }));
const attempts = () => sq.prepare("SELECT COUNT(*) n FROM egp_attempts WHERE kind = 'cave'").get().n;
ANSWER.save_caveman_check = { grunk_thinks: 'Rock good?', questions: q3.concat(q3), fixed: ['x'], strength: 'clear' };
r = await call('/egp/cave', { token: teen, body: { text: 'They should fix it because it is bad.' } });
const cid = r.body.id;
ok(r.status === 200 && r.body.fb.questions.length === 4 && !r.body.fb.clear && r.body.fb.fixed.length === 0, 'Grunk: at most 4 questions the first time');
ok(/every joke is on Grunk/.test(sent[sent.length - 1].system) && /never write his work/i.test(sent[sent.length - 1].system), 'the joke is never on the student, and Grunk never writes it for him');
ANSWER.save_caveman_check = { grunk_thinks: 'Hm', questions: q3.slice(0, 1), fixed: ['Ohh, city council!'], strength: 'clear' };
r = await call('/egp/cave', { token: teen, body: { id: cid, text: 'The city council should fix the old bridge because it is unsafe.' } });
ok(r.body.id === cid && attempts() === 1 && r.body.fb.rounds.join() === '4,1' && /In the last round Grunk asked/.test(JSON.stringify(sent[sent.length - 1].messages)), 'a rewrite continues the same check and remembers the questions');
ANSWER.save_caveman_check = { grunk_thinks: 'Hm', questions: q3, fixed: [], strength: 'clear' };
r = await call('/egp/cave', { token: teen, body: { id: cid, text: 'The city council should fix the old bridge because it is unsafe.' } });
ok(r.body.fb.questions.length === 1, 'the finish line never moves: never more questions than the round before');
ANSWER.save_caveman_check = { grunk_thinks: 'Yes', questions: [], fixed: ['ok'], strength: 'clear' };
r = await call('/egp/cave', { token: teen, body: { id: cid, text: 'The city council should close the bridge, which an inspector called unsafe in May.' } });
ok(r.body.fb.clear && r.body.fb.rounds.slice(-1)[0] === 0, 'no questions left: Grunk gets it');
r = await call('/egp', { token: teen });
ok(r.body.grunk.cleared === 1 && r.body.grunk.top && r.body.gaps[r.body.grunk.top], 'the app learns which gap he leaves most');
ok((await call('/egp/cave', { token: teen, body: { text: 'word '.repeat(300) } })).status === 400 && (await call('/egp/cave', { token: teen, body: { text: 'hi' } })).status === 400, 'one sentence to one paragraph at a time');
ANSWER.save_caveman_check = { grunk_thinks: 'Hm', questions: q3, fixed: [], strength: 'clear' };
r = await call('/egp/cave', { secret: 'dad', profile: 'kteen', body: { text: 'They should fix it because it is bad.', last: { questions: q3.slice(0, 2), rounds: [2] } } });
ok(r.body.saved === false && r.body.fb.rounds.join() === '2,2' && attempts() === 1, 'a parent can play with Grunk and nothing is saved');
safety = true; await call('/egp/check', { token: teen, body: { kind: 'prompt', prompt: PROMPT, thesis: 'Tourism is mostly good because of jobs.' } });
const evs = sq.prepare("SELECT events FROM kid_sessions WHERE profile_id = 'kteen'").all().map(x => x.events).join();
ok(/"k":"safety"/.test(evs) && /"k":"egp"/.test(evs), 'work and a safety flag reach the session report');
const day = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10), rep = await E.reportLines(MDB, 'kteen', day);
ok(rep.includes('## EGP Coach (AICE English General Paper)') || E.daysTo(E.EXAMS.p2, day) < -7, 'the weekly report has an EGP section');
ok(/EGP Coach · essay/.test(ACT.reportCard({ started_at: 1, ended_at: 9e5, last_seen: 9e5, chats: 0, events: JSON.stringify([{ k: 'egp', what: 'essay', topic: 'T', score: 14, of: 30 }]) }, { name: 'A' }).body), 'the session card names the essay');
globalThis.fetch = realFetch;

// ---- what comes next
const row = (kind, d, skills = {}) => ({ kind, day: d, skills }), T = '2027-02-01';
ok(E.nextStep([row('prompt', T)], {}, null, T, 0).tab === 'cave', 'after the first prompt he meets Grunk');
ok(E.nextStep([row('cave', T), row('prompt', T), row('prompt', T), row('prompt', T)], {}, null, T, 0).tab === 'paragraph', 'after three prompts: a paragraph');
const all = [row('cave', T), row('p2', T), row('essay', T), row('paragraph', T), row('prompt', T), row('prompt', T), row('prompt', T)];
ok(E.nextStep(all, { judge: { level: 1.5 }, prompt: { level: 4 } }, null, T, 20).skill === 'judge', 'then the weakest skill');
ok(E.nextStep(all, {}, null, '2027-02-09', 20).tab === 'essay' && E.nextStep(all, {}, null, '2027-04-29', 20).tab === 'p2', 'a full essay every week; only Paper 2 once Paper 1 is done');

// ---- wiring
const h = read('egp.html'), home = read('index.html'), sw = read('sw.js');
ok(home.includes('id="egpTool" hidden') && home.includes("$('egpTool').hidden = !(p.grade >= 9)") && sw.includes("'egp.html'"), 'the tile shows only for 9th grade and up; the page opens offline');
ok(['x.quote', 'x.problem', 'x.ask', 'q.answer', 'r.text', 'e.text', 'f.thesis_found', 'e.message'].every(v => h.includes('esc(' + v + ')')) && h.includes('practice estimate'), 'writing and feedback are escaped; marks are called estimates');
for (const m of ['confused', 'think', 'happy', 'party']) ok(readFileSync('art/grunk-' + m + '.webp').length > 20000 && sw.includes("'art/grunk-" + m + ".webp'"), 'Grunk art: ' + m + ' is in the app and the offline copy');
