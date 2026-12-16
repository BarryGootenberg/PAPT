// Weekly Health + Power + profile cosmetics (spec: claude/papt-health-power-spec.md, approved Dec 16 2026).
//
// Health measures learning from mistakes, not raw accuracy. It starts at 100 every Monday (Florida time).
//   - The first miss on a skill in a week costs nothing (it is logged and the Simplify Ladder runs).
//   - The 2nd miss on the same skill that week costs 5, the 3rd and later 10. A repeated careless slip or misread costs 3.
//   - Each skill won back in Skill Rematch heals 5.
//   - Health never drops below 20 or goes above 100. There is no knockout.
//   - Misses inside a Skill Rematch or Quick Facts never cost health: that is him trying to fix it.
// Health is worked out on read from mistake_events and skill_queue (the mistake log stays the one record), so a hit
// can't be faked from the browser and nothing extra is written per answer.
// When a week ends, its final health is banked into permanent Power (+25 for a week with no repeat misses).
// Power and every unlock are permanent: nothing earned is ever taken away.
//
// D1 (MDB, papt-mastery):
//   health_weeks(student_id, iso_week, health, repeats, heals, power, banked_at)   one row per banked week
//   cosmetics_owned(student_id, item_id, earned_at, reason)
//   loadout(student_id, frame, crown, badges, sound_pack, updated_at)

import { isoWeek, weekEnd } from './progress.js';
import { allUnlocked } from './unlocks.js';

export const HP = { START: 100, REPEAT_2: -5, REPEAT_3PLUS: -10, CARELESS_REPEAT: -3, HEAL: 5, FLOOR: 20, CAP: 100, CLEAN_WEEK_BONUS: 25, CROWN_AT: 90, COMEBACK_HEALS: 3, STREAK_WEEKS: 3 };
// Banking starts with the week this shipped, so no one gets Power for weeks before mistakes were logged.
export const LAUNCH_WEEK = '2026-W51';
const LOOKBACK_WEEKS = 12;
const DAY_MS = 864e5;
const LIGHT = ['careless_slip', 'misread_prompt'];

export const ITEMS = [
  { id: 'frame-copper', kind: 'frame', name: 'Copper', power: 200 },
  { id: 'frame-silver', kind: 'frame', name: 'Silver', power: 600 },
  { id: 'frame-gold', kind: 'frame', name: 'Gold', power: 1200 },
  { id: 'frame-diamond', kind: 'frame', name: 'Diamond', power: 2500 },
  { id: 'crown', kind: 'crown', name: 'Crown', how: 'Finish a week with 90 or more health.' },
  { id: 'badge-sharpshooter', kind: 'badge', name: 'Sharpshooter', icon: '🎯', how: 'Finish a week with no repeat mistakes.' },
  { id: 'badge-comeback', kind: 'badge', name: 'Comeback', icon: '💪', how: 'Win back 3 skills in Skill Rematch in one week.' },
  { id: 'badge-streak', kind: 'badge', name: 'Hot Streak', icon: '🔥', how: '3 weeks in a row with no repeat mistakes.' },
];
// Sound packs (decided Dec 16 2026: unlockable). The current arena sounds are the default pack. Extra packs are added
// here as Oran picks them; until then only the default exists.
export const SOUND_PACKS = [{ id: 'default', name: 'Arena (default)', power: 0 }];
// His original profile has history from before this shipped, so it starts with Copper.
// The 7th grader (`main`, see relay/unlocks.js) owns every item and sound pack from the start.
const GRANTED = {};
const grantedFor = student => allUnlocked(student) ? [...ITEMS.map(i => i.id), ...SOUND_PACKS.filter(p => p.power > 0).map(p => 'sound-' + p.id)] : (GRANTED[student] || []);

const itemById = id => ITEMS.find(i => i.id === id);
const FRAMES = ITEMS.filter(i => i.kind === 'frame');

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS health_weeks (student_id TEXT NOT NULL, iso_week TEXT NOT NULL, health INTEGER NOT NULL, repeats INTEGER NOT NULL DEFAULT 0, heals INTEGER NOT NULL DEFAULT 0, power INTEGER NOT NULL, banked_at INTEGER NOT NULL, PRIMARY KEY (student_id, iso_week))',
  'CREATE TABLE IF NOT EXISTS cosmetics_owned (student_id TEXT NOT NULL, item_id TEXT NOT NULL, earned_at INTEGER NOT NULL, reason TEXT, PRIMARY KEY (student_id, item_id))',
  'CREATE TABLE IF NOT EXISTS loadout (student_id TEXT PRIMARY KEY, frame TEXT, crown INTEGER NOT NULL DEFAULT 0, badges TEXT NOT NULL DEFAULT \'[]\', sound_pack TEXT NOT NULL DEFAULT \'default\', updated_at INTEGER NOT NULL)',
];
const ready = new WeakSet();
export async function ensure(db) {
  if (ready.has(db)) return;
  for (const s of SCHEMA) await db.prepare(s).run();
  ready.add(db);
}

// ---------------------------------------------------------------- weeks (Florida time, same convention as the weekly report)
export const mondayOf = week => new Date(Date.parse(weekEnd(week) + 'T00:00:00Z') - 6 * DAY_MS).toISOString().slice(0, 10);
export function weekRange(week) {
  const start = Date.parse(mondayOf(week) + 'T05:00:00Z');
  return { start, end: start + 7 * DAY_MS };
}
export const prevWeek = week => isoWeek(new Date(Date.parse(mondayOf(week) + 'T00:00:00Z') - DAY_MS).toISOString().slice(0, 10));

// ---------------------------------------------------------------- pure scoring
// events: [{ id, at, skill_code, skill_name, subject, error_tag }]   heals: [{ id, at, skill_code, skill_name, subject }]
export function score(events, heals, range) {
  const timeline = [];
  for (const e of events || []) timeline.push({ t: 'miss', at: e.at, e });
  for (const h of heals || []) timeline.push({ t: 'heal', at: h.at, e: h });
  timeline.sort((a, b) => a.at - b.at || (a.t === 'heal') - (b.t === 'heal'));
  const seen = {}, cost = {};
  let hp = HP.START, repeats = 0, carelessRepeats = 0, healed = 0;
  const days = range ? Array(7).fill(null) : null;
  const hits = [];
  for (const x of timeline) {
    const code = String(x.e.skill_code || 'OTHER');
    if (x.t === 'miss') {
      const n = (seen[code] = (seen[code] || 0) + 1);
      let d = 0;
      if (n >= 2) d = LIGHT.includes(x.e.error_tag) ? HP.CARELESS_REPEAT : n === 2 ? HP.REPEAT_2 : HP.REPEAT_3PLUS;
      if (d) {
        repeats++;
        if (LIGHT.includes(x.e.error_tag)) carelessRepeats++;
        const before = hp;
        hp = Math.max(HP.FLOOR, hp + d);
        const c = cost[code] || (cost[code] = { skill_code: code, skill: x.e.skill_name || code, subject: x.e.subject || '', lost: 0, hits: 0, concept: 0, careless: 0 });
        c.lost += before - hp; c.hits++;
        if (LIGHT.includes(x.e.error_tag)) c.careless++; else c.concept++;
        hits.push({ at: x.at, delta: hp - before, skill: c.skill });
      }
    } else {
      healed++;
      hp = Math.min(HP.CAP, hp + HP.HEAL);
    }
    if (days) { const i = Math.floor((x.at - range.start) / DAY_MS); if (i >= 0 && i < 7) days[i] = hp; }
  }
  if (days) { let last = HP.START; for (let i = 0; i < 7; i++) { if (days[i] == null) days[i] = last; last = days[i]; } }
  const drains = Object.values(cost).sort((a, b) => b.lost - a.lost || b.hits - a.hits);
  return { health: hp, repeats, carelessRepeats, heals: healed, drains, days, hits, healedSkills: (heals || []).map(h => h.skill_name || h.skill_code) };
}
export const bankValue = s => s.health + (s.repeats === 0 ? HP.CLEAN_WEEK_BONUS : 0);

// ---------------------------------------------------------------- reads
async function rows(db, sql, ...args) { const r = await db.prepare(sql).bind(...args).all(); return (r && r.results) || []; }
async function weekData(db, student, week) {
  const range = weekRange(week);
  let events = [], heals = [];
  try {
    events = (await rows(db, "SELECT id, created_at AS at, skill_code, skill_name, subject, error_tag FROM mistake_events WHERE student_id = ?1 AND created_at >= ?2 AND created_at < ?3 AND mode <> 'rematch' ORDER BY created_at", student, range.start, range.end));
    heals = (await rows(db, 'SELECT id, mastered_at AS at, skill_code, skill_name, subject FROM skill_queue WHERE student_id = ?1 AND mastered_at >= ?2 AND mastered_at < ?3 ORDER BY mastered_at', student, range.start, range.end));
  } catch (e) { /* mastery tables not made yet: a clean week */ }
  return { range, events, heals };
}
export async function weekHealth(db, student, week) {
  const d = await weekData(db, student, week);
  return Object.assign({ week }, score(d.events, d.heals, d.range), { activeByMistakes: d.events.length + d.heals.length > 0 });
}
async function wasActive(db, student, week, s) {
  if (s.activeByMistakes) return true;
  const { start, end } = weekRange(week);
  try {
    const r = await db.prepare('SELECT 1 AS x FROM kid_sessions WHERE profile_id = ?1 AND started_at >= ?2 AND started_at < ?3 LIMIT 1').bind(student, start, end).first();
    return Boolean(r);
  } catch (e) { return false; }
}

// Bank every finished, active week since launch that isn't banked yet. Missed weeks bank nothing and lose nothing.
export async function bank(db, student, thisWeek, now = Date.now()) {
  await ensure(db);
  const have = new Set((await rows(db, 'SELECT iso_week FROM health_weeks WHERE student_id = ?1', student)).map(r => r.iso_week));
  const todo = [];
  for (let w = prevWeek(thisWeek), n = 0; w >= LAUNCH_WEEK && n < LOOKBACK_WEEKS; w = prevWeek(w), n++) if (!have.has(w)) todo.push(w);
  for (const w of todo.reverse()) {
    const s = await weekHealth(db, student, w);
    if (!(await wasActive(db, student, w, s))) continue;
    await db.prepare('INSERT OR IGNORE INTO health_weeks (student_id, iso_week, health, repeats, heals, power, banked_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
      .bind(student, w, s.health, s.repeats, s.heals, bankValue(s), now).run();
  }
}

// What he has earned so far (kept forever once earned).
export function earned(student, power, weeks, current) {
  const out = new Set(grantedFor(student));
  for (const f of FRAMES) if (power >= f.power) out.add(f.id);
  const sorted = weeks.slice().sort((a, b) => (a.iso_week < b.iso_week ? -1 : 1));
  if (sorted.some(w => w.health >= HP.CROWN_AT)) out.add('crown');
  if (sorted.some(w => w.repeats === 0)) out.add('badge-sharpshooter');
  if (sorted.some(w => w.heals >= HP.COMEBACK_HEALS) || (current && current.heals >= HP.COMEBACK_HEALS)) out.add('badge-comeback');
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    const consecutive = i > 0 && prevWeek(sorted[i].iso_week) === sorted[i - 1].iso_week;
    run = sorted[i].repeats === 0 ? (consecutive ? run + 1 : 1) : 0;
    if (run >= HP.STREAK_WEEKS) out.add('badge-streak');
  }
  return out;
}

function cleanLoadout(raw, owned) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const frame = owned.has(r.frame) && itemById(r.frame) && itemById(r.frame).kind === 'frame' ? r.frame : null;
  let badges = [];
  try { badges = Array.isArray(r.badges) ? r.badges : JSON.parse(r.badges || '[]'); } catch (e) { badges = []; }
  badges = [...new Set(badges)].filter(b => owned.has(b) && itemById(b) && itemById(b).kind === 'badge').slice(0, 3);
  const sound = SOUND_PACKS.some(p => p.id === r.sound_pack && (p.power === 0 || owned.has('sound-' + p.id))) ? r.sound_pack : 'default';
  return { frame, crown: Boolean(Number(r.crown) || r.crown === true) && owned.has('crown'), badges, sound_pack: sound };
}

// The profile card: this week's health, Power, what is owned, what is worn, and the next unlock.
export async function card(db, student, today, now = Date.now()) {
  await ensure(db);
  const week = isoWeek(today);
  await bank(db, student, week, now);
  const weeks = await rows(db, 'SELECT iso_week, health, repeats, heals, power FROM health_weeks WHERE student_id = ?1', student);
  const power = weeks.reduce((n, w) => n + (Number(w.power) || 0), 0);
  const cur = await weekHealth(db, student, week);
  const want = earned(student, power, weeks, cur);
  const ownedRows = await rows(db, 'SELECT item_id FROM cosmetics_owned WHERE student_id = ?1', student);
  const owned = new Set(ownedRows.map(r => r.item_id));
  const fresh = [...want].filter(id => !owned.has(id));
  for (const id of fresh) {
    await db.prepare('INSERT OR IGNORE INTO cosmetics_owned (student_id, item_id, earned_at, reason) VALUES (?1, ?2, ?3, ?4)').bind(student, id, now, grantedFor(student).includes(id) ? 'granted' : 'earned').run();
    owned.add(id);
  }
  const lrow = await db.prepare('SELECT frame, crown, badges, sound_pack FROM loadout WHERE student_id = ?1').bind(student).first();
  // No loadout saved yet: wear the best frame he owns and the crown if he has it.
  const best = FRAMES.filter(f => owned.has(f.id)).pop();
  const loadout = cleanLoadout(lrow || { frame: best ? best.id : null, crown: owned.has('crown'), badges: [...owned].filter(id => (itemById(id) || {}).kind === 'badge').slice(0, 3) }, owned);
  const next = FRAMES.find(f => !owned.has(f.id) && power < f.power) || null;
  return {
    week, health: cur.health, start: HP.START, floor: HP.FLOOR,
    repeats: cur.repeats, heals: cur.heals,
    power, next: next ? { id: next.id, name: next.name, power: next.power } : null,
    owned: [...owned], fresh, loadout,
    items: ITEMS.map(i => ({ id: i.id, kind: i.kind, name: i.name, icon: i.icon || null, power: i.power || null, how: i.how || null })),
    sounds: SOUND_PACKS.map(p => ({ id: p.id, name: p.name, power: p.power })),
  };
}

export async function saveLoadout(db, student, raw, now = Date.now()) {
  await ensure(db);
  const owned = new Set((await rows(db, 'SELECT item_id FROM cosmetics_owned WHERE student_id = ?1', student)).map(r => r.item_id));
  const l = cleanLoadout(raw, owned);
  await db.prepare('INSERT INTO loadout (student_id, frame, crown, badges, sound_pack, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(student_id) DO UPDATE SET frame = ?2, crown = ?3, badges = ?4, sound_pack = ?5, updated_at = ?6')
    .bind(student, l.frame, l.crown ? 1 : 0, JSON.stringify(l.badges), l.sound_pack, now).run();
  return { ok: true, loadout: l };
}

// ---------------------------------------------------------------- parent report section
// Health by day, the skills that cost the most, concept vs careless, heals, and pattern flags.
export async function reportLines(db, student, week) {
  await ensure(db);
  const s = await weekHealth(db, student, week);
  const last = await weekHealth(db, student, prevWeek(week));
  if (!s.activeByMistakes && !last.activeByMistakes) return [];
  const L = ['', '## Health this week'];
  L.push('_Health starts at 100 each Monday. A first mistake costs nothing; only repeating the same mistake that week does. Winning a skill back in Skill Rematch heals 5._');
  L.push('- Finished at ' + s.health + ' of 100 (by day, Mon to Sun: ' + s.days.join(' · ') + ')');
  L.push('- Repeat mistakes: ' + s.repeats + (s.repeats ? ' (' + (s.repeats - s.carelessRepeats) + ' understanding, ' + s.carelessRepeats + ' careless or misread)' : ''));
  if (s.drains.length) L.push('- Cost the most health: ' + s.drains.slice(0, 3).map(d => d.skill + (d.subject ? ' (' + d.subject + ')' : '') + ' −' + d.lost).join('; '));
  if (s.heals) L.push('- Healed by winning back: ' + [...new Set(s.healedSkills)].join(', '));
  const flags = [];
  const lastCodes = new Set(last.drains.map(d => d.skill_code));
  for (const d of s.drains) if (lastCodes.has(d.skill_code)) flags.push('Recurring two weeks in a row: ' + d.skill);
  if (s.carelessRepeats >= 3) flags.push('Rushing: ' + s.carelessRepeats + ' repeated careless slips or misreads');
  if (s.activeByMistakes && s.repeats === 0) flags.push('Learning from mistakes: no repeat mistakes this week 👍');
  if (flags.length) { L.push('- Patterns:'); for (const f of flags) L.push('  - ' + f); }
  return L;
}
