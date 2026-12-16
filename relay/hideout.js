// The Hideout: life skills + Earned Break (spec: claude/tutr-hideout-life-skills-spec.md, approved Dec 16 2026).
//
// A second world next to the Boss Fight arena: a loft that fills up as the kid learns real-life skills (folding a
// shirt, cooking eggs, budgeting, phone calls). It is just for fun and real life:
//   - NO XP, no Power, no Health, no fighter unlocks, no Raid hits. Nothing here touches the Boss Fight economy.
//   - Earned Break: 20 minutes of real work opens a 5-minute Hideout break (both set in the Parent Center).
//   - Work time is counted here on the relay, never in the browser. Every signed-in student call (tutor, Boss Fight,
//     rematch, Atlas, Encyclopedia, the 1-minute heartbeat) credits the time since the last credited call, up to 90 s.
//     A longer gap credits nothing, so idle time never counts. Hideout calls never credit work.
//   - Breaks don't stack. Starting a break resets the work counter.
//   - Lesson content lives in the app (life-skills/*.json). The relay only keeps what the kid did, by skill id.
//   - IRL quests wait for a parent's ✅. Speedruns are self-timed personal bests (no leaderboard).
//   - Nothing earned is ever taken away. A parent trying the app and guests never write anything.
//
// D1 (MDB, papt-mastery):
//   hideout_state(student_id, work_ms, last_credit_at, break_until, updated_at)
//   hideout_breaks(student_id, started_at, iso_week)
//   hideout_progress(student_id, skill_id, variant, branch, learned_at)                one row per variant (= one star)
//   hideout_quests(id, student_id, skill_id, title, asked_at, status, decided_at)      status: pending | confirmed | not_yet
//   hideout_speedruns(student_id, skill_id, best_ms, last_ms, runs, updated_at)
//   hideout_settings(key, value)                                                       household-wide

import { isoWeek } from './progress.js';

// Branch ids (names in the app): kitchen (Kitchen), fixer (Fixer), home (Home Base), money (Money), work (Work & Social),
// safety (Survival & Safety).
export const BRANCHES = ['kitchen', 'fixer', 'home', 'money', 'work', 'safety'];
export const DEFAULTS = { work_min: 20, break_min: 5, free_play: false };
export const CREDIT_MAX_MS = 90 * 1000;      // the longest gap between calls that still counts as working
export const CREDIT_MIN_MS = 15 * 1000;      // shorter gaps are left to add up (fewer writes)
export const GRACE_MS = 3 * 60 * 1000;       // after a break ends, the step on screen can still be finished and saved
const WORK_CAP_MS = 8 * 3600 * 1000;
const SKILL_RE = /^([a-z]+)\.[a-z0-9-]{1,60}$/;
const VARIANT_RE = /^[a-z0-9-]{1,40}$/;
const DAY_MS = 864e5;

export class HideoutError extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS hideout_state (student_id TEXT PRIMARY KEY, work_ms INTEGER NOT NULL DEFAULT 0, last_credit_at INTEGER NOT NULL DEFAULT 0, break_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS hideout_breaks (student_id TEXT NOT NULL, started_at INTEGER NOT NULL, iso_week TEXT NOT NULL, PRIMARY KEY (student_id, started_at))',
  'CREATE TABLE IF NOT EXISTS hideout_progress (student_id TEXT NOT NULL, skill_id TEXT NOT NULL, variant TEXT NOT NULL DEFAULT \'main\', branch TEXT NOT NULL, learned_at INTEGER NOT NULL, PRIMARY KEY (student_id, skill_id, variant))',
  'CREATE TABLE IF NOT EXISTS hideout_quests (id TEXT PRIMARY KEY, student_id TEXT NOT NULL, skill_id TEXT NOT NULL, title TEXT NOT NULL, asked_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT \'pending\', decided_at INTEGER)',
  'CREATE INDEX IF NOT EXISTS hideout_quests_status ON hideout_quests (status, asked_at)',
  'CREATE TABLE IF NOT EXISTS hideout_speedruns (student_id TEXT NOT NULL, skill_id TEXT NOT NULL, best_ms INTEGER NOT NULL, last_ms INTEGER NOT NULL, runs INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL, PRIMARY KEY (student_id, skill_id))',
  'CREATE TABLE IF NOT EXISTS hideout_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
];
const ready = new WeakSet();
export async function ensure(db) {
  if (ready.has(db)) return;
  for (const s of SCHEMA) await db.prepare(s).run();
  ready.add(db);
}

const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const floridaDay = t => new Date(t - 5 * 3600 * 1000).toISOString().slice(0, 10);
export const weekOf = t => isoWeek(floridaDay(t));
export function skillId(raw) {
  const id = String(raw || '').trim().toLowerCase();
  const m = SKILL_RE.exec(id);
  if (!m || !BRANCHES.includes(m[1])) throw new HideoutError(400, 'Unknown skill.', 'bad_skill');
  return { id, branch: m[1] };
}
export function variantId(raw) {
  const v = String(raw == null || raw === '' ? 'main' : raw).trim().toLowerCase();
  if (!VARIANT_RE.test(v)) throw new HideoutError(400, 'Unknown variant.', 'bad_variant');
  return v;
}

// ---------------------------------------------------------------- settings
export function cleanSettings(raw) {
  const r = raw || {};
  const int = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  return {
    work_min: int(r.work_min, 5, 120, DEFAULTS.work_min),
    break_min: int(r.break_min, 1, 30, DEFAULTS.break_min),
    free_play: r.free_play === true || r.free_play === 1 || r.free_play === '1' || r.free_play === 'true',
  };
}
export async function settings(db) {
  await ensure(db);
  const { results } = await db.prepare('SELECT key, value FROM hideout_settings').all();
  const raw = {};
  for (const r of results || []) { try { raw[r.key] = JSON.parse(r.value); } catch (e) { /* skip */ } }
  return cleanSettings(Object.assign({}, DEFAULTS, raw));
}
export async function saveSettings(db, raw) {
  await ensure(db);
  const s = cleanSettings(Object.assign({}, await settings(db), raw || {}));
  for (const k of Object.keys(s)) await db.prepare('INSERT INTO hideout_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, JSON.stringify(s[k])).run();
  return s;
}

// ---------------------------------------------------------------- Earned Break
const stateRow = (db, sid) => db.prepare('SELECT * FROM hideout_state WHERE student_id = ?').bind(sid).first();

// Pure: how much work time a call adds, given the last credited call.
export function creditFor(row, now) {
  if (!row || !row.last_credit_at) return { add: 0, write: true, start: true };
  if (row.break_until && now < row.break_until) return { add: 0, write: false };   // on a break: nothing counts
  const gap = now - row.last_credit_at;
  if (gap < 0) return { add: 0, write: false };
  if (gap < CREDIT_MIN_MS) return { add: 0, write: false };                         // let short gaps add up
  return { add: gap <= CREDIT_MAX_MS ? gap : 0, write: true };
}

// Called by the relay after every signed-in student call that is real work.
export async function credit(db, sid, now = Date.now()) {
  if (!db || !sid) return;
  await ensure(db);
  const row = await stateRow(db, sid);
  const c = creditFor(row, now);
  if (!c.write) return;
  if (!row) { await db.prepare('INSERT OR IGNORE INTO hideout_state (student_id, work_ms, last_credit_at, break_until, updated_at) VALUES (?, 0, ?, 0, ?)').bind(sid, now, now).run(); return; }
  await db.prepare('UPDATE hideout_state SET work_ms = MIN(?, work_ms + ?), last_credit_at = ?, updated_at = ? WHERE student_id = ? AND last_credit_at = ?')
    .bind(WORK_CAP_MS, c.add, now, now, sid, row.last_credit_at).run();
}

// Pure: what the Hideout looks like for this kid right now.
export function statusOf(row, s, now) {
  const workMs = row ? row.work_ms : 0;
  const breakUntil = row ? row.break_until : 0;
  const onBreak = Boolean(breakUntil && now < breakUntil);
  const need = s.work_min * 60000;
  return {
    work_min: s.work_min, break_min: s.break_min, free_play: s.free_play,
    work_ms: Math.min(workMs, need), need_ms: need,
    ready: !onBreak && workMs >= need,
    on_break: onBreak, break_ends_at: onBreak ? breakUntil : null,
    in_grace: !onBreak && Boolean(breakUntil) && now < breakUntil + GRACE_MS,
    open: s.free_play || onBreak,
    now,                                   // the relay's clock, so the break timer is right on any device
  };
}
export async function status(db, sid, now = Date.now()) {
  await ensure(db);
  return statusOf(await stateRow(db, sid), await settings(db), now);
}

export async function startBreak(db, sid, now = Date.now()) {
  await ensure(db);
  const s = await settings(db);
  const row = await stateRow(db, sid);
  const st = statusOf(row, s, now);
  if (st.on_break) return st;
  if (!st.ready) {
    if (s.free_play) return st;    // free play: the Hideout is open anyway, no break needed
    throw new HideoutError(409, 'Your break isn\'t ready yet.', 'not_ready');
  }
  const until = now + s.break_min * 60000;
  await db.batch([
    db.prepare('UPDATE hideout_state SET work_ms = 0, break_until = ?, last_credit_at = ?, updated_at = ? WHERE student_id = ?').bind(until, now, now, sid),
    db.prepare('INSERT OR IGNORE INTO hideout_breaks (student_id, started_at, iso_week) VALUES (?, ?, ?)').bind(sid, now, weekOf(now)),
  ]);
  return statusOf(Object.assign({}, row, { work_ms: 0, break_until: until, last_credit_at: now }), s, now);
}

// Saving something in the Hideout is allowed on a break, in free play, or in the grace minutes right after a break.
async function mustBeOpen(db, sid, now) {
  const st = await status(db, sid, now);
  if (!st.open && !st.in_grace) throw new HideoutError(403, 'The Hideout opens on your next break.', 'closed');
  return st;
}

// ---------------------------------------------------------------- progress, quests, speedruns
// One finished variant = one star on the skill's card. Finishing it again changes nothing.
export async function learn(db, sid, raw, variant, now = Date.now()) {
  const { id, branch } = skillId(raw);
  const v = variantId(variant);
  await mustBeOpen(db, sid, now);
  const r = await db.prepare('INSERT OR IGNORE INTO hideout_progress (student_id, skill_id, variant, branch, learned_at) VALUES (?, ?, ?, ?, ?)').bind(sid, id, v, branch, now).run();
  return { ok: true, skill: id, variant: v, new: Boolean(r && r.meta && r.meta.changes) };
}

export async function askQuest(db, sid, raw, title, now = Date.now()) {
  const { id } = skillId(raw);
  await mustBeOpen(db, sid, now);
  const learned = await db.prepare('SELECT 1 FROM hideout_progress WHERE student_id = ? AND skill_id = ?').bind(sid, id).first();
  if (!learned) throw new HideoutError(409, 'Finish the lesson first.', 'not_learned');
  const open = await db.prepare('SELECT id, status FROM hideout_quests WHERE student_id = ? AND skill_id = ? AND status IN (\'pending\', \'confirmed\') ORDER BY asked_at DESC LIMIT 1').bind(sid, id).first();
  if (open) return { ok: true, id: open.id, status: open.status, again: true };
  const qid = 'q-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  await db.prepare('INSERT INTO hideout_quests (id, student_id, skill_id, title, asked_at, status) VALUES (?, ?, ?, ?, ?, \'pending\')').bind(qid, sid, id, str(title, 120) || id, now).run();
  return { ok: true, id: qid, status: 'pending' };
}

export const SPEEDRUN_MIN_MS = 1000, SPEEDRUN_MAX_MS = 60 * 60 * 1000;
export async function speedrun(db, sid, raw, ms, now = Date.now()) {
  const { id } = skillId(raw);
  await mustBeOpen(db, sid, now);
  const t = Math.round(Number(ms));
  if (!Number.isFinite(t) || t < SPEEDRUN_MIN_MS || t > SPEEDRUN_MAX_MS) throw new HideoutError(400, 'That time doesn\'t look right.', 'bad_time');
  const old = await db.prepare('SELECT best_ms, runs FROM hideout_speedruns WHERE student_id = ? AND skill_id = ?').bind(sid, id).first();
  if (!old) {
    await db.prepare('INSERT INTO hideout_speedruns (student_id, skill_id, best_ms, last_ms, runs, updated_at) VALUES (?, ?, ?, ?, 1, ?)').bind(sid, id, t, t, now).run();
    return { ok: true, best_ms: t, pb: true, first: true, runs: 1 };
  }
  const pb = t < old.best_ms;
  await db.prepare('UPDATE hideout_speedruns SET best_ms = MIN(best_ms, ?), last_ms = ?, runs = runs + 1, updated_at = ? WHERE student_id = ? AND skill_id = ?').bind(t, t, now, sid, id).run();
  return { ok: true, best_ms: pb ? t : old.best_ms, pb, first: false, runs: old.runs + 1 };
}

// Everything the Hideout screen needs in one call.
export async function view(db, sid, now = Date.now()) {
  await ensure(db);
  const [st, prog, quests, runs] = await Promise.all([
    status(db, sid, now),
    db.prepare('SELECT skill_id, variant, branch, learned_at FROM hideout_progress WHERE student_id = ? ORDER BY learned_at').bind(sid).all(),
    db.prepare('SELECT id, skill_id, title, status, asked_at, decided_at FROM hideout_quests WHERE student_id = ? ORDER BY asked_at DESC LIMIT 200').bind(sid).all(),
    db.prepare('SELECT skill_id, best_ms, last_ms, runs FROM hideout_speedruns WHERE student_id = ?').bind(sid).all(),
  ]);
  return { available: true, status: st, learned: prog.results || [], quests: quests.results || [], speedruns: runs.results || [] };
}

// ---------------------------------------------------------------- Parent Center
export async function decideQuest(db, qid, ok, now = Date.now()) {
  await ensure(db);
  const id = str(qid, 60);
  const r = await db.prepare('UPDATE hideout_quests SET status = ?, decided_at = ? WHERE id = ? AND status = \'pending\'').bind(ok ? 'confirmed' : 'not_yet', now, id).run();
  if (!r || !r.meta || !r.meta.changes) throw new HideoutError(404, 'That quest was already answered.', 'gone');
  return { ok: true, id, status: ok ? 'confirmed' : 'not_yet' };
}

// kids: [{ id, name, avatar }]
export async function parentView(db, kids, now = Date.now()) {
  await ensure(db);
  const week = weekOf(now);
  const s = await settings(db);
  const { results: pend } = await db.prepare('SELECT id, student_id, skill_id, title, asked_at FROM hideout_quests WHERE status = \'pending\' ORDER BY asked_at').all();
  const out = [];
  for (const k of kids || []) {
    const [b, l, q, total] = await Promise.all([
      db.prepare('SELECT COUNT(*) n FROM hideout_breaks WHERE student_id = ? AND iso_week = ?').bind(k.id, week).first(),
      db.prepare('SELECT COUNT(DISTINCT skill_id) n FROM hideout_progress WHERE student_id = ? AND learned_at >= ?').bind(k.id, now - 7 * DAY_MS).first(),
      db.prepare('SELECT COUNT(*) n FROM hideout_quests WHERE student_id = ? AND status = \'confirmed\' AND decided_at >= ?').bind(k.id, now - 7 * DAY_MS).first(),
      db.prepare('SELECT COUNT(DISTINCT skill_id) n FROM hideout_progress WHERE student_id = ?').bind(k.id).first(),
    ]);
    out.push({ id: k.id, name: k.name, avatar: k.avatar || '', breaks_week: b ? b.n : 0, learned_week: l ? l.n : 0, quests_week: q ? q.n : 0, learned_total: total ? total.n : 0 });
  }
  const names = Object.fromEntries((kids || []).map(k => [k.id, k.name]));
  return { settings: s, pending: (pend || []).map(p => Object.assign({}, p, { name: names[p.student_id] || p.student_id })), kids: out };
}

export async function parentRoute(db, method, body, kids, now = Date.now()) {
  if (method === 'POST') {
    const b = body || {};
    if (b.action === 'decide') await decideQuest(db, b.id, b.ok === true, now);
    else if (b.action === 'settings') await saveSettings(db, b.settings);
    else throw new HideoutError(400, 'Unknown action.', 'bad_action');
  }
  return parentView(db, kids, now);
}

// ---------------------------------------------------------------- weekly report (kept apart from school numbers)
export async function reportLines(db, sid, week) {
  await ensure(db);
  const b = await db.prepare('SELECT COUNT(*) n FROM hideout_breaks WHERE student_id = ? AND iso_week = ?').bind(sid, week).first();
  const { results: all } = await db.prepare('SELECT skill_id, learned_at FROM hideout_progress WHERE student_id = ?').bind(sid).all();
  const learned = [...new Set((all || []).filter(r => weekOf(r.learned_at) === week).map(r => r.skill_id))];
  const { results: qs } = await db.prepare('SELECT title, decided_at FROM hideout_quests WHERE student_id = ? AND status = \'confirmed\'').bind(sid).all();
  const quests = (qs || []).filter(q => q.decided_at && weekOf(q.decided_at) === week).map(q => q.title);
  const breaks = b ? b.n : 0;
  if (!breaks && !learned.length && !quests.length) return [];
  const nice = id => id.split('.')[1].replace(/-/g, ' ');
  const L = ['', '## Hideout (life skills, for fun)'];
  L.push('- Earned breaks taken: ' + breaks);
  if (learned.length) L.push('- New life skills: ' + learned.map(nice).join(', '));
  if (quests.length) L.push('- Real-world quests you confirmed: ' + quests.join(', '));
  return L;
}
