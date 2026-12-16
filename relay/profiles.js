// Child profiles for one household (spec: claude/papt-child-profiles-spec.md in the PAPT project).
//
// The whole list lives in KV under "profiles". The app only ever sends a profile id (header x-profile-id); the relay
// looks up that child's grade and subject Levels itself on every request, so a grade sent by the app is never used.
//
// The first profile is made automatically from the old single-student setup: id "main", the grade saved on the Parent
// screen (KV setting:grade, else STUDENT_GRADE), and no data prefix, so his existing progress files, mastery rows and
// reports stay exactly where they are. Every later child keeps their files under kids/<id>/ in the data repo and their
// own student_id in D1. Profiles are archived, never deleted.

export const KEY = 'profiles';
export const GRADE_KEY = 'setting:grade';
export const MAX_PROFILES = 12;
export const GENDERS = ['boy', 'girl'];
export const LEVEL_SUBJECTS = ['math', 'science', 'ela', 'social'];
export const LEVEL_NAMES = { math: 'Math', science: 'Science', ela: 'Language Arts', social: 'Social Studies' };
export const AVATARS = ['🦊', '🐯', '🐼', '🦉', '🐙', '🦖', '🐬', '🦄', '🚀', '⚡', '🎮', '🏀', '🎨', '🌟', '🐉', '🤖'];

// Reading bands. K shares the 1-2 band.
export function gradeToBand(g) {
  const n = Number(g);
  if (!Number.isInteger(n) || n < 0) return '6-8';
  return n <= 2 ? '1-2' : n <= 5 ? '3-5' : n <= 8 ? '6-8' : '9-12';
}
export const BAND_ORDER = ['1-2', '3-5', '6-8', '9-12'];
export const bandRank = b => Math.max(0, BAND_ORDER.indexOf(b));
export const gradeName = g => (g === 0 ? 'Kindergarten' : g + (g === 1 ? 'st' : g === 2 ? 'nd' : g === 3 ? 'rd' : 'th') + ' grade');
export const gradeShort = g => (g === 0 ? 'K' : String(g));

const validGrade = g => Number.isInteger(g) && g >= 0 && g <= 12;
const toGrade = v => { const n = typeof v === 'string' && /^k$/i.test(v.trim()) ? 0 : parseInt(v, 10); return validGrade(n) ? n : null; };
const cleanName = v => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);

// Any subject string the app or the relay uses -> one of the four Level subjects (or '' for none).
export function subjectKey(s) {
  const t = String(s || '').toLowerCase();
  if (!t) return '';
  if (/math|algebra|geometr|arithmet|calcul|statist/.test(t)) return 'math';
  if (/scien|biolog|chemis|physic|earth|space|life/.test(t)) return 'science';
  if (/\bela\b|language arts|reading|english|writing|literat|grammar|spelling/.test(t)) return 'ela';
  if (/social|civic|histor|geograph|government|econom/.test(t)) return 'social';
  return '';
}

export function cleanLevels(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const k of LEVEL_SUBJECTS) {
    if (raw[k] == null || raw[k] === '') continue;
    const g = toGrade(raw[k]);
    if (g != null) out[k] = g;
  }
  return out;
}

function cleanProfile(p, i) {
  const grade = toGrade(p && p.grade);
  return {
    id: String((p && p.id) || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'kid' + i,
    name: cleanName(p && p.name) || 'Student',
    avatar: AVATARS.includes(p && p.avatar) ? p.avatar : AVATARS[i % AVATARS.length],
    grade: grade == null ? 7 : grade,
    levels: cleanLevels(p && p.levels),
    gender: GENDERS.includes(p && p.gender) ? p.gender : '',      // only for Hebrew, which speaks to a boy or a girl differently
    archived: Boolean(p && p.archived),
    created: String((p && p.created) || '').slice(0, 30),
  };
}
export function normalize(store) {
  const list = Array.isArray(store && store.list) ? store.list : [];
  const seen = new Set(), out = [];
  list.forEach((p, i) => { const c = cleanProfile(p, i); if (!seen.has(c.id)) { seen.add(c.id); out.push(c); } });
  return { v: 1, list: out.slice(0, MAX_PROFILES) };
}

// The first time: one profile made from the old single-student settings. Saved once, then read on every request.
export async function load(env) {
  if (!env || !env.KV) return null;
  let raw = null;
  try { raw = await env.KV.get(KEY); } catch (e) { return null; }
  if (raw) { try { const s = normalize(JSON.parse(raw)); if (s.list.length) return s; } catch (e) { /* rebuild below */ } }
  let grade = toGrade(env.STUDENT_GRADE);
  try { const g = toGrade(await env.KV.get(GRADE_KEY)); if (g != null) grade = g; } catch (e) { /* keep */ }
  const first = { id: 'main', name: cleanName(env.STUDENT_NAME) || 'Student', avatar: AVATARS[0], grade: grade == null ? 7 : grade, levels: {}, archived: false, created: new Date().toISOString() };
  const store = { v: 1, list: [first], migrated: { from: 'setting:grade', at: first.created } };
  try { await env.KV.put(KEY, JSON.stringify(store)); } catch (e) { /* still usable this request */ }
  return normalize(store);
}
async function save(env, store) {
  const s = normalize(store);
  if (!s.list.some(p => !p.archived)) throw Object.assign(new Error('Keep at least one child who is not archived.'), { status: 400 });
  await env.KV.put(KEY, JSON.stringify(s));
  // Keep the old single setting in step with the first child, so an older copy of the relay still teaches at the right grade.
  const main = s.list.find(p => p.id === 'main' && !p.archived);
  if (main) { try { await env.KV.put(GRADE_KEY, String(main.grade)); } catch (e) { /* not important */ } }
  return s;
}
export const active = store => (store ? store.list.filter(p => !p.archived) : []);

// Which child this request is for: the id the app sent if it names a current child, else the first child.
export function pick(store, wanted) {
  const list = active(store);
  return list.find(p => p.id === String(wanted || '')) || list[0] || null;
}
export const dataPrefix = p => (!p || p.id === 'main' ? '' : 'kids/' + p.id + '/');

// The env every other module sees for this request: grade, student id and data prefix all come from the profile.
export function applyTo(env, store, wanted) {
  const p = pick(store, wanted);
  if (!p) return env;
  return Object.assign({}, env, {
    STUDENT_GRADE: String(p.grade), STUDENT_ID: p.id, DATA_PREFIX: dataPrefix(p),
    PROFILE: p, PROFILE_COUNT: active(store).length,
  });
}

// The grade to teach a subject at: its Level when the parent set one, otherwise the child's grade.
export function gradeFor(env, subject) {
  const p = env && env.PROFILE;
  const base = parseInt(env && env.STUDENT_GRADE, 10);
  const g = validGrade(base) ? base : 7;
  if (!p) return g;
  const k = subjectKey(subject);
  return k && validGrade(p.levels[k]) ? p.levels[k] : g;
}
export const bandFor = (env, subject) => gradeToBand(gradeFor(env, subject));

// Safe for the child's screen: names, avatars and grades, nothing else.
export const publicView = p => ({ id: p.id, name: p.name, avatar: p.avatar, grade: p.grade, gradeName: gradeName(p.grade), band: gradeToBand(p.grade), levels: p.levels, gender: p.gender || '' });

// One line for the tutor's system prompt.
export function promptLine(env) {
  const p = env && env.PROFILE;
  if (!p) return '';
  const lv = Object.entries(p.levels || {}).filter(([k, g]) => g !== p.grade).map(([k, g]) => LEVEL_NAMES[k] + ' at the ' + gradeName(g) + ' Level');
  return 'STUDENT: ' + p.name + ' (' + gradeName(p.grade) + ', reading band ' + gradeToBand(p.grade) + ').'
    + (lv.length ? ' Subject Levels set by the parent: ' + lv.join('; ') + '. Teach those subjects at that Level, and never call it being behind or ahead.' : '')
    + (p.gender === 'girl' ? ' She is a girl: wherever these instructions say he, him or his, read she and her.' : '') + '\n';
}

// ---------------------------------------------------------------- parent screen: add / change / archive
const newId = () => 'k' + crypto.randomUUID().replace(/-/g, '').slice(0, 10);
export async function parentRoute(env, method, body) {
  if (!env.KV) throw Object.assign(new Error('PARENT: child profiles need the KV binding in the relay.'), { status: 400 });
  let store = await load(env);
  if (method === 'GET') return { profiles: store.list.map(p => Object.assign(publicView(p), { archived: p.archived })), avatars: AVATARS, subjects: LEVEL_SUBJECTS.map(k => ({ key: k, name: LEVEL_NAMES[k] })) };
  const b = body && typeof body === 'object' ? body : {};
  const action = String(b.action || '');
  const find = () => { const p = store.list.find(x => x.id === String(b.id || '')); if (!p) throw Object.assign(new Error('That child was not found.'), { status: 404 }); return p; };
  if (action === 'add') {
    if (active(store).length >= MAX_PROFILES) throw Object.assign(new Error('That is the most children one household can have.'), { status: 400 });
    const grade = toGrade(b.grade), name = cleanName(b.name);
    if (!name) throw Object.assign(new Error('Type the child\'s name.'), { status: 400 });
    if (grade == null) throw Object.assign(new Error('Pick a grade from Kindergarten to 12.'), { status: 400 });
    store.list.push({ id: newId(), name, avatar: AVATARS.includes(b.avatar) ? b.avatar : AVATARS[store.list.length % AVATARS.length], grade, levels: cleanLevels(b.levels), archived: false, created: new Date().toISOString() });
  } else if (action === 'update') {
    const p = find();
    if (b.name != null) { const n = cleanName(b.name); if (!n) throw Object.assign(new Error('Type the child\'s name.'), { status: 400 }); p.name = n; }
    if (b.grade != null) { const g = toGrade(b.grade); if (g == null) throw Object.assign(new Error('Pick a grade from Kindergarten to 12.'), { status: 400 }); p.grade = g; }
    if (b.avatar != null && AVATARS.includes(b.avatar)) p.avatar = b.avatar;
    if (b.levels != null) p.levels = cleanLevels(b.levels);
    if (b.gender != null) p.gender = GENDERS.includes(b.gender) ? b.gender : '';
  } else if (action === 'archive' || action === 'restore') {
    find().archived = action === 'archive';
  } else throw Object.assign(new Error('Unknown action.'), { status: 400 });
  store = await save(env, store);
  return { ok: true, profiles: store.list.map(p => Object.assign(publicView(p), { archived: p.archived })) };
}
