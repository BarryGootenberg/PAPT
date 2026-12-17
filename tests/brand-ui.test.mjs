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
const used = [...new Set([...home.matchAll(/art\/ui\/([a-z]+)\.webp/g)].map(m => m[1]))];
ok(used.length >= 9 && used.every(n => has('art/ui/' + n + '.webp')), 'every 3D icon the home page uses exists (' + used.join(', ') + ')');
ok((home.match(/class="ic ic3d"/g) || []).length >= 15, 'modes and Study Tools use 3D icons');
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
ok(LS && LS.BRANCHES.some(b => b.id === 'ai'), 'the Work Smart with AI station is listed');
ok(/\.scard\.holo\{--frame:/.test(ho) && /\.scard\.gold\{--frame:/.test(ho) && /\.scard\.legend\{--frame:/.test(ho) && /\.scard::before,\.scard::after\{animation:none\}/.test(ho), 'skill cards have Holo, Gold and Legend frames, and the foil stops under Reduce Motion');
ok(card.includes('UI v3 (Dec 17 2026)') && /pcfoil/.test(card) && /html\[data-theme\] \.pcard \.inner::after\{animation:none\}/.test(card), 'Player Card has the foil sheen and it stops under Reduce Motion');
const pc = home.match(/const PC_ICON = \{([^}]*)\}/);
ok(pc && [...pc[1].matchAll(/'([a-z]+)'/g)].every(m => has('art/ui/' + m[1] + '.webp')), 'every Parent Center menu icon file exists');
ok(enc.includes('src="art/ui/books.webp"'), 'the Encyclopedia header shows the 3D books icon');
