// Interface language (uiLang): EN / ES / HE dictionaries match key for key, plurals and {placeholders} line up,
// RTL is set before paint, every page loads it, it works offline, and the tutor gets uiLang without it touching the subject.
// This test is the stand-in for TypeScript's "TranslationKeys" check (PAPT ships plain JS, no build step).
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../relay/worker.js';
import { collect } from '../scripts/i18n-phrases.mjs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m); } };

// ---- load the dictionaries the way a browser would
const win = {};
for (const l of ['en', 'es', 'he']) new Function('window', readFileSync('i18n/' + l + '.js', 'utf8'))(win);
const D = win.PAPT_I18N_DICTS;
const holes = v => [...new Set((typeof v === 'string' ? v : Object.values(v).join(' ')).match(/\{\w+\}/g) || [])].sort().join(',');
const enKeys = Object.keys(D.en).sort();
for (const l of ['es', 'he']) {
  const keys = Object.keys(D[l]).sort();
  const missing = enKeys.filter(k => !(k in D[l])), extra = keys.filter(k => !(k in D.en));
  ok(!missing.length, l + ' has every English key' + (missing.length ? ': missing ' + missing.join(', ') : ''));
  ok(!extra.length, l + ' has no keys English lacks' + (extra.length ? ': extra ' + extra.join(', ') : ''));
  for (const k of enKeys) {
    const e = D.en[k], x = D[l][k]; if (x === undefined) continue;
    ok(typeof e === typeof x, `${l} ${k}: same shape (string vs plural set)`);
    if (typeof x === 'string') ok(holes(x) === holes(e), `${l} ${k}: same {placeholders}`);
    else {
      ok(typeof x.other === 'string', `${l} ${k}: plural set has "other"`);
      ok(holes(x.other) === holes(e.other), `${l} ${k}: "other" keeps the same {placeholders}`);
      ok(Object.values(x).every(v => holes(v).split(',').every(h => !h || holes(e.other).includes(h))), `${l} ${k}: no placeholder English lacks`);
    }
    ok((typeof x === 'string' ? x : x.other).trim().length > 0, `${l} ${k}: not empty`);
  }
}
ok(Object.values(D.he).every(v => /[א-ת]/.test(typeof v === 'string' ? v : v.other)), 'every Hebrew string has Hebrew letters (nothing left in English)');
ok(!Object.values(D.he).some(v => /[֑-ׇ]/.test(typeof v === 'string' ? v : Object.values(v).join(''))), 'Hebrew UI text has no nikud');

// ---- the engine, in a fake browser
function boot(saved, navLangs) {
  const store = { 'papt-ui-lang-v1': saved };
  const cls = new Set(), events = [];
  const html = { lang: '', dir: '', dataset: {}, classList: { add: c => cls.add(c), remove: c => cls.delete(c) } };
  const els = [];
  const doc = { documentElement: html, head: { appendChild() {} }, createElement: () => ({}), addEventListener: (n, f) => { if (n === 'DOMContentLoaded') doc._ready = f; },
    querySelectorAll: sel => els.filter(e => e.attrs[sel.slice(1, -1)] !== undefined) };
  const w = Object.assign({}, win, { document: doc, navigator: { languages: navLangs || ['en-US'] }, setTimeout() {},
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    addEventListener() {}, dispatchEvent: e => events.push(e), CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o.detail; } } });
  new Function('window', 'globalThis', readFileSync('i18n.js', 'utf8'))(w, w);
  const el = attrs => { const e = { attrs, textContent: '', getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; } }; els.push(e); return e; };
  return { I: w.PAPT_I18N, html, cls, events, store, el, ready: () => doc._ready && doc._ready() };
}
let b = boot('he');
ok(b.html.dir === 'rtl' && b.html.lang === 'he', 'Hebrew sets <html dir="rtl" lang="he"> before the body exists');
ok(b.cls.has('i18n-pending'), 'non-English hides the body until text is swapped (no flash of English)');
const btn = b.el({ 'data-i18n': 'composer.send' }), box = b.el({ 'data-i18n-attr': 'placeholder:composer.placeholder|aria-label:composer.aria' });
b.ready();
ok(btn.textContent === D.he['composer.send'] && box.attrs.placeholder === D.he['composer.placeholder'] && box.attrs['aria-label'] === D.he['composer.aria'], 'tagged text and attributes are swapped');
ok(!b.cls.has('i18n-pending'), 'body is shown once swapped');
ok(b.I.t('streak.days', { count: 1 }) === 'יום אחד ברצף' && b.I.t('streak.days', { count: 2 }) === 'יומיים ברצף' && b.I.t('streak.days', { count: 7 }) === '7 ימים ברצף', 'Hebrew plurals: one / two (dual) / other');
ok(b.I.t('quests.left', { count: 0 }) === D.he['quests.left'].zero, 'zero form');
ok(b.I.t('no.such.key') === 'no.such.key', 'unknown key shows the key, never blank');
b.I.setLang('es');
ok(b.html.dir === 'ltr' && b.html.lang === 'es' && btn.textContent === D.es['composer.send'], 'switching to Spanish flips back to LTR and repaints');
ok(b.store['papt-ui-lang-v1'] === 'es' && b.events.some(e => e.type === 'papt:langchange' && e.detail.lang === 'es'), 'choice is saved and papt:langchange fires');
ok(b.I.t('streak.days', { count: 1 }) === '1 día seguido' && b.I.t('streak.days', { count: 3 }) === '3 días seguidos', 'Spanish plurals');
ok(b.I.t('boss.hits', { count: 1000000 }) === 'Quedan 1,000,000 golpes' || b.I.t('boss.hits', { count: 1000000 }).startsWith('Quedan'), 'Spanish "many" falls back to "other"');
ok(!b.I.setLang('fr') && b.I.lang() === 'es', 'unknown language is refused');
ok(boot(null, ['he-IL']).I.lang() === 'he' && boot(null, ['iw']).I.lang() === 'he' && boot(null, ['es-MX']).I.lang() === 'es' && boot(null, ['fr-FR']).I.lang() === 'en', 'first visit follows the device language, else English');
ok(!boot('en').cls.has('i18n-pending'), 'English never hides the body');

// ---- every page loads it in <head>, before the body; offline copy keeps it
const sw = readFileSync('sw.js', 'utf8');
for (const f of readdirSync('.').filter(f => f.endsWith('.html') && f !== '404.html')) {   // 404.html only forwards invite links
  const s = readFileSync(f, 'utf8'), head = s.slice(0, s.indexOf('</head>'));
  ok(['i18n/en.js', 'i18n/es.js', 'i18n/he.js', 'i18n.js'].every(x => head.includes(`<script src="${x}"></script>`)) && head.indexOf('i18n/en.js') < head.indexOf('src="i18n.js"'), f + ' loads the dictionaries then i18n.js in <head>');
}
for (const x of ['i18n.js', 'i18n/en.js', 'i18n/es.js', 'i18n/he.js']) ok(sw.includes(`'${x}'`), 'offline copy keeps ' + x);

// ---- home: tagged keys exist, modes no longer depend on English text, chat sends uiLang
const home = readFileSync('index.html', 'utf8');
const used = [...home.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]).concat([...home.matchAll(/data-i18n-attr="([^"]+)"/g)].flatMap(m => m[1].split('|').map(p => p.split(':')[1])));
const bad = used.filter(k => !(k in D.en));
ok(used.length > 30 && !bad.length, 'every key the home uses exists (' + used.length + ')' + (bad.length ? ': ' + bad.join(', ') : ''));
ok(!home.includes("startsWith('Check my work')"), 'Check My Work is found by its class, not its English words');
ok(/uiLang: window\.PAPT_I18N \? PAPT_I18N\.lang\(\) : 'en'/.test(home), 'chat sends uiLang');
ok(readFileSync('theme.js', 'utf8').includes('lang-opt'), 'language picker is in the Make it yours sheet');
ok(readFileSync('nav.js', 'utf8').includes('inset-inline-start'), 'Back/Home buttons mirror in RTL');

// ---- page text (phrase tables): every phrase the pages show has Spanish and Hebrew, same {placeholders}
const PH = {};
for (const l of ['es', 'he']) { const w = {}; new Function('window', readFileSync('i18n/phrases.' + l + '.js', 'utf8'))(w); PH[l] = w.PAPT_I18N_PHRASES[l]; }
const C = collect('.');
const holesOf = v => [...new Set(String(v).match(/\{\w+\}/g) || [])].sort().join(',');
for (const l of ['es', 'he']) {
  const miss = C.plain.filter(p => typeof PH[l][p] !== 'string');
  ok(!miss.length, l + ': every page phrase has a translation (' + C.plain.length + ')' + (miss.length ? ': missing ' + miss.slice(0, 12).map(m => JSON.stringify(m) + ' in ' + C.where.get(m)).join('; ') : ''));
  const badHoles = C.plain.filter(p => typeof PH[l][p] === 'string' && holesOf(PH[l][p]) !== holesOf(p));
  ok(!badHoles.length, l + ': phrase {placeholders} match English' + (badHoles.length ? ': ' + badHoles.slice(0, 5).join(' | ') : ''));
  const pmiss = C.plural.filter(p => !PH[l][p.other] || typeof PH[l][p.other] !== 'object' || !PH[l][p.other].other);
  ok(!pmiss.length, l + ': every plural phrase has a plural set' + (pmiss.length ? ': ' + pmiss.map(p => p.other).join(' | ') : ''));
}
ok(Object.values(PH.he).every(v => /[א-ת]/.test(typeof v === 'string' ? v : v.other) || /^[^A-Za-z]*$/.test(typeof v === 'string' ? v : v.other) || /^(PAPT|El Campeón|Algebra|Grade 7|Comprehensive|Language Arts 2|Life Science|¡No|Cristiano|Español)/.test(typeof v === 'string' ? v : v.other)), 'Hebrew phrases are in Hebrew (course names and names excepted)');
ok(!/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/.test(JSON.stringify(PH.he)), 'Hebrew phrases have no nikud (the maqaf hyphen is fine)');
for (const p of ['Next →', 'Ready check →', '← Back', '← All entries']) ok(!/[→←]/.test(PH.he[p]) || PH.he[p].includes(p.includes('→') ? '←' : '→'), 'Hebrew arrow points the reading way: ' + p);

// tx() and data-tx in the engine
b = boot('he');
Object.assign(b.I, {}); globalThis.__ph = PH;
{
  const w2 = {}; const store = { 'papt-ui-lang-v1': 'he' };
  const html = { dataset: {}, classList: { add() {}, remove() {} } };
  const els = [];
  const doc = { documentElement: html, head: { appendChild() {} }, createElement: () => ({}), addEventListener: (n, f) => { if (n === 'DOMContentLoaded') doc._ready = f; },
    querySelectorAll: sel => els.filter(e => e.attrs[sel.slice(1, -1)] !== undefined) };
  Object.assign(w2, { PAPT_I18N_DICTS: win.PAPT_I18N_DICTS, PAPT_I18N_PHRASES: { he: PH.he, es: PH.es }, document: doc, navigator: { languages: ['he'] }, setTimeout() {},
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, addEventListener() {}, dispatchEvent() {}, CustomEvent: class { constructor(t, o) { this.detail = o.detail; } } });
  new Function('window', 'globalThis', readFileSync('i18n.js', 'utf8'))(w2, w2);
  const T = w2.PAPT_I18N;
  ok(T.tx('Next round') === PH.he['Next round'], 'tx() finds a phrase');
  ok(T.tx('Round {n} of {total}', { n: 3, total: 10 }) === 'סיבוב 3 מתוך 10', 'tx() fills placeholders');
  ok(T.tx({ one: '{count} question', other: '{count} questions' }, { count: 2 }) === 'שתי שאלות' && T.tx({ one: '{count} question', other: '{count} questions' }, { count: 7 }) === '7 שאלות', 'tx() plural sets use Hebrew dual');
  ok(T.tx('Not in any table {x}', { x: 1 }) === 'Not in any table 1', 'tx() falls back to English');
  const mk = (attrs, text, kids) => { const e = { attrs, textContent: text, children: kids || [], getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; } }; els.push(e); return e; };
  const h2 = mk({ 'data-tx': '' }, '\n   Choose your fighter  ');
  const inp = mk({ 'data-tx-attr': 'placeholder|aria-label', placeholder: 'Search the archive', 'aria-label': 'Search the archive' }, '');
  const filled = mk({ 'data-tx': '' }, 'Weekly Raid Boss', [{}]);
  T.applyDom();
  ok(h2.textContent === PH.he['Choose your fighter'], 'data-tx swaps text (whitespace ignored)');
  ok(inp.attrs.placeholder === PH.he['Search the archive'] && inp.attrs['aria-label'] === PH.he['Search the archive'], 'data-tx-attr swaps attributes');
  ok(filled.textContent === 'Weekly Raid Boss', 'data-tx leaves an element a script has filled with children');
  h2.textContent = 'Next round'; T.applyDom();
  ok(h2.textContent === PH.he['Next round'], 'data-tx re-reads text a script changed');
  T.setLang('es', { noReload: true });
  ok(h2.textContent === PH.es['Next round'], 'switching language re-translates from the English source');
}
// no English left in Boss Fight's tables: the data lines are wrapped
const bf = readFileSync('bossfight.html', 'utf8');
ok(/open: tx\('Ready for a friendly match\?'\)/.test(bf) && /tag: tx\('Every problem bends to her rule\. Solve or kneel\.'\)/.test(bf), 'Boss Fight taunts and final bosses go through tx()');
ok(/data-i18n-attr="title:perk\.shield"/.test(bf) && /PAPT_I18N\.t\('perk\.hint'\)/.test(bf), 'perk keys are wired in Boss Fight');
ok(/localizeReport/.test(home) && /'digest\.sessions'/.test(home) && /'digest\.talk'/.test(home), 'weekly report shows its fixed parts through the digest keys');
ok(!/"value"/.test('') && /<option data-tx value="Grade 7 Math">/.test(home), 'translated options keep their English value');

for (const f of readdirSync('.').filter(f => f.endsWith('.html')).concat(['atlas.js', 'atlas-places.js', 'atlas-globe.js']))
  ok(!/\]\s*\.map\(\s*\w+\s*=>\s*tx\(\s*\w+\s*\)\s*\)/.test(readFileSync(f, 'utf8')), f + ': no tx() over a literal list (wrap each item so the translation check sees it)');
ok(/html\[dir="rtl"\] \.eq/.test(readFileSync('theme.css', 'utf8')) && /unicode-bidi:plaintext/.test(readFileSync('theme.css', 'utf8')), 'math stays left to right and lesson content keeps its own direction in Hebrew');
// ---- relay: uiLang reaches the tutor as how to TALK, not what to teach
const calls = [];
globalThis.fetch = async (url, init) => {
  if (String(url).includes('api.anthropic.com')) { calls.push(JSON.parse(init.body)); return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }), { status: 200 }); }
  throw new Error('unexpected ' + url);
};
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', ALLOWED_ORIGIN: 'https://x.io' };
const chat = uiLang => worker.fetch(new Request('https://relay/chat', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' },
  body: JSON.stringify({ messages: [{ role: 'user', content: 'what is a predicate?' }], state: { profile: {} }, uiLang }) }), env);
const langBlock = c => c.system.find(x => /INTERFACE LANGUAGE/.test(x.text));
await chat('he'); let blk = langBlock(calls.at(-1));
ok(blk && /Hebrew/.test(blk.text) && /stay in English/.test(blk.text) && /never the subject/.test(blk.text), 'Hebrew UI: tutor talks Hebrew, English lesson material stays English');
ok(calls.at(-1).system[0].cache_control, 'the cached tutor rules block is untouched');
await chat('es'); blk = langBlock(calls.at(-1));
ok(blk && /Spanish/.test(blk.text) && /Hebrew class words stay in Hebrew/.test(blk.text), 'Spanish UI: tutor talks Spanish, Hebrew class stays Hebrew');
await chat('en'); ok(!langBlock(calls.at(-1)), 'English adds nothing (old behaviour kept)');
await chat('<script>'); ok(!langBlock(calls.at(-1)), 'junk uiLang is ignored');


// /quiz: hints follow uiLang, questions and keys don't
const quizCall = async uiLang => {
  calls.length = 0;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('api.anthropic.com')) {
      const b = JSON.parse(init.body); calls.push(b);
      return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'q', name: 'save_quiz', input: { questions: [1, 2, 3].map(i => ({ class_name: 'Math', skill: 'Ratios', question: 'Q' + i + '?', right: 'a' + i, wrong: ['b', 'c', 'd'], hint: '' })) } }] }), { status: 200 });
    }
    throw new Error('unexpected ' + url);
  };
  const r = await worker.fetch(new Request('https://relay/quiz', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' },
    body: JSON.stringify({ n: 3, uiLang, state: { profile: {}, mistakes: [{ class: 'Math', skill: 'Ratios', kind: 'concept' }] } }) }), env);
  return { out: await r.json(), prompt: calls[0].messages[0].content[0].text };
};
let q = await quizCall('he');
ok(/APP LANGUAGE: Hebrew\. Write every "hint" in Hebrew/.test(q.prompt) && /Keep the question, the right and wrong answers, class_name and skill/.test(q.prompt), '/quiz: Hebrew UI asks for Hebrew hints, keeps questions and keys');
ok(q.out.questions && q.out.questions[0].hint === 'תקרא כל תשובה לאט ותפסול את אלה שאתה יודע שהן לא נכונות.', '/quiz: empty hint falls back in Hebrew');
q = await quizCall('es'); ok(/APP LANGUAGE: Spanish/.test(q.prompt), '/quiz: Spanish UI asks for Spanish hints');
q = await quizCall('en'); ok(!/APP LANGUAGE/.test(q.prompt) && /Read each choice slowly/.test(q.out.questions[0].hint), '/quiz: English unchanged');

// /wrapup: the summary follows uiLang, skill names stay English
const wrapCall = async uiLang => {
  calls.length = 0;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('api.anthropic.com')) { calls.push(JSON.parse(init.body)); return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'w', name: 'save_session', input: { class_name: 'Math', mode: 'learn', topic: 'Ratios', questions: 1, first_try: 1, after_hint: 0, missed: 0, xp: 5, summary: 's', skills: [], mistakes: [] } }] }), { status: 200 }); }
    throw new Error('unexpected ' + url);
  };
  await worker.fetch(new Request('https://relay/wrapup', { method: 'POST', headers: { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hello' }], minutes: 3, uiLang, state: { profile: {} } }) }), env);
  const last = calls[0].messages.at(-1).content.map(b => b.text || '').join('');
  return last;
};
let w = await wrapCall('he');
ok(/APP LANGUAGE: Hebrew\. Write "summary" and each "clicked" line in Hebrew\. Keep class_name, topic, mode, every skill name/.test(w), '/wrapup: Hebrew UI writes the summary in Hebrew, skill names English');
w = await wrapCall('en'); ok(!/APP LANGUAGE/.test(w), '/wrapup: English unchanged');

// Skill keys and logs never use the translated class name (a Hebrew screen once turned every key into X.class.*).
{
  const bfs = readFileSync('bossfight.html', 'utf8');
  ok(/function roundClass[\s\S]{0,200}CLASS_EN\(s\)/.test(bfs) && !/function roundClass[\s\S]{0,200}CLASS_NAME\(s\)/.test(bfs), 'Boss Fight skill keys use the fixed English class name');
  ok(/r\.cls = CLASS_EN\(s\)/.test(bfs), 'mix rounds store the English class name');
}
// The spoken hint follows the app language around an English question, and each sentence gets its own voice.
{
  const vm = await import('node:vm');
  const sb = { window: {}, navigator: {} }; sb.globalThis = sb;
  vm.runInNewContext(readFileSync('voice.js', 'utf8'), sb);
  const V = sb.window.PAPT_VOICE, bfs = readFileSync('bossfight.html', 'utf8');
  const es = /es: \['([^']+)', '([^']+)'/.exec(bfs), he = /he: \['([^']+)', '([^']+)'/.exec(bfs);
  ok(es && he, 'the hint intro has Spanish and Hebrew wording');
  const langs = t => V.split(t).map(p => p.lang).join(',');
  ok(langs(es[1] + ' What is 20% of 50? ' + es[2] + ' Find 10% first.') === 'es,en,es,en', 'Spanish intro: Spanish voice for the frame, English voice for the question and hint');
  ok(langs(he[1] + ' What is 20% of 50? ' + he[2] + ' Find 10% first.') === 'he,en,he,en', 'Hebrew intro: Hebrew voice for the frame, English voice for the question and hint');
}
// Hebrew for a girl: same English keys as the Hebrew table, same placeholders, and tx() uses it only for a girl.
{
  const vm = await import('node:vm');
  const load = (files, store) => {
    const sb = { window: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, navigator: { languages: ['he'] } };
    sb.window = sb; sb.globalThis = sb;
    for (const f of files) vm.runInNewContext(readFileSync(f, 'utf8'), sb);
    return sb;
  };
  const base = load(['i18n/phrases.he.js', 'i18n/phrases.he-f.js'], {});
  const he = base.PAPT_I18N_PHRASES.he, f = base.PAPT_I18N_PHRASES.he_f;
  const ph = t => (String(t).match(/\{\w+\}/g) || []).sort().join();
  ok(Object.keys(f).length >= 80 && Object.keys(f).every(k => k in he), 'every feminine phrase is also in the Hebrew table');
  ok(Object.keys(f).every(k => ph(f[k]) === ph(he[k])), 'feminine phrases keep the same {placeholders}');
  ok(Object.keys(f).every(k => !/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/.test(f[k])), 'feminine phrases have no nikud (the maqaf hyphen is fine)');
  const run = gender => {
    const store = { 'papt-ui-lang-v1': 'he' }; if (gender) store['papt-ui-gender-v1'] = gender;
    const sb = load(['i18n/en.js', 'i18n/es.js', 'i18n/he.js', 'i18n/phrases.he.js', 'i18n/phrases.he-f.js', 'i18n.js'], store);
    return sb.PAPT_I18N.tx('Choose your fighter');
  };
  ok(run('girl') === f['Choose your fighter'] && run('') === he['Choose your fighter'] && run('girl') !== run(''), 'tx() uses the feminine Hebrew only for a girl');
}
console.log(fail ? `i18n: ${fail} failed` : `i18n: ${pass} passed`);
if (fail) process.exit(1);
