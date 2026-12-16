// Voice input (stt.js): on-device only, never uploads or sends, EN/ES/HE + RTL, wired into the home composer.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m); } };

const SRC = readFileSync('stt.js', 'utf8');
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function load(extra = {}) {
  const listeners = {};
  const document = {
    documentElement: { lang: extra.lang || 'en' }, readyState: 'complete',
    querySelectorAll: () => [], addEventListener(t, f) { listeners[t] = f; },
  };
  const window = { document, ...extra.window };
  window.self = window; window.top = extra.framed ? {} : window;
  vm.runInNewContext(SRC, { window, document, Intl, Promise, setTimeout, clearTimeout, Event: class {} });
  return window.PAPT_STT;
}
class Local { constructor() { this.processLocally = false; } }

// Privacy
for (const bad of ['getUserMedia', 'MediaRecorder', 'AudioContext', 'createMediaStreamSource', 'fetch(', 'XMLHttpRequest',
  'WebSocket', 'sendBeacon', 'EventSource', 'new Blob', 'FormData', 'postMessage'])
  ok(!CODE.includes(bad), 'stt.js never uses ' + bad);
ok(/processLocally\s*=\s*true/.test(CODE), 'asks for on-device recognition');
ok(/allowCloudFallback:\s*true/.test(CODE), 'falls back to the browser speech service where on-device is not possible (decided Dec 16 2026)');
ok(/SR\.install\(\{ langs: \[locale\], processLocally: true \}\)/.test(CODE) && /if \(s === 'available'\) return 'local'/.test(CODE), 'on-device first; a downloadable pack is installed (still on-device) before falling back');
ok(/interimResults\s*=\s*true/.test(CODE) && /continuous\s*=\s*false/.test(CODE), 'live interim text, stops after one utterance');
ok(!/\.submit\(|requestSubmit|\.click\(\)/.test(CODE), 'never sends for the student');

// Where the mic shows
ok(load().isSupported() === false, 'no Web Speech (Firefox): mic hidden');
ok(load({ window: { webkitSpeechRecognition: class {} } }).isSupported() === true, 'no on-device support (many phones): mic still shows, using the browser speech service');
ok(load({ window: { SpeechRecognition: Local } }).isSupported() === true, 'on-device Chrome/Edge: mic shows');
const framed = load({ framed: true, window: { SpeechRecognition: Local } });
ok(framed.isSupported() === false && framed.attach({}) === null, 'does nothing inside an iframe (Build Studio)');

// Language routing
const { resolveLang, joinText, LOCALES, FALLBACK } = load()._internals;
ok(JSON.stringify(LOCALES) === JSON.stringify({ en: 'en-US', es: 'es-US', he: 'he-IL' }), 'en-US / es-US / he-IL');
ok(resolveLang({ uiLang: 'en' }) === 'en', 'falls back to the UI language');
ok(resolveLang({ uiLang: 'en', subjectLang: 'he' }) === 'he', 'Hebrew lesson on an English UI listens in Hebrew');
ok(resolveLang({ uiLang: 'he', bodyLang: 'es', subjectLang: 'he' }) === 'es', 'page subject beats setSubjectLang');
ok(resolveLang({ uiLang: 'en', textareaLang: 'he-IL', bodyLang: 'es' }) === 'he', 'textarea data-stt-lang beats the page');
ok(resolveLang({ uiLang: 'en', textareaLang: 'he', override: 'es' }) === 'es', 'the EN/ES/HE pill wins');
ok(resolveLang({ uiLang: 'fr' }) === 'en', 'unknown language falls back to English');

// Spacing across RTL/LTR
ok(joinText('', '  hola  mundo ', '').value === 'hola mundo', 'trims and collapses spaces');
ok(joinText('x =', '5', '').value === 'x = 5', 'adds one space between words');
ok(joinText('Answer: (', 'twelve', ')').value === 'Answer: (twelve)', 'no space inside brackets');
ok(joinText('שלום', 'עולם', '.').value === 'שלום עולם.', 'Hebrew spacing and punctuation');
ok(joinText('The word is "', 'ילד', '"').value === 'The word is "ילד"', 'Hebrew inside English quotes');
ok(joinText('abc', '', 'def').value === 'abcdef', 'nothing said leaves the text alone');

// Strings
const need = ['stt.micLabel', 'stt.stopLabel', 'stt.listening', 'stt.packMissing', 'stt.micBlocked', 'stt.errorFallback', 'stt.langLabel', 'stt.installing'];
for (const l of ['en', 'es', 'he']) {
  ok(JSON.stringify(Object.keys(FALLBACK[l]).sort()) === JSON.stringify([...need].sort()), l + ' has every stt.* string');
  ok(need.every(k => JSON.stringify(FALLBACK[l][k].match(/\{\w+\}/g)) === JSON.stringify(FALLBACK.en[k].match(/\{\w+\}/g))), l + ' keeps the {placeholders}');
}
ok(Object.values(FALLBACK.he).every(v => !/[֑-ׇ]/.test(v)), 'Hebrew strings have no nikud');
const css = (CODE.match(/var css =[\s\S]*?;\n/) || [''])[0];
ok(css.length > 100 && !/(margin|padding|border)-(left|right)|[^-](left|right)\s*:|text-align:\s*(left|right)/.test(css), 'mic styles use logical properties (flip in Hebrew)');

// Wiring
const home = readFileSync('index.html', 'utf8'), sw = readFileSync('sw.js', 'utf8');
ok(home.includes('<script src="stt.js" defer></script>'), 'home loads stt.js');
const ta = (home.match(/<textarea id="text"[^>]*>/) || [''])[0];
ok(/\bdata-stt\b/.test(ta) && ta.includes('dir="auto"') && ta.includes('data-stt-send="send"'), 'composer textarea has data-stt, dir="auto" and the Send hook');
ok(sw.includes("'stt.js'"), 'offline copy keeps stt.js');

console.log(fail ? `stt: ${fail} failed` : `stt: ${pass} passed`);
if (fail) process.exit(1);
