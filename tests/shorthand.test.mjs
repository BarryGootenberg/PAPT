// Shortcuts & Slang: data rules, search, the tutor's "shorthand" shelf, and the Dictionary / Study Tools wiring.
import { readFileSync } from 'node:fs';
import '../shorthand-data.js';
import worker from '../relay/worker.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const SH = globalThis.PAPT_SHORTHAND;
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// ---- symbols: every one has Windows AND Mac
ok(SH.SYMBOLS.length === 20, '20 symbols');
ok(SH.SYMBOLS.every(s => (s.win.alt || s.win.panel) && (s.mac.keys || s.mac.viewer)), 'every symbol has a Windows and a Mac way');
const sym = id => SH.SYMBOLS.find(s => s.id === id);
ok(sym('degree').win.alt === 'Alt + 0176' && sym('degree').mac.keys === 'Option + Shift + 8', '° = Alt+0176 / Option+Shift+8');
ok(sym('times').mac.keys === '', '× has no Option shortcut on the US Mac keyboard (not Option+Shift+9)');
ok(sym('notequal').win.alt === '' && sym('notequal').mac.keys === 'Option + =', '≠: no Alt code, Mac Option+=');
ok(sym('lte').win.alt === 'Alt + 243' && sym('gte').win.alt === 'Alt + 242', '≤ ≥ older Alt codes');
ok(SH.HOW_TO.win.includes('Num Lock') && SH.HOW_TO.win.includes('Win + .'), 'Windows how-to has Num Lock and Win + .');

// ---- slang: every term from Oran's list, clean definitions
const all = new Set(SH.SLANG.flatMap(e => e.term.toLowerCase().split(' / ')));
const must = ['msg', 'l8r', 'wdym', 'idk', 'idc', 'imo', 'imho', 'tbh', 'ngl', 'nvm', 'brb', 'bbl', 'gtg', 'g2g', 'ttyl', 'rn', 'bc', 'omw', 'irl', 'afaik', 'iirc', 'fwiw', 'ymmv', 'tbf', 'ftw', 'hmu', 'lmk', 'wyd', 'wya', 'iykyk', 'icymi', 'eli5',
  'smh', 'ikr', 'fr', 'frfr', 'ong', 'istg', 'ijbol', 'lmao', 'rofl', 'tmi', 'fomo', 'jomo', 'tfw', 'mfw', 'pov', 'oof', 'yikes', 'sheesh',
  'no cap', 'cap', 'bet', 'slay', 'mid', 'sus', 'rizz', 'delulu', 'npc', 'bussin', 'gaslight', 'gatekeep', 'touch grass', 'cooked', 'brainrot', 'skibidi', 'sigma', 'glazing', 'ick', 'ghosting', 'ratio', 'stan', 'simp', 'ok boomer', 'karen', 'drip', 'lowkey', 'highkey', 'periodt', 'say less', 'we move',
  'gg', 'ggwp', 'glhf', 'afk', 'op', 'nerf', 'buff', 'meta', 'noob', 'smurf', 'rekt', 'ftfy', 'til', 'ama', 'tl;dr', 'nsfw', 'nsfl', 'sauce', 'copypasta', 'lurker',
  'eod', 'cob', 'ooo', 'wfh', 'rto', 'eta', 'tbd', 'fyi', 'asap', 'ptal', 'lgtm', 'wip', 'kpi', 'roi', 'saas', 'ping', 'bandwidth', 'per my last email',
  '/s', '/j', '/hj', '/srs', '/gen', '/lh', '/nm', '/pos', '/neg', '/p', '/r',
  'wtf', 'af', 'stfu', 'lmfao', 'omfg', 'idgaf', 'ffs'];
const missing = must.filter(t => !all.has(t));
ok(!missing.length, 'every term on the list is in (missing: ' + missing.join(', ') + ')');
ok(SH.SLANG.every(e => e.term && e.meaning && SH.CATS[e.cat] && SH.USE[e.use]), 'every term has a meaning, a category and a school/work label');
const SWEARS = /\b(fuck\w*|shit\w*|ass|asses|damn|bitch\w*|hell)\b/i;
ok(SH.SLANG.every(e => !SWEARS.test([e.meaning, e.note, e.example, e.formal].join(' '))), 'no swear word is ever spelled out');
ok(SH.SLANG.filter(e => e.cat === 'rude').every(e => e.use === 'avoid'), 'rude ones are marked avoid at school and work');
ok(['simp', 'ok boomer', 'karen'].every(t => /rude/i.test(SH.search(t)[0].note)), 'simp / ok boomer / karen carry a "can come across as rude" note');
ok(SH.search('lmao')[0].meaning === 'laughing really hard', 'lmao is not "laughing out loud"');

// ---- search
ok(SH.search('brb')[0].term === 'brb', 'exact term first');
ok(SH.search('L8R')[0].term.startsWith('l8r'), 'case-insensitive, matches a variant');
ok(SH.search('later').some(e => e.term === 'ttyl'), 'search by meaning');
ok(SH.search('', 'tone').length === 10 && SH.search('', 'tone').every(e => e.cat === 'tone'), 'category filter');
ok(SH.findSymbol('©')[0].id === 'copyright' && SH.findSymbol('degree')[0].char === '°', 'symbol by character or name');

// ---- the tutor's shelf (through the real relay tool loop is covered elsewhere; here the lookup text itself)
const src = read('relay/worker.js');
ok(/shorthand: \{ host: '', name: 'Tutr Shortcuts & Slang' \}/.test(src), 'look_up has a shorthand shelf');
ok(src.includes('SLANG, SHORTHAND AND SYMBOLS') && src.includes('BOTH Windows') && src.includes('OK for school or work'), 'prompt: both OSes for symbols, school/work for slang');
ok(src.indexOf('SLANG, SHORTHAND AND SYMBOLS') < src.indexOf('SAFETY RULES THAT NOTHING OVERRIDES'), 'safety rules stay last');
ok(typeof worker.fetch === 'function', 'relay still loads with the data file');

// ---- app wiring
const enc = read('encyclopedia.html'), home = read('index.html'), sw = read('sw.js');
ok(enc.includes('<script src="shorthand-data.js"></script>'), 'Encyclopedia loads the data');
ok(/id === 'slang' \|\| id === 'symbols'\) \{ location.replace\('lingo.html#' \+ id\)/.test(enc), '#slang and #symbols now open those sections in Digital Lingo (Dec 17 2026)');
ok(enc.includes('📖 Words') && !enc.includes("['slang', tx('💬 Slang & Shorthand')]"), 'the Dictionary keeps Words; Slang and Symbols moved to Digital Lingo');
ok(enc.includes('navigator.clipboard.writeText') && enc.includes("execCommand('copy')"), 'one-click copy with a fallback');
ok(enc.includes('id="slangHit"'), 'a slang match shows on the main search');
ok(home.includes('href="lingo.html"') && !home.includes('encyclopedia.html#slang'), 'Study Tools has one Digital Lingo tile instead of two links');
{
  const lingo = read('lingo.html');
  ok(['slang', 'shorthand', 'symbols', 'shortcuts'].every(k => lingo.includes('data-open="' + k + '"')), 'Digital Lingo has the 4 cards: slang, shorthand, symbols, shortcuts');
  ok(lingo.includes('src="shorthand-data.js"') && lingo.includes('navigator.clipboard.writeText') && lingo.includes("execCommand('copy')"), 'Digital Lingo reads the shared data and copies symbols with a fallback');
  ok(lingo.includes('prefers-reduced-motion: reduce'), 'Digital Lingo animations stop when Reduce Motion is on');
  ok(SH.SHORTCUTS.length >= 25 && SH.SHORTCUTS.every(r => r.action && r.group && r.win && r.mac && r.cros), 'every shortcut has Windows, Mac and Chromebook keys');
  ok(new Set(SH.SHORTCUTS.map(r => r.id)).size === SH.SHORTCUTS.length, 'shortcut ids are unique');
  const sc = id => SH.SHORTCUTS.find(r => r.id === id);
  ok(sc('copy').mac === 'Command + C' && sc('redo').mac === 'Command + Shift + Z' && sc('snip').win === 'Win + Shift + S' && sc('snip').mac === 'Command + Shift + 4', 'spot check: copy, redo and screenshot keys');
}
ok(sw.includes("'shorthand-data.js'"), 'works offline (in the app cache)');
