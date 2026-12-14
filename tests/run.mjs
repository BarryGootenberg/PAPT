// Runs every test file. Any FAIL (or crash) stops the deploy.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const dir = new URL('.', import.meta.url).pathname;
let failed = 0, passed = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.test.mjs')).sort()) {
  const r = spawnSync(process.execPath, [dir + f], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const p = (out.match(/^PASS /gm) || []).length, x = (out.match(/^FAIL /gm) || []).length;
  passed += p; failed += x + (r.status !== 0 && !x ? 1 : 0);
  console.log((r.status === 0 && !x ? 'ok   ' : 'FAIL ') + f + '  (' + p + ' passed' + (x ? ', ' + x + ' failed' : '') + ')');
  if (r.status !== 0 || x) console.log(out.split('\n').filter(l => !l.startsWith('PASS')).join('\n'));
}
console.log('\n' + passed + ' checks passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
