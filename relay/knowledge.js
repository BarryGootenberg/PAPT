// PAPT knowledge library: the US English dictionary and the big encyclopedia, loaded by scripts/ingest_knowledge.py.
//
// Bindings (wrangler.toml):
//   KB   D1 database papt-knowledge   tables: dictionary, encyclopedia_articles, encyclopedia_fts
//   ENC  R2 bucket   papt-encyclopedia  full articles, many per "bundle" file; D1 keeps each one's byte offset + length
//
// Routes (family code required, same as every other relay route):
//   GET /dict?word=photosynthesis                    -> { word, entries: [{ pos, definition, example, ipa }] }
//   GET /library/search?q=black holes&subject=science -> { results: [{ id, title, subject, source, summary }] }
//   GET /library/article?id=123                      -> { title, subject, url, markdown, chunks: [...] , license }
// Until the data is loaded every route answers { available: false } instead of an error, so the app just hides the library.

export const SUBJECTS = ['math', 'science', 'us_history', 'world_history', 'civics', 'computer_science', 'general'];
const MAX_Q = 80;

export function available(env) { return Boolean(env && env.KB); }

// Turns whatever the kid typed into a safe FTS5 query: plain words only, each one a prefix match ("photo" finds "photosynthesis").
// Quotes, stars, colons, NEAR/AND/OR and other FTS5 syntax are stripped so a typo can never become an SQL error.
export function ftsQuery(text) {
  const words = String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .slice(0, MAX_Q).split(/[^a-z0-9']+/).map(w => w.replace(/'/g, '')).filter(w => w.length > 0)
    .filter(w => !['and', 'or', 'not', 'near'].includes(w)).slice(0, 8);
  return words.length ? words.map(w => '"' + w + '"*').join(' ') : '';
}

function missingTable(e) { return /no such table/i.test(String(e && e.message || e)); }

export async function lookupWord(env, word) {
  const w = String(word || '').trim().slice(0, 60);
  if (!available(env)) return { available: false };
  if (!w) return { available: true, word: '', entries: [] };
  try {
    const { results } = await env.KB.prepare(
      'SELECT word, pos, definition, example, ipa FROM dictionary WHERE word = ?1 COLLATE NOCASE ORDER BY (word = ?1) DESC, pos, sense_rank LIMIT 12'
    ).bind(w).all();
    return { available: true, word: w, entries: results || [] };
  } catch (e) {
    if (missingTable(e)) return { available: false };
    throw e;
  }
}

export async function search(env, q, subject, limit = 12) {
  if (!available(env)) return { available: false };
  const match = ftsQuery(q);
  if (!match) return { available: true, results: [] };
  const subj = SUBJECTS.includes(subject) ? subject : '';
  const n = Math.max(1, Math.min(25, Number(limit) || 12));
  // bm25 weights: a title hit counts 8x a summary hit. Simple English (the 7th-grade version) wins ties over full Wikipedia.
  const sql = 'SELECT a.id, a.title, a.subject, a.source, a.summary, a.grade_level FROM encyclopedia_fts f '
    + 'JOIN encyclopedia_articles a ON a.id = f.rowid WHERE encyclopedia_fts MATCH ?1'
    + (subj ? ' AND a.subject = ?2' : '')
    + " ORDER BY bm25(encyclopedia_fts, 8.0, 1.0) + (CASE a.source WHEN 'simple' THEN 0 ELSE 2 END) LIMIT " + n;
  try {
    const stmt = env.KB.prepare(sql);
    const { results } = await (subj ? stmt.bind(match, subj) : stmt.bind(match)).all();
    return { available: true, results: results || [] };
  } catch (e) {
    if (missingTable(e)) return { available: false };
    throw e;
  }
}

export async function article(env, id) {
  if (!available(env) || !env.ENC) return { available: false };
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) return { available: true, found: false };
  let row;
  try {
    row = await env.KB.prepare('SELECT id, title, subject, source, url, r2_key, r2_offset, r2_length FROM encyclopedia_articles WHERE id = ?1').bind(n).first();
  } catch (e) {
    if (missingTable(e)) return { available: false };
    throw e;
  }
  if (!row) return { available: true, found: false };
  const obj = await env.ENC.get(row.r2_key, { range: { offset: row.r2_offset, length: row.r2_length } });
  if (!obj) return { available: true, found: false, missing: 'r2' };
  const body = JSON.parse(await obj.text());
  return {
    available: true, found: true, id: row.id, title: row.title, subject: row.subject, source: row.source, url: row.url,
    summary: body.summary, grade_level: body.grade_level, markdown: body.markdown, chunks: body.chunks || [],
    license: 'Text from Wikipedia, CC BY-SA 4.0. Edited for length.',
  };
}

// One entry point for the worker's router. Returns the JSON body, or null if the path isn't a library route.
export async function route(env, path, params) {
  if (path === '/dict') return lookupWord(env, params.get('word'));
  if (path === '/library/search') return search(env, params.get('q'), params.get('subject'), params.get('limit'));
  if (path === '/library/article') return article(env, params.get('id'));
  return null;
}
