// Checks every life skill against the content format (spec section 6) and its scene SVG.
// Run: node scripts/check-life-skills.mjs        (exit code 1 if anything is wrong)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import '../hideout-engine.js';
const LS = globalThis.TUTR_LS;
const dir = fileURLToPath(new URL('../life-skills/', import.meta.url));
export function loadAll() {
  const index = JSON.parse(readFileSync(dir + 'index.json', 'utf8'));
  const scenes = {};
  for (const f of readdirSync(dir + 'scenes').filter(f => f.endsWith('.svg'))) scenes[f] = LS.sceneInfo(readFileSync(dir + 'scenes/' + f, 'utf8'));
  const skills = [], problems = [];
  for (const id of index.skills) {
    const file = dir + 'skills/' + id + '.json';
    if (!existsSync(file)) { problems.push(id + ': listed in index.json but skills/' + id + '.json is missing'); continue; }
    let s; try { s = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { problems.push(id + ': not valid JSON (' + e.message + ')'); continue; }
    if (s.id !== id) problems.push(id + ': the file\'s id is "' + s.id + '"');
    const r = LS.validateSkill(s, scenes);
    for (const e of r.errors) problems.push(id + ': ' + e);
    for (const w of r.warnings) console.log('warn  ' + id + ': ' + w);
    skills.push(s);
  }
  for (const f of readdirSync(dir + 'skills').filter(f => f.endsWith('.json'))) if (!index.skills.includes(f.slice(0, -5))) problems.push(f + ': not listed in index.json');
  return { index, skills, scenes, problems };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { skills, problems } = loadAll();
  for (const p of problems) console.log('ERROR ' + p);
  console.log(skills.length + ' skills checked, ' + problems.length + ' problems');
  process.exit(problems.length ? 1 : 0);
}
