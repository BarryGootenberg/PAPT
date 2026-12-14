// Wrong family codes: 5 wrong tries lock the network for 15 minutes; a right code clears earlier wrong tries.
import worker from '../relay/worker.js';
const kv = new Map();
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
globalThis.fetch = async url => { throw new Error('unexpected ' + url); };
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', KV };
const ping = code => worker.fetch(new Request('https://relay/ping', { headers: Object.assign({ Origin: 'https://x.io', 'CF-Connecting-IP': '1.2.3.4' }, code ? { 'x-family-code': code } : {}) }), env);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

for (let i = 0; i < 4; i++) await ping('nope');
ok((await ping('fam')).status === 200, 'right code works after 4 wrong tries');
ok(!kv.has('fail:1.2.3.4'), 'right code clears the wrong tries');
for (let i = 0; i < 4; i++) await ping('nope');
ok((await ping('fam')).status === 200, 'a parent typo later still does not lock anyone out');
for (let i = 0; i < 5; i++) await ping('nope');
ok((await ping('fam')).status === 429, '5 wrong tries in a row still lock the network');
ok((await ping()).status === 429, 'locked network is refused before any code check');
