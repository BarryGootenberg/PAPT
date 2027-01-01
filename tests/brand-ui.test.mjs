// UI v3 + brand (Dec 17 2026): Oran's Tutr logo as the app icon, the legal line, the 3D icon files and where they are used.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const has = f => existsSync(new URL(f, root));
const png = f => { const b = readFileSync(new URL(f, root)); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

// app icons
const man = JSON.parse(read('manifest.webmanifest'));
for (const i of man.icons) { ok(has(i.src), 'manifest icon exists: ' + i.src); const d = png(i.src); ok(i.sizes === d.w + 'x' + d.h, i.src + ' is really ' + i.sizes); }
ok(man.icons.some(i => i.purpose === 'maskable'), 'there is a maskable icon for Android');
ok(png('art/icon-180.png').w === 180, 'iPhone home-screen icon is 180 px');
ok(has('favicon.ico') && has('art/favicon-32.png') && has('art/brand/tutr-logo.webp') && has('art/brand/tutr-mark.webp'), 'favicon and logo files exist');

// pages: the new icon links, the legal line, ™ (never ® for the brand: not registered with the USPTO)
const home = read('index.html'), lingo = read('lingo.html');
ok(home.includes('href="favicon.ico"') && home.includes('href="art/icon-180.png"'), 'home links the favicon and the iPhone icon');
const LEGAL = '© 2026 Tutr. All rights reserved. Tutr™ and the Tutr logo are trademarks of Tutr.';
ok(home.includes(LEGAL) && lingo.includes(LEGAL), 'the legal line shows on Home and Digital Lingo');
ok(home.includes('class="brand"') && home.includes('art/brand/tutr-mark.webp'), 'the logo sits at the top of the home side panel');
ok(home.includes('<h1>Tutr<sup>™</sup></h1>'), 'the connect screen shows Tutr™');
for (const f of readdirSync(new URL('.', root)).filter(f => f.endsWith('.html'))) ok(!/Tutr\s*(®|<sup>®)/.test(read(f)), f + ': no ® next to the Tutr name');

// 3D icons: every one used exists, emoji icons gone from the home modes and Study Tools
const used = [...new Set([...home.matchAll(/art\/(ui2?)\/([a-z]+)\.webp/g)].map(m => m[1] + '/' + m[2]))];
ok(used.length >= 9 && used.every(n => has('art/' + n + '.webp')), 'every 3D icon the home page uses exists (' + used.join(', ') + ')');

// UI v4 (Gemini mockups)
const nav = read('nav.js');
for (const n of ['check', 'stuck', 'learn', 'books', 'globe', 'dict', 'lingo', 'candle', 'scroll', 'done', 'parent', 'palette', 'signout', 'compass', 'home', 'swords', 'navbooks', 'navdict', 'navglobe', 'sofa', 'hands', 'navscroll'])
  ok(has('art/ui2/' + n + '.webp') && read('sw.js').includes("'art/ui2/" + n + ".webp'"), 'mockup icon ' + n + ' exists and is kept offline');
ok(/src="art\/ui2\/check\.webp"/.test(home) && /src="art\/ui2\/stuck\.webp"/.test(home) && /src="art\/ui2\/learn\.webp"/.test(home), 'home modes use the mockup icons');
ok(home.includes('UI v4') && /#s-home \.hideout-home\{[^}]*border-radius:999px/.test(home), 'the Hideout is a gradient pill on Home');
ok(home.includes('#s-home .side-foot #doneBtn{--fi:url(art/ui2/done.webp)}') && home.includes('#s-home .side-foot #parentBtn{--fc:#4a8dff') && home.includes('#s-home .side-foot #signOutBtn{--fc:#f0775a;--fi:url(art/ui2/signout.webp)}'), 'footer buttons carry 3D icons and their own colors');
for (const l of ['en', 'es', 'he']) ok(!/'home\.(done|parent|themeBtn|signOut|signOutParent)': '(📝|👪|🎨|🚪)/.test(read('i18n/' + l + '.js')), l + ': footer labels have no emoji (the icon comes from CSS)');
ok(nav.includes("ic3d('navglobe', '🌐')") && nav.includes('id="pnavLang"') && nav.includes('id="pnavGo"') && nav.includes("ic3d('compass', '🧭')") && !nav.includes('pnavTheme'), 'top right: the language button and the Go to menu (3D icons, emoji fallback); no palette');
ok(read('card.html').includes('UI v4: colored list chips'), 'profile list chips are colored');

// UI v5: arena bosses are cut-out characters with the name under the art
const grid = home.slice(home.indexOf('<div class="boss-grid">'), home.indexOf('</div>', home.indexOf('<div class="boss-grid">')));
const cuts = [...grid.matchAll(/src="assets\/characters\/(b-[a-z]+)\.webp"/g)].map(m => m[1]);
ok(cuts.length === 13 && !/src="art\/b-/.test(grid), 'all 13 arena tiles use the background-free cutouts');
ok(cuts.every(n => has('assets/characters/' + n + '.webp') && read('sw.js').includes("'assets/characters/" + n + ".webp'")), 'every arena cutout exists and is kept offline');
ok(/#s-home \.arena \.boss::after\{content:none\}/.test(home) && /#s-home \.arena \.boss b\{position:static/.test(home), 'boss names sit under the art, not over it');
ok((home.match(/class="ic ic3d"/g) || []).length >= 10, 'modes and Study Tools use 3D icons (Study Tools appear once now, Dec 17 2026)');
ok(!/<span class="ic">(📚|🌍|📖|💬|⌨️|🤖|🙏|📜)<\/span>/.test(home), 'no emoji icons left in Study Tools');
ok(read('theme.css').includes('Space+Grotesk') && read('theme.css').includes('--display:"Space Grotesk"'), 'headings use Space Grotesk on every page');

// offline copy keeps the new files
const sw = read('sw.js');
for (const f of ['lingo.html', 'favicon.ico', 'art/brand/tutr-mark.webp', 'art/brand/tutr-logo.webp', 'art/ui/check.webp']) ok(sw.includes("'" + f + "'"), 'offline copy keeps ' + f);

// ---- UI v3 round 2: every page, Boss Fight, Hideout cards, Player Card, Parent Center, Encyclopedia
for (const f of readdirSync(new URL('.', root)).filter(f => f.endsWith('.html') && f !== '404.html')) {
  const s = read(f);
  ok(s.includes('href="favicon.ico"'), f + ' uses the Tutr favicon');
  ok((s.match(/rel="apple-touch-icon"/g) || []).length <= 1, f + ' links the iPhone icon at most once');
}
const bf = read('bossfight.html'), card = read('card.html'), ho = read('hideout.html'), enc = read('encyclopedia.html');
ok(bf.includes('UI v3 (Dec 17 2026)') && /html\[data-theme\] \.hero-card\[aria-checked="true"\]/.test(bf) && /html\[data-theme\] \.qcard/.test(bf), 'Boss Fight has the v3 layer: full-art cards and the glass question card');
ok(/html\[data-theme\] \.cta\{border:0/.test(bf) && !/html\[data-theme\][^{]*\{[^}]*box-shadow:4px 4px 0 #000/.test(bf), 'Boss Fight v3 buttons drop the black comic shadow');
ok(/prefers-reduced-motion:reduce\)\{html\[data-theme\] \.hero-card/.test(bf), 'Boss Fight card motion stops under Reduce Motion');
const LS = (() => { const w = {}; new Function('window', 'self', read('hideout-engine.js'))(w, w); return w.TUTR_LS || globalThis.TUTR_LS; })();
const icons = JSON.parse('{' + ho.match(/const STATION_ICON = \{([^}]*)\}/)[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"') + '}');
ok(LS && LS.BRANCHES.every(b => icons[b.id] && has('art/ui/' + icons[b.id] + '.webp')), 'every Hideout station (' + (LS ? LS.BRANCHES.length : 0) + ') has a 3D icon file');
ok(LS && !LS.BRANCHES.some(b => b.id === 'ai') && home.includes('href="aidirector.html"'), 'the Work Smart with AI station is gone; AI Director is in Study Tools instead');
ok(/\.scard\.holo\{--frame:/.test(ho) && /\.scard\.gold\{--frame:/.test(ho) && /\.scard\.legend\{--frame:/.test(ho) && /\.scard::before,\.scard::after\{animation:none\}/.test(ho), 'skill cards have Holo, Gold and Legend frames, and the foil stops under Reduce Motion');
ok(card.includes('UI v3 (Dec 17 2026)') && /pcfoil/.test(card) && /html\[data-theme\] \.pcard \.inner::after\{animation:none\}/.test(card), 'Player Card has the foil sheen and it stops under Reduce Motion');
const pc = home.match(/const PC_ICON = \{([^}]*)\}/);
ok(pc && [...pc[1].matchAll(/'([a-z]+)'/g)].every(m => has('art/ui/' + m[1] + '.webp')), 'every Parent Center menu icon file exists');
ok(enc.includes('src="art/ui/books.webp"'), 'the Encyclopedia header shows the 3D books icon');

// UI v4 shared kit + centered logo (Dec 17 2026)
{
  const t = read('theme.css'), h = read('index.html');
  ok(t.includes('UI v4 shared kit') && /html\[data-theme\] dialog\{[^}]*backdrop-filter:blur\(24px\)/.test(t), 'dialogs are glass on every page');
  ok(/html\[data-theme\] :is\(\.cta,\.ghost,\.chip,\.card-cta,button\):disabled/.test(t) && t.includes('.is-loading::after'), 'buttons have disabled and loading states');
  ok(/html\[data-theme\] select\{appearance:none/.test(t) && t.includes('[aria-invalid="true"]'), 'inputs: glass select with chevron and an error state');
  ok(t.includes('textarea:not([rows="1"])'), 'the one-line chat box keeps its size');
  ok(/html\[data-theme\] \.banner\{transform:none/.test(t), 'no tilted comic banner left');
  ok(/#s-home \.brand\{align-self:center/.test(h) && /#s-home \.brand img\{width:clamp\(48px,6\.4vh,64px\)/.test(h), 'Tutr logo is centered and bigger on the home side panel');
  ok(h.includes('(min-width:1000px) and (max-height:820px)') && h.includes('(min-width:1000px) and (max-height:740px)'), 'side panel compacts on short screens so it fits without scrolling');
}

// Parent Center v7 (Dec 17 2026): the approved Parent setup mockup
{
  const h = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = (await import('node:fs')).readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const need = ['id="pcBack"', 'id="setupSub"', 'class="pb-grid"', 'class="pb-cls"', 'label class="switch"', 'id="p-testArmor" role="switch"', 'id="pinEye"', 'art/ui2/trophy.webp', 'art/ui2/learn.webp', '<script src="nav.js"></script>'];
  for (const n of need) if (!h.includes(n)) { console.error('FAIL parent setup v7 missing ' + n); process.exitCode = 1; }
  for (const id of ['p-nickname','p-tutorName','p-math','p-science','p-ela','p-civics','p-electives','p-notes','pin1','pin2','cx-interests','seg-works','cx-bores','cx-frustrates','cx-annoys','cx-dislikes','setupBtn','setupCancel'])
    if (!h.includes('id="' + id + '"')) { console.error('FAIL parent setup v7 lost #' + id); process.exitCode = 1; }
  if (!/\.pnav-fab\.l\{display:none!important\}/.test(h) || /body:not\(\[data-screen="setup"\]\) \.pnav-fab\{display:none/.test(h)) { console.error('FAIL the language button shows on every Home screen'); process.exitCode = 1; }
  if (!/@media \(min-width:821px\)\{\.pc-layout:not\(\.solo\)/.test(h)) { console.error('FAIL phone keeps one column'); process.exitCode = 1; }
  if (!sw.includes("'art/ui2/trophy.webp'")) { console.error('FAIL sw caches trophy'); process.exitCode = 1; }
  console.log('parent setup v7 checks done');
}

// UI v8 (Dec 17 2026): the final mockup pass across the app
{
  const fs = await import('node:fs');
  const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const h = rd('index.html'), b = rd('bossfight.html'), ho = rd('hideout.html'), c = rd('card.html'), e = rd('encyclopedia.html'), sw = rd('sw.js');
  const chk = (cond, name) => { if (!cond) { console.error('FAIL v8 ' + name); process.exitCode = 1; } };
  chk(h.includes('id="doneDlg"') && h.includes('async function saveDone()'), 'Done for today summary opens before saving');
  chk(h.includes('id="warmup"') && h.includes('function paintWarmup()'), 'Warm-up card on Home');
  chk(!/class="arena-link"/.test(h), 'no Boss Fight / Study Tools shortcuts under the message bar');
  chk((h.match(/id="whoPass"/g) || []).length === 1, 'one parent password field in the who pop-up');
  chk(b.includes("dataset.tag = st.won ? tx('Victory') : tx('Battle over')"), 'victory and defeat tags');
  chk(ho.includes("src=\"art/ui3/h-' + k + '.webp\""), 'Hideout station art');
  chk(c.includes("'art/ui3/m-'"), '3D badge medals');
  chk(e.includes("location.replace('lingo.html#' + id)"), 'old Slang/Symbols links open Digital Lingo');
  for (const f of ['lock', 'moon', 'family', 'm-arena', 'h-home', 'e-math', 'o-math', 'p-en', 'bm-torah']) chk(sw.includes(`'art/ui3/${f}.webp'`), 'sw caches ' + f);
  for (const f of fs.readdirSync(new URL('../art/ui3/', import.meta.url))) chk(f.endsWith('.webp'), 'ui3 holds only webp art');
  console.log('UI v8 checks done');
}

// Language: one switch, top right on every screen (Dec 17 2026)
{
  const fs = await import('node:fs');
  const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const th = rd('theme.js'), nv = rd('nav.js');
  const chk = (c, n) => { if (!c) { console.error('FAIL ' + n); process.exitCode = 1; } };
  chk(!th.includes("'<div class=\"lang-row\"></div>'"), 'the theme picker has no language row');
  chk(nv.includes("i18n.setLang(l.id)") && nv.includes("role', 'menuitemradio'"), 'the top-right button switches the app language');
  for (const f of fs.readdirSync(new URL('../', import.meta.url)).filter(f => f.endsWith('.html') && !['404.html'].includes(f))) {
    const h = rd(f); if (!/<body/.test(h) || /http-equiv="refresh"/.test(h)) continue;
    chk(h.includes('<script src="nav.js"></script>'), f + ' loads the top bar with the language button');
  }
  console.log('language button checks done');
}

// Home v9 (Dec 17 2026): Study Tools above The Hideout on the left; the right panel is the Arena
{
  const fs = await import('node:fs');
  const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const chk = (c, n) => { if (!c) { console.error('FAIL ' + n); process.exitCode = 1; } };
  chk(h.indexOf('id="mStudy"') < h.indexOf('id="hideoutTool"') && h.indexOf('id="starts"') < h.indexOf('id="mStudy"'), 'Study Tools sit between the modes and The Hideout');
  chk(!h.includes('<div class="pane" data-pane="study"') && !h.includes('data-tab="study"'), 'no Study Tools tab in the Arena');
  chk(h.includes('data-tab="arena"') && h.includes('data-tab="orbit"') && h.includes('data-tab="quests"'), 'Arena tabs: Challenge Arena, Orbital Drop, Weekly Quests');
  chk(h.includes('href="bossfight.html?mode=orbit&amp;subject=math"'), 'Orbital Drop mission subjects open the game with that class');
  console.log('home v9 checks done');
}

// Study Tools v10 (Dec 17 2026): a mode-style card that opens a menu of every tool
{
  const fs = await import('node:fs');
  const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const chk = (c, n) => { if (!c) { console.error('FAIL ' + n); process.exitCode = 1; } };
  chk(h.includes('class="start m-studyb" type="button" id="studyBtn" aria-haspopup="true"'), 'Study Tools is a card like the modes');
  chk((h.match(/<a class="tool" role="menuitem"/g) || []).length === 9, 'the Study Tools menu lists all 9 tools (EGP Coach, high school only, added Jan 1 2027)');
  chk(h.includes('document.body.append(studyMenu)') && h.includes("$('studyLink2').addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); openStudy(); });"), 'the menu pops out at page level; the phone quick bar opens it too');
  console.log('study tools menu checks done');
}

// Orbital Drop on Home lists all 12 Challenge Arena classes plus the mix (Dec 17 2026)
{
  const fs = await import('node:fs');
  const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const box = h.slice(h.indexOf('<div class="orbit-classes">'), h.indexOf('</div>', h.indexOf('<div class="orbit-classes">')));
  const subs = [...box.matchAll(/subject=([a-z]+)/g)].map(m => m[1]);
  const arena = [...h.matchAll(/class="boss(?: grand)?" href="bossfight\.html\?subject=([a-z]+)"/g)].map(m => m[1]);
  if (subs.length !== 13 || arena.some(k => !subs.includes(k))) { console.error('FAIL Orbital Drop has every Challenge Arena class: ' + subs.join(',')); process.exitCode = 1; }
  console.log('orbital classes checks done');
}
