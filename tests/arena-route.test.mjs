// The /arena route: one save per fight with XP, badges, raid and card; offline batches; parent milestones; the report section.
import worker from '../relay/worker.js';
import * as P from '../relay/progress.js';
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Yoni' }, xp: 40, arenaXp: 0, sessions: 1, mistakes: [], strategies: [] }) };
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
let puts = 0;
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) return new Response(JSON.stringify({ content: [{ type: 'text', text: 'Ask him about the raid.\nAsk which boss was hardest.\nAsk him to teach you one trick.' }] }), { status: 200 });
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (!m) throw new Error('unexpected ' + url);
  const path = decodeURIComponent(m[1]);
  if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 });
  if (path === 'state.json') puts++;
  files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8');
  return new Response('{}', { status: 200 });
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data', PARENT_SECRET: 'dad' };
const post = (path, body, secret) => worker.fetch(new Request('https://relay' + path, { method: 'POST', headers: Object.assign({ Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, secret ? { 'x-parent-secret': secret } : {}), body: JSON.stringify(body) }), env);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const state = () => JSON.parse(files['state.json']);
const inbox = () => JSON.parse(files['inbox.json'] || '{"items":[]}').items;
const today = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const fight = (id, o) => Object.assign({ id, date: today, subject: 'math', hero: 'kai', boss: 'pip', tier: 'rookie', total: 5, firsts: 5, clears: 0, shieldsLeft: 3, won: true }, o);

// One fight: one save with XP and record.
let r = await (await post('/arena', { add: 75, fights: [fight('fight-aaaa-0001')] })).json();
ok(r.data && puts === 1, 'a finished fight is saved in one write');
ok(state().arenaXp === 75 && state().arena.wins === 1 && P.bestTier(state().arena, 'math') === 1, 'XP and the Math boss win are saved');
ok(r.results[0].earned.includes('first-win') && r.results[0].tierUp.next === 'elite', 'the app hears about new badges and the unlocked tier');
ok(inbox().some(i => i.kind === 'milestone' && /Boss Fight badges?: .*First Blood/.test(i.title)), 'the parent inbox announces new badges');
ok(inbox().some(i => /Level up: level 2/.test(i.title)), 'arena XP level-ups reach the parent inbox too');

// The same fight sent again (offline retry) changes nothing.
const before = state();
r = await (await post('/arena', { fights: [fight('fight-aaaa-0001')] })).json();
ok(r.results[0].dup && state().arena.wins === before.arena.wins && state().arenaXp === before.arenaXp, 'a fight sent twice counts once');

// An offline batch of several fights in one save, with the raid kill bonus added by the relay.
const batch = []; for (let i = 0; i < 6; i++) batch.push(fight('fight-bbbb-000' + i, { subject: 'mix', total: 10, firsts: 10 }));
puts = 0;
r = await (await post('/arena', { add: 600, fights: batch })).json();
const killed = r.results.find(x => x.raid.justBeaten);
ok(puts === 1 && killed && state().arena.raidsBeaten === 1, 'an offline batch is one save, and the raid boss falls');
ok(state().arenaXp === 75 + 600 + P.RAID_XP, 'raid bonus XP is added once by the relay');
ok(inbox().some(i => /Weekly Raid Boss defeated/.test(i.title)), 'the parent hears about the raid kill');

// The Player Card: only unlocked choices are kept.
r = await (await post('/arena', { card: { hero: 'zahra', title: 'Arena Legend', frame: 'cyber', motto: 'Never quit <3' } })).json();
const card = state().arena.card;
ok(card.hero === 'zahra' && card.title !== 'Arena Legend' && card.frame !== 'cyber' && card.motto === 'Never quit 3', 'card saved with locked picks refused and the motto cleaned');

// Junk is refused without breaking anything.
r = await post('/arena', { fights: [{ id: 'x' }, 'nope', null] });
ok(r.status === 200 && state().arena.fights === 7, 'junk fight data is ignored');

// The student's device can read the record, and the weekly report shows the arena.
const st = await (await worker.fetch(new Request('https://relay/state', { headers: { Origin: 'https://x.io', 'x-family-code': 'fam' } }), env)).json();
ok(st.state.arena && st.state.arena.card.hero === 'zahra', 'the record and card come back through /state');
r = await (await post('/parent/report', {}, 'dad')).json();
const rep = Object.entries(files).find(([k]) => k.startsWith('digests/'));
ok(rep && /## Boss Fight arena/.test(rep[1]) && /Raid Boss .*defeated/.test(rep[1]) && /First Blood/.test(rep[1]), 'the weekly report has a Boss Fight section');
