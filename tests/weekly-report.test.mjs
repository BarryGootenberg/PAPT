import worker from '../relay/worker.js';
const today = new Date().toISOString().slice(0, 10);
const dn = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000), ds = n => new Date(n * 86400000).toISOString().slice(0, 10);
const files = {
  'state.json': JSON.stringify({ profile: { nickname: 'Student' }, xp: 70, arenaXp: 120, arenaLog: [{ date: today, add: 25 }, { date: ds(dn(today) - 30), add: 95 }],
    skills: { 'MA.7.AR.2.2': { name: 'Write and solve two-step equations', cls: 'Math', s: 25, d: 4, last: today, due: ds(dn(today) + 25), rating: 3, status: 'owned', ownedOn: today },
              'MA.7.AR.3.1': { name: 'Multi-step percent problems', cls: 'Math', s: 1, d: 7, last: ds(dn(today) - 2), due: today, rating: 2, status: 'learning', ownedOn: null } },
    slipLog: [{ date: today, habit: 'execution', kind: 'drops the negative', skill: 'x' }], clicked: ['football yards for negatives'] }),
  'sessions.csv': 'date,time_utc,minutes,class,mode,topic,questions,first_try,after_hint,missed,xp,summary,flagged\n' +
    today + ',01:00,22,Math,Learn it,equations,6,4,1,1,45,"He nailed two-step equations, slipped on signs.",\n' +
    ds(dn(today) - 20) + ',01:00,15,Science,Chat,cells,3,1,1,1,10,Old session.,\n',
};
const b64 = t => Buffer.from(t, 'utf8').toString('base64'); let claude = 0;
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) { claude++; return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '1. Ask him to show you how he solves 3(x-4)=18 his way.\n2. Ask which football trick helps with negatives.\n3. Ask what boss he beat.' }] }), { status: 200 }); }
  if (url.endsWith('/contents/digests')) { const names = Object.keys(files).filter(k => k.startsWith('digests/')).map(k => ({ name: k.slice(8) })); return names.length ? new Response(JSON.stringify(names), { status: 200 }) : new Response('{}', { status: 404 }); }
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) { const path = decodeURIComponent(m[1]); if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 }); files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8'); return new Response('{}', { status: 200 }); }
  throw new Error('unexpected ' + url);
};
const base = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data' };
const req = (path, method = 'GET', secret) => new Request('https://relay' + path, { method, headers: Object.assign({ Origin: 'https://x.io', 'x-family-code': 'fam' }, secret ? { 'x-parent-secret': secret } : {}) });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
let res = await worker.fetch(req('/parent/report'), base);
ok(res.status === 403 && /not set up/.test((await res.json()).error), 'parent view stays locked until PARENT_SECRET exists');
const env = Object.assign({ PARENT_SECRET: 'dad-only' }, base);
res = await worker.fetch(req('/parent/report', 'GET', 'wrong'), env);
ok(res.status === 401, 'wrong parent password refused');
res = await worker.fetch(req('/parent/report', 'GET'), env);
ok(res.status === 401, 'family code alone cannot open the parent view');
res = await (await worker.fetch(req('/parent/report', 'GET', 'dad-only'), env)).json();
ok(res.weeks.length === 0 && res.text === null, 'no report yet');
res = await (await worker.fetch(req('/parent/report', 'POST', 'dad-only'), env)).json();
const key = 'digests/' + res.week + '.md';
ok(files[key] && /Momentum/.test(files[key]), 'report written to ' + key);
const t = files[key];
ok(/1 tutor session, 22 minutes \(Math\)/.test(t), 'only this week\'s session counted');
ok(/XP this week: 70 \(tutor 45, Boss Fight arena 25\)\. Total: 190/.test(t), 'XP this week and total');
ok(/## Mastered this week\n- Write and solve two-step equations/.test(t), 'mastered skill listed');
ok(/Coming back for review soon: Multi-step percent problems/.test(t) && /Execution Slip x1/.test(t), 'still-training section');
ok(/show you how he solves/.test(t) && claude === 1, 'dinner-table questions from Claude');
ok(!/Old session/.test(t), 'old session left out');
res = await (await worker.fetch(req('/parent/report', 'GET', 'dad-only'), env)).json();
ok(res.weeks[0] === key.slice(8, -3) && res.text === t, 'parent can read it back');
res = await (await worker.fetch(req('/parent/sessions', 'GET', 'dad-only'), env)).json();
ok(res.sessions.length === 2 && res.sessions[0].summary.startsWith('Old') === false, 'session notes, newest first');
// cron
delete files[key]; const waits = [];
await worker.scheduled({ scheduledTime: Date.now() + 6 * 3600 * 1000 }, env, { waitUntil: p => waits.push(p) }); await Promise.all(waits);
ok(Boolean(files[key]), 'Sunday schedule writes the report');
// Claude down -> fallback questions
globalThis.fetch = ((orig) => async (u, i) => String(u).includes('anthropic') ? new Response('{}', { status: 500 }) : orig(u, i))(globalThis.fetch);
delete files[key]; res = await (await worker.fetch(req('/parent/report', 'POST', 'dad-only'), env)).json();
ok(/## Dinner-table questions\n- Ask him to teach you Write and solve two-step equations/.test(files[key]), 'report still made if the AI is down');
