// The Hideout (relay/hideout.js): open any time by default, the parent's daily limit, optional earned breaks
// (20 min of work → 5 min break, idle never counts, breaks don't stack), Hideout time vs schoolwork per day with the
// "heavy day" pattern and its one inbox note a week, lessons by variant, IRL quests with the parent's ✅, speedrun PBs,
// the report lines, and the routes (a parent trying it never writes; nothing touches XP or Health).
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
const MIN = 60000;

// ---------------------------------------------------------------- pure rules
{
  ok(HO.DEFAULTS.mode === 'open' && HO.DEFAULTS.daily_limit_min === 0, 'default: open any time, no daily limit');
  const OPEN = { mode: 'open', daily_limit_min: 0, work_min: 20, break_min: 5 };
  const EARN = Object.assign({}, OPEN, { mode: 'earned' });
  const LIM = Object.assign({}, OPEN, { daily_limit_min: 30 });
  ok(HO.creditFor(null, 1000).start === true, 'the first call starts a clock and counts nothing');
  ok(HO.creditFor({ last_credit_at: 1000, break_until: 0 }, 1000 + MIN).add === MIN, 'a call a minute after the last counts the minute');
  ok(HO.creditFor({ last_credit_at: 1000, break_until: 0 }, 1000 + 5 * MIN).add === 0, 'a 5-minute gap counts nothing (idle never counts)');
  ok(HO.creditFor({ last_credit_at: 1000, break_until: 0 }, 6000).write === false, 'gaps under 15 s are left to add up (fewer writes)');
  ok(HO.creditFor({ last_credit_at: 1000, break_until: 999999 }, 60000).write === false, 'no work counts during a break');
  let st = HO.statusOf(null, OPEN, 0, null);
  ok(st.open && !st.ready && st.left_ms === null && st.mode === 'open', 'open mode: open with no work done, no limit');
  st = HO.statusOf(null, LIM, 0, { hideout_ms: 12 * MIN, work_ms: 0 });
  ok(st.open && st.left_ms === 18 * MIN && !st.over_limit, 'with a 30-min limit: 18 minutes left after 12');
  st = HO.statusOf(null, LIM, 0, { hideout_ms: 31 * MIN, work_ms: 0 });
  ok(!st.open && st.over_limit && st.in_grace, 'limit reached: closed, but the step on screen can still be saved');
  st = HO.statusOf(null, LIM, 0, { hideout_ms: 40 * MIN, work_ms: 0 });
  ok(!st.open && !st.in_grace, 'well past the limit: closed for the day');
  st = HO.statusOf({ work_ms: 19 * MIN, break_until: 0 }, EARN, 0, null);
  ok(!st.ready && !st.open, 'earned breaks: 19 minutes of work → not ready, closed');
  st = HO.statusOf({ work_ms: 45 * MIN, break_until: 0 }, EARN, 0, null);
  ok(st.ready && st.work_ms === st.need_ms, 'earned breaks: 20+ minutes → ready (breaks don\'t stack)');
  st = HO.statusOf({ work_ms: 0, break_until: 10000 }, EARN, 5000, null);
  ok(st.on_break && st.open && st.break_ends_at === 10000, 'on a break: open, with the end time');
  st = HO.statusOf({ work_ms: 0, break_until: 10000 }, EARN, 10000 + MIN, null);
  ok(!st.open && st.in_grace, 'just after a break: closed, but the step on screen can still be saved');
  st = HO.statusOf({ work_ms: 45 * MIN, break_until: 0 }, Object.assign({}, EARN, { daily_limit_min: 30 }), 0, { hideout_ms: 30 * MIN });
  ok(!st.ready && st.over_limit, 'a daily limit wins over a ready break');
  const c = HO.cleanSettings({ mode: 'party', daily_limit_min: '999', work_min: '1', break_min: 999 });
  ok(c.mode === 'open' && c.daily_limit_min === 240 && c.work_min === 5 && c.break_min === 30, 'settings are checked and clamped (limit 0–240, work 5–120, break 1–30)');
  ok(HO.isHeavy({ hideout_ms: 20 * MIN, work_ms: 10 * MIN }) && !HO.isHeavy({ hideout_ms: 10 * MIN, work_ms: 0 }) && !HO.isHeavy({ hideout_ms: 30 * MIN, work_ms: 40 * MIN }), 'a heavy day: 15+ Hideout minutes and more than schoolwork');
  ok(HO.skillId('Kitchen.Scrambled-Eggs').id === 'kitchen.scrambled-eggs' && HO.skillId('work.resume-interview').branch === 'work', 'skill ids are normalized (Work & Social is "work")');
  ok(await throwsCode(() => HO.skillId('xp.free-points'), 'bad_skill') && await throwsCode(() => HO.skillId('kitchen.'), 'bad_skill'), 'unknown branches and bad ids are refused');
}

// ---------------------------------------------------------------- D1: open mode, time tracking, the pattern alert, the limit
{
  const db = fakeD1(new DatabaseSync(':memory:'));
  const mon = Date.UTC(2026, 11, 14, 21, 0);   // Monday 4 PM Florida
  let r = await HO.learn(db, 'kid', 'home.fold-shirt', 't-shirt', mon);
  ok(r.ok && r.new, 'open mode: a lesson saves with no work done first');
  // Monday: 10 min of schoolwork, then 25 min in the Hideout → heavy day 1, no note yet.
  for (let i = 0; i <= 10; i++) await HO.credit(db, 'kid', mon + i * MIN);
  let alert = null;
  for (let i = 0; i <= 25; i++) alert = (await HO.creditHideout(db, 'kid', mon + 20 * MIN + i * MIN)) || alert;
  const d1 = await db.prepare('SELECT * FROM hideout_days WHERE student_id = ?').bind('kid').first();
  ok(d1.work_ms === 10 * MIN && d1.hideout_ms === 25 * MIN, 'schoolwork and Hideout minutes are counted per day');
  ok(!alert, 'one heavy day: no note (a pattern needs it to repeat)');
  // Tuesday: heavy again → one note.
  const tue = mon + 864e5;
  const notes = [];
  for (let i = 0; i <= 20; i++) { const a = await HO.creditHideout(db, 'kid', tue + i * MIN); if (a) notes.push(a); }
  ok(notes.length === 1 && notes[0].alert.days.length === 2, 'the 2nd heavy day in the week sends one note, listing both days');
  // Wednesday: heavy again → no second note this week.
  for (let i = 0; i <= 20; i++) { const a = await HO.creditHideout(db, 'kid', tue + 864e5 + i * MIN); if (a) notes.push(a); }
  ok(notes.length === 1, 'only one note a week');
  const st0 = await HO.status(db, 'kid', tue + 864e5 + 30 * MIN);
  ok(st0.today_work_ms === 0 && st0.today_hideout_ms === 20 * MIN, 'Hideout time never counts as schoolwork');

  const kids = [{ id: 'kid', name: 'Ari', avatar: '🦊' }];
  let pv = await HO.parentView(db, kids, tue + 864e5 + 40 * MIN);
  ok(pv.kids[0].week.hideout_min === 65 && pv.kids[0].week.work_min === 10 && pv.kids[0].heavy_days.length === 3 && pv.kids[0].today.hideout_min === 20, 'Parent Center: today and this week, Hideout vs schoolwork, heavy days');
  const lines = (await HO.reportLines(db, 'kid', HO.weekOf(mon))).join('\n');
  ok(lines.includes('Time in the Hideout: 65 min (schoolwork in Tutr: 10 min)') && /More Hideout than schoolwork on 3 days: Mon \(25 vs 10 min\), Tue/.test(lines), 'weekly report: total minutes and each heavy day');
  ok(!/\bXP\b|power|health|level/i.test(lines), 'the Hideout report never mentions XP, Power, Health or levels');

  // The parent sets a 30-minute daily limit.
  await HO.parentRoute(db, 'POST', { action: 'settings', settings: { daily_limit_min: 30 } }, kids);
  const thu = mon + 3 * 864e5;
  for (let i = 0; i <= 29; i++) await HO.creditHideout(db, 'kid', thu + i * MIN);
  let st = await HO.status(db, 'kid', thu + 29 * MIN);
  ok(st.open && st.left_ms === MIN, 'limit 30: open with one minute left');
  for (let i = 30; i <= 31; i++) await HO.creditHideout(db, 'kid', thu + i * MIN);
  st = await HO.status(db, 'kid', thu + 31 * MIN);
  ok(!st.open && st.over_limit, 'limit reached: the Hideout closes for the day');
  r = await HO.learn(db, 'kid', 'home.fold-shirt', 'button-down', thu + 31 * MIN);
  ok(r.ok, 'the lesson on screen can still be finished right after');
  for (let i = 32; i <= 40; i++) await HO.creditHideout(db, 'kid', thu + i * MIN);
  ok(await throwsCode(() => HO.learn(db, 'kid', 'home.tie-a-tie', 'four-in-hand', thu + 40 * MIN), 'limit'), 'later that day nothing more saves');
  ok((await HO.status(db, 'kid', thu + 864e5)).open, 'a new day: open again');
}

// ---------------------------------------------------------------- D1: earned-break mode
{
  const db = fakeD1(new DatabaseSync(':memory:'));
  await HO.saveSettings(db, { mode: 'earned' });
  const t0 = Date.UTC(2026, 11, 16, 21, 0);
  ok(await throwsCode(() => HO.learn(db, 'kid', 'kitchen.crack-an-egg', 'main', t0), 'closed'), 'earned breaks: closed until a break');
  for (let i = 0; i <= 25; i++) await HO.credit(db, 'kid', t0 + i * MIN);
  let st = await HO.status(db, 'kid', t0 + 25 * MIN);
  ok(st.ready && st.work_ms === 20 * MIN, '25 minutes of heartbeats earns the break');
  const tb = t0 + 26 * MIN;
  st = await HO.startBreak(db, 'kid', tb);
  ok(st.on_break && st.break_ends_at === tb + 5 * MIN && (await HO.status(db, 'kid', tb)).work_ms === 0, 'starting the break gives 5 minutes and resets the work counter');
  await HO.credit(db, 'kid', tb + MIN);
  ok((await HO.status(db, 'kid', tb + MIN)).work_ms === 0, 'calls during the break add no work');
  let r = await HO.learn(db, 'kid', 'kitchen.crack-an-egg', 'main', tb + MIN);
  ok(r.ok && r.new, 'a lesson finished on the break is saved');
  r = await HO.learn(db, 'kid', 'kitchen.crack-an-egg', 'main', tb + MIN + 10000);
  ok(r.ok && !r.new, 'finishing it again changes nothing');
  ok(await throwsCode(() => HO.askQuest(db, 'kid', 'fixer.tie-shoes', 'Tie shoes', tb + 80000), 'not_learned'), 'a quest needs its lesson first');
  const q = await HO.askQuest(db, 'kid', 'kitchen.crack-an-egg', 'Crack 3 eggs with no shell', tb + 90000);
  const q2 = await HO.askQuest(db, 'kid', 'kitchen.crack-an-egg', 'again', tb + 95000);
  ok(q.status === 'pending' && q2.again && q2.id === q.id, '"I did it" waits for the parent, once');
  let sr = await HO.speedrun(db, 'kid', 'fixer.tie-shoes', 41000, tb + 100000);
  ok(sr.first && sr.pb, 'first speedrun sets the PB');
  sr = await HO.speedrun(db, 'kid', 'fixer.tie-shoes', 45000, tb + 110000);
  ok(!sr.pb && sr.best_ms === 41000 && sr.runs === 2, 'a slower run keeps the PB');
  sr = await HO.speedrun(db, 'kid', 'fixer.tie-shoes', 33000, tb + 120000);
  ok(sr.pb && sr.best_ms === 33000, 'a faster run is a new PB');
  ok(await throwsCode(() => HO.speedrun(db, 'kid', 'fixer.tie-shoes', 200, tb + 130000), 'bad_time'), 'impossible times are refused');
  r = await HO.learn(db, 'kid', 'home.fold-a-shirt', 't-shirt', tb + 7 * MIN);
  ok(r.ok, 'a step finished in the grace minutes after the break is still saved');
  r = await HO.learn(db, 'kid', 'home.fold-a-shirt', 'button-down', tb + 7 * MIN + 1000);
  ok(r.ok && r.new && r.variant === 'button-down', 'each variant is its own star on the same card');
  ok(await throwsCode(() => HO.learn(db, 'kid', 'home.fold-a-shirt', 'Bad Variant!', tb + 7 * MIN), 'bad_variant'), 'bad variant ids are refused');
  ok(await throwsCode(() => HO.learn(db, 'kid', 'home.make-the-bed', 'main', tb + 15 * MIN), 'closed'), 'after the grace minutes it waits for the next break');
  ok(await throwsCode(() => HO.startBreak(db, 'kid', tb + 15 * MIN), 'not_ready'), 'a new break needs another 20 minutes of work');
  const kids = [{ id: 'kid', name: 'Ari', avatar: '🦊' }];
  let pv = await HO.parentView(db, kids, tb + 16 * MIN);
  ok(pv.pending.length === 1 && pv.pending[0].name === 'Ari' && pv.kids[0].breaks_week === 1 && pv.kids[0].learned_week === 2, 'Parent Center: quests to confirm, breaks and skills this week');
  await HO.parentRoute(db, 'POST', { action: 'decide', id: q.id, ok: true }, kids, tb + 17 * MIN);
  pv = await HO.parentView(db, kids, tb + 18 * MIN);
  ok(pv.pending.length === 0 && pv.kids[0].quests_week === 1, 'the parent\'s ✅ confirms the quest');
  ok(await throwsCode(() => HO.decideQuest(db, q.id, false), 'gone'), 'a quest is answered once only');
  const lines = (await HO.reportLines(db, 'kid', HO.weekOf(tb))).join('\n');
  ok(lines.includes('Earned breaks taken: 1') && lines.includes('crack an egg') && lines.includes('Crack 3 eggs'), 'weekly report: breaks, new skills, confirmed quests');
  ok((await HO.reportLines(db, 'nobody', HO.weekOf(tb))).length === 0, 'no Hideout paragraph for a week with nothing in it');
  await HO.parentRoute(db, 'POST', { action: 'settings', settings: { mode: 'open' } }, kids);
  ok((await HO.status(db, 'kid', tb + 60 * MIN)).open, 'switching back to open opens it without a break');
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
  const work = () => sqlite.prepare('SELECT work_ms FROM hideout_state WHERE student_id = ?').get('main');
  const day = () => sqlite.prepare('SELECT work_ms, hideout_ms FROM hideout_days WHERE student_id = ?').get('main') || { work_ms: 0, hideout_ms: 0 };
  const back = ms => { sqlite.prepare('UPDATE hideout_state SET last_credit_at = last_credit_at - ? WHERE student_id = ?').run(ms, 'main'); try { sqlite.prepare('UPDATE hideout_clock SET last_hide_at = last_hide_at - ? WHERE student_id = ?').run(ms, 'main'); } catch (e) { /* not made yet */ } };

  await call('/activity', { method: 'POST', token: tok });
  ok(work() && work().work_ms === 0, 'the first heartbeat starts the work clock');
  back(MIN);
  await call('/activity', { method: 'POST', token: tok });
  ok(work().work_ms >= 59000 && day().work_ms >= 59000, 'a heartbeat a minute later counts as a minute of schoolwork');
  const w0 = work().work_ms;
  await call('/activity?h=1', { method: 'POST', token: tok });
  back(MIN);
  await call('/activity?h=1', { method: 'POST', token: tok });
  back(MIN);
  await call('/hideout/state', { token: tok });
  ok(work().work_ms === w0, 'time in the Hideout never counts as schoolwork');
  ok(day().hideout_ms >= 2 * 59000, 'but it is counted as Hideout time (its heartbeat and its calls)');

  let st = await call('/hideout/state', { token: tok });
  ok(st.status === 200 && st.body.available && st.body.status.open && st.body.status.mode === 'open', 'state: open any time by default');
  let r = await call('/hideout/learn', { method: 'POST', token: tok, body: { skill: 'kitchen.crack-an-egg', variant: 'main' } });
  ok(r.status === 200 && r.body.new, 'a lesson saves any time');
  r = await call('/parent/hideout', { method: 'POST', secret: 'dad', body: { action: 'settings', settings: { mode: 'earned' } } });
  ok(r.status === 200 && r.body.settings.mode === 'earned', 'the parent switches on earned breaks');
  r = await call('/hideout/learn', { method: 'POST', token: tok, body: { skill: 'home.make-the-bed' } });
  ok(r.status === 403 && r.body.code === 'closed', 'now lessons wait for a break');
  r = await call('/hideout/break', { method: 'POST', token: tok });
  ok(r.status === 409 && r.body.code === 'not_ready', 'a break can\'t start early');
  sqlite.prepare('UPDATE hideout_state SET work_ms = ? WHERE student_id = ?').run(20 * MIN, 'main');
  r = await call('/hideout/break', { method: 'POST', token: tok });
  ok(r.status === 200 && r.body.status.on_break, 'after 20 minutes the break starts');
  r = await call('/hideout/quest', { method: 'POST', token: tok, body: { skill: 'kitchen.crack-an-egg', title: 'Crack 3 eggs' } });
  ok(r.status === 200 && r.body.status === 'pending', 'the quest goes to the parent');
  r = await call('/hideout/speedrun', { method: 'POST', token: tok, body: { skill: 'fixer.tie-shoes', ms: 30000 } });
  ok(r.status === 200 && r.body.pb, 'speedrun saved');
  r = await call('/parent/hideout', { token: tok });
  ok(r.status === 401, 'a student can\'t open the parent Hideout screen');
  r = await call('/parent/hideout', { secret: 'dad' });
  ok(r.status === 200 && r.body.pending.length === 1 && r.body.kids[0].name === 'Ari' && r.body.kids[0].today, 'the parent sees the quest and today\'s minutes');
  r = await call('/parent/hideout', { method: 'POST', secret: 'dad', body: { action: 'decide', id: r.body.pending[0].id, ok: true } });
  ok(r.status === 200 && r.body.pending.length === 0 && r.body.kids[0].quests_week === 1, 'the parent confirms it');
  r = await call('/parent/hideout', { method: 'POST', secret: 'dad', body: { action: 'settings', settings: { daily_limit_min: 1, mode: 'open' } } });
  ok(r.body.settings.daily_limit_min === 1, 'the parent sets a daily limit');
  st = await call('/hideout/state', { token: tok });
  ok(st.body.status.over_limit && !st.body.status.open, 'with the limit used up, the Hideout is closed for today');

  const rows = () => sqlite.prepare('SELECT COUNT(*) n FROM hideout_progress').get().n;
  const n0 = rows(), h0 = day().hideout_ms;
  r = await call('/hideout/state', { secret: 'dad', profile: 'main' });
  ok(r.status === 200 && r.body.available === false && r.body.sandbox === true, 'a parent trying the Hideout gets the sandbox');
  r = await call('/hideout/learn', { method: 'POST', secret: 'dad', profile: 'main', body: { skill: 'home.make-the-bed' } });
  ok(rows() === n0 && day().hideout_ms === h0, 'and nothing they do is saved to the child (not even time)');
  const xpTables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('bossfight_perks','health_weeks','cosmetics_owned')").all();
  ok(xpTables.length === 0, 'the Hideout routes created no XP, perk, Health or Power tables');
}
