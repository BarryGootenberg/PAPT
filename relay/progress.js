// Boss Fight progression rules, shared by the relay (relay/worker.js) and the app pages (bossfight.html, card.html).
// Everything here is plain data and pure functions, so the same fight gives the same badges on the phone and on the relay.

export const FIGHTER_IDS = ['volt', 'kai', 'rio', 'shade', 'blaze', 'vesper', 'pip', 'ace', 'rook', 'sylas', 'theo', 'valen', 'dash', 'seraph', 'jasper',
  'scarlet', 'nix', 'amethyst', 'rena', 'sunny', 'noctis', 'rivet', 'zahra', 'juniper', 'kiko', 'crimson', 'nova', 'ivy', 'celestine', 'aria', 'sable',
  // Dec 19 2026: the Tutr-100 roster (turnaround art for every fighter). Appended, so old saves keep their order.
  'lumi', 'nadia', 'ember', 'tala', 'mira', 'anya', 'zuri', 'mei', 'petra', 'yara', 'odette', 'indra', 'freya', 'leila',
  'cleo', 'sora', 'vera', 'ines', 'nia', 'asha', 'opal', 'kira', 'esme', 'hana', 'gaia', 'tess', 'alma', 'dara',
  'ayla', 'rhea', 'uma', 'selene', 'imani', 'maeve', 'loa', 'orion', 'bram', 'malik', 'kenji', 'enzo', 'cyrus', 'otis',
  'atlas', 'ezra', 'tariq', 'jules', 'hugo', 'ravi', 'omar', 'arlo', 'felix', 'levi', 'dante', 'cato', 'samir', 'tobin',
  'remy', 'idris', 'elio', 'nico', 'bo', 'luca', 'oak', 'andre', 'axel', 'diego', 'finn', 'jin', 'koa'];

// One final boss per class. Classes without their own boss (and the mix and weak-spot fights) face the Overlord.
export const FINAL_IDS = ['math', 'science', 'ela', 'civics', 'spanish', 'hebrew', 'pe', 'law', 'cs', 'art', 'money', 'overlord'];
export const FINAL_NAMES = { math: 'Equation Queen', science: 'Professor Volt', ela: 'Ink Sorceress', civics: 'Judge Titan', spanish: 'El Campeón', hebrew: 'Desert Guardian',
  pe: 'Coach Titan', law: 'Scale Warlord', cs: 'Code Inventor', art: 'Paint Titan', money: 'Tycoon Dragon', overlord: 'Overlord' };
export const CLASS_NAMES = { math: 'Math', science: 'Science', ela: 'Language Arts', civics: 'Civics', spanish: 'Spanish', hebrew: 'Hebrew', pe: 'PE', law: 'Law Studies',
  cs: 'Computer Science', art: 'Art', money: 'Money Smarts', overlord: 'All classes' };
const SUBJECTS = FINAL_IDS.concat(['mix', 'focus', 'review', 'music', 'health', 'dl']);
// Classes without art of their own borrow a final boss: Digital Literacy faces the Code Inventor (Computer Science).
const FINAL_ALIAS = { dl: 'cs' };
export const finalFor = subject => (FINAL_ALIAS[subject] || (FINAL_IDS.includes(subject) && subject !== 'overlord' ? subject : 'overlord'));

// Boss tiers. Beat a class's final boss to unlock its next form. Hits = right answers needed in the final-boss phase.
export const TIERS = [
  { id: 'rookie', name: 'Rookie', hits: 1, bonus: 25, shields: 0, aura: 'purple' },
  { id: 'elite', name: 'Elite', hits: 2, bonus: 50, shields: 1, aura: 'gold' },
  { id: 'legend', name: 'Legend', hits: 3, bonus: 100, shields: 1, aura: 'red' },
];
export const tierIndex = id => Math.max(0, TIERS.findIndex(t => t.id === id));
export const bestTier = (arena, finalId) => Math.max(0, Math.min(3, parseInt(((arena && arena.finals) || {})[finalId], 10) || 0));   // 0 = not beaten yet
export const tierOpen = (arena, finalId, tierId) => tierIndex(tierId) <= bestTier(arena, finalId);

// Weekly Raid Boss: one final boss a week with a big health bar. Every right answer in any fight this week hits it.
// First-try answers hit for 2, answers after a hint for 1, and fights in the raid boss's own class hit double.
export const RAID_HP = 60, RAID_XP = 150;
const RAID_ORDER = ['math', 'science', 'ela', 'civics', 'overlord', 'money', 'spanish', 'math', 'science', 'ela', 'civics', 'hebrew', 'cs', 'law', 'art', 'pe'];
export function isoWeek(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const first = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const wk = 1 + Math.round(((d - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return d.getUTCFullYear() + '-W' + String(wk).padStart(2, '0');
}
export function raidFor(week) {
  const [y, w] = week.split('-W').map(n => parseInt(n, 10));
  return { week, boss: RAID_ORDER[(y * 53 + w) % RAID_ORDER.length], hp: RAID_HP };
}
export function raidDamage(fight, raidBoss) {
  const base = fight.firsts * 2 + fight.clears;
  return finalFor(fight.subject) === raidBoss ? base * 2 : base;
}
export function weekEnd(week) {   // the Sunday the raid ends, YYYY-MM-DD
  const [y, w] = week.split('-W').map(n => parseInt(n, 10));
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const monday = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 864e5 + (w - 1) * 7 * 864e5);
  return new Date(monday.getTime() + 6 * 864e5).toISOString().slice(0, 10);
}
export function currentRaid(arena, today) {
  const week = isoWeek(today);
  const r = arena && arena.raid && arena.raid.week === week ? arena.raid : { week, boss: raidFor(week).boss, dmg: 0, beaten: false };
  return Object.assign({ hp: RAID_HP, ends: weekEnd(week) }, r);
}

// Levels, card frames and titles.
export const levelOf = xp => Math.floor((xp || 0) / 100) + 1;
export const FRAMES = [
  { id: 'street', name: 'Street', level: 1 }, { id: 'chrome', name: 'Chrome', level: 3 }, { id: 'neon', name: 'Neon', level: 5 },
  { id: 'holo', name: 'Holo', level: 8 }, { id: 'gold', name: 'Gold Foil', level: 12 }, { id: 'cyber', name: 'Cyber Legend', level: 20 },
];
export const LEVEL_TITLES = [{ title: 'Rookie', level: 1 }, { title: 'Rising Star', level: 5 }, { title: 'Veteran', level: 10 }, { title: 'Arena Legend', level: 20 }];

// Badges. Each one also unlocks a title for the Player Card.
const won = c => c.fight && c.fight.won;
const finalsBeaten = a => FINAL_IDS.filter(f => bestTier(a, f) >= 1);
export const BADGES = [
  { id: 'first-win', name: 'First Blood', how: 'Win your first fight.', title: 'Rookie Brawler', test: c => (c.arena.wins || 0) >= 1 },
  { id: 'flawless', name: 'Flawless', how: 'Win a fight of 5 or more questions with every answer right on the first try.', title: 'Flawless', test: c => won(c) && c.fight.total >= 5 && c.fight.firsts === c.fight.total },
  { id: 'comeback', name: 'Comeback Kid', how: 'Win a fight with only 1 shield left.', title: 'Comeback Kid', test: c => won(c) && c.fight.shieldsLeft === 1 },
  { id: 'marathon', name: 'Marathon', how: 'Win a fight of 25 or more questions.', title: 'Iron Will', test: c => won(c) && c.fight.total >= 25 },
  { id: 'ultimate', name: 'Ultimate Champion', how: 'Win a 100-question Ultimate battle.', title: 'Ultimate Champion', test: c => won(c) && c.fight.total >= 100 },
  { id: 'core-four', name: 'Core Four', how: 'Beat the final boss of Math, Science, Language Arts and Civics.', title: 'Core Crusher', test: c => ['math', 'science', 'ela', 'civics'].every(f => bestTier(c.arena, f) >= 1) },
  { id: 'elite', name: 'Elite Hunter', how: 'Beat any final boss in its Elite form.', title: 'Elite Hunter', test: c => FINAL_IDS.some(f => bestTier(c.arena, f) >= 2) },
  { id: 'legend', name: 'Legend Killer', how: 'Beat any final boss in its Legend form.', title: 'Legend Killer', test: c => FINAL_IDS.some(f => bestTier(c.arena, f) >= 3) },
  { id: 'overlord', name: 'Overlord Down', how: 'Beat the Overlord (the mix of all classes).', title: "Overlord's Bane", test: c => bestTier(c.arena, 'overlord') >= 1 },
  { id: 'raid', name: 'Raid Crusher', how: 'Take down a weekly Raid Boss.', title: 'Raid Crusher', test: c => (c.arena.raidsBeaten || 0) >= 1 },
  { id: 'polyglot', name: 'Polyglot', how: 'Beat the Spanish and the Hebrew final bosses.', title: 'Polyglot', test: c => bestTier(c.arena, 'spanish') >= 1 && bestTier(c.arena, 'hebrew') >= 1 },
  { id: 'squad', name: 'Squad Goals', how: 'Win with 10 different fighters.', title: 'Squad Leader', test: c => Object.keys(c.arena.heroWins || {}).length >= 10 },
  { id: 'on-fire', name: 'On Fire', how: 'Fight on 3 days in a row.', title: 'On Fire', test: c => streak(c.arena.days, c.today) >= 3 },
  { id: 'unstoppable', name: 'Unstoppable', how: 'Fight on 7 days in a row.', title: 'Unstoppable', test: c => streak(c.arena.days, c.today) >= 7 },
  { id: 'sharpshooter', name: 'Sharpshooter', how: 'Get 100 answers right on the first try (all fights together).', title: 'Sharpshooter', test: c => (c.arena.firsts || 0) >= 100 },
  { id: 'arena-master', name: 'Arena Master', how: 'Beat all 12 final bosses.', title: 'Arena Master', test: c => finalsBeaten(c.arena).length === FINAL_IDS.length },
];
export const badgeById = id => BADGES.find(b => b.id === id);

export function streak(days, today) {
  const set = new Set(Array.isArray(days) ? days : []);
  let n = 0;
  for (let t = Date.parse(today + 'T00:00:00Z'); set.has(new Date(t).toISOString().slice(0, 10)); t -= 864e5) n++;
  return n;
}
export function titlesFor(arena, level) {
  const out = LEVEL_TITLES.filter(t => level >= t.level).map(t => t.title);
  for (const b of BADGES) if (arena && arena.badges && arena.badges[b.id]) out.push(b.title);
  return out;
}
export const framesFor = level => FRAMES.filter(f => level >= f.level).map(f => f.id);

// Fighter unlocks. A new profile starts with 8 male + 8 female fighters the student picks on first launch. After that,
// one more fighter (the one the student chose as "next") unlocks on any day with DAILY_WORK_MIN minutes of real work
// (tutor sessions + Boss Fight time), at most one a day (with 100 fighters, opening them all takes about three months).
// roster.mode: 'all' = every fighter open (his original profile keeps every fighter), 'starter' = the unlock path.
// 50 boys and 50 girls. Nix is a boy in the Tutr-100 roster (until Dec 19 2026 the app counted Nix as a girl).
const NEW_BOYS = ['orion', 'bram', 'malik', 'kenji', 'enzo', 'cyrus', 'otis', 'atlas', 'ezra', 'tariq', 'jules', 'hugo', 'ravi', 'omar', 'arlo', 'felix', 'levi', 'dante', 'cato', 'samir', 'tobin', 'remy', 'idris', 'elio', 'nico', 'bo', 'luca', 'oak', 'andre', 'axel', 'diego', 'finn', 'jin', 'koa'];
export const MALE_IDS = FIGHTER_IDS.slice(0, 15).concat(['nix'], NEW_BOYS);
export const FEMALE_IDS = FIGHTER_IDS.filter(id => !MALE_IDS.includes(id));
export const STARTER_EACH = 8;
export const DAILY_WORK_MIN = 20;
export function blankRoster(grandfathered) {
  return grandfathered ? { mode: 'all' } : { mode: 'starter', unlocked: [], next: null, last: null, work: null };
}
// For now every fighter is open for every child (Dec 18 2026). Saved unlock progress is kept untouched, so
// turning this off brings the one-a-day unlock path back exactly where each child left it.
export const ROSTER = { allOpen: true };
export function rosterOf(arena) {
  const r = arena && arena.roster;
  if (ROSTER.allOpen || !r || r.mode !== 'starter') return { mode: 'all', unlocked: FIGHTER_IDS.slice(), next: null, last: null, work: null, needsStarters: false };
  const unlocked = (Array.isArray(r.unlocked) ? r.unlocked : []).filter(id => FIGHTER_IDS.includes(id));
  const next = FIGHTER_IDS.includes(r.next) && !unlocked.includes(r.next) ? r.next : null;
  const work = r.work && DAY.test(String(r.work.date || '')) ? { date: r.work.date, mins: Math.max(0, Math.min(1440, Number(r.work.mins) || 0)) } : null;
  return { mode: 'starter', unlocked, next, last: DAY.test(String(r.last || '')) ? r.last : null, work, needsStarters: unlocked.length === 0 };
}
export const isUnlocked = (arena, id) => rosterOf(arena).unlocked.includes(id);
// First launch: exactly 8 male and 8 female fighters, only while nothing is unlocked yet.
export function pickStarters(arenaIn, ids) {
  const arena = normal(arenaIn), r = rosterOf(arena);
  if (r.mode !== 'starter' || !r.needsStarters) return { arena, ok: false };
  const set = [...new Set(Array.isArray(ids) ? ids : [])];
  const m = set.filter(id => MALE_IDS.includes(id)), f = set.filter(id => FEMALE_IDS.includes(id));
  if (m.length !== STARTER_EACH || f.length !== STARTER_EACH || set.length !== STARTER_EACH * 2) return { arena, ok: false };
  arena.roster = Object.assign({}, arena.roster, { unlocked: m.concat(f) });
  return { arena, ok: true };
}
// The fighter the student is working toward next. Any locked fighter can be picked.
export function pickNext(arenaIn, id) {
  const arena = normal(arenaIn), r = rosterOf(arena);
  if (r.mode !== 'starter' || r.needsStarters || !FIGHTER_IDS.includes(id) || r.unlocked.includes(id)) return { arena, ok: false };
  arena.roster = Object.assign({}, arena.roster, { next: id });
  const out = maybeUnlock(arena, (r.work && r.work.date) || null);   // today's work may already be enough
  return { arena: out.arena, ok: true, unlocked: out.unlocked };
}
function maybeUnlock(arena, date) {
  const r = rosterOf(arena);
  if (r.mode !== 'starter' || !date || !r.next || r.last === date || !r.work || r.work.date !== date || r.work.mins < DAILY_WORK_MIN) return { arena, unlocked: null };
  const id = r.next;
  arena.roster = Object.assign({}, arena.roster, { unlocked: r.unlocked.concat([id]), next: null, last: date });
  return { arena, unlocked: id };
}
// Minutes of work on a day (tutor session or fight). Returns the fighter that unlocked because of it, if any.
export function addWork(arenaIn, date, mins) {
  const arena = normal(arenaIn), r = rosterOf(arena);
  if (r.mode !== 'starter' || !DAY.test(String(date || ''))) return { arena, unlocked: null };
  const add = Math.max(0, Math.min(240, Number(mins) || 0));
  const before = r.work && r.work.date === date ? r.work.mins : 0;
  arena.roster = Object.assign({}, arena.roster, { work: { date, mins: Math.min(1440, before + add) } });
  return maybeUnlock(arena, date);
}

// The parent opens a fighter right away (or every fighter). Not before the child picks a starting squad, so the
// first-launch picker still happens; a fighter opened this way does not use up the day's unlock.
export function parentUnlock(arenaIn, id) {
  const arena = normal(arenaIn), r = rosterOf(arena);
  if (r.mode !== 'starter') return { arena, ok: true, already: true };
  if (id === 'all') { arena.roster = { mode: 'all' }; return { arena, ok: true }; }
  if (r.needsStarters) return { arena, ok: false, reason: 'starters' };
  if (!FIGHTER_IDS.includes(id)) return { arena, ok: false, reason: 'bad' };
  if (r.unlocked.includes(id)) return { arena, ok: true, already: true };
  arena.roster = Object.assign({}, arena.roster, { unlocked: r.unlocked.concat([id]), next: r.next === id ? null : r.next });
  return { arena, ok: true };
}
export function blankArena(grandfathered = true) {   // false only for a new child (starter path)
  return { fights: 0, wins: 0, questions: 0, firsts: 0, finals: {}, heroWins: {}, days: [], raid: null, raidsBeaten: 0, badges: {}, card: null, seen: [], roster: blankRoster(grandfathered) };
}
function normal(arena) {
  const a = Object.assign(blankArena(true), arena && typeof arena === 'object' ? JSON.parse(JSON.stringify(arena)) : {});
  for (const k of ['finals', 'heroWins', 'badges']) if (!a[k] || typeof a[k] !== 'object' || Array.isArray(a[k])) a[k] = {};
  for (const k of ['days', 'seen']) if (!Array.isArray(a[k])) a[k] = [];
  if (!a.roster || typeof a.roster !== 'object') a.roster = blankRoster(true);   // a record from before unlocks: keep every fighter open
  return a;
}

const int = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || 0));
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// Checks a fight result sent by the app. Anything odd is clamped or dropped, never trusted as-is.
export function cleanFight(raw, today) {
  if (!raw || typeof raw !== 'object' || !/^[a-z0-9-]{8,40}$/.test(String(raw.id || ''))) return null;
  const total = int(raw.total, 1, 130);
  const firsts = int(raw.firsts, 0, total);
  const clears = int(raw.clears, 0, total - firsts);
  let date = today;
  if (DAY.test(String(raw.date || '')) && Math.abs(Date.parse(raw.date) - Date.parse(today)) <= 864e5) date = raw.date;   // the device's own day, if it is within a day of ours
  return {
    id: String(raw.id), date, total, firsts, clears,
    subject: SUBJECTS.includes(raw.subject) ? raw.subject : 'mix',
    hero: FIGHTER_IDS.includes(raw.hero) ? raw.hero : null,
    boss: FIGHTER_IDS.includes(raw.boss) ? raw.boss : null,
    tier: TIERS.some(t => t.id === raw.tier) ? raw.tier : 'rookie',
    shieldsLeft: int(raw.shieldsLeft, 0, 20),
    won: raw.won === true,
    orbit: raw.mode === 'orbit',   // Orbital Drop: same rounds, but no final boss was fought
  };
}

// Applies one finished fight to the arena record. Never changes its input. The same fight id is only counted once,
// so a result sent twice (offline, then again) cannot double anything.
export function applyFight(arenaIn, fight) {
  const arena = normal(arenaIn);
  const raidNow = currentRaid(arena, fight.date);
  if (arena.seen.includes(fight.id)) return { arena, dup: true, earned: [], bonusXp: 0, raid: Object.assign({ dealt: 0, justBeaten: false }, raidNow), tierUp: null };
  arena.fights++;
  arena.questions += fight.total;
  arena.firsts += fight.firsts;
  if (fight.won) {
    arena.wins++;
    if (fight.hero) arena.heroWins[fight.hero] = (arena.heroWins[fight.hero] || 0) + 1;
  }
  // Boss tiers: a win beats the final boss at the tier fought, but never more than one tier above what was beaten before.
  let tierUp = null;
  if (fight.won && !fight.orbit) {   // an Orbital Drop launch never unlocks a boss form
    const f = finalFor(fight.subject), before = bestTier(arena, f);
    const beat = Math.min(tierIndex(fight.tier) + 1, before + 1);
    if (beat > before) {
      arena.finals[f] = beat;
      tierUp = { final: f, beaten: TIERS[beat - 1].id, next: beat < TIERS.length ? TIERS[beat].id : null };
    }
  }
  if (!arena.days.includes(fight.date)) arena.days = arena.days.concat([fight.date]).sort().slice(-60);
  // Weekly raid.
  const raid = currentRaid(arena, fight.date);
  let dealt = 0, justBeaten = false, bonusXp = 0;
  if (!raid.beaten) {
    dealt = Math.min(RAID_HP - raid.dmg, raidDamage(fight, raid.boss));
    raid.dmg += dealt;
    if (raid.dmg >= RAID_HP) { raid.beaten = true; justBeaten = true; arena.raidsBeaten++; bonusXp += RAID_XP; }
  }
  arena.raid = { week: raid.week, boss: raid.boss, dmg: raid.dmg, beaten: raid.beaten };
  // Badges.
  const earned = [];
  const ctx = { arena, fight, today: fight.date };
  for (const b of BADGES) if (!arena.badges[b.id] && b.test(ctx)) { arena.badges[b.id] = fight.date; earned.push(b.id); }
  arena.seen = arena.seen.concat([fight.id]).slice(-60);
  return { arena, dup: false, earned, bonusXp, raid: Object.assign({ hp: RAID_HP, ends: weekEnd(raid.week), dealt, justBeaten }, arena.raid), tierUp };
}

// A Skill Rematch win (relay/mastery.js) lands a bonus hit on this week's Raid Boss. Same raid rules as a fight:
// the hit never goes past the boss's health, and a hit that finishes it counts as a raid win (with the usual raid bonus).
export function applyRaidHit(arenaIn, dmg, date) {
  const arena = normal(arenaIn);
  const raid = currentRaid(arena, date);
  let dealt = 0, justBeaten = false, bonusXp = 0;
  if (!raid.beaten && dmg > 0) {
    dealt = Math.min(RAID_HP - raid.dmg, Math.max(0, Math.floor(dmg)));
    raid.dmg += dealt;
    if (raid.dmg >= RAID_HP) { raid.beaten = true; justBeaten = true; arena.raidsBeaten++; bonusXp += RAID_XP; }
  }
  arena.raid = { week: raid.week, boss: raid.boss, dmg: raid.dmg, beaten: raid.beaten };
  return { arena, dealt, justBeaten, bonusXp, raid: Object.assign({ hp: RAID_HP, ends: weekEnd(raid.week) }, arena.raid) };
}

// The Player Card. The student designs it; only unlocked choices are kept.
export function cleanCard(raw, arena, level) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const titles = titlesFor(arena, level), frames = framesFor(level);
  const motto = String(r.motto || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return {
    hero: (() => { const open = rosterOf(arena).unlocked; return open.includes(r.hero) ? r.hero : open[0] || 'volt'; })(),
    title: titles.includes(r.title) ? r.title : titles[titles.length - 1] || 'Rookie',
    frame: frames.includes(r.frame) ? r.frame : frames[frames.length - 1],
    motto,
  };
}
