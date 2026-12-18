// AI Director book (Dec 17 2026): the manuscript parses into chapters, each reading level sees only its own lines,
// parents see the guides, Danger Zones block "Mark as read", Part 5 is 6-12 only, and the page is wired in.
import { readFileSync, existsSync } from 'node:fs';
import '../aidirector.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const A = globalThis.TUTR_AID, md = read('aidirector/handbook.md');
const book = A.parseBook(md), byId = id => book.find(u => u.id === id);
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&');

// ---- structure
const chapters = book.filter(u => u.kind === 'chapter' && u.num);
ok(chapters.length === 16 && chapters.every((u, i) => u.num === i + 1), '16 chapters in order');
ok(book.filter(u => u.kind === 'part').length === 5, '5 parts');
ok(byId('intro') && byId('track5') && ['appA', 'appB', 'appC', 'appD'].every(byId), 'Start Here, Track 5 and Appendices A–D are in the book');
ok(!byId('appE') && !byId('appF') && !/HANDOFF NOTE/.test(book.map(u => u.lines.join('\n')).join('\n')), 'build notes, change log and the handoff note are never shown');
ok(book.every(u => !/\*\*NEW/.test(u.title)), 'titles drop the NEW markers');

// ---- levels
ok(A.bandOf(0) === '1-2' && A.bandOf(2) === '1-2' && A.bandOf(4) === '3-5' && A.bandOf(7) === '6-8' && A.bandOf(12) === '9-12', 'grade → reading level (K shares Explorers)');
ok(JSON.stringify(A.tagsOf('Explorers (K–2)')) === '["1-2"]' && JSON.stringify(A.tagsOf('Explorers & Makers (K–5):')) === '["1-2","3-5"]', 'tier labels name their levels');
ok(JSON.stringify(A.tagsOf('Kids (Makers & Builders, Grades 3–8)')) === '["3-5","6-8"]' && A.tagsOf('Learning Objective:').length === 0, 'grade ranges count too; plain labels have no level');
const ch1 = byId('ch1');
const h = band => plain(A.unitHTML(ch1, { band, role: 'student' }));
ok(h('1-2').includes('Invisible Mask') && !h('1-2').includes('PII Threat Model') && !h('1-2').includes('identity theft'), 'Explorers see their lesson, not the teen lesson or the teen Danger Zone text');
ok(h('9-12').includes('PII Threat Model') && h('9-12').includes('identity theft') && !h('9-12').includes('find you in real life'), 'Architects see the teen lesson and Danger Zone, not the K–2 one');
ok(h('6-8').includes('Fix-It Plan') && h('1-2').includes('Fix-It Plan'), 'every level gets the Fix-It Plan');
ok(!h('6-8').includes('Discussion Guide') && plain(A.unitHTML(ch1, { band: '6-8', role: 'parent' })).includes('Discussion Guide'), 'Parent & Teacher guides show only to a parent');
ok(!plain(A.unitHTML(byId('ch8'), { band: '9-12', role: 'student' })).includes('Claude') && plain(A.unitHTML(byId('ch8'), { band: '9-12', role: 'parent' })).includes('Family Link'), 'AI brand names stay in the parent note');
ok(plain(A.unitHTML(byId('ch2'), { band: '9-12', role: 'student' })).includes('Zoe') && !plain(A.unitHTML(byId('ch2'), { band: '3-5', role: 'student' })).includes('Zoe'), "Zoe's story is for Architects only");
ok(!plain(A.unitHTML(byId('ch11'), { band: '3-5', role: 'student' })).includes('Track 4') && plain(A.unitHTML(byId('ch11'), { band: '3-5', role: 'student' })).includes('Track 2'), 'Mission Lab shows only your own track');

// ---- Part 5
ok(!A.visible(byId('ch12'), '1-2') && !A.visible(byId('ch12'), '3-5') && A.visible(byId('ch12'), '6-8') && A.visible(byId('ch16'), '9-12'), 'Part 5 is for grades 6–12 only');
ok(!A.visible(byId('track5'), '6-8') && A.visible(byId('track5'), '9-12'), 'Track 5 is Architects only');
ok(A.unitHTML(byId('ch14'), { band: '3-5', role: 'student' }) === '', 'a hidden chapter renders nothing');

// ---- Danger Zones
const dzCount = (md.match(/^> ### ⚠️ DANGER ZONE:/gm) || []).length;
ok(dzCount >= 13 && book.reduce((n, u) => n + A.dangerIds(u).length, 0) === dzCount, 'every Danger Zone (' + dzCount + ') is found');
for (const u of book.filter(x => A.dangerIds(x).length)) {
  const html = A.unitHTML(u, { band: A.visible(u, '9-12') ? '9-12' : '6-8', role: 'student' });
  ok((html.match(/class="dz"/g) || []).length === A.dangerIds(u).length && (html.match(/data-dz-ok=/g) || []).length === A.dangerIds(u).length, u.id + ': each Danger Zone renders with an "I understand" button');
}
ok(plain(A.unitHTML(byId('ch4'), { band: '9-12', role: 'student' })).includes('1-800-843-5678') && plain(A.unitHTML(byId('appD'), { band: '1-2', role: 'student' })).includes('988'), 'help numbers are on the page');

// ---- safety of the renderer
ok(A.inline('<script>alert(1)</script> **b**') === '&lt;script&gt;alert(1)&lt;/script&gt; <b>b</b>', 'text is escaped before formatting');

// ---- art: approved images only, files exist
ok(Object.values(A.ART).every(a => existsSync(new URL('../' + a.src, import.meta.url)) && a.alt), 'every image file exists and has alt text');

// ---- wiring
const page = read('aidirector.html'), home = read('index.html'), sw = read('sw.js');
ok(home.includes('href="aidirector.html"') && /Study Tools[\s\S]*aidirector\.html[\s\S]*<\/section>/.test(home), 'AI Director is a Study Tools tile');
ok(['aidirector.html', 'aidirector.js', 'aidirector/handbook.md', ...Object.values(A.ART).map(a => a.src)].every(f => sw.includes("'" + f + "'")), 'the offline copy keeps the book and its art');
ok(page.includes('<script src="aidirector.js"></script>') && page.includes('<script src="nav.js"></script>') && page.includes('href="favicon.ico"'), 'page loads the engine, the top bar and the favicon');
ok(/if \(parent \|\| role === 'guest'\) return;/.test(page), "a parent or guest reading never changes the child's progress");
ok(!/\b(xp|XP|Power|Health)\b/.test(page.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '')), 'no XP, Power or Health on the page: it is a book, not a game');
