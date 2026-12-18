// Rabbi Avraham's recordings: private audio served by the relay, verse times in rabbi-audio.js, Bar Mitzvah page wiring.
import { readFileSync } from 'node:fs';
import * as R from '../relay/rabbi.js';
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

// ---- relay: reads rabbi/<file> from the private data repo once, then from R2
const r2 = new Map();
const env = { GITHUB_TOKEN: 't', DATA_REPO: 'me/PAPT-data', TTS: { get: async k => (r2.has(k) ? { arrayBuffer: async () => r2.get(k) } : null), put: async (k, v) => { r2.set(k, v); } } };
let calls = [];
globalThis.fetch = async (url, init) => { calls.push({ url, accept: init.headers.Accept }); return url.endsWith('/rabbi/tzav-6-1-11.mp3') ? new Response(new Uint8Array([1, 2, 3])) : new Response('nope', { status: 404 }); };
const a = await R.audio(env, 'tzav-6-1-11.mp3');
ok(a.body && a.body.byteLength === 3 && !a.cached && calls[0].url === 'https://api.github.com/repos/me/PAPT-data/contents/rabbi/tzav-6-1-11.mp3' && /raw/.test(calls[0].accept), 'first play reads the file from the private data repo (raw)');
const b = await R.audio(env, 'tzav-6-1-11.mp3');
ok(b.cached && calls.length === 1, 'after that it comes from R2, GitHub is not asked again');
ok((await R.audio(env, '../state.json')).status === 400 && (await R.audio(env, 'x.json')).status === 400 && calls.length === 1, 'only plain .mp3 names in rabbi/: nothing else in the data repo can be read');
ok((await R.audio(env, 'missing.mp3')).status === 404, 'a file that is not there is a 404');
ok((await R.audio({}, 'tzav-6-1-11.mp3')).status === 503, 'no data repo set up: 503 (the app falls back to the computer voice)');

// ---- the relay only serves it after the family code + sign-in (it is a normal dispatch route, not open to guests)
const worker = readFileSync(new URL('../relay/worker.js', import.meta.url), 'utf8');
ok(/path === '\/rabbi' && request\.method === 'POST'\) return await routeRabbi/.test(worker) && worker.indexOf("path === '/rabbi'") > worker.indexOf('async function dispatch'), '/rabbi lives in dispatch, after the family code and sign-in checks');
const guests = readFileSync(new URL('../relay/guests.js', import.meta.url), 'utf8');
ok(!/['"]\/rabbi['"]/.test(guests), 'guest passes cannot reach the rabbi\'s recordings');

// ---- verse times
await import('../rabbi-audio.js');
const RB = globalThis.PAPT_RABBI;
const lev = RB.torah.Leviticus;
const keys = Object.keys(lev).filter(k => k.startsWith('6:'));
ok(keys.join(' ') === '6:1 6:2 6:3 6:4 6:5 6:6 6:7 6:8 6:9 6:10 6:11', 'Tzav aliyah 1 (Vayikra 6:1-11) is covered verse by verse');
// every verse of every recording: a real stretch, in Torah order inside its file, no two verses sharing seconds
const byFile = {};
for (const [b, vs] of Object.entries(RB.torah)) for (const [k, [f, a, z]] of Object.entries(vs)) (byFile[f] = byFile[f] || []).push([b, k, a, z]);
const cv = k => k.split(':').map(Number);
const orderOk = Object.values(byFile).every(list => list.every(([b, k, a, z], i) => a < z && (i === 0 || (list[i - 1][3] <= a + 0.01 && (cv(list[i - 1][1])[0] < cv(k)[0] || (cv(list[i - 1][1])[0] === cv(k)[0] && cv(list[i - 1][1])[1] < cv(k)[1]))))));
ok(orderOk && Object.keys(byFile).length >= 23, 'all ' + Object.keys(byFile).length + ' recordings: each verse has its own stretch, in Torah order, no overlaps');
ok(Object.values(RB.torah).reduce((n, v) => n + Object.keys(v).length, 0) >= 280, 'about 290 verses across the five books play in his voice');
ok(['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'].every(b => RB.torah[b]), 'every book of the Torah has some of his recordings');
ok(keys.every((k, i) => lev[k][1] < lev[k][2] && (i === 0 || lev[keys[i - 1]][2] <= lev[k][1]) && lev[k][2] <= 241.1), 'each verse has its own stretch of the recording, in order, inside the 241 s file');
const deu = RB.torah.Deuteronomy, dk = Object.keys(deu).filter(k => k.startsWith('29:'));
ok(dk.length === 20 && dk[0] === '29:9' && dk[19] === '29:28' && dk.every((k, i) => deu[k][1] < deu[k][2] && (i === 0 || deu[dk[i - 1]][2] <= deu[k][1])), 'Nitzavim aliyot 1-3 (Devarim 29:9-28) covered verse by verse, in order');
await import('../barmitzvah-data.js');
const D = globalThis.PAPT_BARMITZVAH;
const tzav = JSON.stringify(D).includes('"en":"Tzav"') && JSON.stringify(D).includes('["Aliyah 1","Leviticus 6:1-6:11"]');
ok(tzav, 'the Bar Mitzvah data names Tzav aliyah 1 as Leviticus 6:1-6:11, the book key used above');
ok(JSON.stringify(D).includes('["Aliyah 3","Deuteronomy 29:15-29:28"]'), 'the Bar Mitzvah data names Nitzavim with the same book and verse numbers');
ok(RB.lessons.every(l => R.FILE_RE.test(l.file) && l.parts.every(p => p.from < p.to)) && keys.every(k => R.FILE_RE.test(lev[k][0])), 'every file name is one the relay will serve');

// ---- no audio in the public app repo
const html = readFileSync(new URL('../barmitzvah.html', import.meta.url), 'utf8');
ok(/<script src="rabbi-audio\.js"><\/script>/.test(html) && /\/rabbi'/.test(html) && /view\.src !== 'ai'/.test(html), 'Bar Mitzvah page plays his recording for covered verses, with a switch to the computer voice');

// ---- AI copy of his voice, only where he has not recorded yet (Parah maftir), always labeled
const ai = RB.ai && RB.ai.Numbers, ak = ai ? Object.keys(ai) : [];
ok(ak.length === 22 && ak[0] === '19:1' && ak[21] === '19:22' && ak.every((k, i) => ai[k][1] < ai[k][2] && (i === 0 || ai[ak[i - 1]][2] <= ai[k][1]) && R.FILE_RE.test(ai[k][0])), 'Parah maftir (Bamidbar 19:1-22) has the AI copy of his voice, verse by verse, in order');
ok(ak.every(k => !(RB.torah.Numbers && RB.torah.Numbers[k])), 'the AI copy never covers a verse he really recorded');
ok(/RB\.torah\[v\.book\] && RB\.torah\[v\.book\]\[v\.n\];\s*if \(real\) return real;/.test(html) && /'ai'/.test(html) && html.includes("AI copy of Rabbi Avraham's voice") && /\.vs\.rb\.ai \.vn/.test(html), 'his real recording always wins; AI verses get their own blue numbers and an "AI copy" note');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
ok(sw.includes("'rabbi-audio.js'") && !/\.mp3/.test(sw), 'the verse times are cached offline; no audio file is in the app');
const gi = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
ok(/^\/Voice - \*\/$/m.test(gi), 'the PC folder with his original recordings is never uploaded');
process.exitCode = fail ? 1 : 0;
