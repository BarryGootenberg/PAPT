// Prayers: Christian prayers in both languages, Jewish blessings (Chabad) with nikud, transliteration and English.
import '../prayers-data.js';
const D = globalThis.PAPT_PRAYERS;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const plain = s => String(s).replace(/[֑-ׇ]/g, '').replace(/־/g, ' ');

ok(D.christian.every(p => p.text.en && p.text.es && p.title.en && p.title.es), 'every Christian prayer has English and Spanish');
ok(D.christian.every(p => ['both', 'catholic', 'christian'].includes(p.tradition)), 'every Christian prayer is tagged Catholic, Christian or both');
const ids = new Set(D.christian.map(p => p.id));
ok(D.rosary.steps.en.concat(D.rosary.steps.es).every(([, id]) => ids.has(id)), 'every Rosary step links to a real prayer');
ok(D.rosary.mysteries.flatMap(m => m.days).sort().join() === '0,1,2,3,4,5,6', 'Rosary mysteries cover every day of the week once');
ok(/thine is the kingdom/.test(D.christian.find(p => p.id === 'our-father-christian').text.en) && !/thine is the kingdom/.test(D.christian.find(p => p.id === 'our-father-catholic').text.en), "Lord's Prayer ending differs by tradition");

const NIKUD = /[ְ-ּ]/;
let lines = 0; const bad = [];
for (const p of D.jewish) for (const l of p.lines) {
  lines++;
  if (typeof l.he !== 'string' || !NIKUD.test(l.he) || !l.tr || !l.en) bad.push(p.id);
  if (/[א-ת]/.test(l.tr) || /\b[b-df-hj-np-tv-z]{4,}\b/i.test(l.tr)) bad.push(p.id + ' transliteration');
  if (/^בָּרוּךְ/.test(l.he) && /הַגָּפֶן/.test(l.he) && !/פרי הגפן/.test(plain(l.he))) bad.push(p.id + ' wine blessing is missing "borei pri"');
}
ok(lines >= 70 && !bad.length, 'every Jewish line has Hebrew with nikud, transliteration and English' + (bad.length ? ': ' + bad.join(', ') : ''));
const get = id => D.jewish.find(p => p.id === id);
ok(/שבת קדש/.test(plain(get('shabbat-candles').lines[0].he)), 'Chabad Shabbat candles: "ner shel Shabbat kodesh"');
ok(/נר חנכה/.test(plain(get('chanukah').lines[0].he)), 'Chabad Chanukah: "ner Chanukah"');
ok(/two days/.test(get('shehecheyanu').note), 'diaspora two-day holidays explained');
ok(['kiddush-pesach', 'kiddush-shavuot', 'kiddush-sukkot', 'kiddush-shemini', 'rosh-hashanah', 'havdalah', 'kiddush-friday', 'chanukah', 'seder', 'birkat-hamazon', 'al-hamichyah', 'borei-nefashot'].every(get), 'Shabbat, holiday, Seder and after-meal blessings are all there');
const bh = get('birkat-hamazon');
ok(/הזן את/.test(plain(bh.lines.map(l => l.he).join(' '))) && /רצה והחליצנו/.test(plain(bh.lines.map(l => l.he).join(' '))) && /הב לן/.test(plain(bh.lines.map(l => l.he).join(' '))), 'Chabad Birkat HaMazon with zimun and Retzei for Shabbat');

// Transliteration and read-aloud are modern Israeli Hebrew (the wording stays the Chabad siddur's).
import { readFileSync } from 'node:fs';
import { line, capitals } from '../scripts/translit-israeli.mjs';
const trs = D.jewish.flatMap(p => p.lines.map(l => l.tr));
ok(get('shabbat-candles').lines[0].tr.startsWith("Baruch atah Adonai Eloheinu melech ha'olam, asher kid'shanu b'mitzvotav v'tzivanu l'hadlik ner shel Shabbat kodesh"), 'Israeli transliteration: "Baruch atah Adonai ... Shabbat kodesh"');
ok(!trs.some(t => /\b(Boruch|atoh|Adonoi|Shabbos|ho'olom|mitzvosov)\b/.test(t)), 'no Chabad-style spellings are left in the transliteration');
ok(trs.filter(t => /borei p'ri hagafen/.test(t)).length >= 5 && trs.some(t => /shehecheyanu v'kiy'manu v'higi'anu laz'man hazeh/.test(t)), 'common blessings read the Israeli way (borei p\'ri hagafen, shehecheyanu v\'kiy\'manu)');
ok(D.jewish.every(p => p.lines.every(l => l.tr === capitals(line(l.he)))), 'the saved transliteration is what scripts/translit-israeli.mjs makes from the nikud');
const page = readFileSync(new URL('../prayers.html', import.meta.url), 'utf8');
ok(/V\.liturgy\(/.test(page) && !/chabad/i.test(page), 'Prayers read Hebrew with the modern Israeli reading, not the Chabad respelling');
ok(/data-who="m"/.test(page) && /data-who="f"/.test(page), 'Prayers let the student pick the young guy or young woman voice');
