// The natural voice: Hebrew-safe chunking by bytes, the monthly cap that keeps Google free, the R2 cache and the /tts route.
import worker from '../relay/worker.js';
import * as T from '../relay/tts.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

// ---- chunking measures UTF-8 bytes, not letters, and never cuts a word
const heb = 'כל הכבוד, פתרת את זה נכון. '.repeat(300);
const parts = T.chunkByBytes(heb);
ok(heb.length < 9000 && parts.length > 1 && parts.every(p => T.bytes(p) <= T.GOOGLE_MAX_BYTES), 'long Hebrew is split into parts under 4,800 bytes (' + parts.length + ' parts)');
ok(parts.every(p => /[.!?]$/.test(p)), 'Hebrew parts end at sentence ends');
const words = new Set(heb.split(/\s+/).filter(Boolean));
ok(parts.every(p => p.split(' ').every(w => words.has(w))), 'no Hebrew word is cut in half');
ok(T.chunkByBytes('Short line.').length === 1 && T.chunkByBytes('').length === 0, 'short text stays one part');
const run = 'מילה,'.repeat(2000);
ok(T.chunkByBytes(run).every(p => T.bytes(p) <= T.GOOGLE_MAX_BYTES), 'a sentence with no end mark is still cut under the limit');

// ---- voice names
ok(T.voiceFor({}, 'he') === 'he-IL-Chirp3-HD-Achird' && T.voiceFor({ TTS_VOICE: 'Kore' }, 'es') === 'es-US-Chirp3-HD-Kore', 'short voice names get the language added');
ok(T.voiceFor({ TTS_VOICE: 'Kore', TTS_VOICE_EN: 'en-US-Chirp3-HD-Puck' }, 'en') === 'en-US-Chirp3-HD-Puck', 'one language can have its own voice');
ok(T.voiceFor({}, 'he', 'm') === 'he-IL-Chirp3-HD-Puck' && T.voiceFor({}, 'he', 'f') === 'he-IL-Chirp3-HD-Leda', 'Hebrew has a young guy (Puck) and a young woman (Leda) voice');
ok(T.voiceFor({ TTS_VOICE_HE_F: 'Zephyr' }, 'he', 'f') === 'he-IL-Chirp3-HD-Zephyr' && T.voiceFor({}, 'en', 'f') === 'en-US-Chirp3-HD-Achird', 'each Hebrew voice can be changed in the relay settings; other languages ignore the pick');

// ---- a fake Cloudflare and Google
const kv = new Map(), r2 = new Map();
let googleCalls = 0, googleChars = 0, googleFail = 0;
const files = {};
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.startsWith('https://texttospeech.googleapis.com/')) {
    googleCalls++;
    if (googleFail) return new Response(JSON.stringify({ error: { message: 'Voice not found' } }), { status: googleFail });
    const b = JSON.parse(init.body);
    if (init.headers['x-goog-api-key'] !== 'gkey') return new Response('{}', { status: 403 });
    if (T.bytes(b.input.text) > 5000) return new Response('{}', { status: 400 });
    googleChars += b.input.text.length;
    return new Response(JSON.stringify({ audioContent: Buffer.from('MP3:' + b.voice.name + ':' + b.input.text.length).toString('base64') }), { status: 200 });
  }
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) {
    const path = decodeURIComponent(m[1]);
    if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: Buffer.from(files[path]).toString('base64'), sha: 's' }), { status: 200 });
    files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8');
    return new Response('{}', { status: 200 });
  }
  throw new Error('unexpected ' + url);
};
const env = {
  ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data',
  GOOGLE_TTS_KEY: 'gkey', TTS_MONTHLY_CHARS: '120',
  KV: { get: async k => (kv.has(k) ? kv.get(k) : null), put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } },
  TTS: { get: async k => (r2.has(k) ? { arrayBuffer: async () => r2.get(k).buffer } : null), put: async (k, v) => { r2.set(k, new Uint8Array(v)); } },
};
const tts = (body, code = 'fam') => worker.fetch(new Request('https://relay/tts', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': code, 'content-type': 'application/json' }, body: JSON.stringify(body) }), env);
const ping = await (await worker.fetch(new Request('https://relay/ping', { headers: { Origin: 'https://x.io', 'x-family-code': 'fam' } }), env)).json();
ok(ping.tts === true, '/ping tells the app the natural voice is on');

// ---- first time: Google makes it, the count goes up, the clip is saved
let r = await tts({ lang: 'he', text: 'כל הכבוד! בוא נפתור את זה ביחד.' });
ok(r.status === 200 && r.headers.get('content-type') === 'audio/mpeg' && r.headers.get('access-control-allow-origin') === 'https://x.io', 'a Hebrew line comes back as MP3 audio the app may read');
ok((await r.text()).startsWith('MP3:he-IL-Chirp3-HD-Achird') && googleCalls === 1 && r2.size === 1, 'Google made it with the Hebrew Chirp 3: HD voice and it was saved');
const used1 = Number(kv.get(T.monthKey()));
ok(used1 === googleChars, 'the month count matches what Google was sent (' + used1 + ' characters)');

// ---- same line again: from R2, Google not called, count unchanged
r = await tts({ lang: 'he', text: 'כל הכבוד! בוא נפתור את זה ביחד.' });
ok(r.status === 200 && r.headers.get('x-tts-cached') === '1' && googleCalls === 1 && Number(kv.get(T.monthKey())) === used1, 'a repeated line replays from R2 for free');

// ---- the monthly cap: past the limit the relay stops calling Google and tells the parent once
r = await tts({ lang: 'en', text: 'x squared plus three equals twelve, so what is x?' });
ok(r.status === 200, 'English still fits under the limit');
const callsBefore = googleCalls;
r = await tts({ lang: 'es', text: '¿Dónde está la biblioteca? Usa estar para hablar de lugares.' });
ok(r.status === 503 && (await r.json()).fallback === 'limit' && googleCalls === callsBefore, 'past the monthly limit Google is not called and the app is told to use the device voice');
ok(Number(kv.get(T.monthKey())) <= 120, 'the month count never passes the limit');
await tts({ lang: 'es', text: 'Otra frase en español para probar el límite.' });
const notes = JSON.parse(files['inbox.json'] || '{"items":[]}').items.filter(i => /Natural voice paused/.test(i.title));
ok(notes.length === 1, 'the parent gets one inbox note when the month runs out, not one per line');
r = await tts({ lang: 'he', text: 'כל הכבוד! בוא נפתור את זה ביחד.' });
ok(r.status === 200, 'saved clips still play after the month is used up');

// ---- next month starts fresh
const next = new Date(); next.setUTCMonth(next.getUTCMonth() + 1);
ok((await T.reserve(env, 50, next)).ok, 'a new month starts a new count');

// ---- problems fall back instead of breaking
ok((await tts({ lang: 'fr', text: 'Bonjour' })).status === 400, 'an unknown language is refused');
ok((await tts({ lang: 'en', text: 'a'.repeat(4500) })).status === 400, 'an oversized request is refused');
ok((await tts({ lang: 'en', text: 'hi' }, 'nope')).status === 401, 'the family code is still required');
kv.clear(); googleFail = 400;
r = await tts({ lang: 'en', text: 'A brand new line.' });
ok(r.status === 503 && (await r.json()).fallback === 'error', 'a Google error makes the app use the device voice');
const prob = JSON.parse(files['inbox.json']).items.filter(i => /natural voice is not working/.test(i.title));
ok(prob.length === 1 && /Voice not found/.test(prob[0].body || prob[0].text || JSON.stringify(prob[0])), 'a wrong key or voice name is reported to the parent');
googleFail = 0;
const off = Object.assign({}, env, { GOOGLE_TTS_KEY: '' });
r = await worker.fetch(new Request('https://relay/tts', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: JSON.stringify({ lang: 'en', text: 'hi' }) }), off);
ok(r.status === 503 && (await r.json()).fallback === 'off', 'with no Google key the app quietly uses the device voice');

// ---- redo: the app heard a looped clip, so the relay makes it again instead of replaying the saved one
{
  const t = 'אשר אין בה מום, אשר לא עלה עליה עול.';
  await tts({ lang: 'he', text: t, voice: 'm' });
  const before = googleCalls;
  await tts({ lang: 'he', text: t, voice: 'm' });
  const again = googleCalls;
  const r2 = await tts({ lang: 'he', text: t, voice: 'm', redo: true });
  ok(again === before && googleCalls === before + 1 && r2.headers.get('x-tts-cached') === '0', 'a normal replay uses the saved clip; redo asks Google again and saves the new one');
}

// ---- the two Hebrew voices
kv.clear();
{
  const before = googleCalls;
  const m = await (await tts({ lang: 'he', text: 'יאללה, קטן עליך.', voice: 'm' })).text();
  const f = await (await tts({ lang: 'he', text: 'יאללה, קטן עליך.', voice: 'f' })).text();
  ok(m.startsWith('MP3:he-IL-Chirp3-HD-Puck') && f.startsWith('MP3:he-IL-Chirp3-HD-Leda') && googleCalls === before + 2, 'the app\'s voice pick reaches Google, and each voice\'s clip is saved apart');
  const x = await (await tts({ lang: 'he', text: 'יאללה, קטן עליך.', voice: 'robot' })).text();
  ok(x.startsWith('MP3:he-IL-Chirp3-HD-Achird'), 'an unknown pick falls back to the usual voice');
}

