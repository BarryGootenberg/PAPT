// Weekly Health + Power + profile cosmetics (relay/health.js): scoring rules, floor/cap, heals, banking, permanent
// unlocks, the loadout check, the parent report lines, and the routes (parent try-out never writes a loadout).
import { DatabaseSync } from 'node:sqlite';
import * as H from '../relay/health.js';
import * as M from '../relay/mastery.js';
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

// ---- pure scoring
const W = '2026-W51';
const R = H.weekRange(W);
ok(H.mondayOf(W) === '2026-12-14' && R.end - R.start === 7 * 864e5, 'week 51 of 2026 starts Monday Dec 14 (Florida midnight)');
ok(H.prevWeek('2026-W01') === '2025-W52' && H.prevWeek(W) === '2026-W50', 'previous week works across the new year');
const ev = (i, code, tag = 'concept_gap') => ({ id: 'e' + i, at: R.start + i * 3600e3, skill_code: code, skill_name: code + ' skill', subject: 'Math', error_tag: tag });
let s = H.score([ev(1, 'A')], [], R);
ok(s.health === 100 && s.repeats === 0, 'a first miss costs nothing');
s = H.score([ev(1, 'A'), ev(2, 'A')], [], R);
ok(s.health === 95 && s.repeats === 1, '2nd miss on the same skill: −5');
s = H.score([ev(1, 'A'), ev(2, 'A'), ev(3, 'A'), ev(4, 'A')], [], R);
ok(s.health === 75, '3rd and later: −10 each');
s = H.score([ev(1, 'B', 'careless_slip'), ev(2, 'B', 'careless_slip'), ev(3, 'C', 'misread_prompt'), ev(4, 'C', 'misread_prompt')], [], R);
ok(s.health === 94 && s.carelessRepeats === 2, 'repeated careless slips and misreads cost 3');
s = H.score([ev(1, 'A'), ev(2, 'B'), ev(3, 'C')], [], R);
ok(s.health === 100, 'different skills missed once each: no damage');
const many = []; for (let i = 0; i < 30; i++) many.push(ev(i, 'A'));
s = H.score(many, [], R);
ok(s.health === 20, 'health never drops below 20 (no knockout)');
s = H.score(many, [{ id: 'h1', at: R.start + 40 * 3600e3, skill_code: 'A', skill_name: 'A skill' }], R);
ok(s.health === 25 && s.heals === 1, 'a rematch win heals 5, even from the floor');
s = H.score([], [{ id: 'h', at: R.start + 1000, skill_code: 'A' }], R);
ok(s.health === 100, 'healing never goes above 100');
s = H.score([ev(1, 'A'), ev(2, 'A'), ev(30, 'A')], [], R);
ok(s.days.length === 7 && s.days[0] === 95 && s.days[1] === 85 && s.days[6] === 85, 'health by day carries forward');
ok(H.bankValue({ health: 80, repeats: 2 }) === 80 && H.bankValue({ health: 100, repeats: 0 }) === 125, 'a clean week banks +25 Power');
s = H.score([ev(1, 'A'), ev(2, 'A'), ev(3, 'A'), ev(4, 'B'), ev(5, 'B')], [], R);
ok(s.drains[0].skill_code === 'A' && s.drains[0].lost === 15 && s.drains[1].lost === 5, 'the skills that cost the most come first');

// ---- earned items
let e = H.earned('kid2', 0, [], null);
ok(e.size === 0, 'a new profile starts with nothing');
ok(H.earned('main', 0, [], null).has('frame-copper'), 'his original profile starts with Copper');
e = H.earned('kid2', 650, [{ iso_week: '2026-W51', health: 92, repeats: 1, heals: 0 }], null);
ok(e.has('frame-copper') && e.has('frame-silver') && !e.has('frame-gold') && e.has('crown') && !e.has('badge-sharpshooter'), 'frames by Power, crown for a 90+ week');
e = H.earned('kid2', 0, [{ iso_week: '2026-W51', health: 100, repeats: 0, heals: 0 }, { iso_week: '2026-W52', health: 100, repeats: 0, heals: 0 }, { iso_week: '2026-W53', health: 100, repeats: 0, heals: 0 }], null);
ok(e.has('badge-sharpshooter') && e.has('badge-streak'), 'Sharpshooter and Hot Streak (3 clean weeks in a row)');
e = H.earned('kid2', 0, [{ iso_week: '2026-W51', health: 100, repeats: 0, heals: 0 }, { iso_week: '2026-W53', health: 100, repeats: 0, heals: 0 }, { iso_week: '2027-W01', health: 100, repeats: 0, heals: 0 }], null);
ok(!e.has('badge-streak'), 'a gap breaks the streak');
ok(H.earned('kid2', 0, [], { heals: 3 }).has('badge-comeback'), 'Comeback can be earned during the week');

// ---- D1: banking, card, loadout
const sqlite = new DatabaseSync(':memory:');
const db = fakeD1(sqlite);
await M.ensureSchema(db);
const put = (id, student, at, code, tag = 'concept_gap', mode = 'check_my_work') => sqlite.prepare("INSERT INTO mistake_events (id, idem_key, student_id, mode, subject, skill_code, skill_name, error_tag, problem_text, wrong_answer, created_at) VALUES (?, ?, ?, ?, 'Math', ?, ?, ?, 'p', 'w', ?)").run(id, id, student, mode, code, code + ' skill', tag, at);
const W52 = H.weekRange('2026-W52');
put('a1', 'kid', R.start + 1e6, 'A'); put('a2', 'kid', R.start + 2e6, 'A'); put('a3', 'kid', R.start + 3e6, 'A', 'concept_gap', 'rematch');
put('o1', 'other', R.start + 1e6, 'A'); put('o2', 'other', R.start + 2e6, 'A');
let cur = await H.weekHealth(db, 'kid', W);
ok(cur.health === 95, 'a miss inside a rematch never costs health; other children are separate');
let c = await H.card(db, 'kid', '2026-12-16');
ok(c.health === 95 && c.power === 0 && c.next && c.next.id === 'frame-copper', 'this week shows health; nothing banked yet');
c = await H.card(db, 'kid', '2026-12-22');   // week 52
ok(c.power === 95 && c.health === 100, 'the finished week banks into Power and the new week starts at 100');
const banked = sqlite.prepare("SELECT COUNT(*) AS n FROM health_weeks WHERE student_id = 'kid'").get().n;
await H.card(db, 'kid', '2026-12-23');
ok(banked === 1 && sqlite.prepare("SELECT COUNT(*) AS n FROM health_weeks WHERE student_id = 'kid'").get().n === 1, 'a week banks only once');
c = await H.card(db, 'quiet', '2026-12-22');
ok(c.power === 0, 'a week with no activity banks nothing');
sqlite.prepare("INSERT INTO health_weeks (student_id, iso_week, health, repeats, heals, power, banked_at) VALUES ('kid', '2026-W50', 100, 0, 0, 2500, 1)").run();
c = await H.card(db, 'kid', '2026-12-22');
ok(c.owned.includes('frame-diamond') && c.owned.includes('crown') && c.owned.includes('badge-sharpshooter') && c.next === null, 'Power unlocks every frame; owned items are saved');
ok(c.loadout.frame === 'frame-diamond' && c.loadout.crown === true, 'with no loadout saved he wears his best frame and the crown');
sqlite.prepare("DELETE FROM health_weeks WHERE student_id = 'kid' AND iso_week = '2026-W50'").run();
c = await H.card(db, 'kid', '2026-12-22');
ok(c.owned.includes('frame-diamond'), 'unlocks are permanent, even if Power records change');
let r = await H.saveLoadout(db, 'kid', { frame: 'frame-gold', crown: true, badges: ['badge-sharpshooter', 'badge-streak', 'nope'], sound_pack: 'default' });
ok(r.loadout.frame === 'frame-gold' && r.loadout.badges.length === 1 && r.loadout.badges[0] === 'badge-sharpshooter', 'the loadout keeps only owned items');
r = await H.saveLoadout(db, 'kid2', { frame: 'frame-diamond', crown: true });
ok(r.loadout.frame === null && r.loadout.crown === false, 'items he does not own are refused');
c = await H.card(db, 'kid', '2026-12-22');
ok(c.loadout.frame === 'frame-gold', 'the saved loadout is what he wears');
c = await H.card(db, 'main', '2026-12-16');
ok(H.ITEMS.every(i => c.owned.includes(i.id)) && c.loadout.frame === 'frame-diamond' && c.loadout.crown && c.next === null, 'the 7th grader (main) owns every frame, the crown and every badge from day one, wearing Diamond');
{ const k = await H.card(db, 'k6324c122a9', '2026-12-16');
  ok(!k.owned.includes('frame-diamond') && !k.owned.includes('crown') && !k.owned.includes('frame-copper'), 'another child (the 9th grader) still earns frames, the crown and badges'); }

// ---- report lines
put('b1', 'rep', W52.start + 1e6, 'A'); put('b2', 'rep', W52.start + 2e6, 'A'); put('b3', 'rep', W52.start + 3e6, 'X', 'careless_slip'); put('b4', 'rep', W52.start + 4e6, 'X', 'careless_slip'); put('b5', 'rep', W52.start + 5e6, 'X', 'careless_slip'); put('b6', 'rep', W52.start + 6e6, 'X', 'careless_slip');
put('c1', 'rep', R.start + 1e6, 'A'); put('c2', 'rep', R.start + 2e6, 'A');
let lines = (await H.reportLines(db, 'rep', '2026-W52')).join('\n');
ok(/## Health this week/.test(lines) && /Finished at 86 of 100/.test(lines), 'report: finishing health');
ok(/Recurring two weeks in a row: A skill/.test(lines) && /Rushing: 3/.test(lines), 'report: recurring skill and rushing flags');
lines = (await H.reportLines(db, 'clean', '2026-W52')).join('\n');
ok(lines === '', 'no section for a week with nothing to report');

// ---- routes
const kv = new Map();
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', PARENT_SECRET: 'dad', KV, MDB: db };
const call = async (path, method = 'GET', body, secret) => {
  const res = await worker.fetch(new Request('https://relay' + path, { method, headers: Object.assign({ Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, secret ? { 'x-parent-secret': secret } : {}), body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, body: await res.json() };
};
let g = await call('/profile/card');
ok(g.status === 200 && typeof g.body.health === 'number' && typeof g.body.power === 'number' && Array.isArray(g.body.items), 'GET /profile/card works');
g = await call('/profile/loadout', 'POST', { frame: 'frame-copper' });
ok(g.status === 200 && g.body.ok && g.body.loadout.frame === 'frame-copper', 'POST /profile/loadout saves');
g = await call('/profile/loadout', 'POST', { frame: null }, 'dad');
ok(g.status === 200 && g.body.sandbox === true && (await H.card(db, 'main', '2026-12-16')).loadout.frame === 'frame-copper', 'a parent trying the app never changes the loadout');

// Fighter colors: every color on every fighter for the 7th grader only (relay/unlocks.js)
{
  const { allUnlocked } = await import('../relay/unlocks.js');
  ok(allUnlocked('main') && !allUnlocked('k6324c122a9') && !allUnlocked(''), 'only the 7th grader has everything unlocked');
  const P = await import('../relay/progress.js');
  const pm = await M.perks({ MDB: db, STUDENT_ID: 'main' });
  const pk = await M.perks({ MDB: db, STUDENT_ID: 'k6324c122a9' });
  ok(pm.colors.length === (P.MALE_IDS.length + P.FEMALE_IDS.length) * M.COLORS.length, 'the 7th grader has all ' + pm.colors.length + ' fighter colors');
  ok(pk.colors.length === 0, 'the 9th grader starts with no fighter colors');
}
