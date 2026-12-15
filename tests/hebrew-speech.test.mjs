// Hebrew class read-aloud: every Hebrew question has a Hebrew version that sounds like a modern teacher, not a prayer.
import '../voice.js';
import '../bank.js';
import '../hebrew-speech.js';
import { readFileSync } from 'node:fs';
const V = globalThis.PAPT_VOICE, B = globalThis.PAPT_BANK, H = globalThis.PAPT_HE_SPEAK;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const html = readFileSync(new URL('../bossfight.html', import.meta.url), 'utf8');
const seg = html.slice(html.indexOf('  hebrew: [\n'), html.indexOf('\n  ],\n', html.indexOf('  hebrew: [\n')) + 5);
const built = (0, eval)('({' + seg + '})').hebrew;
const all = [...built, ...B.hebrew].flat();
const missing = all.filter(q => !H[q[1]]).map(q => q[1]);
ok(!missing.length, 'every Hebrew-class question has a Hebrew read-aloud (' + all.length + ' questions)' + (missing.length ? ': missing ' + missing.slice(0, 3).join(' | ') : ''));
const lines = Object.values(H).flat();
const NIK = /[֑-ֽֿ-ׇ]/;   // vowel marks; the maqaf hyphen (U+05BE) is not one
ok(lines.every(t => t.split(/"[^"]*"/).every(p => !NIK.test(p))), 'nikud only on the word being taught (inside quotes), plain modern text everywhere else');
ok(lines.every(t => (t.match(/"/g) || []).length % 2 === 0 && !/[א-ת]"[א-ת]/.test(t)), 'quotes are balanced; abbreviations use ״ so the voice does not split them');
ok(lines.every(t => !/[0-9A-Za-z]/.test(t)), 'no digits or English inside, so the whole line stays in the Hebrew voice');
ok(lines.every(t => V.split(t, 'he').every(p => p.lang === 'he')), 'every line is read by the Hebrew voice');
ok(!/chabad/i.test(html.slice(html.indexOf('function heFor'), html.indexOf('function stopSpeaking'))), 'the Boss Fight never sends Hebrew-class lines through the Chabad respelling');
ok(lines.every(t => !/בקר |הפרוש|מהמטה/.test(t)), 'normal everyday spelling (בוקר, הפירוש), not old short spelling');
const S = globalThis.PAPT_HE_SPOKEN;
ok(Object.values(H).flat().every(t => !/[\u0591-\u05BD\u05BF-\u05C7"]/.test(S(t))), 'the voice gets plain text: no nikud and no quote marks');
ok(S('המילה "יֶלֶד" היא בלשון זכר.') === 'המילה ילד היא בלשון זכר.', 'יֶלֶד goes to the voice as plain ילד, so it is read YE-led (boy), not ye-LED');
ok(S('הָאָח שלי') === 'האח שלי' && S('ילדים') === 'ילדים', 'the fix list only swaps whole words');
ok(/routeVoiceReport/.test(readFileSync(new URL('../relay/worker.js', import.meta.url), 'utf8')) && /voice-report/.test(html), 'the 🚩 Sounds wrong button reaches the parent inbox');
