// fight.js: every fighter has a fighting family, their own three moves and a finisher, and every move exists.
import { readFileSync } from 'node:fs';
import * as P from '../relay/progress.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m); } };
const win = {};
new Function('window', 'matchMedia', readFileSync('fight.js', 'utf8'))(win, () => ({ matches: false }));
const F = win.PAPT_FIGHT;
ok(F && typeof F.exchange === 'function' && typeof F.stance === 'function', 'fight.js loads');
const sets = P.FIGHTER_IDS.map(id => [id, F.moves(id)]);
ok(sets.every(([id, m]) => m.family && m.family !== 'boss' && Object.keys(F.FAMILY).includes(m.family)), 'all 100 fighters have a fighting family');
ok(sets.every(([, m]) => m.set.length === 3 && new Set(m.set).size === 3 && m.set.concat(m.fin).every(x => F.MOVE_NAMES.includes(x))), 'each has 3 different real moves and a real finisher');
const combos = new Set(sets.map(([, m]) => m.family + ':' + m.set.join(',')));
ok(combos.size >= 60, 'fighters fight differently (' + combos.size + ' different move sets)');
const bh = readFileSync('bossfight.html', 'utf8'), sw = readFileSync('sw.js', 'utf8');
ok(bh.includes('<script src="fight.js"></script>') && sw.includes("'fight.js'"), 'Boss Fight loads fight.js and it works offline');
ok(/id="heroSpot"[\s\S]*id="rivalSpot"/.test(bh) && bh.includes('PAPT_TURN.autospin(img, true)'), 'fighter and rival steps have a turnable spotlight');
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exitCode = 1;
