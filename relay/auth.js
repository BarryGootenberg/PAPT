// Sign-in: each student has their own 4-digit PIN (made by the kid on first sign-in, with a hint); a parent signs in
// with the master password (PARENT_SECRET). A sign-in returns a signed session token the app keeps on that device until
// Sign out. Every relay call (except ping, the profile list and sign-in itself) needs a valid session, and a student's
// session can only ever act as that student. The parent can see each PIN and hint, and reset one (which signs that
// student out everywhere).
//
// KV: pin:<profileId> = { pin, hint, v, set }   pinfail:<profileId> = wrong tries (5 → wait 5 minutes)
//     The PIN is kept readable on purpose: the parent can look it up for a kid who forgot.

const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return atob(s); };

export class AuthError extends Error { constructor(status, message, extra) { super(message); this.status = status; this.extra = extra || {}; } }

export function required(env) { return String((env && env.SIGNIN) || '').toLowerCase() === 'on'; }

async function key(env) {
  const secret = 'papt-session|' + (env.SESSION_KEY || '') + '|' + (env.PARENT_SECRET || '') + '|' + (env.FAMILY_CODE || '');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function makeToken(env, payload) {
  const body = b64u(enc.encode(JSON.stringify(Object.assign({ t: Date.now() }, payload))));
  const sig = b64u(await crypto.subtle.sign('HMAC', await key(env), enc.encode(body)));
  return body + '.' + sig;
}
// Returns { r: 's'|'p', p: profileId?, v } or null.
export async function readToken(env, token) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  let raw;
  try { raw = Uint8Array.from(unb64u(sig), c => c.charCodeAt(0)); } catch (e) { return null; }
  const ok = await crypto.subtle.verify('HMAC', await key(env), raw, enc.encode(body));
  if (!ok) return null;
  let p; try { p = JSON.parse(unb64u(body)); } catch (e) { return null; }
  if (!p || (p.r !== 's' && p.r !== 'p')) return null;
  if (p.r === 's') {
    const rec = await getPin(env, p.p);
    if (!rec || rec.v !== p.v) return null;       // PIN was reset or changed: signed out
  }
  return p;
}

const pinKey = id => 'pin:' + String(id || '');
async function getPin(env, id) {
  if (!env.KV || !id) return null;
  try { const t = await env.KV.get(pinKey(id)); return t ? JSON.parse(t) : null; } catch (e) { return null; }
}
async function putPin(env, id, rec) { await env.KV.put(pinKey(id), JSON.stringify(rec)); }
export const validPin = pin => /^\d{4}$/.test(String(pin || ''));
export function cleanHint(h, pin) {
  const s = String(h || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!s) throw new AuthError(400, 'Write a hint that helps you remember (but not the PIN itself).');
  if (pin && s.replace(/\D/g, '').includes(String(pin))) throw new AuthError(400, 'The hint can\'t contain the PIN. Make it a clue only you get.');
  return s;
}
const sameText = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function tooMany(env, id) {
  const n = parseInt((await env.KV.get('pinfail:' + id)) || '0', 10);
  if (n >= 5) throw new AuthError(429, 'Too many wrong tries. Wait 5 minutes, or ask a parent.');
  return n;
}
async function noteWrong(env, id, n) { await env.KV.put('pinfail:' + id, String(n + 1), { expirationTtl: 300 }); }

// Open sign-in (Oran, Dec 16 2026, until further notice): EVERY child signs in with ANY 4-digit PIN, and "make a PIN"
// just signs them in. To go back to real PINs, set ANY_PIN_FOR_ALL to false (or the relay setting ANY_PIN=off); then
// only the ids in OPEN_PIN stay open. Their saved PINs and hints are kept, so real PINs work again right away.
export const ANY_PIN_FOR_ALL = true;
export const OPEN_PIN = new Set(['k6324c122a9']);
export const anyPinOn = env => ANY_PIN_FOR_ALL && String((env && env.ANY_PIN) || '').toLowerCase() !== 'off';
export const isOpen = (env, id) => anyPinOn(env) || OPEN_PIN.has(String(id || ''));
async function openRecord(env, id) {
  let rec = await getPin(env, id);
  if (!rec) { rec = { pin: 'open', hint: 'Any PIN works for now', v: crypto.randomUUID().slice(0, 8), set: new Date().toISOString() }; await putPin(env, id, rec); }
  return rec;
}

// PIN lock (Oran, Dec 16 2026): every PIN is locked by default, so a child can't change it by accident. A parent taps
// Unlock in the Parent Center; the child's next sign-in shows "make a new PIN", and the moment the new PIN is saved it
// locks itself again (the parent can also Lock by hand). KV pinopen:<id> present = unlocked.
const openKey = id => 'pinopen:' + String(id || '');
export const isUnlocked = async (env, id) => Boolean(await env.KV.get(openKey(id)));

// Which profiles have a PIN yet (for the sign-in picker; never the PIN or hint).
export async function pinStatus(env, ids) {
  const out = {};
  // An unlocked PIN counts as "no PIN yet", so the sign-in screen asks him to make a new one.
  for (const id of ids) out[id] = isOpen(env, id) || (Boolean(await getPin(env, id)) && !(await isUnlocked(env, id)));
  return out;
}

// ---------------------------------------------------------------- routes that work without a session
// ctx: { profileExists(id) → bool, parentOk(password) → bool, publicProfile(id) → {...} }
export async function route(env, path, method, body, ctx) {
  if (!env.KV) throw new AuthError(400, 'PARENT: sign-in needs the KV binding in the relay.');
  const b = body && typeof body === 'object' ? body : {};
  const id = String(b.id || '');
  const needKid = async () => { if (!id || !(await ctx.profileExists(id))) throw new AuthError(404, 'Pick your name first.'); };

  if ((path === '/signin/student' || path === '/signin/student/create') && method === 'POST' && isOpen(env, id)) {
    await needKid();
    if (!validPin(b.pin)) throw new AuthError(400, 'Type any 4 numbers.');
    const rec = await openRecord(env, id);
    await env.KV.delete('pinfail:' + id);
    return { token: await makeToken(env, { r: 's', p: id, v: rec.v }), role: 'student', profile: ctx.publicProfile(id) };
  }
  if (path === '/signin/student' && method === 'POST') {
    await needKid();
    const rec = await getPin(env, id);
    if (!rec || (await isUnlocked(env, id))) return { needsPin: true };
    const n = await tooMany(env, id);
    if (!sameText(String(b.pin || ''), rec.pin)) { await noteWrong(env, id, n); throw new AuthError(401, n >= 3 ? 'Not right. Tap "Forgot my PIN?" for your hint.' : 'That PIN is not right. Try again.'); }
    await env.KV.delete('pinfail:' + id);
    return { token: await makeToken(env, { r: 's', p: id, v: rec.v }), role: 'student', profile: ctx.publicProfile(id) };
  }
  if (path === '/signin/student/create' && method === 'POST') {
    await needKid();
    const unlocked = await isUnlocked(env, id);
    if ((await getPin(env, id)) && !unlocked) throw new AuthError(409, 'You already have a PIN. Sign in with it.');
    if (!validPin(b.pin)) throw new AuthError(400, 'Your PIN needs 4 numbers.');
    const rec = { pin: String(b.pin), hint: cleanHint(b.hint, b.pin), v: crypto.randomUUID().slice(0, 8), set: new Date().toISOString() };
    await putPin(env, id, rec);
    await env.KV.delete(openKey(id));        // new PIN saved: lock it again
    await env.KV.delete('pinfail:' + id);
    return { token: await makeToken(env, { r: 's', p: id, v: rec.v }), role: 'student', profile: ctx.publicProfile(id) };
  }
  if (path === '/signin/hint' && method === 'POST') {
    await needKid();
    const rec = await getPin(env, id);
    return { hint: rec ? rec.hint : null };
  }
  if (path === '/signin/parent' && method === 'POST') {
    if (!env.PARENT_SECRET) throw new AuthError(403, 'PARENT: add a PARENT_SECRET in the relay settings first.');
    const n = await tooMany(env, '_parent');
    if (!(await ctx.parentOk(String(b.password || '')))) { await noteWrong(env, '_parent', n); throw new AuthError(401, 'That is not the parent password.'); }
    await env.KV.delete('pinfail:_parent');
    return { token: await makeToken(env, { r: 'p' }), role: 'parent' };
  }
  return undefined;
}

// ---------------------------------------------------------------- a signed-in student changes their own PIN
export async function changeOwnPin(env, session, body) {
  if (!session || session.r !== 's') throw new AuthError(403, 'Only a signed-in student can change their PIN.');
  const b = body || {};
  const rec = await getPin(env, session.p);
  if (!rec) throw new AuthError(404, 'No PIN yet.');
  if (!(await isUnlocked(env, session.p))) throw new AuthError(423, 'Your PIN is locked. Ask a parent to unlock it in the Parent Center first.');
  if (!sameText(String(b.old || ''), rec.pin)) throw new AuthError(401, 'Your current PIN is not right.');
  if (!validPin(b.pin)) throw new AuthError(400, 'Your new PIN needs 4 numbers.');
  const next = { pin: String(b.pin), hint: cleanHint(b.hint || rec.hint, b.pin), v: crypto.randomUUID().slice(0, 8), set: new Date().toISOString() };
  await putPin(env, session.p, next);
  await env.KV.delete(openKey(session.p));   // changed: lock it again
  return { ok: true, token: await makeToken(env, { r: 's', p: session.p, v: next.v }) };
}

// ---------------------------------------------------------------- parent: see and reset PINs
export async function parentPins(env, method, body, profiles) {
  if (method === 'GET') {
    const out = [];
    for (const p of profiles) { const rec = await getPin(env, p.id); out.push({ id: p.id, name: p.name, avatar: p.avatar, hasPin: Boolean(rec), pin: rec ? rec.pin : null, hint: rec ? rec.hint : null, set: rec ? rec.set : null, locked: !(await isUnlocked(env, p.id)), anyPin: isOpen(env, p.id) }); }
    return { pins: out };
  }
  const b = body || {};
  const p = profiles.find(x => x.id === String(b.id || ''));
  if (!p) throw new AuthError(404, 'That child was not found.');
  if (b.action === 'unlock') { await env.KV.put(openKey(p.id), new Date().toISOString()); await env.KV.delete('pinfail:' + p.id); return { ok: true, locked: false }; }
  if (b.action === 'lock') { await env.KV.delete(openKey(p.id)); return { ok: true, locked: true }; }
  if (b.action === 'reset') { await env.KV.delete(pinKey(p.id)); await env.KV.delete('pinfail:' + p.id); return { ok: true }; }
  if (b.action === 'set') {
    if (!validPin(b.pin)) throw new AuthError(400, 'A PIN is 4 numbers.');
    await putPin(env, p.id, { pin: String(b.pin), hint: cleanHint(b.hint || 'Ask a parent', b.pin), v: crypto.randomUUID().slice(0, 8), set: new Date().toISOString() });
    await env.KV.delete('pinfail:' + p.id);
    return { ok: true };
  }
  throw new AuthError(400, 'Unknown action.');
}
