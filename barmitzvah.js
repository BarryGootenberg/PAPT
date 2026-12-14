// PAPT Bar Mitzvah finder: birth date -> Hebrew birthday, bar mitzvah date, its Shabbat and the Torah reading.
// US / diaspora calendar only. Reads the ready-made table in barmitzvah-data.js (no network, works offline).
(function (root) {
  'use strict';
  const DAY = 86400000;
  function lookup(data, iso, afterSunset) {
    if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return { error: 'date' };
    const first = Date.parse(data.first), epoch = Date.parse(data.epoch);
    const t = Date.parse(iso);
    if (isNaN(t) || t < first || t > Date.parse(data.last)) return { error: 'range', first: data.first, last: data.last };
    // Born after sunset: the Hebrew day had already started, so use the next day's Hebrew date.
    const row = data.rows[Math.round((t - first) / DAY) + (afterSunset ? 1 : 0)];
    const m = i => data.months[i];
    const greg = o => new Date(epoch + o * DAY).toISOString().slice(0, 10);
    const r = data.readings[row[8]];
    return {
      birthHebrew: { day: row[0], month: m(row[1])[0], monthHe: m(row[1])[1], year: row[2] },
      barMitzvahHebrew: { day: row[3], month: m(row[4])[0], monthHe: m(row[4])[1], year: row[5] },
      barMitzvahDate: greg(row[6]),
      shabbat: greg(row[6] + row[7]),
      reading: r,
    };
  }
  root.PAPT_BM = { lookup };
})(typeof window !== 'undefined' ? window : globalThis);
