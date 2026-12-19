// Usage: node /home/claude/atlas-work/check-event.mjs <id> [<id> ...]   — runs the Atlas build checks on single event files.
import { readFileSync } from 'node:fs';
import { check, mangledLinks } from '../atlas-lib.mjs';
let bad = 0;
for (const id of process.argv.slice(2)) {
  const p = 'atlas/events/' + id + '.json';
  let ev, text;
  try { text = readFileSync(p, 'utf8'); ev = JSON.parse(text); } catch (e) { console.log('FAIL ' + id + ': ' + e.message); bad++; continue; }
  const errs = [...check(ev), ...mangledLinks([{ name: p, text }])];
  if (ev.id !== id) errs.push('id inside the file does not match the filename');
  for (const im of ev.images || []) if (!im.what_is_visible) errs.push('image ' + im.id + ' has no what_is_visible (you must look at it)');
  console.log(errs.length ? 'FAIL ' + id + '\n  - ' + errs.join('\n  - ') : 'OK ' + id);
  bad += errs.length ? 1 : 0;
}
process.exit(bad ? 1 : 0);
