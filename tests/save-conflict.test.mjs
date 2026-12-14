// Two saves at the same moment (the arena and the tutor) must both land, with no scary inbox message.
import worker from '../relay/worker.js';
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Student' }, xp: 0, arenaXp: 0, sessions: 0, mistakes: [], strategies: [] }) };
const ver = {};
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
const tick = () => new Promise(r => setTimeout(r, Math.random() * 5));
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (!m) throw new Error('unexpected ' + url);
  const path = decodeURIComponent(m[1]);
  await tick();
  if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 'v' + (ver[path] || 0) }), { status: 200 });
  const body = JSON.parse(init.body);
  const have = files[path] == null ? undefined : 'v' + (ver[path] || 0);
  if (body.sha !== have) return new Response(JSON.stringify({ message: 'sha does not match' }), { status: 409 });   // like GitHub: stale save refused
  files[path] = Buffer.from(body.content, 'base64').toString('utf8'); ver[path] = (ver[path] || 0) + 1;
  return new Response('{}', { status: 200 });
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data' };
const xp = add => worker.fetch(new Request('https://relay/xp', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: JSON.stringify({ add }) }), env);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

const res = await Promise.all([xp(10), xp(20), xp(30)]);
ok(res.every(r => r.status === 200), 'three arena saves at the same moment all succeed');
const st = JSON.parse(files['state.json']);
ok(st.arenaXp === 60, 'no XP lost: total is 60 (got ' + st.arenaXp + ')');
ok(st.arenaLog.length === 3 && st.profile.nickname === 'Student', 'every save kept, profile untouched');
ok(!files['inbox.json'], 'no false "problem" message sent to the parent');
