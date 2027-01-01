// Sign-ins and sessions for the Parent Center: when each child last signed in and was last active, how long each
// session lasted, and one report card per session (posted to the parent inbox when the session ends).
//
// A session is a stretch of use by one signed-in student. Every relay call a student makes, plus a light heartbeat
// from the app while the screen is in use, keeps it open. 15 minutes with nothing ends it (its length runs to the last
// thing they did, so idle time never counts), and so does Sign out. Parents never get sessions: a parent using the app
// is trying it out, and nothing they do lands in a child's record (see parentTry in worker.js).
//
// D1 (MDB, papt-mastery):
//   kid_sessions(id, profile_id, started_at, last_seen, ended_at, end_reason, chats, events, reported)
//   Times are milliseconds since 1970. events is a JSON list of what happened (tutor wrap-ups, fights, rematch
//   answers, Atlas quizzes, safety flags), at most MAX_EVENTS. Nothing here is ever deleted.

export const IDLE_MS = 15 * 60 * 1000;
export const TOUCH_EVERY_MS = 20 * 1000;    // a busy minute writes at most a few times
export const MAX_EVENTS = 60;
export const MIN_REPORT_MS = 60 * 1000;    // a session under a minute with nothing done gets no report card
const TZ = 'America/New_York';

const ready = new WeakSet();
export async function ensure(db) {
  if (ready.has(db)) return;
  await db.prepare('CREATE TABLE IF NOT EXISTS kid_sessions (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, started_at INTEGER NOT NULL, last_seen INTEGER NOT NULL, ended_at INTEGER, end_reason TEXT, chats INTEGER NOT NULL DEFAULT 0, events TEXT NOT NULL DEFAULT \'[]\', reported INTEGER NOT NULL DEFAULT 0)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS kid_sessions_profile ON kid_sessions (profile_id, started_at)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS kid_sessions_open ON kid_sessions (ended_at, last_seen)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS kid_signins (profile_id TEXT NOT NULL, at INTEGER NOT NULL)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS kid_signins_profile ON kid_signins (profile_id, at)').run();
  ready.add(db);
}

const newId = now => 's-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 8);
const openRow = (db, pid) => db.prepare('SELECT * FROM kid_sessions WHERE profile_id = ? AND ended_at IS NULL ORDER BY last_seen DESC LIMIT 1').bind(pid).first();

// Keeps this child's session open (or starts a new one). Returns the open session's id.
export async function touch(db, pid, now = Date.now(), force = false) {
  if (!db || !pid) return null;
  await ensure(db);
  const cur = await openRow(db, pid);
  if (cur && now - cur.last_seen <= IDLE_MS) {
    if (force || now - cur.last_seen >= TOUCH_EVERY_MS) await db.prepare('UPDATE kid_sessions SET last_seen = ? WHERE id = ? AND last_seen < ?').bind(now, cur.id, now).run();
    return cur.id;
  }
  if (cur) await db.prepare('UPDATE kid_sessions SET ended_at = last_seen, end_reason = ? WHERE id = ? AND ended_at IS NULL').bind('idle', cur.id).run();
  const id = newId(now);
  await db.prepare('INSERT INTO kid_sessions (id, profile_id, started_at, last_seen) VALUES (?, ?, ?, ?)').bind(id, pid, now, now).run();
  return id;
}

export async function signin(db, pid, now = Date.now()) {
  if (!db || !pid) return;
  await ensure(db);
  await db.prepare('INSERT INTO kid_signins (profile_id, at) VALUES (?, ?)').bind(pid, now).run();
  await touch(db, pid, now, true);
}

// One thing that happened in the session (kept short; read back only for the report card).
export async function addEvent(db, pid, ev, now = Date.now()) {
  if (!db || !pid || !ev || typeof ev !== 'object') return;
  const id = await touch(db, pid, now, true);
  const row = await db.prepare('SELECT events FROM kid_sessions WHERE id = ?').bind(id).first();
  let list = [];
  try { list = JSON.parse((row && row.events) || '[]'); } catch (e) { list = []; }
  if (!Array.isArray(list)) list = [];
  if (list.length >= MAX_EVENTS) return;
  list.push(Object.assign({ at: now }, ev));
  await db.prepare('UPDATE kid_sessions SET events = ? WHERE id = ?').bind(JSON.stringify(list), id).run();
}
export async function addChat(db, pid, now = Date.now()) {
  if (!db || !pid) return;
  const id = await touch(db, pid, now, true);
  await db.prepare('UPDATE kid_sessions SET chats = chats + 1 WHERE id = ?').bind(id).run();
}

// Sign out: the session ends now.
export async function end(db, pid, now = Date.now(), reason = 'signed out') {
  if (!db || !pid) return;
  await ensure(db);
  await db.prepare('UPDATE kid_sessions SET last_seen = MAX(last_seen, ?), ended_at = MAX(last_seen, ?), end_reason = ? WHERE profile_id = ? AND ended_at IS NULL').bind(now, now, reason, pid).run();
}

// Ends every session idle for 15+ minutes.
export async function closeStale(db, now = Date.now()) {
  if (!db) return;
  await ensure(db);
  await db.prepare('UPDATE kid_sessions SET ended_at = last_seen, end_reason = ? WHERE ended_at IS NULL AND last_seen < ?').bind('idle', now - IDLE_MS).run();
}

// Ended sessions without a report card yet. Each is claimed first (reported = 1), so two runs never post it twice.
// post(row) → true when the card reached the inbox; a failed post is released and tried again next time.
export async function flush(db, post, now = Date.now()) {
  if (!db) return 0;
  await closeStale(db, now);
  const { results } = await db.prepare('SELECT * FROM kid_sessions WHERE ended_at IS NOT NULL AND reported = 0 ORDER BY started_at LIMIT 20').all();
  let sent = 0;
  for (const row of results || []) {
    const claim = await db.prepare('UPDATE kid_sessions SET reported = 1 WHERE id = ? AND reported = 0').bind(row.id).run();
    if (!claim || !claim.meta || claim.meta.changes !== 1) continue;
    if (!worthReport(row)) { await db.prepare('UPDATE kid_sessions SET reported = 2 WHERE id = ?').bind(row.id).run(); continue; }   // 2 = too short, no card
    let ok = false;
    try { ok = await post(row); } catch (e) { ok = false; }
    if (ok) sent++;
    else await db.prepare('UPDATE kid_sessions SET reported = 0 WHERE id = ?').bind(row.id).run();
  }
  return sent;
}

export function events(row) {
  try { const l = JSON.parse((row && row.events) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
export function worthReport(row) {
  return (row.ended_at - row.started_at) >= MIN_REPORT_MS || events(row).length > 0 || row.chats > 0;
}
export const minutesOf = row => Math.max(0, Math.round(((row.ended_at || row.last_seen) - row.started_at) / 60000));

// ---------------------------------------------------------------- Parent Center: last sign-in, last active, sessions
export async function overview(db, kids, now = Date.now(), perKid = 12) {
  await ensure(db);
  await closeStale(db, now);
  const out = [];
  for (const k of kids) {
    const si = await db.prepare('SELECT MAX(at) AS at FROM kid_signins WHERE profile_id = ?').bind(k.id).first();
    const { results } = await db.prepare('SELECT * FROM kid_sessions WHERE profile_id = ? ORDER BY started_at DESC LIMIT ?').bind(k.id, perKid).all();
    const rows = results || [];
    const wk = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(last_seen - started_at), 0) AS ms FROM kid_sessions WHERE profile_id = ? AND started_at >= ?').bind(k.id, now - 7 * 864e5).first();
    out.push({
      id: k.id, name: k.name, avatar: k.avatar, grade: k.grade,
      lastSignin: si && si.at ? Number(si.at) : null,
      lastActive: rows.length ? Math.max(...rows.map(r => Number(r.last_seen))) : null,
      activeNow: rows.some(r => r.ended_at == null && now - r.last_seen <= IDLE_MS),
      week: { sessions: Number((wk && wk.n) || 0), minutes: Math.round(Number((wk && wk.ms) || 0) / 60000) },
      sessions: rows.map(r => ({ id: r.id, start: Number(r.started_at), end: r.ended_at == null ? null : Number(r.ended_at), lastSeen: Number(r.last_seen), minutes: minutesOf(r), open: r.ended_at == null, chats: Number(r.chats || 0), tally: tally(events(r)) })),
    });
  }
  return out;
}

// ---------------------------------------------------------------- the report card
const sumTutor = ev => ev.filter(e => e.k === 'tutor');
export function tally(ev) {
  let right = 0, hint = 0, missed = 0;
  for (const e of ev) {
    if (e.k === 'tutor') { right += e.ft || 0; hint += e.ah || 0; missed += e.m || 0; }
    else if (e.k === 'fight') { right += e.firsts || 0; hint += e.clears || 0; missed += Math.max(0, (e.total || 0) - (e.firsts || 0) - (e.clears || 0)); }
    else if (e.k === 'rematch') { if (e.r === 'right') right++; else missed++; }
    else if (e.k === 'atlas') { right += e.score || 0; missed += Math.max(0, (e.total || 0) - (e.score || 0)); }
  }
  return { right, hint, missed, total: right + hint + missed };
}
const fmt = (ms, o) => new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: TZ }, o)).format(new Date(ms));
const clock = ms => fmt(ms, { hour: 'numeric', minute: '2-digit' });
const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '—');
const durText = min => (min < 1 ? 'under a minute' : min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + (min % 60) + ' min');

export function reportCard(row, kid) {
  const ev = events(row);
  const min = minutesOf(row);
  const t = tally(ev);
  const name = (kid && kid.name) || 'Your child';
  const day = fmt(row.started_at, { weekday: 'short', month: 'short', day: 'numeric' });
  const title = 'Session report: ' + day + ', ' + clock(row.started_at) + '–' + clock(row.ended_at || row.last_seen) + ' (' + durText(min) + ')';
  const L = [];
  L.push('**' + name + '** · ' + day + ' · ' + clock(row.started_at) + ' to ' + clock(row.ended_at || row.last_seen) + ' · **' + durText(min) + '**' + (row.end_reason === 'signed out' ? ' (signed out)' : ''));
  L.push('');
  if (t.total) {
    L.push('## Score');
    L.push('- ✅ Right the first time: **' + t.right + '**');
    if (t.hint) L.push('- 💡 Right after a hint: **' + t.hint + '**');
    L.push('- ❌ Missed: **' + t.missed + '**');
    L.push('- First-try accuracy: **' + pct(t.right, t.total) + '** of ' + t.total + ' question' + (t.total === 1 ? '' : 's'));
    L.push('');
  }
  L.push('## What ' + name + ' did');
  const tutor = sumTutor(ev);
  for (const e of tutor) {
    L.push('- **Tutor' + (e.cls ? ' · ' + e.cls : '') + (e.topic ? ': ' + e.topic : '') + '**' + (e.min ? ' (' + e.min + ' min)' : '') + (e.q ? ' — ' + e.q + ' question' + (e.q === 1 ? '' : 's') + ', ' + (e.ft || 0) + ' first try, ' + (e.ah || 0) + ' after a hint, ' + (e.m || 0) + ' missed' : ''));
    if (e.sum) L.push('  ' + e.sum);
  }
  if (!tutor.length && row.chats) L.push('- **Tutor chat:** ' + row.chats + ' message' + (row.chats === 1 ? '' : 's') + ' (no "Done for today" wrap-up, so there is no score from the chat)');
  else if (row.chats) L.push('- Tutor messages: ' + row.chats);
  for (const e of ev.filter(x => x.k === 'fight')) {
    const miss = Math.max(0, (e.total || 0) - (e.firsts || 0) - (e.clears || 0));
    L.push('- **Boss Fight' + (e.subject && e.subject !== 'mix' ? ' · ' + e.subject : '') + '** — ' + (e.won ? 'won 🏆' : 'lost') + ', ' + (e.total || 0) + ' rounds: ' + (e.firsts || 0) + ' first try, ' + (e.clears || 0) + ' after a hint, ' + miss + ' missed' + (e.min ? ' (' + e.min + ' min)' : ''));
  }
  const rm = ev.filter(x => x.k === 'rematch');
  if (rm.length) {
    const won = rm.filter(x => x.r === 'right');
    L.push('- **Skill Rematch** — ' + won.length + ' of ' + rm.length + ' answered right' + (won.length ? ' (won back: ' + [...new Set(won.map(x => x.skill).filter(Boolean))].slice(0, 4).join(', ') + ')' : ''));
  }
  for (const e of ev.filter(x => x.k === 'atlas')) L.push('- **Atlas quiz' + (e.topic ? ': ' + e.topic : '') + '** — ' + (e.score || 0) + ' of ' + (e.total || 0) + ' right');
  const EGP = { prompt: 'Crack the Prompt', paragraph: 'paragraph', essay: 'essay', p2: 'Paper 2 set', cave: 'Caveman Check' };
  for (const e of ev.filter(x => x.k === 'egp')) L.push('- **EGP Coach · ' + (EGP[e.what] || 'practice') + '**' + (e.topic ? ': ' + e.topic : '') + (e.score != null && e.of ? ' — ' + (e.what === 'essay' ? 'practice estimate about ' : '') + e.score + '/' + e.of : '') + (e.min ? ' (' + e.min + ' min)' : ''));
  if (!ev.length && !row.chats) L.push('- Looked around the app (Encyclopedia, Atlas, Prayers, My Profile and similar). No questions answered.');
  L.push('');
  // Is the teaching working? Only what the session itself shows.
  const clicked = [...new Set(tutor.flatMap(e => e.clicked || []))].slice(0, 4);
  const notes = [];
  if (t.total >= 3) {
    const first = t.right / t.total, rescued = t.hint / Math.max(1, t.hint + t.missed);
    if (first >= 0.8) notes.push('Strong session: most answers were right on the first try.');
    else if (t.hint && rescued >= 0.5) notes.push('The hints are working: most questions ' + name + ' got stuck on were fixed after a hint.');
    else if (t.missed > t.right) notes.push('A hard session: more misses than first-try answers. The misses go to the Skill Rematch queue so they come back as practice.');
    else notes.push('Mixed session: steady work with some misses to review.');
  }
  if (clicked.length) notes.push('What clicked: ' + clicked.join('; ') + '.');
  if (rm.some(x => x.r === 'right')) notes.push(name + ' won back skills missed before, so the review loop is doing its job.');
  if (notes.length) { L.push('## Is the teaching working?'); for (const n of notes) L.push('- ' + n); L.push(''); }
  if (ev.some(x => x.k === 'safety')) { L.push('## ⚠️ Safety flag'); L.push('- The tutor paused a lesson in this session and told ' + name + ' to talk to a trusted adult. Please check in today.'); }
  return { title, body: L.join('\n').trim() };
}
