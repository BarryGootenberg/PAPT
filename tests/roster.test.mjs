// Fighter unlocks: 8 + 8 starters, one more fighter a day after DAILY_WORK_MIN minutes of work.
import * as P from '../relay/progress.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const d1 = '2026-12-16', d2 = '2026-12-17';
ok(P.ROSTER.allOpen === true && P.rosterOf(P.blankArena(false)).mode === 'all' && !P.rosterOf(P.blankArena(false)).needsStarters && P.rosterOf(P.blankArena(false)).unlocked.length === 100, 'for now every fighter is open, even for a brand-new child');
P.ROSTER.allOpen = false;   // the unlock path below stays tested for when it is turned back on

ok(P.FIGHTER_IDS.length === 100 && new Set(P.FIGHTER_IDS).size === 100 && P.MALE_IDS.length === 50 && P.FEMALE_IDS.length === 50 && P.MALE_IDS.includes('nix') && P.FEMALE_IDS.includes('sable') && P.MALE_IDS.concat(P.FEMALE_IDS).sort().join() === P.FIGHTER_IDS.slice().sort().join(), '100 fighters: 50 boys + 50 girls (Nix is a boy, Sable a girl)');
ok(P.FIGHTER_IDS.slice(0, 31).join() === 'volt,kai,rio,shade,blaze,vesper,pip,ace,rook,sylas,theo,valen,dash,seraph,jasper,scarlet,nix,amethyst,rena,sunny,noctis,rivet,zahra,juniper,kiko,crimson,nova,ivy,celestine,aria,sable', 'the first 31 keep their order (old saves)');
// Old records (his original profile) keep every fighter.
const old = { fights: 3, wins: 2 };
ok(P.rosterOf(old).mode === 'all' && P.rosterOf(old).unlocked.length === P.FIGHTER_IDS.length && P.rosterOf(old).unlocked.includes('sable'), 'a record from before unlocks keeps every fighter, new ones included');
ok(P.blankArena(true).roster.mode === 'all', 'his original profile starts with every fighter');
ok(P.addWork(old, d1, 60).unlocked === null, 'work on an all-fighters profile changes nothing');

// New child.
let a = P.blankArena(false);
ok(P.rosterOf(a).needsStarters && P.rosterOf(a).unlocked.length === 0, 'a new child picks starters first');
ok(!P.pickNext(a, 'kai').ok, 'no "next" before the starters are picked');
const m8 = P.MALE_IDS.slice(0, 8), f8 = P.FEMALE_IDS.slice(0, 8);
ok(!P.pickStarters(a, m8.concat(P.FEMALE_IDS.slice(0, 7))).ok, '8 + 7 is refused');
ok(!P.pickStarters(a, P.MALE_IDS.slice(0, 9).concat(P.FEMALE_IDS.slice(0, 7))).ok, '9 male + 7 female is refused');
ok(!P.pickStarters(a, m8.concat(m8)).ok, 'duplicates are refused');
let r = P.pickStarters(a, m8.concat(f8));
ok(r.ok && P.rosterOf(r.arena).unlocked.length === 16 && !P.rosterOf(a).unlocked.length, '8 + 8 accepted, input untouched');
a = r.arena;
ok(!P.pickStarters(a, P.MALE_IDS.slice(7).concat(P.FEMALE_IDS.slice(7))).ok, 'starters can be picked only once');
ok(P.isUnlocked(a, m8[0]) && !P.isUnlocked(a, P.MALE_IDS[10]), 'isUnlocked follows the roster');

// Work toward the next fighter.
const target = P.MALE_IDS[10];
ok(!P.pickNext(a, m8[0]).ok, 'an unlocked fighter cannot be the next pick');
r = P.addWork(a, d1, 12); a = r.arena;
ok(r.unlocked === null && P.rosterOf(a).work.mins === 12, 'minutes add up without a target');
r = P.pickNext(a, target); a = r.arena;
ok(r.ok && !r.unlocked && P.rosterOf(a).next === target, 'next pick saved; 12 minutes is not enough');
r = P.addWork(a, d1, 7); a = r.arena;
ok(!r.unlocked, '19 minutes: still locked');
r = P.addWork(a, d1, 1); a = r.arena;
ok(r.unlocked === target && P.isUnlocked(a, target) && P.rosterOf(a).next === null && P.rosterOf(a).last === d1, '20 minutes unlocks the chosen fighter');
r = P.pickNext(a, P.FEMALE_IDS[12]); a = r.arena;
ok(r.ok && !r.unlocked, 'a second fighter cannot unlock the same day, even with the minutes already in');
r = P.addWork(a, d1, 90); a = r.arena;
ok(!r.unlocked, 'one unlock a day, however long he works');
r = P.addWork(a, d2, 25); a = r.arena;
ok(r.unlocked === P.FEMALE_IDS[12] && P.rosterOf(a).work.mins === 25, 'the next day counts from zero and unlocks the next pick');
r = P.addWork(a, d2, 9999);
ok(P.rosterOf(r.arena).work.mins <= 1440, 'minutes are clamped');
ok(P.addWork(a, 'nope', 30).unlocked === null, 'a bad date is ignored');

// Player Card only keeps unlocked fighters.
const card = P.cleanCard({ hero: P.MALE_IDS[14] }, a, 1);
ok(card.hero !== P.MALE_IDS[14] && P.isUnlocked(a, card.hero), 'the Player Card cannot show a locked fighter');
ok(P.cleanCard({ hero: target }, a, 1).hero === target, 'an unlocked fighter is kept on the card');
// Fights still work with a roster.
const f = P.cleanFight({ id: 'fight-roster-1', date: d2, subject: 'math', hero: target, boss: 'pip', total: 5, firsts: 5, won: true }, d2);
ok(P.rosterOf(P.applyFight(a, f).arena).unlocked.length === 18, 'a fight keeps the roster');
// Parent: open a fighter now, never before the starting squad, and "all".
{
  const fresh = P.blankArena(false);
  ok(P.parentUnlock(fresh, P.MALE_IDS[0]).reason === 'starters', 'the parent can\'t skip the first-launch picker');
  ok(P.rosterOf(P.parentUnlock(fresh, 'all').arena).mode === 'all', 'Unlock all works any time');
  const st = P.pickStarters(fresh, P.MALE_IDS.slice(0, 8).concat(P.FEMALE_IDS.slice(0, 8))).arena;
  const r1 = P.parentUnlock(P.pickNext(st, P.MALE_IDS[12]).arena, P.MALE_IDS[12]);
  ok(r1.ok && P.isUnlocked(r1.arena, P.MALE_IDS[12]) && P.rosterOf(r1.arena).next === null && P.rosterOf(r1.arena).last === null, 'a parent unlock clears the target and does not use up the day');
}
