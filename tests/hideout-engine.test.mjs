// The Hideout lesson engine (hideout-engine.js) + the life-skills content: every starter lesson passes the content
// checker against its real scene SVG, the checker catches the mistakes a content writer could make (bad license,
// banned source, unsafe band, missing scene layer, say = show...), the answer checks, band access and teasers,
// Skill Card rarity, and the page wiring (no AI calls, resume text stays on the device).
import { readFileSync } from 'node:fs';
import '../hideout-engine.js';
import { loadAll } from '../scripts/check-life-skills.mjs';
const LS = globalThis.TUTR_LS;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

// ---------------------------------------------------------------- the starter pack
const { skills, scenes, problems } = loadAll();
ok(problems.length === 0, 'every starter lesson passes the content checker' + (problems.length ? ': ' + problems.join(' | ') : ''));
const ids = skills.map(s => s.id).sort();
ok(['fixer.bike-chain', 'fixer.light-bulb', 'home.fold-shirt', 'home.tie-a-tie', 'work.resume-interview'].every(id => ids.includes(id)) && ids.length >= 5, 'the 5 starter skills are in index.json (' + ids.length + ' skills in all)');
const shirt = skills.find(s => s.id === 'home.fold-shirt');
ok(shirt.variants.length === 2 && shirt.variants[0].band === '1-2' && shirt.variants[1].band === '3-5', 'Fold a Shirt: 2 stars, T-shirt (1-2) then button-down (3-5)');
const bulb = skills.find(s => s.id === 'fixer.light-bulb');
ok(bulb.hazards.includes('electric') && bulb.hazards.includes('heat') && LS.needsGate(bulb) && bulb.variants[0].band === '6-8', 'Light Bulb: electric + heat tags put up the safety gate, grades 6-8');
const job = skills.find(s => s.id === 'work.resume-interview');
const form = job.variants[0].steps.map(s => s.interact).find(i => i && i.type === 'form');
ok(form && form.local === true, 'the resume builder is a local-only form');
ok(job.variants[1].steps.some(s => s.interact && s.interact.type === 'branch'), 'the mock interview is a branching dialogue');
const used = new Set(skills.flatMap(s => s.variants.flatMap(v => v.steps.map(st => st.interact && st.interact.type).filter(Boolean))));
ok(['order', 'pick', 'tool', 'hotspot', 'fold', 'branch', 'form'].every(t => used.has(t)), 'the starter pack uses every interaction type');
for (const f of ['shirt-tee.svg', 'shirt-button.svg', 'bike-drivetrain.svg', 'lamp.svg', 'tie.svg', 'interview.svg']) {
  const src = readFileSync(new URL('../life-skills/scenes/' + f, import.meta.url), 'utf8');
  ok(scenes[f] && scenes[f].states.size > 0 && /var\(--(accent|ink)/.test(src) && !/<script|href="http/i.test(src), f + ': declares its states, uses theme colors, no scripts or outside links');
}

// ---------------------------------------------------------------- the checker catches mistakes
const good = () => JSON.parse(JSON.stringify(shirt));
const errs = s => LS.validateSkill(s, scenes).errors.join(' | ');
let s = good(); s.sources = [{ title: 'OO', license: 'All rights reserved', url: 'https://overcomingobstacles.org' }];
ok(/license not allowed/.test(errs(s)) && /source not allowed/.test(errs(s)), 'all-rights-reserved and banned sources are refused');
s = good(); s.sources = [{ title: 'FEMA', license: 'Public domain (US government work)', url: 'https://www.ready.gov' }];
ok(!errs(s), 'a public-domain US government source is fine');
s = good(); s.hazards = ['car'];
ok(/car\/chemical/.test(errs(s)), 'a car skill below 9-12 (or not together) is refused');
s = good(); s.hazards = ['electric'];
ok(/electric skills start at 6-8/.test(errs(s)), 'an electric skill for little kids is refused');
s = good(); s.hazards = ['heat'];
ok(/need together/.test(errs(s)), 'heat for grades 1-5 needs together: true');
s = good(); s.variants[0].steps[1].state = ['inside-out'];
ok(/not declared in shirt-tee.svg/.test(errs(s)), 'a state the scene doesn\'t draw is caught');
s = good(); s.variants[0].steps[1].interact.line = '#fold-middle';
ok(/is not in shirt-tee.svg/.test(errs(s)), 'a fold line that isn\'t in the scene is caught');
s = good(); s.variants[0].steps[0].say = s.variants[0].steps[0].show;
ok(/must not be the same/.test(errs(s)), 'say = show (reading the screen aloud) is caught');
s = good(); s.variants[0].steps[4].interact.answer = ['Lay it face-down'];
ok(/order.answer/.test(errs(s)), 'an order answer missing items is caught');
s = good(); s.variants[1].band = '1-2'; s.variants[0].band = '3-5';
ok(/younger band/.test(errs(s)), 'a later star can\'t be for younger kids');
s = good(); s.tagline = 'Learn about folding clothes';
ok(/sound like school/.test(errs(s)), 'school-sounding taglines are refused');
s = JSON.parse(JSON.stringify(job)); s.variants[0].steps[2].interact.local = false;
ok(/local must be true/.test(errs(s)), 'a form that could send typed text anywhere is refused');
s = JSON.parse(JSON.stringify(job)); delete s.variants[1].steps[1].interact.nodes.end;
ok(/real next|end node/.test(errs(s)), 'a dialogue with a broken path is caught');
s = good(); s.branch = 'xp';
ok(/branch must be/.test(errs(s)), 'unknown branches are refused');

// ---------------------------------------------------------------- answer checks
ok(LS.checkFold(70, 5, 'right', 50).ok && !LS.checkFold(30, 0, 'right', 50).ok && !LS.checkFold(-70, 0, 'right', 50).ok, 'fold: far enough in the right direction');
ok(!LS.checkFold(60, 200, 'right', 50).ok, 'fold: a mostly sideways drag doesn\'t count');
ok(LS.checkFold(0, -80, 'up', 60).ok && LS.checkFold(0, -30, 'up', 60).progress === 0.5, 'fold: up works and reports progress');
ok(LS.checkOrder(['a', 'b', 'c'], ['a', 'b', 'c']).ok && LS.checkOrder(['a', 'c', 'b'], ['a', 'b', 'c']).firstWrong === 1, 'order: right order passes, wrong one points at the first bad step');
ok(LS.checkPick(' The wide end ', 'the wide end').ok && !LS.checkPick('narrow', 'wide').ok, 'pick: case and spaces don\'t matter');
const sh = LS.shuffle(['1', '2', '3', '4'], 'x');
ok(sh.length === 4 && sh.join() !== '1,2,3,4' && LS.shuffle(['1', '2', '3', '4'], 'x').join() === sh.join(), 'shuffle: stable for a lesson and never hands over the answer order');

// ---------------------------------------------------------------- grade bands
ok(LS.bandOf(0) === '1-2' && LS.bandOf(2) === '1-2' && LS.bandOf(5) === '3-5' && LS.bandOf(7) === '6-8' && LS.bandOf(9) === '9-12', 'grades map to bands (K shares 1-2)');
ok(LS.variantAccess({ band: '1-2' }, '6-8') === 'play' && LS.variantAccess({ band: '9-12' }, '6-8') === 'teaser' && LS.variantAccess({ band: '9-12' }, '1-2') === 'hidden', 'own band and below play, one band up is a locked teaser, further is hidden');
ok(LS.skillAccess(bulb, '1-2') === 'hidden' && LS.skillAccess(bulb, '3-5') === 'teaser' && LS.skillAccess(bulb, '6-8') === 'play', 'a 1st grader never sees the light bulb; a 4th grader sees it locked');
ok(LS.skillAccess(shirt, '1-2') === 'play' && LS.variantAccess(shirt.variants[1], '1-2') === 'teaser', 'a 1st grader plays the T-shirt fold and sees the button-down star locked');

// ---------------------------------------------------------------- Skill Cards
const L = [{ skill_id: 'home.fold-shirt', variant: 't-shirt' }];
let c = LS.cardFor(shirt, [], []);
ok(c.rarity === 'locked' && c.stars === 0 && c.max === 2, 'no stars: locked card');
c = LS.cardFor(shirt, L, []);
ok(c.rarity === 'common' && c.stars === 1, 'one star: common');
c = LS.cardFor(shirt, L, [{ skill_id: 'home.fold-shirt', status: 'confirmed' }]);
ok(c.rarity === 'holo', 'quest confirmed by a parent: holo');
ok(LS.cardFor(shirt, L, [{ skill_id: 'home.fold-shirt', status: 'pending' }]).rarity === 'common', 'a quest still waiting doesn\'t count');
const L2 = L.concat([{ skill_id: 'home.fold-shirt', variant: 'button-down' }]);
c = LS.cardFor(shirt, L2, [{ skill_id: 'home.fold-shirt', status: 'confirmed' }]);
ok(c.rarity === 'gold' && c.stars === 2, 'every star + quest: gold');
const tie = skills.find(x => x.id === 'home.tie-a-tie');
const all = L2.concat([{ skill_id: 'home.tie-a-tie', variant: 'four-in-hand' }]), q = [{ skill_id: 'home.fold-shirt', status: 'confirmed' }, { skill_id: 'home.tie-a-tie', status: 'confirmed' }];
ok(LS.cardFor(shirt, all, q, [shirt, tie]).rarity === 'legend', 'the whole branch gold: legend');

// ---------------------------------------------------------------- the page
const page = readFileSync(new URL('../hideout.html', import.meta.url), 'utf8');
ok(page.includes('window.TUTR_HIDEOUT = true') && page.indexOf('TUTR_HIDEOUT') < page.indexOf('profile.js'), 'the page flags itself before profile.js, so its heartbeat never counts as work');
ok(!/api\.anthropic|\/chat'|\/quiz'/.test(page), 'no AI calls while kids play');
ok(/localStorage\.setItem\(formKey/.test(page) && !/hideout\/(learn|quest|speedrun)', \{[^}]*saved/.test(page), 'resume text is saved in the browser only and never sent to the relay');
ok(!/\barenaXp\b|\/xp'|health|Power/.test(page.replace(/<!--[\s\S]*?-->/g, '')), 'the Hideout page touches no XP, Health or Power');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
ok(sw.includes("'hideout.html'") && sw.includes("'hideout-engine.js'"), 'the Hideout works offline (service worker keeps the page and engine)');
const nav = readFileSync(new URL('../nav.js', import.meta.url), 'utf8');
ok(!nav.includes("'hideout.html'"), 'the top bar has no page menu (language only, Dec 17 2026)');

// ---------------------------------------------------------------- generic scenes + the importer for content replies
for (const f of ['chat.svg', 'checklist.svg', 'phone-screen.svg', 'paper-form.svg']) ok(scenes[f] && scenes[f].states.size >= 2, 'generic scene ' + f + ' exists with its states');
const { parseReply } = await import('../scripts/import-life-skills.mjs');
const fence = '`'.repeat(3);
const reply = '### FILE: life-skills/skills/kitchen.wash-hands.json\n' + fence + 'json\n{"id":"kitchen.wash-hands","_flag":"check the 20 seconds"}\n' + fence + '\n\n' +
  '### FILE: life-skills/scenes/sink.brief.json\n' + fence + 'json\n{"scene":"sink.svg"}\n' + fence + '\n\n' +
  '### FILE: life-skills/skills/kitchen.oops.json\n' + fence + 'json\n{"id":"kitchen.other"}\n' + fence + '\n\n' +
  '### FILE: ../../etc/passwd\n' + fence + 'json\n{}\n' + fence + '\n\n### FILE: life-skills/skills/kitchen.bad.json\n' + fence + 'json\n{nope}\n' + fence + '\n';
const pr = parseReply(reply);
ok(pr.files.length === 2 && pr.files[0].kind === 'skill' && pr.files[0].flag === 'check the 20 seconds' && !('_flag' in pr.files[0].data), 'importer: skill files are split out and _flag goes to the flag list');
ok(pr.files[1].kind === 'brief' && pr.files[1].id === 'sink', 'importer: scene briefs are kept for drawing');
ok(pr.errors.length === 3 && pr.errors.some(e => /id inside/.test(e)) && pr.errors.some(e => /skipped/.test(e)) && pr.errors.some(e => /not valid JSON/.test(e)), 'importer: wrong ids, paths outside life-skills and broken JSON are refused');
