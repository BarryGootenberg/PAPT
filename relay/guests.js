// Guest passes: short single-claim invite links (/i/<code>) that open Tutr for a set time, then lock for good.
//
// D1: table guest_passes in papt-mastery (binding MDB), made on first use (also in migrations/0002_guest_passes.sql).
// Every detail of an invite (time, label, grade, language, call cap) lives here, never in the link.
//
// Flow
//   1. The parent makes an invite on the Parent screen: status 'pending', usable to claim for INVITE_VALID_SECONDS.
//   2. The guest opens /i/<code>. The app (not the link itself, so chat-app link previews can't use it up) POSTs
//      /guest/claim. One UPDATE flips pending → active, starts the clock and stores the SHA-256 of a new random
//      token, so only one device can ever win the claim.
//   3. Every guest call sends the token (x-guest). The relay checks it against the hash, the clock, the status and
//      the call cap; billable calls add one to api_calls_used in the same UPDATE. Past any limit: status 'expired'
//      and HTTP 403 { error: 'guest_expired' }.
//   4. Rows are deleted 7 days after a pass ends (weekly cron, and whenever the parent opens the list).
//
// Times are Unix seconds.

export const INVITE_VALID_SECONDS = 7 * 86400;
export const CLEANUP_AFTER_SECONDS = 7 * 86400;
// Short demos (5 minutes to 2 hours) plus the longer passes.
export const DURATIONS = {
  '5m': 300, '10m': 600, '15m': 900, '30m': 1800, '45m': 2700, '60m': 3600, '75m': 4500, '90m': 5400, '105m': 6300, '2h': 7200,
  '24h': 86400, '48h': 2 * 86400, '7d': 7 * 86400,
};
export const DEFAULT_MAX_CALLS = 150;
const CODE_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const CODE_RE = /^[0-9A-Za-z]{6}$/;
const LANGS = ['en', 'es', 'he'];

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS guest_passes (
  code TEXT PRIMARY KEY,
  label TEXT,
  duration_seconds INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  invite_valid_until INTEGER NOT NULL,
  activated_at INTEGER,
  expires_at INTEGER,
  session_token_hash TEXT,
  api_calls_used INTEGER NOT NULL DEFAULT 0,
  max_api_calls INTEGER NOT NULL DEFAULT 150,
  grade INTEGER,
  lang TEXT
)`,
  `CREATE INDEX IF NOT EXISTS gp_status ON guest_passes(status)`,
];

export class GuestError extends Error {
  constructor(status, code, message, extra) { super(message); this.status = status; this.code = code; this.extra = extra || {}; }
}

const nowSec = () => Math.floor(Date.now() / 1000);
const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function sha256Hex(text) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(text))));
  return Array.from(d, b => b.toString(16).padStart(2, '0')).join('');
}

// 6 characters, base62, no modulo bias (bytes 248–255 are thrown away and redrawn).
export function newCode() {
  let out = '';
  while (out.length < 6) {
    const buf = crypto.getRandomValues(new Uint8Array(12));
    for (const b of buf) { if (b < 248 && out.length < 6) out += CODE_ALPHABET[b % 62]; }
  }
  return out;
}
// The token the guest's device keeps: names its pass, plus 32 random bytes. Only its hash is stored.
const newToken = code => 'g1.' + code + '.' + b64u(crypto.getRandomValues(new Uint8Array(32)));
export const codeOfToken = t => { const m = /^g1\.([0-9A-Za-z]{6})\.[A-Za-z0-9_-]{40,}$/.exec(String(t || '')); return m ? m[1] : null; };

let ready = null;
export async function ensureSchema(db) {
  if (ready === db) return;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  ready = db;
}
export function resetSchemaCache() { ready = null; }

const cleanLabel = v => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);

// What a pass is right now (a pass past its time is 'expired' even before a call has marked it).
export function effectiveStatus(row, now) {
  if (!row) return 'missing';
  if (row.status === 'pending' && row.invite_valid_until <= now) return 'expired';
  if (row.status === 'active' && (row.expires_at <= now || row.api_calls_used >= row.max_api_calls)) return 'expired';
  return row.status;
}

// ---------------------------------------------------------------- parent: make, list, revoke
export async function create(db, input, now = nowSec()) {
  await ensureSchema(db);
  const b = input || {};
  const duration = DURATIONS[b.duration] || (Number.isInteger(b.duration_seconds) && b.duration_seconds >= 300 && b.duration_seconds <= 30 * 86400 ? b.duration_seconds : null);
  if (!duration) throw new GuestError(400, 'bad_duration', 'Pick how long the pass lasts: 5 minutes to 2 hours, 24h, 48h or 7d.');
  let cap = b.max_api_calls == null || b.max_api_calls === '' ? DEFAULT_MAX_CALLS : parseInt(b.max_api_calls, 10);
  if (!Number.isInteger(cap) || cap < 1 || cap > 5000) throw new GuestError(400, 'bad_cap', 'The call cap has to be a number from 1 to 5000.');
  let grade = b.grade == null || b.grade === '' ? null : parseInt(b.grade, 10);
  if (grade != null && (!Number.isInteger(grade) || grade < 0 || grade > 12)) throw new GuestError(400, 'bad_grade', 'Pick a grade from K to 12.');
  const lang = LANGS.includes(b.lang) ? b.lang : 'en';
  const label = cleanLabel(b.label) || null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = newCode();
    try {
      await db.prepare('INSERT INTO guest_passes (code, label, duration_seconds, status, created_at, invite_valid_until, max_api_calls, grade, lang) VALUES (?, ?, ?, \'pending\', ?, ?, ?, ?, ?)')
        .bind(code, label, duration, now, now + INVITE_VALID_SECONDS, cap, grade, lang).run();
      return publicRow({ code, label, duration_seconds: duration, status: 'pending', created_at: now, invite_valid_until: now + INVITE_VALID_SECONDS, activated_at: null, expires_at: null, api_calls_used: 0, max_api_calls: cap, grade, lang }, now);
    } catch (e) {
      if (!/UNIQUE|PRIMARY KEY|constraint/i.test(String(e && e.message || e))) throw e;   // a code clash: draw again
    }
  }
  throw new GuestError(503, 'busy', 'Could not make a code. Try again.');
}

export function publicRow(r, now = nowSec()) {
  return {
    code: r.code, label: r.label || '', duration_seconds: r.duration_seconds, status: effectiveStatus(r, now), stored_status: r.status,
    created_at: r.created_at, invite_valid_until: r.invite_valid_until, activated_at: r.activated_at || null, expires_at: r.expires_at || null,
    api_calls_used: r.api_calls_used || 0, max_api_calls: r.max_api_calls, grade: r.grade == null ? null : r.grade, lang: r.lang || 'en',
    seconds_left: r.status === 'active' && r.expires_at ? Math.max(0, r.expires_at - now) : null,
  };
}

export async function list(db, now = nowSec()) {
  await ensureSchema(db);
  await cleanup(db, now).catch(() => {});
  const { results } = await db.prepare('SELECT * FROM guest_passes ORDER BY created_at DESC LIMIT 200').all();
  return (results || []).map(r => publicRow(r, now));
}

export async function revoke(db, code, now = nowSec()) {
  await ensureSchema(db);
  if (!CODE_RE.test(String(code || ''))) throw new GuestError(400, 'bad_code', 'Which pass?');
  const r = await db.prepare('UPDATE guest_passes SET status = \'revoked\', expires_at = CASE WHEN expires_at IS NULL OR expires_at > ? THEN ? ELSE expires_at END WHERE code = ? AND status IN (\'pending\', \'active\')')
    .bind(now, now, code).run();
  if (!r.meta || !r.meta.changes) {
    const row = await db.prepare('SELECT * FROM guest_passes WHERE code = ?').bind(code).first();
    if (!row) throw new GuestError(404, 'not_found', 'That pass was not found.');
  }
  return { ok: true };
}

// Deletes passes that ended more than 7 days ago (and invites nobody claimed within 7 days of their link expiring).
export async function cleanup(db, now = nowSec()) {
  await ensureSchema(db);
  const cut = now - CLEANUP_AFTER_SECONDS;
  const r = await db.prepare('DELETE FROM guest_passes WHERE (status = \'pending\' AND invite_valid_until < ?) OR (status <> \'pending\' AND COALESCE(expires_at, created_at) < ?)')
    .bind(cut, cut).run();
  return (r.meta && r.meta.changes) || 0;
}

export async function parentRoute(db, method, body) {
  if (method === 'GET') return { passes: await list(db) };
  const b = body || {};
  if (b.action === 'create') return { pass: await create(db, b) };
  if (b.action === 'revoke') return revoke(db, b.code);
  throw new GuestError(400, 'bad_action', 'Unknown action.');
}

// ---------------------------------------------------------------- guest: claim once
export async function claim(db, code, now = nowSec()) {
  await ensureSchema(db);
  code = String(code || '');
  if (!CODE_RE.test(code)) throw new GuestError(404, 'invite_not_found', 'This invite link is not valid.');
  const token = newToken(code);
  const hash = await sha256Hex(token);
  // One statement: only a pending, unexpired, never-claimed invite flips. Two devices racing → one wins.
  const r = await db.prepare('UPDATE guest_passes SET status = \'active\', activated_at = ?, expires_at = ? + duration_seconds, session_token_hash = ? WHERE code = ? AND status = \'pending\' AND session_token_hash IS NULL AND invite_valid_until > ?')
    .bind(now, now, hash, code, now).run();
  const row = await db.prepare('SELECT * FROM guest_passes WHERE code = ?').bind(code).first();
  if (r.meta && r.meta.changes === 1 && row) {
    return { token, code, label: row.label || '', expires_at: row.expires_at, duration_seconds: row.duration_seconds, grade: row.grade, lang: row.lang || 'en', max_api_calls: row.max_api_calls, now };
  }
  if (!row) throw new GuestError(404, 'invite_not_found', 'This invite link is not valid.');
  if (row.status === 'revoked') throw new GuestError(410, 'invite_revoked', 'This invite link was turned off.');
  if (row.activated_at || row.session_token_hash) throw new GuestError(410, 'invite_claimed', 'This invite link has already been claimed.');
  if (row.status === 'pending') await db.prepare('UPDATE guest_passes SET status = \'expired\' WHERE code = ? AND status = \'pending\'').bind(code).run();
  throw new GuestError(410, 'invite_expired', 'This invite link has expired.');
}

// ---------------------------------------------------------------- guest: pick a grade, sign out
// The guest picks their own grade on first open (the parent no longer sets it) and can change it while the pass runs.
export async function setGrade(db, row, grade) {
  const g = typeof grade === 'number' ? grade : parseInt(grade, 10);
  if (!Number.isInteger(g) || g < 0 || g > 12 || String(grade).trim() === '') throw new GuestError(400, 'bad_grade', 'Pick a grade from K to 12.');
  await db.prepare('UPDATE guest_passes SET grade = ? WHERE code = ? AND status = \'active\'').bind(g, row.code).run();
  return { ok: true, grade: g };
}
// Signing out ends the pass for good: the token stops working and the link was already used, so it can't sign back in.
export async function end(db, row, now = nowSec()) {
  await db.prepare('UPDATE guest_passes SET status = \'expired\', expires_at = CASE WHEN expires_at > ? THEN ? ELSE expires_at END WHERE code = ? AND status = \'active\'')
    .bind(now, now, row.code).run();
  return { ok: true, ended: true };
}

// ---------------------------------------------------------------- guest: every call
// billable: adds one to api_calls_used in the same statement that checks the limits.
// Returns the pass row, or throws 403 guest_expired (and marks the pass expired).
export async function authorize(db, token, { billable = false, now = nowSec() } = {}) {
  await ensureSchema(db);
  const code = codeOfToken(token);
  if (!code) throw new GuestError(403, 'guest_expired', 'Your Tutr guest pass has ended.', { reason: 'invalid' });
  const hash = await sha256Hex(token);
  if (billable) {
    const r = await db.prepare('UPDATE guest_passes SET api_calls_used = api_calls_used + 1 WHERE code = ? AND session_token_hash = ? AND status = \'active\' AND expires_at > ? AND api_calls_used < max_api_calls')
      .bind(code, hash, now).run();
    const row = await db.prepare('SELECT * FROM guest_passes WHERE code = ?').bind(code).first();
    if (r.meta && r.meta.changes === 1 && row) return row;
    return deny(db, row, hash, now);
  }
  const row = await db.prepare('SELECT * FROM guest_passes WHERE code = ?').bind(code).first();
  if (row && row.session_token_hash === hash && effectiveStatus(row, now) === 'active') return row;
  return deny(db, row, hash, now);
}
async function deny(db, row, hash, now) {
  let reason = 'invalid';
  if (row && row.session_token_hash === hash) {
    reason = row.status === 'revoked' ? 'revoked' : row.expires_at <= now ? 'time' : row.api_calls_used >= row.max_api_calls ? 'calls' : row.status;
    if (row.status === 'active') await db.prepare('UPDATE guest_passes SET status = \'expired\' WHERE code = ? AND status = \'active\'').bind(row.code).run();
  }
  throw new GuestError(403, 'guest_expired', 'Your Tutr guest pass has ended.', { reason });
}

// TTS clips already saved in R2 cost nothing, so only a clip Google had to make is charged (after it is made).
export async function charge(db, code) {
  await db.prepare('UPDATE guest_passes SET api_calls_used = api_calls_used + 1 WHERE code = ?').bind(code).run();
}

export function status(row, now = nowSec()) {
  return { label: row.label || '', expires_at: row.expires_at, now, seconds_left: Math.max(0, (row.expires_at || 0) - now), api_calls_used: row.api_calls_used, max_api_calls: row.max_api_calls, lang: row.lang || 'en', grade: row.grade == null ? null : row.grade };
}

// ---------------------------------------------------------------- what a guest may call
// Billable = a call that costs money (Claude). Anything not listed is refused for guests: parent screens, saving
// progress, Skill Rematch, PIN changes. Guests never reach the family's data repo or mastery tables.
const GUEST_ROUTES = [
  ['GET', /^\/ping$/, false], ['GET', /^\/me$/, false], ['GET', /^\/guest\/status$/, false],
  ['POST', /^\/guest\/grade$/, false], ['POST', /^\/guest\/end$/, false],
  ['POST', /^\/chat$/, true], ['POST', /^\/wrapup$/, true], ['POST', /^\/quiz$/, true],
  ['POST', /^\/tts$/, 'tts'],
  ['GET', /^\/state$/, false], ['POST', /^\/xp$/, false], ['POST', /^\/arena$/, false],
  ['GET', /^\/k12\//, false], ['GET', /^\/wiki\/(summary|more)$/, false], ['GET', /^\/dict$/, false], ['GET', /^\/library\//, false],
  ['GET', /^\/atlas\/(image|hidden)$/, false], ['POST', /^\/atlas\/(check|report)$/, false],
  ['GET', /^\/sounds$/, false],
];
export function guestRoute(method, path) {
  for (const [m, re, bill] of GUEST_ROUTES) if (m === method && re.test(path)) return { billable: bill };
  return null;
}

// The relay env a guest runs in: their own namespace (guest_<code>), no data repo, no mastery tables, no family
// details, no household message counter.
export function guestEnv(env, row) {
  const id = 'guest_' + row.code;
  const grade = Number.isInteger(row.grade) ? row.grade : 7;
  return Object.assign({}, env, {
    GITHUB_TOKEN: '', DATA_REPO: '', MDB: undefined, STUDENT_AREA: '', STUDENT_NAME: '',
    SESSION: { r: 'g', p: id }, STUDENT_ID: id, STUDENT_GRADE: String(grade), DATA_PREFIX: 'guests/' + row.code + '/',
    PROFILE: { id, name: 'Guest', avatar: '🌟', grade, levels: {}, archived: false, created: '' }, PROFILE_COUNT: 1,
    GUEST: { code: row.code, lang: row.lang || 'en', expires_at: row.expires_at },
  });
}
