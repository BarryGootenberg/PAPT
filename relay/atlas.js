// World Atlas routes (atlas.html). The event data comes from relay/atlas-data.js, built by scripts/build-atlas.mjs.
//   GET  /atlas/image?e=<event>&i=<image>  one image from the event's fixed list. The first time, the relay downloads it,
//        runs a child-safety check on the picture itself, and keeps it in R2 (KR2, atlas/images/...). A picture that
//        fails the check is never shown and the parent gets one note. Nothing outside the fixed list can be fetched.
//   GET  /atlas/hidden                     images the student hid with 🚩
//   POST /atlas/report  { e, i }           🚩: hides the image at once and tells the parent
//   POST /atlas/check   { e, answers }     "Did you get it?": graded here; a miss is a real gap, so it goes to Skill Rematch
import { EVENTS } from './atlas-data.js';
import { IMAGE_HOSTS } from '../scripts/atlas-lib.mjs';

export const UA = 'PAPT-tutor/1.0 (private family education app; https://github.com/BarryGootenberg/PAPT)';
const MAX_IMAGE = 4_500_000;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const HIDDEN_KEY = 'atlas:hidden';

const SAFETY_TOOL = {
  name: 'image_verdict',
  description: 'Record whether this picture may be shown to a 12-year-old in a school history app.',
  input_schema: { type: 'object', properties: { safe: { type: 'boolean' }, reason: { type: 'string', description: 'Short reason, one sentence.' } }, required: ['safe', 'reason'] },
};
const SAFETY_RULES = 'You check pictures for a strict children\'s history app (age 12). Mark safe=false if the picture shows ANY of: nudity or partial nudity of anyone, ' +
  'including classical statues, paintings, cherubs or allegorical figures; anything sexual or romantic (kissing, embracing couples); drugs, alcohol, smoking or pipes; ' +
  'crime or punishment scenes; violence or fighting, battles, weapons aimed or used, injuries, blood, wounded, dying or dead people or animals; frightening or gory images; ' +
  'hateful symbols or caricatures; or text that is crude or hateful. Maps, documents, portraits of fully clothed people, buildings, coins, tools, clothing and ' +
  'weapons simply displayed as museum objects are fine. When unsure, mark safe=false. Call image_verdict.';

const key = (e, i) => 'atlas/images/' + e + '/' + i;
async function urlTag(url) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
  return [...new Uint8Array(d)].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('');
}
function toBase64(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function find(e, i, events = EVENTS) {
  const ev = events[String(e || '')];
  const im = ev && ev.images[String(i || '')];
  return ev && im ? { ev, im } : null;
}
export async function hiddenList(env) {
  if (!env.KV) return [];
  try { const v = JSON.parse((await env.KV.get(HIDDEN_KEY)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

// Returns { status, body, type } so worker.js can wrap it in a Response with CORS headers.
export async function image(env, params, deps) {
  const hit = find(params.get('e'), params.get('i'), deps.events);
  if (!hit) return { status: 404 };
  const e = params.get('e'), i = params.get('i');
  if ((await hiddenList(env)).includes(e + '/' + i)) return { status: 410 };
  const tag = await urlTag(hit.im.url);
  // v2 verdicts: only a real "unsafe" answer is stored as blocked. (v1 also stored "blocked" when the check gave
  // no answer, which hid safe pictures for good; a v1 "ok" is still trusted, a v1 "blocked" gets one fresh check.)
  const vKey = 'atlas:verdict2:' + e + ':' + i + ':' + tag;
  let verdict = env.KV ? await env.KV.get(vKey) : null;
  if (!verdict && env.KV && (await env.KV.get('atlas:verdict:' + e + ':' + i + ':' + tag)) === 'ok') verdict = 'ok';
  if (verdict === 'blocked') return { status: 410 };
  if (verdict === 'ok' && env.KR2) {
    const obj = await env.KR2.get(key(e, i) + '-' + tag);
    if (obj) return { status: 200, body: obj.body, type: (obj.httpMetadata && obj.httpMetadata.contentType) || 'image/jpeg' };
  }
  // First time (or the copy is gone): download, check, keep.
  let host = '';
  try { host = new URL(hit.im.url).hostname; } catch (err) { /* bad url */ }
  if (!IMAGE_HOSTS.test(host)) return { status: 404 };
  const r = await fetch(hit.im.url, { headers: { 'User-Agent': UA, Accept: 'image/*' }, redirect: 'follow' });
  const type = String(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!r.ok || !TYPES.includes(type)) return { status: 502 };
  const buf = await r.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_IMAGE) return { status: 502 };
  // Fail closed: no verdict, no picture this time. A missing verdict is not a judgment, so nothing is stored and the
  // parent isn't told; the next view checks again. Only a real safe=false answer blocks the picture for good.
  let answer = null;
  try {
    for (let n = 0; n < 2 && !answer; n++) {
      const data = await deps.callClaude(env, {
        max_tokens: 200, tools: [SAFETY_TOOL], tool_choice: { type: 'tool', name: 'image_verdict' },
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: type, data: toBase64(buf) } }, { type: 'text', text: SAFETY_RULES + '\nPicture title: ' + hit.im.title }] }],
      });
      const use = ((data && data.content) || []).find(c => c.type === 'tool_use' && c.name === 'image_verdict');
      if (use && use.input && typeof use.input.safe === 'boolean') answer = use.input;
    }
  } catch (err) { return { status: 503 }; }
  if (!answer) return { status: 503 };
  const safe = answer.safe === true, reason = String(answer.reason || '').slice(0, 200);
  if (!safe) {
    if (env.KV) await env.KV.put(vKey, 'blocked');
    await deps.notifyParent(env, 'safety', 'An Atlas picture was blocked', 'The automatic check stopped this picture before your son saw it: "' + hit.im.title + '" (' + hit.ev.title + '). Reason: ' + reason + ' Nothing to do; tell Claude if you want a replacement.', 'atlas-block-' + e + '-' + i);
    return { status: 410 };
  }
  if (env.KR2) await env.KR2.put(key(e, i) + '-' + tag, buf, { httpMetadata: { contentType: type } });
  if (env.KV) await env.KV.put(vKey, 'ok');
  return { status: 200, body: buf, type };
}

export async function report(env, body, deps) {
  const hit = find(body.e, body.i, deps.events);
  if (!hit) return { ok: false };
  const id = body.e + '/' + body.i;
  const list = await hiddenList(env);
  if (!list.includes(id) && env.KV) { list.push(id); await env.KV.put(HIDDEN_KEY, JSON.stringify(list.slice(-500))); }
  await deps.notifyParent(env, 'safety', 'A picture was hidden in the Atlas', 'Your son tapped 🚩 on "' + hit.im.title + '" (' + hit.ev.title + '). It is hidden now. Tell Claude if it should come back or be replaced.', 'atlas-report-' + id);
  return { ok: true, hidden: true };
}

// answers: { questionId: optionIndex }. Misses go to Skill Rematch (concept gaps the reading was meant to teach).
export async function checkAnswers(env, body, deps) {
  const ev = (deps.events || EVENTS)[String(body.e || '')];
  if (!ev) return { error: 'Unknown event.' };
  const answers = body.answers && typeof body.answers === 'object' ? body.answers : {};
  const results = [];
  let logged = 0;
  for (const [qid, q] of Object.entries(ev.quiz)) {
    if (!(qid in answers)) continue;
    const pick = parseInt(answers[qid], 10);
    const right = pick === q.answer;
    results.push({ id: qid, right, answer: q.answer, explain: q.explain });
    if (!right && Number.isInteger(pick) && q.options[pick] != null && deps.logMistake) {
      const out = await deps.logMistake(env, {
        mode: 'learn_it', subject: 'Civics', error_tag: 'concept_gap',
        skill_code: 'ATLAS.' + body.e + '.' + q.mk,
        skill_name: (ev.title + ': ' + (ev.must_know[q.mk] || '')).slice(0, 90),
        problem_text: q.q + '\nChoices: ' + q.options.join(' | '), wrong_answer: q.options[pick],
      }, { session: 'atlas-' + new Date().toISOString().slice(0, 10) }).catch(() => null);
      if (out && out.ok) logged++;
    }
  }
  return { results, score: results.filter(r => r.right).length, total: results.length, rematch: logged };
}
