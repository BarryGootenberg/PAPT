// The app side of the natural voice: plays relay clips in order, and drops to the device voice when the relay says no.
const log = [];
let relayStatus = 200;
globalThis.localStorage = { m: { 'papt-app-v1': JSON.stringify({ relay: 'https://relay/', code: 'fam' }) }, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } };
globalThis.fetch = async (url, init) => {
  const b = JSON.parse(init.body);
  log.push('fetch ' + b.lang + ':' + b.text);
  if (relayStatus !== 200) return new Response('{"fallback":"limit"}', { status: relayStatus, headers: { 'content-type': 'application/json' } });
  return new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } });
};
let n = 0;
URL.createObjectURL = () => 'blob:' + (++n);
globalThis.Audio = class { play() { if (this.src.startsWith('blob:')) { log.push('play ' + this.src + ' @' + this.playbackRate); setTimeout(() => this.onended && this.onended(), 1); } return Promise.resolve(); } pause() { log.push('pause'); } };
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = { getVoices: () => [{ name: 'Device Hebrew', lang: 'he-IL' }, { name: 'Device English', lang: 'en-US' }, { name: 'Device Spanish', lang: 'es-US' }], speak(u) { log.push('device ' + u.text); setTimeout(() => u.onend && u.onend(), 1); }, cancel() {}, addEventListener() {} };
await import('../voice.js');
const V = globalThis.PAPT_VOICE;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const say = (t, o = {}) => new Promise(res => V.speak(t, Object.assign({ onend: res }, o)));

await say('The root כ-ת-ב is about writing. What is x² + 3?');
ok(log.filter(l => l.startsWith('fetch')).join('|') === 'fetch en:The root|fetch he:כ-ת-ב|fetch en:is about writing. What is x squared plus 3?', 'each language piece goes to the relay, with math read in words: ' + log.filter(l => l.startsWith('fetch')).join(' | '));
ok(log.filter(l => l.startsWith('play')).length === 3 && !log.some(l => l.startsWith('device')), 'all three clips play in order with no device voice');
ok(log.some(l => / @0.95$/.test(l)), 'the parent\'s reading speed is applied to the natural voice');

log.length = 0;
await say('The root כ-ת-ב is about writing. What is x² + 3?');
ok(!log.some(l => l.startsWith('fetch')) && log.filter(l => l.startsWith('play')).length === 3, 'a line heard before replays without asking the relay again');

log.length = 0; relayStatus = 503;
await say('¿Dónde está la biblioteca? Use estar for location.');
ok(log.some(l => l === 'device ¿Dónde está la biblioteca?') && log.some(l => l === 'device Use estar for location.'), 'when the relay says the month is used up, the device voice reads it');
log.length = 0;
await say('Nice work on that one.');
ok(!log.some(l => l.startsWith('fetch')) && log.includes('device Nice work on that one.'), 'after a refusal the app rests the relay for a while instead of asking every line');

{
  // Hebrew lines carry the student's voice pick (young guy / young woman) to the relay; other languages don't.
  relayStatus = 200;
  const seen = [], f0 = globalThis.fetch;
  globalThis.fetch = async (url, init) => { seen.push(JSON.parse(init.body)); return new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }); };
  const wait = ms => new Promise(res => setTimeout(res, ms));
  await wait(5);
  V.setHeVoice('f');
  ok(V.heVoice() === 'f' && JSON.parse(localStorage.getItem('papt-voice-v1')).heVoice === 'f', 'the young woman voice is picked and saved on this device');
  // the relay was resting after the refusals above; a fresh load of the page would try again, so wait it out here
  const now0 = Date.now; Date.now = () => now0() + 11 * 60 * 1000;
  await say('יאללה, קטן עליך! Nice.');
  Date.now = now0;
  globalThis.fetch = f0;
  const he = seen.find(b => b.lang === 'he'), en = seen.find(b => b.lang === 'en');
  ok(he && he.voice === 'f' && en && en.voice === undefined, 'a Hebrew line is sent with voice "f", an English one with none: ' + JSON.stringify(seen));
  V.setHeVoice('m');
}
{
  // Long Torah verses go to the voice one phrase at a time, and a clip that comes back far too long (a loop) is made again once.
  relayStatus = 200;
  const seen = [], f0 = globalThis.fetch;
  globalThis.fetch = async (url, init) => { seen.push(JSON.parse(init.body)); return new Response('mp3', { status: 200, headers: { 'content-type': 'audio/mpeg' } }); };
  const now0 = Date.now; Date.now = () => now0() + 30 * 60 * 1000;
  const verse = 'זאת חוקת התורה, אשר ציווה אדונאי לֵמוֹר, דבר אל בני ישראל, ויקחו אליך פרה אדומה תמימה, אשר אין בה מום, אשר לא עלה עליה עול.';
  await say(verse, { prefer: 'he', phrases: true });
  ok(seen.filter(b => b.lang === 'he').length === 6 && seen.map(b => b.text).join(' ') === verse, 'a verse is sent as 6 phrases, in order, nothing repeated or lost: ' + seen.map(b => b.text).join(' | '));
  Date.now = now0; globalThis.fetch = f0;
  ok(V.tooLong(20, 'אשר אין בה מום, אשר לא עלה עליה עול.') && !V.tooLong(3, 'אשר אין בה מום, אשר לא עלה עליה עול.') && !V.tooLong(NaN, 'x'), 'a 20-second clip for a 3-second phrase counts as looped; a normal one does not');
}
localStorage.setItem('papt-voice-v1', JSON.stringify({ cloud: false }));
ok(V.cloudOn() === true && V.setCloud === undefined, 'the natural voice is always on, with no switch to turn it off');
