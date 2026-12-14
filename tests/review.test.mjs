// Review fights: the quiz writer targets due skills, and results update the skill memory once per fight.
import worker from '../relay/worker.js';
const today = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const yesterday = new Date(Date.parse(today) - 864e5).toISOString().slice(0, 10);
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Student' }, xp: 0, arenaXp: 0, sessions: 3, mistakes: [], strategies: [],
  skills: {
    'MA.7.AR.2.2': { name: 'Write and solve two-step equations', s: 3, d: 5, reps: 1, lapses: 0, last: '2026-12-01', due: yesterday, rating: 3, status: 'learning' },
    'X.science.cell-parts': { name: 'Cell parts', cls: 'Science', s: 2, d: 6, reps: 1, lapses: 0, last: '2026-12-01', due: yesterday, rating: 2, status: 'learning' },
  } }) };
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
let prompt = '';
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) {
    const body = JSON.parse(init.body);
    prompt = JSON.stringify(body.messages);
    return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'save_quiz', input: { questions: [
      { class_name: 'Math', skill: 'MA.7.AR.2.2', question: 'Solve 2x + 3 = 11', right: '4', wrong: ['7', '5', '3'], hint: 'Undo the +3 first.' },
      { class_name: 'Science', skill: 'X.science.cell-parts', question: 'Which part makes proteins?', right: 'Ribosome', wrong: ['Vacuole', 'Nucleus', 'Cell wall'], hint: 'Tiny protein factories.' },
      { class_name: 'Math', skill: 'something else', question: 'Solve x/2 - 1 = 3', right: '8', wrong: ['4', '2', '6'], hint: 'Add 1 first.' },
      { class_name: 'Science', skill: 'Cell parts', question: 'Which part controls the cell?', right: 'Nucleus', wrong: ['Ribosome', 'Vacuole', 'Membrane'], hint: 'The control center.' },
    ] } }] }), { status: 200 });
  }
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (!m) throw new Error('unexpected ' + url);
  const path = decodeURIComponent(m[1]);
  if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 });
  files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8');
  return new Response('{}', { status: 200 });
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data' };
const post = (path, body) => worker.fetch(new Request('https://relay' + path, { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: JSON.stringify(body) }), env);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const state = () => JSON.parse(files['state.json']);

// The quiz writer is asked about exactly the due skills, and every question comes back tied to one of them.
let r = await (await post('/quiz', { n: 4, difficulty: 'medium', skills: ['MA.7.AR.2.2', 'X.science.cell-parts', 'NOT.A.SKILL'] })).json();
ok(/REVIEW THESE SKILLS/.test(prompt) && prompt.includes('MA.7.AR.2.2') && prompt.includes('Cell parts') && !prompt.includes('NOT.A.SKILL'), 'the quiz writer is asked about the due skills only');
ok(r.questions.length === 4 && r.questions.every(q => ['MA.7.AR.2.2', 'X.science.cell-parts'].includes(q.code)), 'every review question is tied to a due skill');
ok(r.questions[3].code === 'X.science.cell-parts' || r.questions[3].code === 'MA.7.AR.2.2', 'a question with an unclear skill is still assigned to one');

// A review fight: the right answer pushes a skill out, a miss brings it back tomorrow.
const fight = { id: 'f-review-0001', date: today, subject: 'review', hero: 'volt', boss: 'pip', tier: 'rookie', total: 4, firsts: 2, clears: 1, shieldsLeft: 1, won: true,
  review: [{ code: 'MA.7.AR.2.2', rating: 'good' }, { code: 'X.science.cell-parts', rating: 'again' }, { code: 'FAKE.CODE', rating: 'good' }, { code: 'MA.7.AR.2.2', rating: 'bogus' }] };
r = await (await post('/arena', { add: 40, fights: [fight] })).json();
const sk = state().skills;
const tomorrow = new Date(Date.parse(today) + 864e5).toISOString().slice(0, 10);
ok(r.results[0].reviewed === 2, 'two skills reviewed (the fake code and the bad rating are ignored)');
ok(sk['MA.7.AR.2.2'].last === today && sk['MA.7.AR.2.2'].due > tomorrow && sk['MA.7.AR.2.2'].reps === 2, 'a skill answered right is pushed further out');
ok(sk['X.science.cell-parts'].due === tomorrow && sk['X.science.cell-parts'].lapses === 1 && sk['X.science.cell-parts'].cls === 'Science', 'a missed skill comes back tomorrow and keeps its class');
ok(!sk['FAKE.CODE'], 'unknown skills are never created');
ok(state().arena.fights === 1 && state().arenaXp === 40, 'the fight itself is saved as usual');

// Sending the same fight again changes nothing.
const before = JSON.stringify(state().skills);
await post('/arena', { fights: [fight] });
ok(JSON.stringify(state().skills) === before, 'a resent review fight does not review twice');
