// PAPT curated K-12 knowledge: textbook chunks, practice items and the standards tree (loaded by
// scripts/ingest_curated_k12.py), plus a live Wikipedia summary for current facts and niche topics.
//
// Bindings (wrangler.toml):
//   K12  D1 database papt-k12      tables: k12_chunks (+ k12_chunks_fts), k12_practice, k12_standards
//   KR2  R2 bucket   papt-knowledge  chunk text, packed in {grade_band}/{source}/00001.jsonl bundles
//   VEC + AI (optional)              Vectorize index papt-k12-vec + Workers AI, for meaning-based search
// Settings (optional text): STUDENT_GRADE (default 7), STANDARDS_JURISDICTION (default Florida)
//
// Routes (family code required, like every relay route):
//   GET /k12/search?q=&grade=&subject=&limit=   GET /k12/chunk?id=   GET /k12/practice?grade=&subject=&topic=&n=
//   GET /k12/standards?grade=&subject=  or  ?code=MA.7.AR.2.2       GET /wiki/summary?topic=   GET /wiki/more?topic=
// Until the data is loaded every route answers { available: false } instead of an error.

import { ftsQuery } from './knowledge.js';

export const BANDS = ['K-5', '6-8', '9-12'];   // bands of the first library build; new reader bundles use 1-2 / 3-5 / 6-8 / 9-12 (grade_min/grade_max decide either way)
export const SUBJECTS = ['math', 'science', 'ela', 'social_studies', 'us_history', 'world_history', 'civics', 'computer_science'];
const SOURCE_RANK = "(CASE c.source WHEN 'openstax' THEN 0 WHEN 'scienceqa' THEN 0.5 ELSE 1.5 END)";   // textbooks first, web last
const BGE = '@cf/baai/bge-small-en-v1.5';
const BGE_QUERY = 'Represent this sentence for searching relevant passages: ';

export const available = env => Boolean(env && env.K12);
export function studentGrade(env, asked) {
  const g = parseInt(asked ?? (env && env.STUDENT_GRADE), 10);
  return Number.isInteger(g) && g >= 0 && g <= 12 ? g : 7;
}
export const jurisdiction = env => String((env && env.STANDARDS_JURISDICTION) || 'Florida');
const missingTable = e => /no such table/i.test(String(e && e.message || e));
const bandOf = g => (g <= 5 ? 'K-5' : g <= 8 ? '6-8' : '9-12');

// Age suitability (scripts/k12_suitability.py tags every chunk on the family PC): the youngest grade that may see a
// chunk, or blocked for everyone (household block-list). Untagged chunks are shown from 6th grade up, as before the
// tags existed, and hidden from K-5 children until they are tagged (fail closed). The Encyclopedia page uses
// /library and /wiki, which are not filtered by age.
const SUIT_SQL = 'CREATE TABLE IF NOT EXISTS chunk_suitability (chunk_id INTEGER PRIMARY KEY, min_grade INTEGER NOT NULL, blocked INTEGER NOT NULL DEFAULT 0, reasons TEXT, model TEXT, tagged_at TEXT)';
export const UNTAGGED_FROM_GRADE = 6;
let suitReady = null;
async function ensureSuitability(env) {
  if (suitReady === env.K12) return;
  try { await env.K12.prepare(SUIT_SQL).all(); suitReady = env.K12; } catch (e) { /* read-only or busy: the join below still needs the table */ }
}
const SUIT_JOIN = ' LEFT JOIN chunk_suitability s ON s.chunk_id = c.id';
const suitCond = g => ' AND ((s.chunk_id IS NULL AND ' + Number(g) + ' >= ' + UNTAGGED_FROM_GRADE + ') OR (s.blocked = 0 AND s.min_grade <= ' + Number(g) + '))';

async function guarded(fn) {
  try { return await fn(); }
  catch (e) { if (missingTable(e)) return { available: false }; throw e; }
}

// Lexical search (FTS5 with stemming) inside the student's grade window, plus meaning-based search when Vectorize is bound.
export async function search(env, q, opts = {}) {
  if (!available(env)) return { available: false };
  const grade = studentGrade(env, opts.grade), spread = Math.max(0, Math.min(3, Number(opts.spread ?? 1)));
  const subject = SUBJECTS.includes(opts.subject) ? opts.subject : '';
  const limit = Math.max(1, Math.min(20, Number(opts.limit) || 6));
  const cols = 'c.id, c.source, c.title, c.topic, c.subject, c.grade_band, c.grade_min, c.grade_max, c.url, c.license, c.attribution, c.snippet, c.r2_key, c.r2_offset, c.r2_length';
  const window = ' AND c.grade_min <= ?2 AND c.grade_max >= ?3' + (subject ? ' AND c.subject = ?4' : '') + suitCond(grade);
  const binds = [grade + spread, grade - spread].concat(subject ? [subject] : []);
  return guarded(async () => {
    await ensureSuitability(env);
    let lexical = [];
    const match = ftsQuery(q);
    if (match) {
      const sql = 'SELECT ' + cols + ' FROM k12_chunks_fts f JOIN k12_chunks c ON c.id = f.rowid' + SUIT_JOIN + ' WHERE k12_chunks_fts MATCH ?1' + window
        + ' ORDER BY bm25(k12_chunks_fts, 6.0, 3.0, 1.0) + ' + SOURCE_RANK + ' LIMIT ' + (limit * 2);
      lexical = (await env.K12.prepare(sql).bind(match, ...binds).all()).results || [];
    }
    let semantic = [];
    if (env.VEC && env.AI && String(q || '').trim()) {
      try {
        const emb = await env.AI.run(BGE, { text: [BGE_QUERY + String(q).slice(0, 300)] });
        const hits = await env.VEC.query(emb.data[0], { topK: limit * 2 });
        const ids = (hits.matches || []).map(m => Number(m.id)).filter(Number.isInteger).slice(0, 40);
        if (ids.length) {
          const marks = ids.map((_, i) => '?' + (i + binds.length + 1)).join(',');
          const sql = 'SELECT ' + cols + ' FROM k12_chunks c' + SUIT_JOIN + ' WHERE 1=1' + window.replace(/\?(\d)/g, (_, d) => '?' + (Number(d) - 1)) + ' AND c.id IN (' + marks + ')';
          const rows = (await env.K12.prepare(sql).bind(...binds, ...ids).all()).results || [];
          const byId = new Map(rows.map(r => [r.id, r]));
          semantic = ids.map(id => byId.get(id)).filter(Boolean);
        }
      } catch (e) { /* meaning search is a bonus; words-only search still answers */ }
    }
    // Reciprocal-rank fusion: a chunk found both ways rises to the top.
    const score = new Map(), row = new Map();
    [lexical, semantic].forEach(list => list.forEach((r, i) => { score.set(r.id, (score.get(r.id) || 0) + 1 / (60 + i)); row.set(r.id, r); }));
    const results = [...score.keys()].sort((a, b) => score.get(b) - score.get(a)).slice(0, limit).map(id => row.get(id));
    return { available: true, grade, results };
  });
}

export async function chunkText(env, r) {
  if (!env.KR2 || !r) return null;
  const obj = await env.KR2.get(r.r2_key, { range: { offset: r.r2_offset, length: r.r2_length } });
  return obj ? JSON.parse(await obj.text()) : null;
}

export async function chunk(env, id) {
  if (!available(env) || !env.KR2) return { available: false };
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) return { available: true, found: false };
  return guarded(async () => {
    await ensureSuitability(env);
    const r = await env.K12.prepare('SELECT c.id, c.r2_key, c.r2_offset, c.r2_length FROM k12_chunks c' + SUIT_JOIN + ' WHERE c.id = ?1' + suitCond(studentGrade(env))).bind(n).first();
    const body = r && await chunkText(env, r);
    return body ? { available: true, found: true, ...body } : { available: true, found: false };
  });
}

// For the tutor's look_up tool: the best passages at the student's level, as plain text plus a source line.
export async function passages(env, q, opts = {}) {
  const found = await search(env, q, { ...opts, limit: 6 });
  if (!found.available) return { available: false };
  const out = [];
  for (const r of found.results.slice(0, opts.take || 2)) {
    const body = await chunkText(env, r);
    if (body && body.text) out.push({ ...r, text: body.text.replace(/^## /gm, '') });
  }
  return { available: true, grade: found.grade, passages: out };
}

// ---------------------------------------------------------------- standards tree (for FSRS skill codes)
export async function standardsByCodes(env, codes) {
  const list = [...new Set((codes || []).map(c => String(c || '').trim()).filter(c => /^[\w.\-]{2,40}$/.test(c)))].slice(0, 40);
  if (!available(env) || !list.length) return {};
  try {
    const marks = list.map((_, i) => '?' + (i + 1)).join(',');
    const { results } = await env.K12.prepare('SELECT code, description, subject, grade_min, grade_max, jurisdiction, framework FROM k12_standards WHERE is_target = 1 AND code IN (' + marks + ')').bind(...list).all();
    return Object.fromEntries((results || []).map(r => [r.code, r]));
  } catch (e) { return {}; }
}

export async function standardsForGrade(env, grade, opts = {}) {
  if (!available(env)) return [];
  const g = studentGrade(env, grade);
  const subj = SUBJECTS.includes(opts.subject) || opts.subject === 'social_studies' ? opts.subject : '';
  try {
    const { results } = await env.K12.prepare(
      'SELECT code, description, subject, grade_min, grade_max FROM k12_standards WHERE is_target = 1 AND code IS NOT NULL AND jurisdiction LIKE ?1 AND grade_min <= ?2 AND grade_max >= ?2'
      + (subj ? ' AND subject = ?3' : '') + ' ORDER BY subject, code LIMIT ' + Math.min(600, Number(opts.limit) || 400)
    ).bind('%' + (opts.jurisdiction || jurisdiction(env)) + '%', g, ...(subj ? [subj] : [])).all();
    return results || [];
  } catch (e) { return []; }
}

// ---------------------------------------------------------------- practice items (ScienceQA + GSM8K)
export async function practice(env, opts = {}) {
  if (!available(env)) return { available: false };
  const grade = studentGrade(env, opts.grade), n = Math.max(1, Math.min(20, Number(opts.n) || 5));
  const subject = SUBJECTS.includes(opts.subject) ? opts.subject : '';
  const topic = String(opts.topic || '').trim().slice(0, 60);
  return guarded(async () => {
    const binds = [grade];
    let sql = 'SELECT id, source, grade, grade_min, grade_max, grade_band, subject, topic, category, skill, question, choices, answer_index, answer, hint, solution, license FROM k12_practice WHERE grade_min <= ?1 AND grade_max >= ?1';
    if (subject) { binds.push(subject); sql += ' AND subject = ?' + binds.length; }
    if (topic) { binds.push('%' + topic + '%'); sql += ' AND (topic LIKE ?' + binds.length + ' OR skill LIKE ?' + binds.length + ' OR category LIKE ?' + binds.length + ')'; }
    const { results } = await env.K12.prepare(sql + ' ORDER BY random() LIMIT ' + n).bind(...binds).all();
    return { available: true, grade, items: (results || []).map(r => ({ ...r, choices: r.choices ? JSON.parse(r.choices) : null })) };
  });
}

// ---------------------------------------------------------------- live Wikipedia summary (REST)
// Wikimedia asks every client for a User-Agent with contact details; summaries are cached for a day at the edge.
const KID_BLOCK = /\b(porn\w*|erotic\w*|sexual (act|intercourse|position)\w*|fetish\w*|prostitut\w*|suicide method|self-harm method|serial killer|beheading|torture method|gore)\b/i;
export function wikiAgent(env) {
  const contact = String((env && (env.WIKI_CONTACT || env.ALLOWED_ORIGIN)) || '').split(',')[0].trim() || 'private use';
  return 'PAPT-family-tutor/1.1 (' + contact + '; family homework helper) Cloudflare-Workers';
}

async function wikiJson(env, url) {
  const cacheKey = typeof caches !== 'undefined' && caches.default ? new Request('https://papt-cache.invalid/' + encodeURIComponent(url)) : null;
  if (cacheKey) { const hit = await caches.default.match(cacheKey); if (hit) return hit.json(); }
  const r = await fetch(url, { headers: { 'user-agent': wikiAgent(env), 'api-user-agent': wikiAgent(env), accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return r.status === 404 ? { notFound: true } : null;
  const data = await r.json();
  if (cacheKey) await caches.default.put(cacheKey, new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=86400' } }));
  return data;
}

export async function wikiSummary(env, topic, host = 'en.wikipedia.org') {
  const q = String(topic || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!q) return { found: false, reason: 'empty' };
  const summaryUrl = t => 'https://' + host + '/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_')) + '?redirect=true';
  try {
    let s = await wikiJson(env, summaryUrl(q));
    if (!s || s.notFound || !s.extract) {
      // Not an exact title: take the best title match from Wikipedia's own search, then its summary.
      const found = await wikiJson(env, 'https://' + host + '/w/rest.php/v1/search/title?limit=1&q=' + encodeURIComponent(q));
      const key = found && found.pages && found.pages[0] && (found.pages[0].key || found.pages[0].title);
      if (!key) return { found: false, reason: 'no page' };
      s = await wikiJson(env, summaryUrl(key));
      if (!s || !s.extract) return { found: false, reason: 'no page' };
    }
    if (KID_BLOCK.test(s.title + ' ' + s.extract)) return { found: false, reason: 'not for the tutor' };
    const out = {
      found: true, title: String(s.title || q).slice(0, 120), description: String(s.description || '').slice(0, 200),
      extract: String(s.extract).slice(0, 1600), url: (s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page) || 'https://' + host + '/wiki/' + encodeURIComponent(q.replace(/ /g, '_')),
      updated: String(s.timestamp || '').slice(0, 10), disambiguation: s.type === 'disambiguation',
      license: 'Text from Wikipedia, CC BY-SA 4.0.',
    };
    const img = s.thumbnail && s.thumbnail.source;
    if (img && /^https:\/\/upload\.wikimedia\.org\//.test(img)) out.image = String(img).slice(0, 400);
    return out;
  } catch (e) { return { found: false, reason: 'unreachable' }; }
}

// A longer read for the Encyclopedia's Discover tiles: the summary plus the article's sections, as plain text.
// Simple English Wikipedia first (easier reading), English Wikipedia when Simple has no page. Reference-only sections
// are dropped, and the same kid block-list as the summary applies to the whole text.
const SKIP_SECTIONS = /^(references|see also|other websites|related pages|notes|external links|further reading|sources|gallery|bibliography|footnotes|citations)$/i;
export function splitSections(text, maxChars = 7000) {
  const parts = String(text || '').split(/^(={2,6})\s*(.+?)\s*\1\s*$/m);
  const out = [{ heading: '', paras: [] }];
  for (let i = 0; i < parts.length; i++) {
    if (i % 3 === 1) continue;
    if (i % 3 === 2) { out.push({ heading: parts[i].trim(), paras: [] }); continue; }
    out[out.length - 1].paras.push(...parts[i].split(/\n+/).map(t => t.trim()).filter(t => t.length > 1));
  }
  let used = 0;
  const kept = [];
  for (const sec of out) {
    if (SKIP_SECTIONS.test(sec.heading)) continue;
    const paras = [];
    for (const p of sec.paras) { if (used >= maxChars) break; paras.push(p); used += p.length; }
    if (paras.length) kept.push({ heading: sec.heading, paras });
    if (used >= maxChars) break;
  }
  return kept;
}
export async function wikiMore(env, topic) {
  for (const host of ['simple.wikipedia.org', 'en.wikipedia.org']) {
    const s = await wikiSummary(env, topic, host);
    if (s.reason === 'not for the tutor') return { found: false, reason: s.reason };
    if (!s.found || s.disambiguation) continue;
    let sections = [];
    try {
      const j = await wikiJson(env, 'https://' + host + '/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=extracts&explaintext=1&exsectionformat=wiki&titles=' + encodeURIComponent(s.title));
      const page = j && j.query && Array.isArray(j.query.pages) ? j.query.pages[0] : null;
      sections = splitSections(page && page.extract, host.startsWith('simple') ? 7000 : 5000);
    } catch (e) { sections = []; }
    if (KID_BLOCK.test(sections.map(x => x.heading + ' ' + x.paras.join(' ')).join(' '))) return { found: false, reason: 'not for the tutor' };
    if (!sections.length) sections = [{ heading: '', paras: [s.extract] }];
    return Object.assign({}, s, { sections, simple: host.startsWith('simple') });
  }
  return { found: false, reason: 'no page' };
}

// ---------------------------------------------------------------- one entry point for the worker's router
export async function route(env, path, p) {
  if (path === '/k12/search') return search(env, p.get('q'), { grade: p.get('grade'), subject: p.get('subject'), limit: p.get('limit') });
  if (path === '/k12/chunk') return chunk(env, p.get('id'));
  if (path === '/k12/practice') return practice(env, { grade: p.get('grade'), subject: p.get('subject'), topic: p.get('topic'), n: p.get('n') });
  if (path === '/k12/standards') {
    if (!available(env)) return { available: false };
    if (p.get('code')) { const m = await standardsByCodes(env, [p.get('code')]); return { available: true, standard: m[p.get('code')] || null }; }
    const grade = studentGrade(env, p.get('grade'));
    return { available: true, grade, jurisdiction: jurisdiction(env), standards: await standardsForGrade(env, grade, { subject: p.get('subject') }) };
  }
  if (path === '/wiki/more') return wikiMore(env, p.get('topic'));
  if (path === '/wiki/summary') return wikiSummary(env, p.get('topic'), p.get('simple') === '1' ? 'simple.wikipedia.org' : 'en.wikipedia.org');
  return null;
}
export { bandOf };
