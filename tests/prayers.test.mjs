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
