// Mistake-to-Mastery Phase 1: logging rules, the Skill Rematch task, twins with answers kept on the relay, outcomes,
// FSRS + Raid Boss reward, the KV safety net, and the parent audit/settings behind the parent password.
import { DatabaseSync } from 'node:sqlite';
import worker from '../relay/worker.js';
import * as M from '../relay/mastery.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

function fakeD1(db, opts = {}) {
  const stmt = sql => {
    let a = [];
    const s = {
      bind: (...x) => { a = x.map(v => (v === undefined ? null : v)); return s; },
      all: async () => { if (opts.fail) throw new Error('D1 limit'); return { results: db.prepare(sql).all(...a) }; },
      first: async () => { if (opts.fail) throw new Error('D1 limit'); return db.prepare(sql).get(...a) ?? null; },
      run: async () => { if (opts.fail) throw new Error('D1 limit'); const r = db.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
    };
    s._run = () => db.prepare(sql).run(...a);
    return s;
  };
  return {
    prepare: stmt,
    batch: async list => { if (opts.fail) throw new Error('D1 limit'); db.exec('BEGIN'); try { const out = list.map(x => x._run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
}

// ---- exact math
ok(M.ratText(M.evalExpr('(3/4)+(1/2)')) === '5/4' && M.ratText(M.evalExpr('8*6')) === '48' && M.ratText(M.evalExpr('2^3-0.5')) === '15/2', 'answers are worked out exactly in code');
let bad = 0; for (const e of ['pi*2', 'alert(1)', '2**', '1/0']) { try { M.evalExpr(e); } catch (x) { bad++; } }
ok(bad === 4, 'words, functions and divide-by-zero are refused');
const P = t => { const r = M.parseNumberAnswer(t); return r ? M.ratText(r) : null; };
ok(P('1 1/4') === '5/4' && P('5/4') === '5/4' && P('1.25') === '5/4' && P('$12.50') === '25/2' && P('40 cm²') === '40' && P('x = 7') === '7' && P('-2.5') === '-5/2' && P('banana') === null, 'his typed answers are read as numbers');

// ---- world
const kv = new Map();
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Kid' }, xp: 0, sessions: 0, mistakes: [], strategies: [] }) };
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
let script = [];
const claude = [];
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) { const req = JSON.parse(init.body); claude.push(req); const n = script.shift(); if (!n) throw new Error('no scripted reply for ' + JSON.stringify(req.tool_choice || req.tools?.map(t => t.name))); return new Response(JSON.stringify(typeof n === 'function' ? n(req) : n), { status: 200 }); }
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) { const path = decodeURIComponent(m[1]); if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 }); files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8'); return new Response('{}', { status: 200 }); }
  throw new Error('unexpected ' + url);
};
const sqlite = new DatabaseSync(':memory:');
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data', PARENT_SECRET: 'dad', KV, MDB: fakeD1(sqlite) };
const call = async (path, method = 'GET', body, secret, e = env) => {
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: Object.assign({ Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, secret ? { 'x-parent-secret': secret } : {}), body: body ? JSON.stringify(body) : undefined }), e);
  return { status: r.status, body: await r.json() };
};
const q = sql => sqlite.prepare(sql).all();
const toolUse = (input, id) => ({ type: 'tool_use', id, name: 'log_mistake', input });
const mistake = (over = {}) => Object.assign({ mode: 'check_my_work', subject: 'Math', skill_code: 'MA.7.NSO.2.2', skill_name: 'x', error_tag: 'concept_gap', problem_text: '3/4 + 1/2', wrong_answer: '4/6' }, over);

// 1) The tutor logs misses through the chat; the app never sees it.
script = [
  { stop_reason: 'tool_use', content: [toolUse(mistake(), 'a'), toolUse(mistake({ subject: 'Language Arts', skill_code: 'OTHER', skill_name: 'Me and my brother as subject', error_tag: 'procedure_error', problem_text: 'Me and my brother went.', wrong_answer: 'Me and my brother' }), 'b'), toolUse(mistake({ error_tag: 'careless_slip', problem_text: '7 x 8', wrong_answer: '54', skill_code: 'MA.7.NSO.2.2' }), 'c')] },
  { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Two spots to fix. Look at your bottoms first.' }] },
];
let r = await call('/chat', 'POST', { messages: [{ role: 'user', content: 'check my work' }], session: 's1' });
ok(r.status === 200 && !/log|mistake/i.test(r.body.reply), 'chat works and he never hears about the log');
ok(claude[0].tools.some(t => t.name === 'log_mistake') && JSON.stringify(claude[0].system).includes('MISTAKE LOG'), 'the tutor gets the log_mistake tool and its rule');
ok(q('SELECT * FROM mistake_events').length === 3, 'all three misses are logged');
const qrows = q('SELECT * FROM skill_queue ORDER BY skill_code');
ok(qrows.length === 2 && qrows.some(x => x.skill_code === 'MA.7.NSO.2.2' && x.skill_name === 'Add, subtract, multiply, divide rational numbers') && qrows.some(x => x.skill_code.startsWith('X.language-arts.')), 'concept and procedure misses join the queue (catalog name or OTHER key); the careless slip does not');

// 2) Same problem again in the same session: no duplicate.
script = [{ stop_reason: 'tool_use', content: [toolUse(mistake(), 'a2')] }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }];
await call('/chat', 'POST', { messages: [{ role: 'user', content: 'again' }], session: 's1' });
ok(q('SELECT * FROM mistake_events').length === 3 && q("SELECT miss_count FROM skill_queue WHERE skill_code='MA.7.NSO.2.2'")[0].miss_count === 1, 'the same miss twice in a session counts once');

// 3) Under the threshold: no task yet. "Done for today" with >= TASK_MIN makes one.
ok(q('SELECT * FROM mastery_tasks').length === 0, 'no rematch yet with 2 queued skills (threshold 3)');
script = [{ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'w', name: 'save_session', input: { class_name: 'Math', mode: 'Check My Work', topic: 'fractions', questions: 2, first_try: 0, after_hint: 1, missed: 1, xp: 10, summary: 'ok', flagged: '', mistakes: [], strategies: [], skills: [], clicked: [] } }] }];
r = await call('/wrapup', 'POST', { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hey' }], minutes: 5 });
ok(r.body.rematch && r.body.rematch.count === 2 && /^Skill Rematch: /.test(r.body.rematch.title), 'Done for today turns the queue into a Skill Rematch');
ok(q("SELECT status FROM skill_queue").every(x => x.status === 'in_task'), 'its skills are marked in_task');

// 4) Only one pending task at a time.
const s2 = await M.maybeCreateTask(env, 1);
ok(s2 === null, 'a second rematch waits until the first is done');

// 5) Active task: no answers, no miss counts.
r = await call('/mastery/active');
ok(r.body.task && r.body.task.count === 2 && r.body.task.items.every(i => !i.ready), 'the card shows the task before twins are built');

// 6) Start: twins. Math twin is computed in code; a twin identical to the original is rejected and rebuilt.
const twinBot = req => {
  const tools = JSON.stringify(req.tools), msg = JSON.stringify(req.messages);
  if (tools.includes('check_key')) return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'k', name: 'check_key', input: { key_is_right: true } }] };
  if (msg.includes('3/4 + 1/2') && !msg.includes('too close')) return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'make_twin', input: { practice_id: 0, question: '3/4 + 1/2', kind: 'number', answer_expr: '3/4+1/2' } }] };
  if (msg.includes('3/4 + 1/2')) return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'make_twin', input: { practice_id: 0, question: 'Sam ate 2/3 of a pizza and then 1/6 more. How much did he eat?', kind: 'number', answer_expr: '2/3+1/6' } }] };
  return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'make_twin', input: { practice_id: 0, question: 'Pick the correct sentence.', kind: 'choice', choices: ['Me and him left.', 'He and I left.', 'Him and I left.'], answer_index: 1 } }] };
};
script = [twinBot, twinBot, twinBot, twinBot, twinBot];
r = await call('/mastery/start', 'POST', {});
const items = r.body.task.items;
const mathItem = items.find(i => i.subject === 'Math'), elaItem = items.find(i => i.subject === 'Language Arts');
ok(mathItem.ready && mathItem.question.startsWith('Sam ate') && mathItem.question !== '3/4 + 1/2', 'the math twin has new numbers, never the original text');
ok(elaItem.ready && elaItem.kind === 'choice' && elaItem.choices.length === 3, 'the grammar twin is a choice question with a checked key');
ok(!JSON.stringify(r.body).includes('twin_answer') && !JSON.stringify(r.body).includes('5/6') && !JSON.stringify(r.body).includes('miss_count'), 'the app never gets the answer or a miss count');
ok(q("SELECT twin_answer FROM mastery_task_items").some(x => JSON.parse(x.twin_answer).value === '5/6'), 'the relay keeps the computed answer (2/3 + 1/6 = 5/6)');

// 7) Rematch help: the tutor sees the twin, not the answer, and gets no log tool.
script = [{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Warm-up first.' }] }];
await call('/chat', 'POST', { messages: [{ role: 'user', content: 'help' }], rematch: mathItem.id, session: 's2' });
const helpReq = claude.at(-1);
ok(JSON.stringify(helpReq.system).includes('Sam ate 2/3') && !JSON.stringify(helpReq.system).includes('5/6') && !helpReq.tools.some(t => t.name === 'log_mistake'), 'Get help: twin question in, answer out, no logging');

// 8) Wrong, then right after help: Hard + raid hit. The ELA one right first try: Good.
r = await call('/mastery/answer', 'POST', { item: mathItem.id, answer: '3/9' });
ok(r.body.result === 'not_yet' && r.body.offerHelp && !r.body.offerSkip, 'a miss says not yet and offers help');
ok(q("SELECT * FROM mistake_events WHERE mode='rematch'").length === 1, 'the rematch miss is logged');
r = await call('/mastery/answer', 'POST', { item: mathItem.id, answer: '10/12' });
ok(r.body.result === 'right' && r.body.mastered.raid_hit === 2 && r.body.reward && r.body.reward.dealt === 2, 'right after help: mastered, +2 raid hit');
let st = JSON.parse(files['state.json']);
ok(st.skills['MA.7.NSO.2.2'] && st.skills['MA.7.NSO.2.2'].rating === 2, 'FSRS gets a Hard review after help');
ok(st.arena.raid.dmg === 2, 'the Raid Boss took the hit');
ok(q("SELECT used_at FROM bossfight_perks").every(x => x.used_at), 'the stored raid hit is marked used');
r = await call('/mastery/answer', 'POST', { item: elaItem.id, choice: 1 });
ok(r.body.result === 'right' && r.body.taskDone, 'right first try finishes the task');
st = JSON.parse(files['state.json']);
const xKey = Object.keys(st.skills).find(k => k.startsWith('X.language-arts.'));
ok(xKey && st.skills[xKey].rating === 3 && st.arena.raid.dmg === 4, 'FSRS Good for a first-try win, raid hit again');
ok(q("SELECT status FROM mastery_tasks")[0].status === 'completed' && q("SELECT status FROM skill_queue").every(x => x.status === 'mastered'), 'task completed, skills mastered');
r = await call('/mastery/active');
ok(r.body.task === null, 'the card disappears');

// 9) Skip puts the skill back in the queue.
for (const p of ['a+b', 'c+d', 'e+f']) await M.logMistake(env, mistake({ skill_code: 'MA.7.AR.2.' + p.length + p[0], skill_name: 'eq ' + p, problem_text: p }), { session: 's3' });
const t2 = q("SELECT * FROM mastery_tasks WHERE status='pending'");
ok(t2.length === 1, '3 queued skills make a new rematch on their own');
const anItem = q("SELECT id, queue_id FROM mastery_task_items WHERE task_id='" + t2[0].id + "' LIMIT 1")[0];
r = await call('/mastery/skip', 'POST', { item: anItem.id });
ok(r.body.ok && q("SELECT status FROM skill_queue WHERE id='" + anItem.queue_id + "'")[0].status === 'queued', 'Skip for now: the skill waits in the queue, no penalty');

// 10) D1 down: the miss waits in KV and is written later, once.
const down = Object.assign({}, env, { MDB: fakeD1(sqlite, { fail: true }) });
const before = q('SELECT * FROM mistake_events').length;
const parked = await M.logMistake(down, mistake({ problem_text: '9 - 12', wrong_answer: '3' }), { session: 's4' });
ok(parked.parked && JSON.parse(kv.get('mastery:pending')).length === 1, 'a failed write is parked in KV');
await M.logMistake(env, mistake({ problem_text: '5 - 8', wrong_answer: '3' }), { session: 's4' });
ok(q('SELECT * FROM mistake_events').length === before + 2 && JSON.parse(kv.get('mastery:pending')).length === 0, 'it is written on the next request');

// 11) Parent audit and settings: parent password only.
r = await call('/parent/mastery/audit');
ok(r.status === 401, 'the family code alone cannot open the audit');
r = await call('/parent/mastery/audit', 'GET', null, 'dad');
ok(r.body.twins.length >= 2 && r.body.twins.some(t => t.original === '3/4 + 1/2' && t.answer === '5/6') && r.body.events.length >= 3, 'the audit shows twins next to the originals, with answers, plus tagged misses');
r = await call('/parent/mastery/vote', 'POST', { kind: 'twin', id: r.body.twins[0].id, vote: -1 }, 'dad');
ok(r.body.ok && q('SELECT vote FROM audit_votes')[0].vote === -1, 'a 👎 is saved');
r = await call('/parent/mastery/settings', 'POST', { settings: { QUEUE_TASK_THRESHOLD: 4, TASK_MAX: 99, NOPE: 1 } }, 'dad');
ok(r.body.settings.QUEUE_TASK_THRESHOLD === 4 && r.body.settings.TASK_MAX === 10 && !('NOPE' in r.body.settings), 'settings save, clamped, unknown keys ignored');
r = await call('/mastery/active');
ok(r.status === 200, 'the student routes stay on the family code');

// 12) Without the MDB binding nothing changes.
const plain = Object.assign({}, env); delete plain.MDB;
script = [{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'hi' }] }];
await call('/chat', 'POST', { messages: [{ role: 'user', content: 'hi' }] }, null, plain);
ok(!claude.at(-1).tools.some(t => t.name === 'log_mistake'), 'no MDB: no log tool');
r = await call('/mastery/active', 'GET', null, null, plain);
ok(r.body.available === false, 'no MDB: the card stays hidden');

// 13) The app: card, dialog, session id, help hand-off and the parent audit.
const { readFileSync } = await import('node:fs');
const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok(home.includes('id="rematchCard" hidden') && home.includes("api('/mastery/active')") && home.includes('Start Rematch'), 'the home page shows the Skill Rematch card when a task is waiting');
ok(home.includes("body: { messages: payloadMessages(), session: sessionId }") || home.includes("session: sessionId"), 'every chat carries a session id');
ok(home.includes('if (rematchHelp) body.rematch = rematchHelp;'), 'Get help sends only the item id; the relay reads the question itself');
ok(!/mistake/i.test(home.slice(home.indexOf('<dialog id="rmDialog"'), home.indexOf('</dialog>', home.indexOf('<dialog id="rmDialog"')))), 'the kid-facing rematch box never says "mistake"');
ok(home.includes("parentApi('/parent/mastery/audit')") && home.includes('id="r-auditBox" hidden'), 'the audit sits behind the parent password');

// 13) Boss Fight misses reach the Skill Rematch queue only when the same skill is missed twice in one fight (spec section 3).
{
  const day = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
  const count = () => q("SELECT COUNT(*) n FROM mistake_events WHERE mode = 'boss_fight'")[0].n;
  const before = count();
  const misses = [
    { i: 0, k: 'X.math.two-step-equations', n: 'Two-step equations', c: 'Math', q: 'Solve for x. 3x + 4 = 19', a: '7', fixed: true },
    { i: 4, k: 'X.math.two-step-equations', n: 'Two-step equations', c: 'Math', q: 'Solve for x. 2x - 1 = 9', a: '4', fixed: true },
    { i: 2, k: 'X.civics.branches', n: 'Branches of government', c: 'Civics', q: 'Who makes laws? Choices: Congress | The President', a: 'The President', fixed: false },
    { i: 5, k: 'X.civics.branches', n: 'Branches of government', c: 'Civics', q: 'Who signs bills? Choices: Congress | The President', a: 'Congress', fixed: true },
    { i: 3, k: 'X.science.cells', n: 'Cells', c: 'Science', q: 'What is the powerhouse of the cell?', a: 'nucleus', fixed: false },
    { i: 6, k: 'X.art.colors', n: 'Color wheel', c: 'Art', q: 'Mix blue and yellow', a: '' },
    { i: 7, k: 'X.art.colors', n: 'Color wheel', c: 'Art', q: 'Mix red and white', a: ' ' },
  ];
  const f = { id: 'fight-miss-0001', date: day, subject: 'mix', hero: 'volt', boss: 'pip', tier: 'rookie', total: 8, firsts: 2, clears: 1, shieldsLeft: 1, won: true, misses };
  let r = await call('/arena', 'POST', { fights: [f] });
  const rows = q("SELECT skill_code, subject, error_tag, wrong_answer, problem_text, session_id FROM mistake_events WHERE mode = 'boss_fight' ORDER BY skill_code");
  ok(r.status === 200 && count() - before === 2, 'only skills missed twice in one fight are logged (a single miss and blank answers are not)');
  ok(rows.some(x => x.skill_code === 'X.math.two-step-equations' && x.error_tag === 'procedure_error' && x.subject === 'Math' && /2x - 1/.test(x.problem_text) && x.session_id === 'fight-fight-miss-0001'), 'both fixed after the hint = procedure error, latest question kept');
  ok(rows.some(x => x.skill_code === 'X.civics.branches' && x.error_tag === 'concept_gap' && x.wrong_answer === 'Congress'), 'one never fixed = concept gap');
  r = await call('/arena', 'POST', { fights: [f] });
  ok(count() === rows.length, 'the same fight sent twice logs nothing new');
  ok(q("SELECT COUNT(*) n FROM skill_queue WHERE skill_code IN ('X.math.two-step-equations','X.civics.branches')")[0].n === 2, 'both skills are in the Skill Rematch queue');
}

// 14) Phases 2 and 3: picture start, cooldowns (easier on return, struggle flag), 2-week retention, perks, Quick Facts,
//     the misread nudge and the weekly summary. A separate student so nothing above changes.
{
  const e2 = Object.assign({}, env, { STUDENT_ID: 'p2' });
  const briefs = [];
  let n = 0;
  const deps = { grade: 7, gradeFor: () => 7, callClaude: async (e, p) => { briefs.push(JSON.stringify(p.messages)); n++; return { content: [{ type: 'tool_use', name: 'make_twin', input: { practice_id: 0, question: 'Twin question number ' + n + ': what is 6 times 7?', kind: 'number', answer_expr: '6*7' } }] }; } };
  for (const k of ['A', 'B', 'C']) await M.logMistake(e2, mistake({ skill_code: 'MA.7.P2.' + k, skill_name: 'Skill ' + k, problem_text: 'orig ' + k }), { session: 'p2' });
  await M.maybeCreateTask(e2, 1);
  let t = await M.startTask(e2, deps);
  const [A, B, C] = ['A', 'B', 'C'].map(k => t.task.items.find(i => i.skill === 'Skill ' + k));
  const qs = code => q("SELECT * FROM skill_queue WHERE student_id = 'p2' AND skill_code = 'MA.7.P2." + code + "'").at(-1);
  // Miss once (miss count reaches the trigger): picture next.
  let a = await M.answerItem(e2, A.id, { text: '41' }, deps);
  ok(a.result === 'not_yet' && a.visual === true && qs('A').status === 'visual_remediation', 'a rematch miss on a skill missed before switches to the picture (Rung 3)');
  ok((await M.helpContext(e2, A.id)).visual === true && (await M.activeTask(e2)).task.items.find(i => i.id === A.id).visual === true, 'Get help and the card both know to start with a picture');
  // Still a miss after the picture: cooldown, Again, parent flag.
  a = await M.answerItem(e2, A.id, { text: '40' }, deps);
  ok(a.result === 'cooling_down' && a.again && a.again.rating === 'again' && qs('A').status === 'cooling_down' && qs('A').cooldown_count === 1, 'still a miss after the picture: the skill cools down, FSRS Again');
  ok(qs('A').cooldown_until > Date.now() + 2.9 * 864e5 && q("SELECT * FROM parent_flags WHERE student_id='p2' AND reason='cooled_down'").length === 1, 'cooldown lasts COOLDOWN_DAYS and is flagged for the parent');
  // Right first try: mastered + retention date.
  a = await M.answerItem(e2, B.id, { text: '42' }, deps);
  ok(a.result === 'right' && qs('B').retention_due_at >= Date.now() + 13.9 * 864e5, 'a mastered skill gets its 2-week retention date');
  // Skip the last: task done, one perk to pick.
  a = await M.skipItem(e2, C.id);
  ok(a.taskDone && q("SELECT * FROM bossfight_perks WHERE student_id='p2' AND kind='perk_choice' AND used_at IS NULL").length === 1, 'clearing the task (skips and cooldowns count) earns one perk choice');
  // Cooldown over: back in the queue one level easier; the twin is written a grade lower.
  sqlite.prepare("UPDATE skill_queue SET cooldown_until = 1 WHERE student_id='p2' AND skill_code='MA.7.P2.A'").run();
  await M.reviveCooldowns(e2.MDB, 'p2');
  ok(qs('A').status === 'queued' && qs('A').difficulty_offset === -1, 'after the cooldown it comes back one level easier');
  await M.maybeCreateTask(e2, 1);
  briefs.length = 0;
  t = await M.startTask(e2, deps);
  ok(briefs.some(b => b.includes('grade 6')), 'the comeback twin is written one grade lower');
  const A2 = t.task.items.find(i => i.skill === 'Skill A');
  await M.answerItem(e2, A2.id, { text: '1' }, deps);
  a = await M.answerItem(e2, A2.id, { text: '2' }, deps);
  ok(a.result === 'cooling_down' && q("SELECT * FROM parent_flags WHERE student_id='p2' AND reason='persistent_struggle'").length === 1, 'a second cooldown flags a possible foundation gap');
  sqlite.prepare("UPDATE skill_queue SET cooldown_until = 1, difficulty_offset = -2 WHERE student_id='p2' AND skill_code='MA.7.P2.A'").run();
  await M.reviveCooldowns(e2.MDB, 'p2');
  ok(qs('A').difficulty_offset === -2, 'never more than 2 levels easier');
  // Retention: due -> a warm-up twin without its answer. A miss = slipped and back in the queue.
  sqlite.prepare("UPDATE skill_queue SET retention_due_at = 1 WHERE student_id='p2' AND skill_code='MA.7.P2.B' AND status='mastered'").run();
  let r1 = await M.retentionDue(e2, deps);
  ok(r1.check && r1.check.question.startsWith('Twin question') && Object.keys(r1.check).sort().join() === 'choices,id,kind,question,subject' && !/answer|value/.test(JSON.stringify(r1)), 'a due skill shows one warm-up twin, never its answer');
  ok((await M.retentionDue(e2, deps)).check.id === r1.check.id, 'the same warm-up until it is answered');
  a = await M.answerRetention(e2, r1.check.id, { text: '7' }, deps);
  ok(a.result === 'slipped' && a.again && q("SELECT * FROM skill_queue WHERE student_id='p2' AND skill_code='MA.7.P2.B' AND status='queued'").length === 1, 'a slipped skill goes back in the queue (concept gap), FSRS Again');
  ok((await M.answerRetention(e2, r1.check.id, { text: '42' }, deps)).already, 'a warm-up counts once');
  // Perks: a color (once per fighter+color), a shield spent once.
  let pk = await M.perks(e2);
  const choice = pk.choices[0];
  ok(!(await M.claimPerk(e2, choice, 'color', 'nobody', 'crimson', ['volt'])).ok && !(await M.claimPerk(e2, choice, 'color', 'volt', 'plaid', ['volt'])).ok, 'unknown fighters and colors are refused');
  pk = await M.claimPerk(e2, choice, 'color', 'volt', 'crimson', ['volt']);
  ok(pk.ok && pk.colors.includes('volt:crimson') && !pk.choices.includes(choice), 'a perk can unlock a fighter color');
  ok(!(await M.claimPerk(e2, choice, 'shield')).ok, 'a perk choice is used once');
  sqlite.prepare("INSERT INTO bossfight_perks (id, student_id, kind, source_item_id, created_at) VALUES ('pc2', 'p2', 'perk_choice', 'task:x', 1)").run();
  pk = await M.claimPerk(e2, 'pc2', 'shield');
  ok(pk.ok && pk.shields.length === 1, 'or a 2nd-chance shield');
  ok((await M.useShield(e2, pk.shields[0])).ok && !(await M.useShield(e2, pk.shields[0])).ok, 'a shield is spent once');
  // Quick Facts.
  ok(M.factKey('mul: 7 × 8') === 'mul:7x8' && M.factKey('div:56/8') === 'div:56/8' && M.factKey('div:57/8') === null && M.factKey('sub:3-9') === null && M.factKey('pow:2^3') === null, 'only real basic facts become Quick Facts');
  await M.logMistake(e2, mistake({ error_tag: 'careless_slip', fact_key: 'mul:7x8', problem_text: '7 x 8 in a word problem', wrong_answer: '54' }), { session: 'qf' });
  let round = await M.factsRound(e2);
  ok(round.facts.length === 1 && round.facts[0].q === '7 × 8' && !JSON.stringify(round).includes('56'), 'a fact slip becomes a Quick Fact, answer kept on the relay');
  ok((await M.answerFact(e2, 'mul:7x8', '56', 900, '2026-12-16')).result === 'right' && !(await M.answerFact(e2, 'mul:7x8', '56', 800, '2026-12-16')).retired, 'right answers build a streak');
  a = await M.answerFact(e2, 'mul:7x8', '56', 700, '2026-12-17');
  ok(a.retired && (await M.factsCount(e2)) === 0, '3 in a row over 2 different days retires the fact');
  await M.logMistake(e2, mistake({ error_tag: 'careless_slip', fact_key: 'add:9+6', problem_text: 'p1', wrong_answer: '14' }), { session: 'qf2' });
  a = await M.answerFact(e2, 'add:9+6', '16', 0, '2026-12-17');
  ok(a.result === 'not_yet' && a.promoted && q("SELECT * FROM skill_queue WHERE student_id='p2' AND skill_code='FACT.add'").length === 1, 'a fact missed FACT_PROMOTE_AFTER times moves to the skill queue');
  ok(q("SELECT * FROM parent_flags WHERE student_id='p2' AND reason='fact_promoted'").length === 1, 'and is flagged for the parent');
  // Misread nudge: once per misread.
  await M.logMistake(e2, mistake({ error_tag: 'misread_prompt', problem_text: 'read me', wrong_answer: 'x' }), { session: 'mr' });
  ok(await M.takeMisreadNudge(e2) && !(await M.takeMisreadNudge(e2)), 'a misread gets one habit nudge next session');
  // Weekly summary.
  const w = await M.weekSummary(e2, Date.now() - 7 * 864e5, Date.now() + 864e5);
  ok(w.cooled.length === 2 && w.struggle.join() === 'Skill A' && w.facts.length === 1 && w.misreads === 1 && w.retention.checked === 1 && w.retention.held === 0, 'the weekly summary has cooldowns, struggles, facts, misreads and retention');
}
// 15) Routes: the card hears about Quick Facts and perks; the misread nudge reaches the tutor once.
{
  await M.logMistake(env, mistake({ error_tag: 'careless_slip', fact_key: 'mul:6x7', problem_text: 'six sevens', wrong_answer: '48' }), { session: 'r15' });
  let r = await call('/mastery/active');
  ok(r.body.facts === 1 && typeof r.body.perkChoices === 'number', '/mastery/active reports Quick Facts and perk choices');
  r = await call('/mastery/facts');
  ok(r.body.facts[0].q === '6 × 7', '/mastery/facts gives the round');
  await M.logMistake(env, mistake({ error_tag: 'misread_prompt', problem_text: 'read', wrong_answer: 'y' }), { session: 'r15' });
  script = [{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Quick habit: underline what the question asks. Hi!' }] }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi!' }] }];
  await call('/chat', 'POST', { messages: [{ role: 'user', content: 'hi' }], session: 'n1' });
  ok(JSON.stringify(claude.at(-1).system).includes('HABIT NUDGE'), 'the first message after a misread carries the nudge');
  await call('/chat', 'POST', { messages: [{ role: 'user', content: 'hi again' }], session: 'n2' });
  ok(!JSON.stringify(claude.at(-1).system).includes('HABIT NUDGE'), 'only once');
}
