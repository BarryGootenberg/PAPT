// Themes: 10 looks, every page loads them, every avatar picture exists, and the home keeps the IDs its code needs.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m); } };
const js = readFileSync('theme.js', 'utf8'), css = readFileSync('theme.css', 'utf8');
const g = { localStorage: { getItem: () => null, setItem() {} }, addEventListener() {} };
const doc = { documentElement: { dataset: {}, style: {} }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
new Function('window', 'document', 'localStorage', js)(g, doc, g.localStorage);
const T = g.PAPT_THEME;
ok(T && T.THEMES.length === 10, 'ten themes');
ok(doc.documentElement.dataset.theme === 'neon', 'default theme is Neon Blue');
for (const t of T.THEMES) ok(css.includes(`html[data-theme="${t.id}"]{`), 'theme.css has ' + t.id);
ok(new Set(T.THEMES.map(t => t.id)).size === 10, 'theme ids are unique');
for (const t of T.THEMES) for (const v of ['--bg:', '--panel:', '--ink:', '--accent:', '--accent-ink:']) ok(css.match(new RegExp(`html\\[data-theme="${t.id}"\\]\\{[^}]*${v}`)), t.id + ' sets ' + v);
const html = readdirSync('.').filter(f => f.endsWith('.html'));
for (const f of html) { const s = readFileSync(f, 'utf8'); ok(s.includes('src="theme.js"') && s.includes('href="theme.css"'), f + ' loads the theme'); }
const sw = readFileSync('sw.js', 'utf8');
ok(sw.includes("'theme.js'") && sw.includes("'theme.css'"), 'offline copy keeps the theme files');
const av = js.match(/const AVATARS = \[([^\]]*)\]/)[1].match(/'([^']+)'/g).map(x => x.slice(1, -1));
for (const a of av) ok(existsSync('art/t-' + a + '.webp'), 'avatar art exists: ' + a);
const home = readFileSync('index.html', 'utf8');
for (const id of ['tutorName', 'starts', 'quests', 'questList', 'questMirror', 'log', 'text', 'send', 'photoBtn', 'snapBtn', 'photoInput', 'doneBtn', 'parentBtn', 'themeBtn', 'raidLine', 'raidName', 'raidBar', 'raidImg', 'arenaTabs', 'chatError', 'thumbs'])
  ok(home.includes(`id="${id}"`), 'home keeps #' + id);
ok(!/chopper/i.test(home + js), 'no third-party character art');
ok(!home.includes('id="xpBar"') && !/\d+ XP/.test(home.slice(home.indexOf('<section id="s-home"'), home.indexOf('</section>', home.indexOf('<section id="s-home"')))), 'the home screen shows no XP (the parent report is what counts)');
ok(home.includes('<script src="home-fx.js"></script>') && sw.includes("'home-fx.js'") && readFileSync('home-fx.js', 'utf8').includes('prefers-reduced-motion'), 'home motion loads, works offline and respects reduced motion');
ok(home.includes('class="sky"') && home.includes('class="seg-ind"') && home.includes('class="horizon"'), 'home has the sky, the sliding tab light and the horizon');
console.log(fail ? `theme: ${fail} failed` : `theme: ${pass} passed`);
if (fail) process.exit(1);
