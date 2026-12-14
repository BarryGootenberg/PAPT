// Practice tracking for the parent: every answered question, per skill, with time to solve, and every moment he was
// taught (a hint in the arena, or a tutor session on that skill). From that it answers two questions for the parent:
// how many did he get right and wrong, and is the teaching actually working (faster and more first-try answers after
// each explanation). Pure functions: no I/O. Stored by the relay in practice.json in the private data repo, which the
// student's device cannot read.

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[A-Za-z0-9][A-Za-z0-9.\-]{1,79}$/;
const RESULTS = ['first', 'hint', 'miss'];
const MAX_SKILLS = 120, MAX_ATT = 40, MAX_TAUGHT = 20, MAX_DAYS = 60;
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || 0));
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export function blankPractice() { return { v: 1, days: {}, skills: {}, seen: [] }; }

export function normalPractice(p) {
  const out = blankPractice();
  if (!p || typeof p !== 'object') return out;
  if (p.days && typeof p.days === 'object') out.days = p.days;
  if (p.skills && typeof p.skills === 'object') out.skills = p.skills;
  if (Array.isArray(p.seen)) out.seen = p.seen.slice(-80);
  return out;
}

// One question from a finished arena fight, as the device sent it.
// k skill key, n skill name, c class, r first|hint|miss, s seconds to solve (or to give up), w wrong answers, v spoken hint used.
export function cleanLog(raw) {
  return (Array.isArray(raw) ? raw : []).slice(0, 130).map(e => {
    if (!e || typeof e !== 'object' || !KEY.test(String(e.k || '')) || !RESULTS.includes(e.r)) return null;
    return { k: String(e.k), n: txt(e.n, 60) || String(e.k), c: txt(e.c, 30), r: e.r, s: int(e.s, 0, 900), w: int(e.w, 0, 9), v: e.v ? 1 : 0 };
  }).filter(Boolean);
}

function day(p, date) {
  const d = p.days[date] = p.days[date] || {};
  for (const k of ['q', 'first', 'hint', 'miss', 'wrong', 'voice', 'tq', 'tfirst', 'thint', 'tmiss', 'sessions']) d[k] = d[k] || 0;
  return d;
}
function trimDays(p) {
  const keys = Object.keys(p.days).filter(k => DAY.test(k)).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_DAYS))) delete p.days[k];
}
function skill(p, key, name, cls) {
  const s = p.skills[key] = p.skills[key] || { n: name || key, c: cls || '', att: [], taught: [] };
  if (name) s.n = name;
  if (cls) s.c = cls;
  return s;
}
function trimSkills(p) {
  const keys = Object.keys(p.skills);
  if (keys.length <= MAX_SKILLS) return;
  const last = k => { const s = p.skills[k]; return Math.max(s.att.length ? s.att[s.att.length - 1][0] : 0, s.taught.length ? s.taught[s.taught.length - 1] : 0); };
  keys.sort((a, b) => last(a) - last(b)).slice(0, keys.length - MAX_SKILLS).forEach(k => { delete p.skills[k]; });
}

// Adds one finished arena fight. at = when the fight ended (ms). Each question gets its own time stamp, spaced a second
// apart, so the order inside the fight is kept. A hint (wrong answer) is a teaching moment, logged right after that attempt.
export function addFight(pIn, fightId, date, at, log) {
  const p = normalPractice(JSON.parse(JSON.stringify(pIn || {})));
  if (p.seen.includes(fightId)) return { practice: p, dup: true };
  p.seen = p.seen.concat([fightId]).slice(-80);
  const d = day(p, date);
  const base = at - log.length * 1000;
  log.forEach((e, i) => {
    const t = base + i * 1000;
    d.q++; d[e.r]++; d.wrong += e.w; if (e.v) d.voice++;
    const s = skill(p, e.k, e.n, e.c);
    s.att = s.att.concat([[t, e.r, e.s, e.v]]).slice(-MAX_ATT);
    if (e.r !== 'first') s.taught = s.taught.concat([t + 1]).slice(-MAX_TAUGHT);
  });
  trimDays(p); trimSkills(p);
  return { practice: p, dup: false };
}

// Adds one tutor session: its counts, and a teaching moment for every skill the tutor worked on with him.
export function addSession(pIn, date, at, rec, keyOf) {
  const p = normalPractice(JSON.parse(JSON.stringify(pIn || {})));
  const d = day(p, date);
  d.sessions++;
  d.tq += int(rec.questions, 0, 500); d.tfirst += int(rec.first_try, 0, 500); d.thint += int(rec.after_hint, 0, 500); d.tmiss += int(rec.missed, 0, 500);
  for (const sk of (rec.skills || []).slice(0, 20)) {
    const k = keyOf(sk);
    if (!k || !KEY.test(k)) continue;
    const s = skill(p, k, txt(sk.name, 60), txt(sk.class_name, 30));
    s.taught = s.taught.concat([at]).slice(-MAX_TAUGHT);
  }
  trimDays(p); trimSkills(p);
  return p;
}

const median = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : Math.round((b[m - 1] + b[m]) / 2); };
const pct = (n, d) => (d ? Math.round(100 * n / d) : null);

// Is the teaching working for one skill? Splits his attempts at every teaching moment, then compares what came before
// the first explanation with his most recent attempts after it: first-try rate and typical time to solve.
export function teachingCheck(s) {
  const att = (s.att || []).slice().sort((a, b) => a[0] - b[0]);
  const taught = (s.taught || []).slice().sort((a, b) => a - b);
  if (!taught.length) return null;
  const t0 = taught[0];
  const before = att.filter(a => a[0] < t0), after = att.filter(a => a[0] > t0);
  // Time per teaching cycle: the typical solve time of the right answers between one explanation and the next.
  const edges = [-Infinity].concat(taught, [Infinity]);
  const cycles = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const inCycle = att.filter(a => a[0] > edges[i] && a[0] < edges[i + 1]);
    const solved = inCycle.filter(a => a[1] !== 'miss').map(a => a[2]).filter(x => x > 0);
    if (inCycle.length) cycles.push({ n: inCycle.length, first: inCycle.filter(a => a[1] === 'first').length, secs: median(solved) });
  }
  const recent = after.slice(-5);
  const rb = pct(before.filter(a => a[1] === 'first').length, before.length);
  const ra = pct(recent.filter(a => a[1] === 'first').length, recent.length);
  const tb = median(before.filter(a => a[1] !== 'miss').map(a => a[2]).filter(x => x > 0));
  const ta = median(recent.filter(a => a[1] !== 'miss').map(a => a[2]).filter(x => x > 0));
  const voice = att.filter(a => a[3]).length;
  let verdict;
  if (recent.length < 2) verdict = 'early';
  else if (ra >= 75 && !(tb && ta && ta > tb * 1.3)) verdict = 'working';
  else if (ra < 50 && taught.length >= 2) verdict = 'stuck';
  else if ((rb != null && ra - rb >= 25) || (tb && ta && ta <= tb * 0.75)) verdict = 'improving';
  else verdict = 'mixed';
  return { name: s.n, cls: s.c, taughtN: taught.length, before: before.length, after: after.length, rateBefore: rb, rateAfter: ra, secsBefore: tb, secsAfter: ta, cycles, voice, verdict };
}

const VERDICT = {
  working: 'Working',
  improving: 'Getting better',
  mixed: 'Not clear yet',
  stuck: 'Not working yet',
  early: 'Too early to tell',
};
const secsTxt = s => (s == null ? '?' : s >= 90 ? Math.round(s / 6) / 10 + ' min' : s + 's');

export function checkLine(c) {
  const trend = c.cycles.filter(x => x.secs != null).slice(-4).map(x => secsTxt(x.secs)).join(' → ');
  let line = '- **' + c.name + '**' + (c.cls ? ' (' + c.cls + ')' : '') + ': ' + VERDICT[c.verdict] + '. Taught ' + c.taughtN + (c.taughtN === 1 ? ' time' : ' times') + '.';
  if (c.after) line += ' First try ' + (c.rateBefore == null ? '' : c.rateBefore + '% before → ') + c.rateAfter + '% since.';
  if (trend && trend.includes('→')) line += ' Time to solve: ' + trend + '.';
  if (c.verdict === 'stuck') line += ' Try a new way: a real-life example, the spoken hint, or ask the tutor to teach it differently.';
  if (c.verdict === 'early') line += ' Needs a couple more tries to judge.';
  return line;
}

// The skills worth showing a parent, most useful first: not working, then mixed, improving, working. Early ones last.
export function teachingChecks(p, limit = 6) {
  const order = { stuck: 0, mixed: 1, improving: 2, working: 3, early: 4 };
  return Object.values(normalPractice(p).skills).map(teachingCheck).filter(Boolean)
    .sort((a, b) => order[a.verdict] - order[b.verdict] || b.taughtN - a.taughtN).slice(0, limit);
}

function sumDays(p, from, to) {
  const t = { q: 0, first: 0, hint: 0, miss: 0, wrong: 0, voice: 0, tq: 0, tfirst: 0, thint: 0, tmiss: 0, sessions: 0 };
  for (const [k, d] of Object.entries(p.days)) if (k >= from && k <= to) for (const f of Object.keys(t)) t[f] += d[f] || 0;
  return t;
}
const shift = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// The daily Progress card for the parent inbox. Returns { title, body } (body is light markdown), or null if nothing today.
export function progressCard(pIn, today, extra = {}) {
  const p = normalPractice(pIn);
  const d = sumDays(p, today, today);
  if (!d.q && !d.tq) return null;
  const right = d.first + d.hint + d.tfirst + d.thint;
  const wrongs = d.wrong + d.thint + d.tmiss;      // tutor: each hinted or missed question had at least one wrong answer
  const L = [];
  L.push('**Today**');
  if (d.q) L.push('- Boss Fight: ' + d.q + ' questions. Right on the first try: ' + d.first + '. Right after a hint: ' + d.hint + '. Not solved: ' + d.miss + '. Wrong answers along the way: ' + d.wrong + '.');
  if (d.tq) L.push('- Tutor: ' + d.sessions + (d.sessions === 1 ? ' session' : ' sessions') + ', ' + d.tq + ' questions. First try: ' + d.tfirst + '. After a hint: ' + d.thint + '. Missed: ' + d.tmiss + '.');
  if (d.voice) L.push('- He pressed "Play hint" ' + d.voice + (d.voice === 1 ? ' time' : ' times') + ', so the written hint did not click there.');

  const wk = sumDays(p, shift(today, -6), today), prev = sumDays(p, shift(today, -13), shift(today, -7));
  const rate = t => pct(t.first + t.tfirst, t.q + t.tq);
  const rw = rate(wk), rp = rate(prev);
  L.push('', '**Progress**');
  L.push('- First-try accuracy, last 7 days: ' + (rw == null ? 'no questions' : rw + '%') + (rp == null ? ' (no data for the week before yet).' : ' (week before: ' + rp + '%' + (rw - rp >= 5 ? ', up' : rp - rw >= 5 ? ', down' : ', about the same') + ').'));
  if (extra.owned) L.push('- Skills he has mastered so far: ' + extra.owned + '.');
  if (extra.due) L.push('- Skills due for review: ' + extra.due + '.');

  const checks = teachingChecks(p, 5);
  if (checks.length) { L.push('', '**Is the teaching working?**'); checks.forEach(c => L.push(checkLine(c))); }

  const title = 'Today: ' + right + ' right, ' + wrongs + ' wrong' + (rw != null ? ' · ' + rw + '% first try this week' : '');
  return { title, body: L.join('\n') };
}
