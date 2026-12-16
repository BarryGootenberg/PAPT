// Every custom header the app sends to the relay must be allowed by the relay's CORS preflight,
// or the browser blocks every call and the app shows the "relay does not accept this app" screen.
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../relay/worker.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

const root = new URL('../', import.meta.url);
const appFiles = readdirSync(root).filter(f => /\.(html|js)$/.test(f));
const sent = new Set();
for (const f of appFiles) {
  const src = readFileSync(new URL(f, root), 'utf8');
  for (const m of src.matchAll(/['"](x-[a-z0-9-]+)['"]\s*:/g)) sent.add(m[1]);
}
ok(sent.has('x-family-code') && sent.has('x-profile-id'), 'found the app headers: ' + [...sent].join(', '));

const env = { ALLOWED_ORIGIN: 'https://x.io', ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam' };
const res = await worker.fetch(new Request('https://relay.test/ping', {
  method: 'OPTIONS',
  headers: { Origin: 'https://x.io', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': [...sent, 'content-type'].join(', ') },
}), env);
const allowed = (res.headers.get('Access-Control-Allow-Headers') || '').split(',').map(s => s.trim().toLowerCase());
ok(res.status === 204, 'preflight answers 204');
for (const h of [...sent, 'content-type']) ok(allowed.includes(h), 'preflight allows ' + h);
ok(!(await worker.fetch(new Request('https://relay.test/ping', { method: 'OPTIONS', headers: { Origin: 'https://evil.io' } }), env)).headers.get('Access-Control-Allow-Origin'), 'other sites get no CORS headers');
