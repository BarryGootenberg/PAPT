// Imports a content reply (Gemini or any writer) into life-skills/, then runs the content checker.
// The reply holds files as:   ### FILE: life-skills/skills/<id>.json   followed by a ```json fenced block.
// Skill files go to life-skills/skills/ and are added to index.json; scene briefs (*.brief.json) go to
// life-skills/briefs/ for Claude to draw. A top-level "_flag" is removed from the skill and listed in
// life-skills/FLAGS.md for Oran to decide. Nothing outside life-skills/ is ever written.
//
// Run: node scripts/import-life-skills.mjs reply.md [more.md ...] [--force]
// Skills already in the app are kept unless --force (they may carry hand fixes).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const LS = root + 'life-skills/';

// The JSON object that starts at text[i] ('{'), matched brace by brace (strings respected). Null if it never closes.
function objectAt(text, i) {
  let depth = 0, inStr = false, esc = false;
  for (let j = i; j < text.length; j++) {
    const c = text[j];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return text.slice(i, j + 1);
  }
  return null;
}
// Reads "### FILE: path" + fenced JSON, and also the flattened form a copy-paste can leave ("FILE: path{...}").
export function parseReply(text) {
  const out = [], errors = [];
  const re = /(?:###\s*)?FILE:\s*([^\s{`]+)/g;
  for (const m of text.matchAll(re)) {
    const path = m[1].replace(/^\.?\//, '');
    const start = text.indexOf('{', m.index + m[0].length);
    const next = text.slice(m.index + m[0].length).search(/(?:###\s*)?FILE:\s*[^\s{`]+/);
    if (start < 0 || (next >= 0 && start > m.index + m[0].length + next)) { errors.push(path + ': no JSON found'); continue; }
    const raw = objectAt(text, start);
    let data;
    try { if (!raw) throw new Error('it never closes'); data = JSON.parse(raw); } catch (e) { errors.push(path + ': not valid JSON (' + e.message + ')'); continue; }
    const skill = /^life-skills\/skills\/([a-z]+\.[a-z0-9-]+)\.json$/.exec(path);
    const brief = /^life-skills\/scenes\/([a-z0-9-]+)\.brief\.json$/.exec(path);
    if (skill) {
      if (data.id !== skill[1]) { errors.push(path + ': id inside is "' + data.id + '"'); continue; }
      const flag = data._flag; delete data._flag;
      out.push({ kind: 'skill', id: skill[1], data, flag });
    } else if (brief) out.push({ kind: 'brief', id: brief[1], data });
    else errors.push(path + ': not a life-skills skill or scene brief path, skipped');
  }
  return { files: out, errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const force = process.argv.includes('--force');   // replace skills already in the app (default: keep them, they may have fixes)
  const inputs = process.argv.slice(2).filter(a => a !== '--force');
  if (!inputs.length) { console.log('Usage: node scripts/import-life-skills.mjs reply.md [more.md ...]'); process.exit(1); }
  const index = JSON.parse(readFileSync(LS + 'index.json', 'utf8'));
  mkdirSync(LS + 'briefs', { recursive: true });
  const flags = [];
  let skills = 0, briefs = 0, problems = 0;
  for (const f of inputs) {
    const { files, errors } = parseReply(readFileSync(f, 'utf8'));
    for (const e of errors) { console.log('SKIP  ' + e); problems++; }
    for (const x of files) {
      if (x.kind === 'skill') {
        if (!force && existsSync(LS + 'skills/' + x.id + '.json')) { console.log('KEEP  ' + x.id + ' is already in the app (use --force to replace it)'); continue; }
        writeFileSync(LS + 'skills/' + x.id + '.json', JSON.stringify(x.data, null, 2) + '\n');
        if (!index.skills.includes(x.id)) index.skills.push(x.id);
        if (x.flag) flags.push('- **' + x.id + '**: ' + x.flag);
        skills++;
      } else { writeFileSync(LS + 'briefs/' + x.id + '.brief.json', JSON.stringify(x.data, null, 2) + '\n'); briefs++; }
    }
  }
  writeFileSync(LS + 'index.json', JSON.stringify(index, null, 2) + '\n');
  if (flags.length) {
    const old = existsSync(LS + 'FLAGS.md') ? readFileSync(LS + 'FLAGS.md', 'utf8') : '# Life-skills flags for Oran\n\nThings the content writer wasn\'t sure about. Decide, fix the skill, then delete the line.\n\n';
    writeFileSync(LS + 'FLAGS.md', old.trimEnd() + '\n' + flags.join('\n') + '\n');
  }
  console.log('Imported ' + skills + ' skills, ' + briefs + ' scene briefs, ' + flags.length + ' flags, ' + problems + ' skipped.');
  const r = spawnSync(process.execPath, [root + 'scripts/check-life-skills.mjs'], { encoding: 'utf8' });
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
  process.exit(r.status || (problems ? 1 : 0));
}
