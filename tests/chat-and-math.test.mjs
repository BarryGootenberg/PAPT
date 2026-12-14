import worker from '../relay/worker.js';
const calls = []; let script = [];
globalThis.fetch = async (url, init) => {
  if (String(url).includes('api.anthropic.com')) {
    const body = JSON.parse(init.body); calls.push(body);
    const next = script.shift();
    return new Response(JSON.stringify(next), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (String(url).includes('wikipedia')) return new Response(JSON.stringify({ query: { pages: [{ title: 'Ratio', extract: 'A ratio compares.', index: 1 }] } }), { status: 200 });
  throw new Error('unexpected ' + url);
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io' };
const req = (path, body) => new Request('https://relay' + path, { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' }, body: JSON.stringify(body) });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const msg = { messages: [{ role: 'user', content: 'I got x = 2 for 3(x-4)=18, check it' }], state: { profile: {}, xp: 40, arenaXp: 95 } };

// 1) code check paused, then continued with same container, then final reply. Narration before the check is hidden.
script = [
  { stop_reason: 'pause_turn', container: { id: 'c1' }, content: [{ type: 'text', text: 'Let me run that.' }, { type: 'server_tool_use', id: 's1', name: 'bash_code_execution', input: {} }] },
  { stop_reason: 'end_turn', container: { id: 'c1' }, content: [{ type: 'bash_code_execution_tool_result', tool_use_id: 's1', content: {} }, { type: 'text', text: 'Looks like an Execution Slip on line 2.' }] },
];
let r = await (await worker.fetch(req('/chat', msg), env)).json();
ok(r.reply === 'Looks like an Execution Slip on line 2.', 'pause_turn continues and only the final words reach him: ' + JSON.stringify(r.reply));
ok(calls[1].container === 'c1' && calls[1].messages.at(-1).role === 'assistant', 'continuation reuses the container and hands the paused turn back');
ok(calls[0].tools.some(t => t.type === 'code_execution_20250825') && calls[0].tools.some(t => t.name === 'look_up'), 'both tools offered');
ok(!('container' in calls[0]), 'first call has no container field');
ok(/Total XP, tutor plus Boss Fight arena: 135/.test(calls[0].system[1].text), 'tutor sees shared XP (135)');
ok(/CHECK WITH CODE/.test(calls[0].system[0].text), 'rule present');

// 2) look-up (client tool) mixed with a code check
calls.length = 0;
script = [
  { stop_reason: 'tool_use', container: { id: 'c2' }, content: [{ type: 'server_tool_use', id: 's2', name: 'bash_code_execution', input: {} }, { type: 'tool_use', id: 't1', name: 'look_up', input: { shelf: 'simple', query: 'ratio' } }] },
  { stop_reason: 'end_turn', content: [{ type: 'bash_code_execution_tool_result', tool_use_id: 's2', content: {} }, { type: 'text', text: 'Simple Wikipedia says a ratio compares two amounts.' }] },
];
r = await (await worker.fetch(req('/chat', msg), env)).json();
ok(r.sources.length === 1 && calls[1].messages.at(-1).content[0].type === 'tool_result' && calls[1].container === 'c2', 'look-up answered alongside code check');

// 3) plain answer, no tools
calls.length = 0;
script = [{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi! I am an AI tutor.' }] }];
r = await (await worker.fetch(req('/chat', msg), env)).json();
ok(r.reply === 'Hi! I am an AI tutor.' && calls.length === 1, 'plain reply works');

// 4) runaway pausing stops after 8 calls
calls.length = 0;
script = Array.from({ length: 10 }, () => ({ stop_reason: 'pause_turn', content: [{ type: 'server_tool_use', id: 's', name: 'bash_code_execution', input: {} }] }));
r = await (await worker.fetch(req('/chat', msg), env)).json();
ok(calls.length === 8 && typeof r.reply === 'string', 'stops after 8 calls, still answers: ' + r.reply);

// 5) quiz: checks with code, then saves
calls.length = 0;
const q = { class_name: 'Math', skill: 'Percents', question: 'What is 20% of 50?', right: '10', wrong: ['5', '20', '25'], hint: 'Find 10% first.' };
script = [
  { stop_reason: 'pause_turn', container: { id: 'q1' }, content: [{ type: 'server_tool_use', id: 's3', name: 'bash_code_execution', input: {} }] },
  { stop_reason: 'tool_use', content: [{ type: 'bash_code_execution_tool_result', tool_use_id: 's3', content: {} }, { type: 'tool_use', id: 'u1', name: 'save_quiz', input: { questions: [q, q, q] } }] },
];
r = await (await worker.fetch(req('/quiz', { n: 3, state: { mistakes: [{ class: 'Math', skill: 'Percents', kind: 'x', fixed: false }] } }), env)).json();
ok(r.questions && r.questions.length === 3 && calls.length === 2 && calls[1].container === 'q1', 'quiz verified with code then saved');

// 6) quiz falls back if the writer never saves
calls.length = 0;
script = [
  { stop_reason: 'end_turn', content: [{ type: 'text', text: 'done' }] },
  { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u2', name: 'save_quiz', input: { questions: [q, q, q] } }] },
];
r = await (await worker.fetch(req('/quiz', { n: 3, state: { mistakes: [{ class: 'Math', skill: 'Percents', kind: 'x', fixed: false }] } }), env)).json();
ok(r.questions && r.questions.length === 3 && calls[1].tool_choice && calls[1].tool_choice.name === 'save_quiz', 'quiz fallback works');

// 7) /xp without data repo
r = await (await worker.fetch(req('/xp', { add: 95 }), env)).json();
ok(r.data === false && r.add === 95, '/xp answers without a data repo');
