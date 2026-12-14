// Practice tracking for the parent: right/wrong counts, the daily Progress card, and "is the teaching working".
import worker from '../relay/worker.js';
import * as PR from '../relay/practice.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const today = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const E = (k, r, s, w = 0, v = 0) => ({ k, n: k === 'MA.7.AR.2.2' ? 'Two-step equations' : 'Percents', c: 'Math', r, s, w, v });

// 1) Cleaning what the device sends.
const dirty = PR.cleanLog([E('MA.7.AR.2.2', 'first', 20), { k: 'bad key!', r: 'first' }, { k: 'X.math.ok', r: 'cheat' }, E('X.math.ok', 'hint', 99999, 50, 1)]);
ok(dirty.length === 2 && dirty[1].s === 900 && dirty[1].w === 9 && dirty[1].v === 1, 'bad entries dropped, times and counts capped');

// 2) Teaching works: slow with hints at first, then fast first-try answers after he was taught.
let p = PR.blankPractice(), t = Date.parse('2026-12-01T20:00:00Z');
p = PR.addFight(p, 'f-1', '2026-12-01', t, [E('MA.7.AR.2.2', 'hint', 140, 2), E('MA.7.AR.2.2', 'hint', 120, 1)]).practice;
p = PR.addFight(p, 'f-2', '2026-12-03', t + 2 * 864e5, [E('MA.7.AR.2.2', 'first', 70), E('MA.7.AR.2.2', 'first', 55), E('MA.7.AR.2.2', 'hint', 80, 1)]).practice;
p = PR.addFight(p, 'f-3', '2026-12-05', t + 4 * 864e5, [E('MA.7.AR.2.2', 'first', 35), E('MA.7.AR.2.2', 'first', 30), E('MA.7.AR.2.2', 'first', 28)]).practice;
let c = PR.teachingCheck(p.skills['MA.7.AR.2.2']);
ok(c.verdict === 'working' && c.taughtN === 3, 'faster first-try answers after teaching read as "Working"');
ok(c.cycles.length >= 3 && c.cycles[0].secs > c.cycles[c.cycles.length - 1].secs, 'solve time drops from one teaching cycle to the next');
const line = PR.checkLine(c);
ok(/Two-step equations/.test(line) && /Working/.test(line) && /Time to solve: .*→/.test(line), 'the parent line names the skill, the verdict and the time trend: ' + line);
ok(PR.addFight(p, 'f-3', '2026-12-05', t, [E('MA.7.AR.2.2', 'first', 1)]).dup, 'the same fight is never counted twice');

// 3) Teaching not working: taught again and again, still needs hints.
let q = PR.blankPractice();
for (let i = 0; i < 4; i++) q = PR.addFight(q, 'g-' + i, '2026-12-0' + (i + 1), t + i * 864e5, [E('X.math.percents', 'hint', 100, 2, i > 1 ? 1 : 0), E('X.math.percents', 'miss', 120, 3)]).practice;
c = PR.teachingCheck(q.skills['X.math.percents']);
ok(c.verdict === 'stuck' && /Try a new way/.test(PR.checkLine(c)), 'still needing hints after several explanations reads as "Not working yet" with a suggestion');
ok(c.voice === 2, 'spoken hints are counted per skill');

// 4) Too early: taught once, no attempts since.
let e = PR.addFight(PR.blankPractice(), 'h-1', today, Date.now(), [E('X.math.percents', 'hint', 60, 1)]).practice;
ok(PR.teachingCheck(e.skills['X.math.percents']).verdict === 'early', 'one try is "Too early to tell", not a judgment');

// 5) A tutor session is a teaching moment for its skills, and adds its counts to the day.
e = PR.addSession(e, today, Date.now() + 1000, { questions: 6, first_try: 3, after_hint: 2, missed: 1, skills: [{ code: 'X.math.percents', name: 'Percents', class_name: 'Math' }] }, sk => sk.code);
ok(e.days[today].tq === 6 && e.days[today].sessions === 1 && e.skills['X.math.percents'].taught.length === 2, 'tutor sessions add counts and a teaching moment');

// 6) The Progress card: right and wrong counts, progress and the teaching check. No level talk.
const card = PR.progressCard(e, today, { owned: 2, due: 1 });
ok(/^Today: 6 right, 4 wrong/.test(card.title), 'title gives right and wrong for the day: ' + card.title);
ok(/Boss Fight: 1 questions/.test(card.body) && /Tutor: 1 session, 6 questions/.test(card.body) && /\*\*Is the teaching working\?\*\*/.test(card.body) && !/level/i.test(card.body), 'body has today, progress and the teaching check, and no level-up talk');
ok(PR.progressCard(PR.blankPractice(), today) === null, 'no card on a day with no practice');

// 7) Through the relay: a fight with a question log updates practice.json and one Progress card per day.
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Student' }, xp: 95, arenaXp: 0, sessions: 1, mistakes: [], strategies: [] }) };
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
globalThis.fetch = async (url, init = {}) => {
  const m = String(url).match(/repos\/fam\/data\/contents\/(.*)$/);
  if (!m) throw new Error('unexpected ' + url);
  const path = decodeURIComponent(m[1]);
  if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 });
  files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8');
  return new Response('{}', { status: 200 });
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data', PARENT_SECRET: 'dad' };
const post = (path, body) => worker.fetch(new Request('https://relay' + path, { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: JSON.stringify(body) }), env);
const fight = (id, log) => ({ id, date: today, subject: 'math', hero: 'kai', boss: 'pip', tier: 'rookie', total: log.length, firsts: log.filter(x => x.r === 'first').length, clears: log.filter(x => x.r === 'hint').length, shieldsLeft: 2, won: true, log });
await post('/arena', { add: 40, fights: [fight('fight-prac-0001', [E('MA.7.AR.2.2', 'first', 30), E('MA.7.AR.2.2', 'hint', 90, 2, 1), E('MA.7.AR.2.2', 'first', 40)])] });
await post('/arena', { add: 30, fights: [fight('fight-prac-0002', [E('MA.7.AR.2.2', 'first', 25), E('MA.7.AR.2.2', 'first', 22)])] });
const inbox = JSON.parse(files['inbox.json']).items;
const prog = inbox.filter(i => i.kind === 'progress');
ok(prog.length === 1 && /^Today: 5 right, 2 wrong/.test(prog[0].title), 'two fights, one Progress card that updates: ' + (prog[0] && prog[0].title));
ok(/Play hint" 1 time/.test(prog[0].body), 'the card says when he needed the spoken hint');
ok(!inbox.some(i => /Level up/.test(i.title)), 'crossing a level does not send a level-up message');
ok(!JSON.parse(files['state.json']).practice && JSON.parse(files['practice.json']).skills['MA.7.AR.2.2'].att.length === 5, 'question log is kept in practice.json, not in the state the student device reads');
