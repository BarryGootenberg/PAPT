// Saving a session must still work when the model refuses a forced tool call (tool_choice "tool").
import worker from '../relay/worker.js';
const files = { 'state.json': JSON.stringify({ profile: { nickname: 'Student' }, xp: 0, arenaXp: 0, sessions: 0, mistakes: [], strategies: [] }) };
const b64 = t => Buffer.from(t, 'utf8').toString('base64');
const sent = [];
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('api.anthropic.com')) {
    const body = JSON.parse(init.body); sent.push(body.tool_choice);
    if (body.tool_choice && body.tool_choice.type === 'tool') return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Thinking may not be enabled when tool_choice forces tool use.' } }), { status: 400 });
    return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '...' }, { type: 'text', text: 'Saving.' }, { type: 'tool_use', id: 't', name: 'save_session', input: { class_name: 'Math', mode: 'I am stuck', topic: 'two-step equations', questions: 2, first_try: 1, after_hint: 1, missed: 0, xp: 25, summary: 'Fixed a sign slip.', flagged: '', mistakes: [], strategies: [], skills: [], clicked: [] } }] }), { status: 200 });
  }
  const m = url.match(/repos\/fam\/data\/contents\/(.*)$/);
  if (m) { const path = decodeURIComponent(m[1]); if ((init.method || 'GET') === 'GET') return files[path] == null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ content: b64(files[path]), sha: 's' }), { status: 200 }); files[path] = Buffer.from(JSON.parse(init.body).content, 'base64').toString('utf8'); return new Response('{}', { status: 200 }); }
  throw new Error('unexpected ' + url);
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io', GITHUB_TOKEN: 't', DATA_REPO: 'fam/data' };
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const res = await worker.fetch(new Request('https://relay/wrapup', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hey' }], minutes: 5 }) }), env);
const r = await res.json();
ok(res.status === 200 && r.saved, 'session saves after a refused forced tool call');
ok(sent.length === 2 && sent[0].type === 'tool' && sent[1].type === 'auto', 'retried once with tool_choice auto');
ok(JSON.parse(files['state.json']).sessions === 1 && JSON.parse(files['state.json']).xp === 25, 'XP and session count saved');
