// Prayers: every prayer has both languages, Jewish blessings have nikud for both traditions, and links resolve.
import '../prayers-data.js';
const D = globalThis.PAPT_PRAYERS;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const pick = (x, t) => x && typeof x === 'object' ? x[t] : x;

ok(D.christian.every(p => p.text.en && p.text.es && p.title.en && p.title.es), 'every Christian prayer has English and Spanish');
ok(D.christian.every(p => ['both', 'catholic', 'christian'].includes(p.tradition)), 'every Christian prayer is tagged Catholic, Christian or both');
const ids = new Set(D.christian.map(p => p.id));
ok(D.rosary.steps.en.concat(D.rosary.steps.es).every(([, id]) => ids.has(id)), 'every Rosary step links to a real prayer');
ok(D.rosary.mysteries.flatMap(m => m.days).sort().join() === '0,1,2,3,4,5,6', 'Rosary mysteries cover every day of the week once');
ok(/thine is the kingdom/.test(D.christian.find(p => p.id === 'our-father-christian').text.en) && !/thine is the kingdom/.test(D.christian.find(p => p.id === 'our-father-catholic').text.en), "Lord's Prayer ending differs by tradition");

const NIKUD = /[ְ-ּ]/;
let lines = 0, bad = [];
for (const p of D.jewish) for (const l of p.lines) for (const t of ['a', 's']) {
  lines++;
  const he = pick(l.he, t), tr = pick(l.tr, t), en = pick(l.en, t);
  if (!he || !NIKUD.test(he) || !tr || !en) bad.push(p.id + '/' + t);
  if (t === 'a' && /יְהֹוָה/.test(he)) bad.push(p.id + ' Ashkenazi uses יְיָ');
  if (t === 's' && /יְיָ/.test(he)) bad.push(p.id + ' Sephardic uses יְהֹוָה');
  if (t === 'a' && /Baruch atah|Shabbat\b/.test(tr)) bad.push(p.id + ' Ashkenazi transliteration');
  if (t === 's' && /Boruch|Shabbos/.test(tr)) bad.push(p.id + ' Sephardic transliteration');
}
ok(lines > 60 && !bad.length, 'every Jewish line has Hebrew with nikud, transliteration and English for both traditions' + (bad.length ? ': ' + bad.join(', ') : ''));
// US / diaspora: two-day holidays are explained.
ok(/two days/.test(D.jewish.find(p => p.id === 'shehecheyanu').note), 'diaspora two-day holidays explained');
ok(['kiddush-pesach', 'kiddush-shavuot', 'kiddush-sukkot', 'kiddush-shemini', 'rosh-hashanah', 'havdalah', 'kiddush-friday', 'chanukah', 'seder'].every(id => D.jewish.some(p => p.id === id)), 'Shabbat, holiday and Seder blessings are all there');
const bh = D.jewish.find(p => p.id === 'birkat-hamazon');
ok(bh && bh.lines.length >= 20 && /הזן את/.test(bh.lines.map(l => l.he.a).join(' ').replace(/[\u0591-\u05C7]/g, '').replace(/־/g, ' ')) && /רצה והחליצנו/.test(bh.lines.map(l => l.he.s).join(' ').replace(/[\u0591-\u05C7]/g, '')), 'Birkat HaMazon is there in both traditions, with Retzei for Shabbat');
ok(bh.lines.every(l => !/[א-ת]{3,}/.test(l.tr.a + l.tr.s) && !/\b[b-df-hj-np-tv-z']{4,}\b/i.test(l.tr.a + l.tr.s)), 'Birkat HaMazon transliteration has no leftover Hebrew or garbled words');
