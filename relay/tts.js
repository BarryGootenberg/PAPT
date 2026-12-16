// PAPT natural voice: turns text into speech with Google Cloud Text-to-Speech (Chirp 3: HD voices),
// keeps every clip in R2 so a repeated line never costs anything, and stops itself before Google's free monthly
// allowance runs out. When it stops (or anything fails), the app reads with the device's own voice instead.
//
// Settings (Cloudflare > Worker > Settings > Variables and Secrets):
//   GOOGLE_TTS_KEY      Secret. Google Cloud API key, restricted to "Cloud Text-to-Speech API" only.
//   TTS_VOICE           Text, optional. Chirp 3: HD voice name used for all three languages. Default Achird.
//   TTS_VOICE_EN / _ES / _HE   Text, optional. A different voice for one language.
//   TTS_VOICE_HE_M / _HE_F     Text, optional. The two Hebrew voices the student picks from (a young guy, a young woman).
//                              Defaults Puck (upbeat, male) and Leda (youthful, female).
//   TTS_MONTHLY_CHARS   Text, optional. Characters sent to Google per month before switching to device voices.
//                       Default 900000, under Google's 1,000,000 free characters for Chirp 3: HD.
// R2 binding: TTS (bucket papt-tts). KV binding: KV (already used by the relay) holds the monthly count.

export const LOCALES = { en: 'en-US', es: 'es-US', he: 'he-IL' };
export const DEFAULT_VOICE = 'Achird';
export const HE_VOICES = { m: 'Puck', f: 'Leda' };
export const DEFAULT_MONTHLY = 900000;
export const MAX_CHARS = 4000;           // one request; the app sends ~220-character pieces, longer text is chunked by bytes below
export const GOOGLE_MAX_BYTES = 4800;    // Google's hard limit is 5,000 bytes of text per request
const CACHE_VERSION = 'v1';              // bump to throw away every saved clip (e.g. after a voice change rule)

const enc = new TextEncoder();
export const bytes = t => enc.encode(t).length;

// Splits text into parts Google accepts: each under maxBytes of UTF-8 (Hebrew letters are 2 bytes each),
// cut at sentence ends first, then commas, then spaces, never in the middle of a word.
export function chunkByBytes(text, maxBytes = GOOGLE_MAX_BYTES) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return [];
  if (bytes(t) <= maxBytes) return [t];
  const out = [];
  const pieces = t.split(/(?<=[.!?:;׃])\s+/);
  let cur = '';
  const pushWords = s => {                 // a single sentence that is still too long: cut at commas, then spaces
    for (const part of s.split(/(?<=,)\s+|\s+/)) {
      if (bytes(part) > maxBytes) { flush(); out.push(...hardCut(part, maxBytes)); continue; }
      add(part);
    }
  };
  const flush = () => { if (cur) { out.push(cur); cur = ''; } };
  const add = p => { const next = cur ? cur + ' ' + p : p; if (bytes(next) <= maxBytes) cur = next; else { flush(); cur = p; } };
  for (const p of pieces) { if (bytes(p) > maxBytes) { flush(); pushWords(p); } else add(p); }
  flush();
  return out;
}
// Last resort for one enormous "word" (a pasted link): cut by characters, never splitting a letter.
function hardCut(word, maxBytes) {
  const out = []; let cur = '';
  for (const ch of word) { if (bytes(cur + ch) > maxBytes) { out.push(cur); cur = ch; } else cur += ch; }
  if (cur) out.push(cur);
  return out;
}

export function voiceFor(env, lang, who) {
  const pick = lang === 'he' && HE_VOICES[who] ? (env['TTS_VOICE_HE_' + who.toUpperCase()] || HE_VOICES[who]) : '';
  const own = pick || env['TTS_VOICE_' + lang.toUpperCase()];
  const name = String(own || env.TTS_VOICE || DEFAULT_VOICE).trim();
  // A full name ("en-US-Chirp3-HD-Kore") is used as is; a short one ("Kore") gets the language and model added.
  return /Chirp3-HD/i.test(name) ? name : LOCALES[lang] + '-Chirp3-HD-' + name;
}

export async function cacheKey(voice, text) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(voice + '|' + text));
  const hex = [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
  return 'tts/' + CACHE_VERSION + '/' + voice + '/' + hex + '.mp3';
}

export const monthKey = (now = new Date()) => 'tts:' + now.toISOString().slice(0, 7);
export const monthlyLimit = env => { const n = parseInt(env.TTS_MONTHLY_CHARS || '', 10); return n > 0 ? n : DEFAULT_MONTHLY; };

export async function usedThisMonth(env, now) {
  if (!env.KV) return 0;
  return parseInt((await env.KV.get(monthKey(now))) || '0', 10) || 0;
}

// Adds the characters before calling Google, so two requests at once can't both slip past the limit unseen.
// Google counts every character, spaces included, so text.length is what's charged.
export async function reserve(env, chars, now) {
  if (!env.KV) return { ok: false, reason: 'no-kv' };
  const used = await usedThisMonth(env, now);
  const limit = monthlyLimit(env);
  if (used + chars > limit) return { ok: false, reason: 'limit', used, limit };
  await env.KV.put(monthKey(now), String(used + chars), { expirationTtl: 40 * 86400 });
  return { ok: true, used: used + chars, limit };
}

async function google(env, voice, lang, text) {
  const res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GOOGLE_TTS_KEY },
    body: JSON.stringify({ input: { text }, voice: { languageCode: LOCALES[lang], name: voice }, audioConfig: { audioEncoding: 'MP3' } }),
  });
  if (!res.ok) {
    let detail = '';
    try { detail = ((await res.json()).error || {}).message || ''; } catch (e) { /* no body */ }
    const err = new Error('Google voice error ' + res.status + (detail ? ': ' + detail : ''));
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const bin = atob(data.audioContent || '');
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Returns { audio: Uint8Array, cached } or { fallback: reason }. Never throws for the usual problems,
// so the app simply switches to the device voice.
export async function synthesize(env, lang, text, opts = {}) {
  text = String(text || '').replace(/\s+/g, ' ').trim();
  if (!LOCALES[lang]) return { fallback: 'language' };
  if (!text) return { fallback: 'empty' };
  if (text.length > MAX_CHARS) return { fallback: 'too-long' };
  if (!env.GOOGLE_TTS_KEY || !env.TTS) return { fallback: 'off' };
  const voice = voiceFor(env, lang, opts.who);
  const key = await cacheKey(voice, text);
  const hit = opts.redo ? null : await env.TTS.get(key);              // redo: the app heard a looped clip; make it again
  if (hit) return { audio: new Uint8Array(await hit.arrayBuffer()), cached: true, voice };
  const r = await reserve(env, text.length, opts.now);
  if (!r.ok) return { fallback: r.reason, used: r.used, limit: r.limit };
  const parts = [];
  for (const piece of chunkByBytes(text)) parts.push(await google(env, voice, lang, piece));   // MP3 parts play back to back when joined
  const audio = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { audio.set(p, at); at += p.length; }
  await env.TTS.put(key, audio, { httpMetadata: { contentType: 'audio/mpeg' } });
  return { audio, cached: false, voice, used: r.used, limit: r.limit };
}
