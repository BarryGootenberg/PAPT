// The hand-written Encyclopedia entries (encyclopedia.js): shape, links, classes and the household block-list.
// The weekly batch job adds entries here, so this test is the gate that keeps every new batch clean.
import { readFileSync } from 'node:fs';
import '../encyclopedia.js';
const E = globalThis.PAPT_ENCYCLOPEDIA;
let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const page = readFileSync(new URL('../encyclopedia.html', import.meta.url), 'utf8');
const CLS = [...page.matchAll(/\{ key: '([a-z]+)', name:/g)].map(m => m[1]).filter(k => !['all', 'new', 'discover'].includes(k));
const FIGHT = ['math', 'science', 'ela', 'civics', 'spanish', 'hebrew', 'law', 'cs', 'art', 'money', 'music', 'health', 'pe', 'mix'];
const ids = E.map(e => e.id), idSet = new Set(ids);
ok(E.length >= 100, 'at least 100 entries (' + E.length + ')');
ok(idSet.size === ids.length, 'entry ids are unique');
ok(E.every(e => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)), 'ids are lowercase-with-dashes');
const str = v => typeof v === 'string' && v.trim().length > 0;
ok(E.every(e => str(e.title) && str(e.hook) && str(e.icon) && str(e.ask)), 'every entry has title, hook, icon and ask');
ok(E.every(e => Array.isArray(e.body) && e.body.length >= 2 && e.body.every(str)), 'every entry has at least 2 body paragraphs');
ok(E.every(e => Array.isArray(e.facts) && e.facts.length >= 1 && e.facts.every(str)), 'every entry has at least 1 "Did you know?" fact');
const badCls = E.filter(e => !CLS.includes(e.cls)).map(e => e.id);
ok(!badCls.length, 'every class is a known chip ' + badCls.join(', '));
const badFight = E.filter(e => !FIGHT.includes(e.fight)).map(e => e.id);
ok(!badFight.length, 'every fight is a real Boss Fight class ' + badFight.join(', '));
const broken = E.flatMap(e => (e.related || []).filter(r => !idSet.has(r) || r === e.id).map(r => e.id + '→' + r));
ok(!broken.length, 'every related link points to another real entry ' + broken.join(', '));
const badDate = E.filter(e => e.added !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(e.added)).map(e => e.id);
ok(!badDate.length, '"added" dates are YYYY-MM-DD ' + badDate.join(', '));
const tooLong = E.filter(e => e.body.join(' ').length > 1400).map(e => e.id);
ok(!tooLong.length, 'entries stay short (body under 1,400 characters) ' + tooLong.join(', '));
// Household block-list: no sexual, drug or crime content anywhere in the app (the Law Studies class is the one exception for legal-process words).
const BLOCK = /\b(sex|sexual|porn|nude|naked|drugs?|cocaine|heroin|marijuana|weed|alcohol|beer|vodka|cigarettes?|vape|vaping|murder|gun|guns|shoot(ing)?|suicide|gay|lesbian|lgbt\w*|transgender)\b/i;
const hits = E.filter(e => e.cls !== 'law').filter(e => BLOCK.test([e.title, e.hook, ...e.body, ...e.facts, e.ask].join(' '))).map(e => e.id);
ok(!hits.length, 'no block-listed words outside Law Studies ' + hits.join(', '));
process.exit(bad ? 1 : 0);
