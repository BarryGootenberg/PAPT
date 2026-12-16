// The Hideout (relay/hideout.js): Earned Break work credit (idle never counts), breaks that don't stack, open/closed
// rules with the grace minutes, lessons, IRL quests with the parent's ✅, speedrun PBs, settings, the report lines,
// and the routes (Hideout calls never count as work; a parent trying it never writes; nothing touches XP or Health).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as HO from '../relay/hideout.js';
import worker from '../relay/worker.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

function fakeD1(db) {
  const stmt = sql => {
    let a = [];
    const s = {
      bind: (...x) => { a = x.map(v => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v)); return s; },
      all: async () => ({ results: db.prepare(sql).all(...a) }),
      first: async () => db.prepare(sql).get(...a) ?? null,
      run: async () => { const r = db.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
    };
    s._run = () => db.prepare(sql).run(...a);
    return s;
  };
  return { prepare: stmt, batch: async list => { db.exec('BEGIN'); try { const out = list.map(x => x._run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
const throwsCode = async (fn, code) => { try { await fn(); return false; } catch (e) { return e instanceof HO.HideoutError && e.code === code; } };

// ---------------------------------------------------------------- pure rules
{
  const S = { work_min: 20, break_min: 5, free_play: false };
  ok(HO.creditFor(null, 1000).start === true, 'the first call starts the clock and counts nothing');
  ok(HO.creditFor({ last_credit_at: 1000, break_until: 0 }, 1000 + 60000).add === 60000, 'a call a minute after the last counts the minute');
  ok(HO.creditFor({ last_credit_at: 1000, break_until: 0 }, 1000 + 5 * 60000).add === 0, 'a 5-minute gap counts nothing (idle never counts)');
  const short = HO.creditFor({ last_credit_at: 1000, break_until: 0 }, 1000 + 5000);
  ok(short.write === false, 'gaps under 15 s are left to add up (fewer writes)');
  ok(HO.creditFor({ last_credit_at: 1000, break_until: 999999 }, 60000).write === false, 'nothing counts during a break');
  let st = HO.statusOf({ work_ms: 19 * 60000, break_until: 0 }, S, 0);
  ok(!st.ready && !st.open && st.work_ms === 19 * 60000, '19 minutes: not ready, Hideout closed');
  st = HO.statusOf({ work_ms: 45 * 60000, break_until: 0 }, S, 0);
  ok(st.ready && st.work_ms === st.need_ms, '20+ minutes: break ready (the ring stops at full, breaks don\'t stack)');
  st = HO.statusOf({ work_ms: 0, break_until: 10000 }, S, 5000);
  ok(st.on_break && st.open && !st.ready && st.break_ends_at === 10000, 'on a break: open, with the end time');
  st = HO.statusOf({ work_ms: 0, break_until: 10000 }, S, 10000 + 60000);
  ok(!st.open && st.in_grace, 'just after a break: closed, but the step on screen can still be saved');
  ok(HO.statusOf(null, Object.assign({}, S, { free_play: true }), 0).open, 'free play opens it any time');
  const c = HO.cleanSettings({ work_min: '1', break_min: 999, free_play: 'true' });
  ok(c.work_min === 5 && c.break_min === 30 && c.free_play === true, 'settings are clamped (5–120 work, 1–30 break)');
  ok(HO.skillId('Kitchen.Scrambled-Eggs').id === 'kitchen.scrambled-eggs' && HO.skillId('work.resume-interview').branch === 'work', 'skill ids are normalized (Work & Social is "work")');
  ok(await throwsCode(() => HO.skillId('xp.free-points'), 'bad_skill') && await throwsCode(() => HO.skillId('kitchen.'), 'bad_skill'), 'unknown branches and bad ids are refused');
}

// ---------------------------------------------------------------- D1 flow
{
  const db = fakeD1(new DatabaseSync(':memory:'));
  const t0 = Date.UTC(2026, 11, 16, 21, 0);
  for (let i = 0; i <= 25; i++) await HO.credit(db, 'kid', t0 + i * 60000);     // 25 minutes of steady heartbeats
  let st = await HO.status(db, 'kid', t0 + 25 * 60000);
  ok(st.ready && st.work_ms === 20 * 60000, '25 minutes of heartbeats earns the break');
  ok(await throwsCode(() => HO.learn(db, 'kid', 'kitchen.crack-an-egg', 'main', t0 + 25 * 60000), 'closed'), 'lessons can\'t be saved before the break starts');
  const tb = t0 + 26 * 60000;
  st = await HO.startBreak(db, 'kid', tb);
  ok(st.on_break && st.break_ends_at === tb + 5 * 60000, 'starting the break gives 5 minutes');
  ok((await HO.status(db, 'kid', tb)).work_ms === 0, 'and resets the work counter');
  await HO.credit(db, 'kid', tb + 60000);
  ok((await HO.status(db, 'kid', tb + 60000)).work_ms === 0, 'calls during the break add no work');
  let r = await HO.learn(db, 'kid', 'kitchen.crack-an-egg', 'main', tb + 60000);
  ok(r.ok && r.new, 'a lesson finished on the break is saved');
  r = await HO.learn(db, 'kid', 'kitchen.crack-an-egg', 'main', tb + 70000);
  ok(r.ok && !r.new, 'finishing it again changes nothing (nothing earned is lost or doubled)');
  ok(await throwsCode(() => HO.askQuest(db, 'kid', 'fixer.tie-shoes', 'Tie shoes', tb + 80000), 'not_learned'), 'a quest needs its lesson first');
  const q = await HO.askQuest(db, 'kid', 'kitchen.crack-an-egg', 'Crack 3 eggs with no shell', tb + 90000);
  ok(q.status === 'pending', '"I did it" waits for the parent');
  const q2 = await HO.askQuest(db, 'kid', 'kitchen.crack-an-egg', 'again', tb + 95000);
  ok(q2.again && q2.id === q.id, 'tapping it twice doesn\'t make a second quest');
  let sr = await HO.speedrun(db, 'kid', 'fixer.tie-shoes', 41000, tb + 100000);
  ok(sr.first && sr.pb && sr.best_ms === 41000, 'first speedrun sets the PB');
  sr = await HO.speedrun(db, 'kid', 'fixer.tie-shoes', 45000, tb + 110000);
  ok(!sr.pb && sr.best_ms === 41000 && sr.runs === 2, 'a slower run keeps the PB');
  sr = await HO.speedrun(db, 'kid', 'fixer.tie-shoes', 33000, tb + 120000);
  ok(sr.pb && sr.best_ms === 33000, 'a faster run is a new PB');
  ok(await throwsCode(() => HO.speedrun(db, 'kid', 'fixer.tie-shoes', 200, tb + 130000), 'bad_time'), 'impossible times are refused');
  // Grace: the break ended 2 minutes ago, the step on screen is still saved; 10 minutes later the Hideout is shut.
  r = await HO.learn(db, 'kid', 'home.fold-a-shirt', 't-shirt', tb + 7 * 60000);
  ok(r.ok, 'a step finished in the grace minutes after the break is still saved');
  r = await HO.learn(db, 'kid', 'home.fold-a-shirt', 'button-down', tb + 7 * 60000 + 1000);
  ok(r.ok && r.new && r.variant === 'button-down', 'each variant is its own star on the same card');
  ok(await throwsCode(() => HO.learn(db, 'kid', 'home.fold-a-shirt', 'Bad Variant!', tb + 7 * 60000), 'bad_variant'), 'bad variant ids are refused');
  ok(await throwsCode(() => HO.learn(db, 'kid', 'home.make-the-bed', 'main', tb + 15 * 60000), 'closed'), 'after the grace minutes it waits for the next break');
  ok(await throwsCode(() => HO.startBreak(db, 'kid', tb + 15 * 60000), 'not_ready'), 'a new break needs another 20 minutes of work');

  const kids = [{ id: 'kid', name: 'Ari', avatar: '🦊' }];
  let pv = await HO.parentView(db, kids, tb + 16 * 60000);
  ok(pv.pending.length === 1 && pv.pending[0].name === 'Ari' && pv.kids[0].breaks_week === 1 && pv.kids[0].learned_week === 2, 'Parent Center: quests to confirm, breaks and skills this week');
  await HO.parentRoute(db, 'POST', { action: 'decide', id: q.id, ok: true }, kids, tb + 17 * 60000);
  pv = await HO.parentView(db, kids, tb + 18 * 60000);
  ok(pv.pending.length === 0 && pv.kids[0].quests_week === 1, 'the parent\'s ✅ confirms the quest');
  ok(await throwsCode(() => HO.decideQuest(db, q.id, false), 'gone'), 'a quest is answered once only');
  await HO.parentRoute(db, 'POST', { action: 'settings', settings: { work_min: 30, free_play: true } }, kids);
  const s = await HO.settings(db);
  ok(s.work_min === 30 && s.break_min === 5 && s.free_play === true, 'the parent can change the settings (others kept)');
  ok((await HO.status(db, 'kid', tb + 60 * 60000)).open, 'free play opens the Hideout without a break');

  const lines = (await HO.reportLines(db, 'kid', HO.weekOf(tb))).join('\n');
  ok(lines.includes('## Hideout') && lines.includes('Earned breaks taken: 1') && lines.includes('crack an egg') && lines.includes('Crack 3 eggs'), 'weekly report: breaks, new skills, confirmed quests');
  ok(!/\bXP\b|power|health|level/i.test(lines), 'the Hideout report never mentions XP, Power, Health or levels');
  ok((await HO.reportLines(db, 'nobody', HO.weekOf(tb))).length === 0, 'no Hideout paragraph for a week with nothing in it');
  const v = await HO.view(db, 'kid', tb + 60 * 60000);
  ok(v.learned.length === 3 && v.learned.some(l => l.variant === 'button-down') && v.quests[0].status === 'confirmed' && v.speedruns[0].best_ms === 33000, 'one call gives the screen everything');
}

// ---------------------------------------------------------------- the module never touches the Boss Fight economy
{
  const src = readFileSync(new URL('../relay/hideout.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  ok(!/arenaXp|bossfight_perks|health_weeks|cosmetics_owned|raid/i.test(src), 'hideout.js reads and writes none of the XP, perk, Health or Power tables');
}

// ---------------------------------------------------------------- through the relay
{
  const sqlite = new DatabaseSync(':memory:');
  const MDB = fakeD1(sqlite);
  const kv = new Map([
    ['profiles', JSON.stringify({ v: 1, list: [{ id: 'main', name: 'Ari', avatar: '🦊', grade: 7, levels: {}, archived: false }] })],
    ['pin:main', JSON.stringify({ pin: '1234', hint: 'dog', v: 'v1', set: '' })],
  ]);
  const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
  const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', PARENT_SECRET: 'dad', ALLOWED_ORIGIN: 'https://x.io', SIGNIN: 'on', KV, MDB };
  globalThis.fetch = async url => { throw new Error('unexpected ' + url); };
  const call = async (path, { method = 'GET', body, token, secret, profile } = {}) => {
    const h = { Origin: 'https://x.io', 'content-type': 'application/json', 'CF-Connecting-IP': '1.1.1.1', 'x-family-code': 'fam' };
    if (token) h['x-session'] = token;
    if (secret) h['x-parent-secret'] = secret;
    if (profile) h['x-profile-id'] = profile;
    const r = await worker.fetch(new Request('https://relay' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const tok = (await call('/signin/student', { method: 'POST', body: { id: 'main', pin: '1234' } })).body.token;
  const back = ms => sqlite.prepare('UPDATE hideout_state SET last_credit_at = last_credit_at - ? WHERE student_id = ?').run(ms, 'main');
  const work = () => sqlite.prepare('SELECT work_ms FROM hideout_state WHERE student_id = ?').get('main');

  await call('/activity', { method: 'POST', token: tok });
  ok(work() && work().work_ms === 0, 'the first heartbeat starts the work clock');
  back(60000);
  await call('/activity', { method: 'POST', token: tok });
  ok(work().work_ms >= 59000, 'a heartbeat a minute later counts as a minute of work');
  const before = work().work_ms;
  back(60000);
  await call('/activity?h=1', { method: 'POST', token: tok });
  back(60000);
  await call('/hideout/state', { token: tok });
  ok(work().work_ms === before, 'time in the Hideout (its heartbeat and its calls) never counts as work');

  let st = await call('/hideout/state', { token: tok });
  ok(st.status === 200 && st.body.available && !st.body.status.ready && !st.body.status.open, 'state: not ready yet, closed');
  let r = await call("/hideout/break", { method: "POST", token: tok });
  ok(r.status === 409 && r.body.code === 'not_ready', 'a break can\'t start early');
  r = await call('/hideout/learn', { method: 'POST', token: tok, body: { skill: 'kitchen.crack-an-egg' } });
  ok(r.status === 403 && r.body.code === 'closed', 'lessons wait for the break');
  sqlite.prepare('UPDATE hideout_state SET work_ms = ? WHERE student_id = ?').run(20 * 60000, 'main');
  r = await call('/hideout/break', { method: 'POST', token: tok });
  ok(r.status === 200 && r.body.status.on_break, 'after 20 minutes the break starts');
  r = await call('/hideout/learn', { method: 'POST', token: tok, body: { skill: 'kitchen.crack-an-egg', variant: 'main' } });
  ok(r.status === 200 && r.body.new, 'a lesson is saved on the break');
  r = await call('/hideout/quest', { method: 'POST', token: tok, body: { skill: 'kitchen.crack-an-egg', title: 'Crack 3 eggs' } });
  ok(r.status === 200 && r.body.status === 'pending', 'the quest goes to the parent');
  r = await call('/hideout/speedrun', { method: 'POST', token: tok, body: { skill: 'fixer.tie-shoes', ms: 30000 } });
  ok(r.status === 200 && r.body.pb, 'speedrun saved');
  r = await call('/parent/hideout', { token: tok });
  ok(r.status === 401, 'a student can\'t open the parent Hideout screen');
  r = await call('/parent/hideout', { secret: 'dad' });
  ok(r.status === 200 && r.body.pending.length === 1 && r.body.kids[0].name === 'Ari', 'the parent sees the quest to confirm');
  r = await call('/parent/hideout', { method: 'POST', secret: 'dad', body: { action: 'decide', id: r.body.pending[0].id, ok: true } });
  ok(r.status === 200 && r.body.pending.length === 0 && r.body.kids[0].quests_week === 1, 'the parent confirms it');

  const rows = () => sqlite.prepare('SELECT COUNT(*) n FROM hideout_progress').get().n;
  const n0 = rows();
  r = await call('/hideout/state', { secret: 'dad', profile: 'main' });
  ok(r.status === 200 && r.body.available === false && r.body.sandbox === true, 'a parent trying the Hideout gets the sandbox');
  r = await call('/hideout/learn', { method: 'POST', secret: 'dad', profile: 'main', body: { skill: 'home.make-the-bed' } });
  ok(rows() === n0, 'and nothing they do is saved to the child');
  const xpTables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('bossfight_perks','health_weeks','cosmetics_owned')").all();
  ok(xpTables.length === 0, 'the Hideout routes created no XP, perk, Health or Power tables');
}
