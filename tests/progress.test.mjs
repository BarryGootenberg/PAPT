// Boss Fight progression rules: tiers, weekly raid, badges, titles, card.
import * as P from '../relay/progress.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const day = '2026-12-16';   // a Wednesday
let n = 0;
const fight = o => P.cleanFight(Object.assign({ id: 'fight-' + String(++n).padStart(4, '0'), date: day, subject: 'math', hero: 'volt', boss: 'pip', tier: 'rookie', total: 5, firsts: 5, clears: 0, shieldsLeft: 3, won: true }, o), day);

// Input checks.
ok(P.cleanFight({ id: 'x' }, day) === null, 'a fight without a proper id is refused');
const odd = P.cleanFight({ id: 'abcdefgh', total: 999, firsts: 500, clears: 50, subject: '<script>', hero: 'nobody', tier: 'god', won: 'yes', date: '2020-01-01' }, day);
ok(odd.total === 130 && odd.firsts === 130 && odd.clears === 0 && odd.subject === 'mix' && odd.hero === null && odd.tier === 'rookie' && odd.won === false && odd.date === day, 'odd values are clamped, never trusted');

// First win: badge, tier unlock, raid damage.
let r = P.applyFight(P.blankArena(), fight({}));
ok(r.earned.includes('first-win') && r.earned.includes('flawless'), 'first perfect win earns First Blood and Flawless');
ok(r.tierUp && r.tierUp.final === 'math' && r.tierUp.beaten === 'rookie' && r.tierUp.next === 'elite', 'beating Rookie unlocks Elite');
ok(P.tierOpen(r.arena, 'math', 'elite') && !P.tierOpen(r.arena, 'math', 'legend') && !P.tierOpen(r.arena, 'science', 'elite'), 'tier locks are per class');
const raid = P.raidFor(P.isoWeek(day));
ok(r.raid.dealt === (raid.boss === 'math' ? 20 : 10), 'raid damage: 2 per first-try answer, double in the raid class');

// The same fight twice counts once.
const again = P.applyFight(r.arena, Object.assign({}, fight({}), { id: 'fight-0001' }));
ok(again.dup && again.arena.fights === 1 && again.arena.wins === 1, 'a fight sent twice is only counted once');
ok(P.applyFight(r.arena, fight({})).arena !== r.arena && r.arena.fights === 1, 'applyFight never changes its input');

// Cannot skip tiers: claiming Legend with only Rookie beaten counts as Elite.
let a = r.arena;
r = P.applyFight(a, fight({ tier: 'legend' }));
ok(P.bestTier(r.arena, 'math') === 2 && r.tierUp.beaten === 'elite' && r.earned.includes('elite'), 'tiers go one step at a time; Elite Hunter earned');
r = P.applyFight(r.arena, fight({ tier: 'legend' }));
ok(P.bestTier(r.arena, 'math') === 3 && r.tierUp.next === null && r.earned.includes('legend'), 'Legend beaten: Legend Killer, no tier above it');
ok(P.applyFight(r.arena, fight({ tier: 'legend' })).tierUp === null, 'beating Legend again unlocks nothing new');

// Losing: no tier, no win, but raid damage for right answers.
a = P.blankArena();
r = P.applyFight(a, fight({ won: false, firsts: 2, clears: 1, shieldsLeft: 0, subject: 'science' }));
ok(r.arena.wins === 0 && !r.tierUp && r.earned.length === 0, 'a lost fight unlocks nothing');
ok(r.raid.dealt === (raid.boss === 'science' ? 10 : 5), 'right answers in a lost fight still hit the raid boss');

// Raid kill: bonus XP once, badge, then no more damage this week.
a = P.blankArena();
let total = 0, killed = null;
for (let i = 0; i < 10 && !killed; i++) { r = P.applyFight(a, fight({ total: 10, firsts: 10, subject: 'mix' })); a = r.arena; total += r.bonusXp; if (r.raid.justBeaten) killed = r; }
ok(killed && killed.earned.includes('raid') && total === P.RAID_XP && a.raidsBeaten === 1, 'raid boss falls once: +' + P.RAID_XP + ' XP and Raid Crusher');
r = P.applyFight(a, fight({}));
ok(r.raid.dealt === 0 && r.bonusXp === 0 && r.raid.beaten, 'a beaten raid takes no more damage that week');
r = P.applyFight(a, Object.assign(fight({}), { date: '2026-12-21' }));
ok(r.raid.week !== a.raid.week && !r.raid.beaten && r.raid.dmg > 0, 'next week brings a fresh raid boss');
ok(P.weekEnd(P.isoWeek(day)) === '2026-12-20', 'the raid ends on Sunday');

// Comeback, marathon, ultimate, core four, polyglot, overlord, squad, streaks, sharpshooter, arena master.
a = P.blankArena();
const many = [
  fight({ shieldsLeft: 1 }), fight({ total: 25, firsts: 20, clears: 5 }), fight({ total: 100, firsts: 90, clears: 10 }),
  fight({ subject: 'science' }), fight({ subject: 'ela' }), fight({ subject: 'civics' }), fight({ subject: 'spanish' }), fight({ subject: 'hebrew' }), fight({ subject: 'mix' }),
];
const got = new Set();
for (const f of many) { r = P.applyFight(a, f); a = r.arena; r.earned.forEach(b => got.add(b)); }
for (const b of ['comeback', 'marathon', 'ultimate', 'core-four', 'polyglot', 'overlord', 'sharpshooter']) ok(got.has(b), 'badge earned: ' + b);
ok(!got.has('on-fire'), 'one day of fights is not a streak');
for (const d of ['2026-12-17', '2026-12-18']) { r = P.applyFight(a, Object.assign(fight({}), { date: d })); a = r.arena; r.earned.forEach(b => got.add(b)); }
ok(got.has('on-fire') && !got.has('unstoppable'), '3 days in a row: On Fire');
for (const h of P.FIGHTER_IDS.slice(0, 10)) { r = P.applyFight(a, Object.assign(fight({ hero: h }), { date: '2026-12-18' })); a = r.arena; r.earned.forEach(b => got.add(b)); }
ok(got.has('squad'), '10 different fighters: Squad Goals');
for (const f of ['pe', 'law', 'cs', 'art', 'money']) { r = P.applyFight(a, Object.assign(fight({ subject: f }), { date: '2026-12-18' })); a = r.arena; r.earned.forEach(b => got.add(b)); }
ok(got.has('arena-master'), 'all 12 final bosses: Arena Master');
ok(P.finalFor('music') === 'overlord' && P.finalFor('focus') === 'overlord' && P.finalFor('math') === 'math', 'classes without a boss face the Overlord');

// Titles, frames and the card.
ok(P.titlesFor(P.blankArena(), 1).join() === 'Rookie' && P.titlesFor(a, 5).includes('Rising Star') && P.titlesFor(a, 5).includes('Arena Master'), 'titles come from level and badges');
ok(P.framesFor(1).join() === 'street' && P.framesFor(8).includes('holo') && !P.framesFor(8).includes('gold'), 'frames unlock by level');
const card = P.cleanCard({ hero: 'kai', title: 'Arena Legend', frame: 'cyber', motto: '  <b>Never   quit</b>\n' + 'x'.repeat(80) }, a, 5);
ok(card.hero === 'kai' && card.title !== 'Arena Legend' && card.frame === 'neon' && !/[<>]/.test(card.motto) && card.motto.length <= 40, 'locked title and frame are refused, motto is cleaned and short');
ok(P.cleanCard({ hero: 'hacker' }, P.blankArena(), 1).hero === 'volt', 'unknown fighter falls back to the default');
// Digital Literacy: its own class in fights, facing the Code Inventor until it has its own boss art.
ok(P.finalFor('dl') === 'cs' && P.cleanFight({ id: 'fight-dl-00001', date: day, subject: 'dl', total: 5, firsts: 5, won: true }, day).subject === 'dl', 'Digital Literacy fights are kept and face the Code Inventor');
