import worker from '../relay/worker.js';
const files = { 'state.json': JSON.stringify({ profile: { tutorName: 'Chopper' }, xp: 40, arenaXp: 95, sessions: 3, mistakes: [], strategies: [] }) };
const calls = []; let script = [];
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) { calls.push(JSON.parse(init.body)); return new Response(JSON.stringify(script.shift()), { status: 200 }); }
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) {
    const path = decodeURIComponent(m[1]);
    if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 'sha-' + path }), { status: 200 });
    files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8'); return new Response('{}', { status: 200 });
  }
  throw new Error('unexpected ' + url);
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data' };
const req = (path, body, method = 'POST') => new Request('https://relay' + path, { method, headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const save = (skills, mistakes = [], clicked = []) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'w', name: 'save_session', input: { class_name: 'Math', mode: 'Learn it', topic: 'equations', questions: 4, first_try: 2, after_hint: 1, missed: 1, xp: 30, summary: 'Good.', flagged: '', strategies: [], mistakes, skills, clicked } }] });
const chatMsgs = { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hey' }], minutes: 20 };

// Session 1: three math skills + an elective, one slip, one analogy that worked.
script = [save([
  { code: 'MA.7.AR.2.2', class_name: 'Math', rating: 'good' },
  { code: 'MA.7.AR.3.1', class_name: 'Math', rating: 'again' },
  { code: 'MA.7.AR.3.1', class_name: 'Math', rating: 'easy' },   // duplicate: toughest rating must win
  { code: 'OTHER', name: 'Hebrew past tense verbs', class_name: 'Hebrew', rating: 'hard' },
  { code: 'MA.9.FAKE', class_name: 'Math', rating: 'good' },     // invalid code with no name: ignored
], [{ class_name: 'Math', skill: 'Distributing', kind: 'drops the negative when distributing', habit: 'execution', fixed: true }], ['football yards for negative numbers'])];
let r = await (await worker.fetch(req('/wrapup', chatMsgs), env)).json();
let st = JSON.parse(files['state.json']);
ok(r.saved && r.record.skillsSaved === 3, 'session 1 saved 3 skills (duplicate merged, bad code ignored): ' + r.record.skillsSaved);
ok(st.skills['MA.7.AR.3.1'].rating === 1, 'toughest rating wins for duplicates');
ok(st.skills['X.hebrew.hebrew-past-tense-verbs'] && st.skills['X.hebrew.hebrew-past-tense-verbs'].cls === 'Hebrew', 'elective skill stored under its own key');
ok(st.slips.execution === 1 && st.clicked[0] === 'football yards for negative numbers', 'slip and what-clicked recorded');
ok(/SKILL LIST/.test(calls[0].messages.at(-1).content[0].text) && calls[0].tools[0].input_schema.properties.skills.items.properties.code.enum.length === 126, 'wrapup gets the skill list and 125 codes + OTHER');
ok(st.xp === 70 && st.arenaXp === 95, 'XP kept separate and intact');
const s1 = st.skills['MA.7.AR.2.2'];
console.log('   first good review: stability', s1.s, 'due', s1.due);

// Simulate weeks of good reviews on the equations skill: intervals should grow, then the skill becomes OWNED.
const today = new Date().toISOString().slice(0, 10);
const dayStr = n => new Date(n * 86400000).toISOString().slice(0, 10);
const dn = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);
let gaps = [];
for (let i = 0; i < 4; i++) {
  st = JSON.parse(files['state.json']);
  const card = st.skills['MA.7.AR.2.2'];
  const gap = dn(card.due) - dn(card.last); gaps.push(gap);
  // pretend the last review happened `gap` days before today
  card.last = dayStr(dn(today) - gap); card.due = today;
  files['state.json'] = JSON.stringify(st);
  script = [save([{ code: 'MA.7.AR.2.2', class_name: 'Math', rating: 'good' }])];
  await worker.fetch(req('/wrapup', chatMsgs), env);
}
st = JSON.parse(files['state.json']);
gaps.push(dn(st.skills['MA.7.AR.2.2'].due) - dn(today));
console.log('   review gaps in days for repeated good reviews:', gaps.join(' -> '));
ok(gaps.every((g, i) => i === 0 || g > gaps[i - 1] || g === 60), 'each good review pushes the next one further out');
ok(st.skills['MA.7.AR.2.2'].status === 'owned', 'equations skill is now OWNED');

// A miss on an owned skill brings it back soon and drops it to learning.
st.skills['MA.7.AR.2.2'].last = dayStr(dn(today) - 20); files['state.json'] = JSON.stringify(st);
script = [save([{ code: 'MA.7.AR.2.2', class_name: 'Math', rating: 'again' }])];
await worker.fetch(req('/wrapup', chatMsgs), env);
st = JSON.parse(files['state.json']);
ok(st.skills["MA.7.AR.2.2"].status === "learning" && dn(st.skills["MA.7.AR.2.2"].due) - dn(today) === 1, 'a miss brings it back within days: due ' + st.skills['MA.7.AR.2.2'].due);

// Make the percent skill due today, then check the tutor's briefing at the start of a chat.
st.skills['MA.7.AR.3.1'].due = today; st.skills['MA.7.AR.3.1'].last = dayStr(dn(today) - 2);
st.skills['MA.7.GR.1.4'] = { name: 'Area of a circle', cls: 'Math', s: 40, d: 4, reps: 4, lapses: 0, last: dayStr(dn(today) - 10), due: dayStr(dn(today) + 30), rating: 4, status: 'owned' };
files['state.json'] = JSON.stringify(st);
calls.length = 0;
script = [{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Yo!' }] }];
await worker.fetch(req('/chat', { messages: [{ role: 'user', content: 'hi' }] }), env);
const prof = calls[0].system[1].text;
console.log(prof.split('SKILL MEMORY')[1].split('\n').slice(0, 6).map(l => '   | ' + l).join('\n'));
ok(/Due for a warm-up today, most at risk first: Multi-step percent problems/.test(prof), 'due skill offered as a warm-up');
ok(/OWNED \(Execution Mode, first-try bonus applies\): Area of a circle/.test(prof), 'owned skill listed for Execution Mode');
ok(/Execution Slip: drops the negative when distributing/.test(prof), 'slip guard sees his common slip');
ok(/football yards/.test(prof), 'what-clicked passed on');
ok(/WARM-UP:/.test(calls[0].system[0].text) && /SLIP GUARD/.test(calls[0].system[0].text), 'new rules present');

// Weak-spot quiz is aimed at due and shaky skills.
calls.length = 0;
const q = { class_name: 'Math', skill: 'Percents', question: 'What is 20% of 50?', right: '10', wrong: ['5', '20', '25'], hint: 'Find 10% first.' };
script = [{ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u', name: 'save_quiz', input: { questions: [q, q, q] } }] }];
r = await (await worker.fetch(req('/quiz', { n: 3 }), env)).json();
ok(r.questions.length === 3 && /SKILLS DUE FOR REVIEW OR STILL SHAKY[\s\S]*Multi-step percent problems/.test(calls[0].messages[0].content[0].text), 'weak-spot quiz covers due skills');

// Shared XP route with the data repo.
r = await (await worker.fetch(req('/xp', { add: 25 }), env)).json();
ok(r.data && r.state.arenaXp === 120 && JSON.parse(files['state.json']).arenaXp === 120, '/xp adds arena XP to the saved total');
