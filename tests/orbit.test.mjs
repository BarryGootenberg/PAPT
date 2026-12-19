// Orbital Drop: a second game around the SAME Boss Fight rounds (questions, hints, logging, XP), plus the pilot
// cutouts from the existing art and the skydive onto the Blue Marble globe.
import { readFileSync, existsSync } from 'node:fs';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const h = read('bossfight.html'), sw = read('sw.js'), home = read('index.html');

// Same questions: Orbital Drop has no round builder, answer checker, logger or XP of its own.
ok((h.match(/function buildRounds\(/g) || []).length === 1 && (h.match(/function correct\(/g) || []).length === 1 && (h.match(/function wrong\(/g) || []).length === 1, 'one round builder and one right/wrong path for both games');
ok(h.includes("st = { started: Date.now(), diff: diffKey, rounds: Array.isArray(custom) ? custom : buildRounds(subject"), 'startFight builds the rounds the same way in both games');
ok(h.includes("if (ORBIT()) { ORB.hit(good, down, combo); return; }") && h.includes("if (ORBIT()) { orbitSound(kind); return; }"), 'Orbital Drop only swaps the picture and the sound on each answer');
ok(!/ORBIT\(\)[^\n]*(logRound|noteMiss|rateSkill|setPendingXp)/.test(h), 'nothing in Orbital Drop skips logging, mistakes, review ratings or XP');
ok(h.includes('data-step="mode"') && h.includes('data-mode="fight"') && h.includes('data-mode="orbit"'), 'setup has a game step with both games');
ok(h.includes("ORBIT() ? x !== 'hero' && x !== 'rival' : x !== 'pilot'"), 'Orbital Drop skips the fighter and rival steps; Boss Fight skips the pilot step');
ok(h.includes("const pickedTier = () => (ORBIT() ? ROOKIE"), 'Orbital Drop has one final burn (no boss forms)');
ok(h.includes("mode: gameMode, used: true") && h.includes("chooseMode(v.mode === 'orbit' ? 'orbit' : 'fight')"), 'the game is remembered and a saved fight resumes in the same game');
ok(/q === 'orbit' \|\| q === 'fight'/.test(h) && h.includes('data-mode="orbit"'), 'a ?mode=orbit link opens it; Boss Fight step 1 offers it (the Home message-bar shortcut was removed Dec 17 2026)');
ok(h.includes("const jump = ORBIT() && st.won, relaunch = ORBIT() && !st.won;") && /endFight\(\);[^\n]*\n\s*if \(jump\) startDrop\(\);\s*else if \(relaunch\) begin\(\);/.test(h), 'the fight is saved (endFight) before the skydive or the relaunch');
ok(h.includes("const pilotOpen = p => p.kind === 'boss' || rosterNow().unlocked.includes(p.id.slice(2));"), 'locked fighters stay locked as pilots');
ok(/<script src="character-animator\.js"><\/script>\s*<script src="orbit-drop\.js"><\/script>/.test(h), 'Boss Fight loads the animator and the skydive');

// Art: every Orbital Drop picture exists, is cached offline, and the original fight art is untouched.
const od = ['rocket', 'flame', 'cloud', 'aurora', 'mode', 'chute', 'diver-space', 'diver-thermal', 'diver-hoodie', 'diver-ground'];
ok(od.every(n => existsSync(new URL('../art/od-' + n + '.webp', import.meta.url)) && sw.includes("'art/od-" + n + ".webp'")), 'all Orbital Drop art exists and is in the offline list');
ok(['character-animator.js', 'orbit-drop.js', 'assets/characters/manifest.json'].every(f => sw.includes("'" + f + "'") && existsSync(new URL('../' + f, import.meta.url))), 'game files are in the offline list');

// Pilots: one cutout for every fighter and final boss, with the fields the game uses.
const man = JSON.parse(read('assets/characters/manifest.json')).characters;
const fighters = [...h.matchAll(/\['(\w+)', '[^']+', '(?:easy|medium|hard)', tx\(/g)].map(m => 'c-' + m[1]);
const bosses = [...h.matchAll(/^\s*(\w+): \{ name: tx\('[^']+'\), tag: tx\(/gm)].map(m => 'b-' + m[1]);
ok(fighters.length === 100 && bosses.length === 12, 'found 100 fighters (Tutr-100 roster, Dec 19 2026) and 12 final bosses in Boss Fight');
ok(fighters.every(id => { const r = man.find(c => c.id === id); return r && r.fullBody && r.turn === 8 && [0, 1, 2, 3, 4, 5, 6, 7].every(k => existsSync(new URL('../assets/characters/turn/' + id + '/' + k + '.webp', import.meta.url))); }), 'every fighter is full body with 8 turnaround views');
ok(fighters.every(id => existsSync(new URL('../art/' + id + '.webp', import.meta.url)) && existsSync(new URL('../art/t-' + id.slice(2) + '.webp', import.meta.url))), 'every fighter has a card and a small card');
ok(fighters.concat(bosses).every(id => man.some(c => c.id === id)), 'every fighter and final boss has a pilot cutout');
ok(man.every(c => existsSync(new URL('../' + c.src, import.meta.url)) && c.src.startsWith('assets/characters/')), 'every cutout file exists in assets/characters');
ok(man.every(c => Math.max(c.w, c.h) <= 512 && Array.isArray(c.face) && c.face.every(v => v >= 0 && v <= 1) && typeof c.fullBody === 'boolean'), 'cutouts are at most 512 px with a face point and a full-body flag');

// Skydive: same imagery as the Atlas, no live outside tiles, changes at 60/15/2 km, lands through the Atlas link.
const d = read('orbit-drop.js');
ok(d.includes("'atlas/tiles/bluemarble/{z}/{x}/{y}.webp'") && !/https?:\/\//.test(d.replace(/\/\/[^\n]*\n/g, '\n')), 'the skydive uses the local Blue Marble tiles only');
ok(/km: 60[\s\S]*km: 15[\s\S]*km: 2/.test(d), 'outfit changes at 60, 15 and 2 km');
ok(d.includes("'atlas.html?country=' + encodeURIComponent"), 'landing links to that country in the World Atlas');
ok(d.includes("window.PAPT_onBack = () => { if (phase !== 'off') { finish(); return true; }"), 'the big Back button closes the skydive first');

// Animator: transform + CSS variables only, honors reduced motion.
const a = read('character-animator.js');
ok(a.includes("prefers-reduced-motion: reduce") && a.includes("setProperty('--tilt'") && !/style\.(top|left|width|height)\s*=/.test(a), 'the animator moves only with transform and CSS variables, and honors reduced motion');
ok(['idle', 'skydive', 'boost', 'peel', 'land'].every(s => a.includes(s)), 'the animator has idle, skydive, boost, peel and land');

// An Orbital Drop win never unlocks a final boss form (no boss was fought); XP, raid and wins still count.
{
  const P = await import('../relay/progress.js');
  const base = { id: 'f-orbit-test1', date: '2026-12-16', subject: 'science', total: 5, firsts: 5, clears: 0, shieldsLeft: 3, won: true, tier: 'rookie' };
  const orbit = P.applyFight({}, P.cleanFight(Object.assign({ mode: 'orbit' }, base), '2026-12-16'));
  const fight = P.applyFight({}, P.cleanFight(Object.assign({}, base, { id: 'f-fight-test1' }), '2026-12-16'));
  ok(orbit.tierUp === null && P.bestTier(orbit.arena, 'science') === 0 && orbit.arena.wins === 1, 'an Orbital Drop win counts as a win but unlocks no boss form');
  ok(fight.tierUp && P.bestTier(fight.arena, 'science') === 1, 'a Boss Fight win still beats the final boss');
}

// One screen, no scrolling: the battle fills the screen height, and fitOrbit() steps text down until nothing scrolls.
ok(h.includes('height:calc(100dvh - var(--bt,64px) - 6px)') && h.includes('body.orbit-mode #s-battle > .orbit{aspect-ratio:auto;flex:1 1 0'), 'on phones the rocket stage takes the room the question leaves');
ok(h.includes('body.orbit-mode #s-battle > .orbit{grid-column:1;grid-row:1 / span 2'), 'on wide screens the rocket stage sits beside the question');
ok(/function fitOrbit\(\)[\s\S]*document\.documentElement\.scrollHeight > innerHeight \+ 1[\s\S]*od-fit-/.test(h) && h.includes("b.classList.remove('od-fit-1', 'od-fit-2', 'od-fit-3');\n  if (!ORBIT()) return;"), 'fitOrbit shrinks only Orbital Drop, and only while the page would scroll');
ok(h.includes('const PILOT_MIN = 46;') && /function fitPilots\(\)/.test(h), 'the 42-pilot grid is sized to the room left, never below a tappable size');

// Battle-royale style drop: small full-body figure, camera behind and tilting toward the horizon, nearest country after a splashdown.
{
  const d2 = read('orbit-drop.js');
  ok(/const SUITS = \['art\/od-diver-space\.webp', 'art\/od-diver-hoodie\.webp', 'art\/od-diver-ground\.webp'\]/.test(d2) && !d2.includes('asPilot'), 'the diver always wears the back-view outfits, so they always face the way the camera looks');
  ok(/map\.jumpTo\(\{ center, zoom, pitch, bearing: camBear, padding/.test(d2) && d2.includes('const pitchAt = km =>') && d2.includes('yawRate += ') && d2.includes('speed += (want - speed)'), 'the camera tilts toward the horizon and follows the heading a beat behind; turning and speed ease in and out');
  ok(d2.includes('const FREE = 0.8, CHUTE_KM = 1.5;') && d2.includes('.od-fig .chute{position:absolute;left:50%;bottom:90%'), 'the canopy opens for the last 6 seconds and hangs above the shoulders');
  ok(d2.includes("if (!props) { const n = nearest(center, await shapes);") && d2.includes("tx('Splashdown near {place}!'"), 'a water landing names the nearest country');
  ok(!h.includes('id="suitsOn"'), 'no flight-suit checkbox: the outfits are the default skydiver');
}

// Dec 17: a right answer moves on by itself; out of fuel the same button says Try again and relaunches;
// a 30-second jump; the landing country's facts are fetched 10 s before touchdown and handed to the Atlas.
{
  const d3 = read('orbit-drop.js'), ap = read('atlas-places.js');
  ok(h.includes("autoNext = setTimeout(() => { if (st === mine && st.round === at && !$('s-battle').hidden) $('next').click(); }"), 'Orbital Drop moves on after a right answer with no click');
  ok(h.includes("next.textContent = ORBIT() ? tx('Try again') : tx('Continue');"), 'out of fuel: the button says Try again');
  ok(d3.includes('DROP_MS = 30000') && d3.includes('PREFETCH_MS = 10000'), 'the jump lasts 30 seconds and facts are fetched 10 seconds before touchdown');
  ok(d3.includes("'/atlas/country?q=' + q + '&lang=' + l") && d3.includes("sessionStorage.setItem('papt-atlas-handoff'") && ap.includes("sessionStorage.getItem('papt-atlas-handoff')"), 'the skydive hands the fetched facts to the Atlas so it opens at once');
  ok(d3.includes('function warm()') && h.includes('window.PAPT_DROP.warm()'), 'the map engine loads while the rocket climbs');
}
