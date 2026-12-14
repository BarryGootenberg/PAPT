// Bar mitzvah finder: US / diaspora calendar, sunset rule, Adar leap-year rule, holiday Shabbatot.
import '../barmitzvah-data.js';
import '../barmitzvah.js';
const D = globalThis.PAPT_BARMITZVAH, { lookup } = globalThis.PAPT_BM;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

let r = lookup(D, '2013-05-01', false);
ok(r.birthHebrew.day === 21 && r.birthHebrew.month === 'Iyyar' && r.birthHebrew.year === 5773, 'May 1 2013 is 21 Iyyar 5773');
ok(r.barMitzvahHebrew.year === 5786 && r.barMitzvahDate === '2026-05-08' && r.shabbat === '2026-05-09', 'bar mitzvah 21 Iyyar 5786 = May 8 2026, Shabbat May 9');
ok(r.reading.en === 'Behar-Bechukotai' && r.reading.parasha, 'reading is Behar-Bechukotai');

r = lookup(D, '2013-05-01', true);
ok(r.birthHebrew.day === 22 && r.barMitzvahDate === '2026-05-09' && r.shabbat === '2026-05-09', 'born after sunset moves to 22 Iyyar, bar mitzvah on Shabbat itself');

r = lookup(D, '2017-03-01', false);
ok(r.birthHebrew.month === 'Adar' && r.barMitzvahHebrew.month === 'Adar II' && r.barMitzvahHebrew.year === 5790, 'born in Adar of a regular year -> Adar II in a leap year');

r = lookup(D, '2014-03-05', false);
ok(r.reading.en === 'Pekudei' && r.reading.seph && r.reading.seph !== r.reading.haftara, 'Sephardic haftarah listed when it differs');

// Diaspora: the 8th day of Pesach exists only outside Israel.
ok(D.readings.some(x => /Pesach VIII/.test(x.en)), 'diaspora readings include Pesach VIII');
ok(D.readings.every(x => x.en), 'every reading has a name');

ok(lookup(D, '1990-01-01').error === 'range' && lookup(D, 'nope').error === 'date', 'out-of-range and bad dates are refused');
// Every birth day in range resolves, both before and after sunset.
let bad = 0; for (let t = Date.parse(D.first); t <= Date.parse(D.last); t += 86400000) { const iso = new Date(t).toISOString().slice(0, 10); if (lookup(D, iso).error || lookup(D, iso, true).error) bad++; }
ok(bad === 0, 'every covered birth date resolves');
