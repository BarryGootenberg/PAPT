// Collects every English phrase the app shows through the phrase tables (i18n/phrases.<lang>.js):
//   - text of elements marked data-tx, and attributes listed in data-tx-attr, in every page
//   - every tx('...') and tx({ one: '...', other: '...' }) in the pages and scripts
//   - names from relay/progress.js the pages show with tx(variable): badges, titles, frames, boss forms, class names
// Used by tests/i18n.test.mjs (every phrase needs Spanish and Hebrew) and by hand: node scripts/i18n-phrases.mjs > list.json
import { readFileSync, readdirSync } from 'node:fs';

const norm = s => String(s).replace(/\s+/g, ' ').trim();
const unent = s => s.replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const unq = s => s.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n');

export const SCRIPT_FILES = ['encyclopedia.js', 'atlas.js', 'atlas-places.js', 'atlas-globe.js', 'barmitzvah.js', 'profile.js', 'nav.js', 'home-fx.js', 'voice.js', 'orbit-drop.js'];

export function collect(root = '.') {
  const plain = new Set(), plural = new Map(), where = new Map();
  const add = (s, f) => { s = norm(s); if (s && /[A-Za-z]/.test(s)) { plain.add(s); if (!where.has(s)) where.set(s, f); } };
  const pages = readdirSync(root).filter(f => f.endsWith('.html'));
  for (const f of pages) {
    const src = readFileSync(root + '/' + f, 'utf8');
    for (const m of src.matchAll(/<(\w+)((?:\s[^>]*)?\sdata-tx(?:\s[^>]*)?)>([^<]*)<\/\1>/g)) add(unent(m[3]), f);
    for (const m of src.matchAll(/<\w+([^>]*\sdata-tx-attr="([^"]+)"[^>]*)>/g))
      for (const a of m[2].split('|')) { const v = m[1].match(new RegExp('\\s' + a + '="([^"]*)"')); if (v) add(unent(v[1]), f); }
  }
  for (const f of pages.concat(SCRIPT_FILES)) {
    let src = ''; try { src = readFileSync(root + '/' + f, 'utf8'); } catch (e) { continue; }
    for (const m of src.matchAll(/\btx\(\s*'((?:[^'\\]|\\.)*)'/g)) add(unq(m[1]), f);
    for (const m of src.matchAll(/\btx\(\s*\{((?:[^{}]|\{\w+\})*)\}/g)) {
      const set = {};
      for (const p of m[1].matchAll(/(\w+):\s*'((?:[^'\\]|\\.)*)'/g)) set[p[1]] = norm(unq(p[2]));
      if (set.other) plural.set(set.other, set);
    }
  }
  // Names the pages pass to tx() as variables.
  const pg = readFileSync(root + '/relay/progress.js', 'utf8');
  for (const m of pg.matchAll(/\b(?:name|how|title):\s*'((?:[^'\\]|\\.)*)'/g)) add(unq(m[1]), 'relay/progress.js');
  // Weekly Health items (frames, crown, badges, sound packs) shown in the profile sheet.
  const hl = readFileSync(root + '/relay/health.js', 'utf8');
  for (const m of hl.matchAll(/\b(?:name|how):\s*'((?:[^'\\]|\\.)*)'/g)) add(unq(m[1]), 'relay/health.js');
  for (const m of pg.matchAll(/\b(?:name|how|title):\s*"((?:[^"\\]|\\.)*)"/g)) add(unq(m[1]), 'relay/progress.js');
  const cn = pg.match(/CLASS_NAMES\s*=\s*\{([^}]*)\}/);
  if (cn) for (const m of cn[1].matchAll(/:\s*'((?:[^'\\]|\\.)*)'/g)) add(unq(m[1]), 'relay/progress.js');
  return { plain: [...plain].sort(), plural: [...plural.values()], where };
}

if (process.argv[1] && process.argv[1].endsWith('i18n-phrases.mjs')) {
  const c = collect();
  console.log(JSON.stringify({ plain: c.plain, plural: c.plural }, null, 1));
}
