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
ok(!/mistake/i.test(home.slice(home.indexOf('<dialog id="rmDialog"'), home.indexOf('<dialog id="soonDialog"'))), 'the kid-facing rematch box never says "mistake"');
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
