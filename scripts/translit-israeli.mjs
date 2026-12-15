// Rewrites the transliteration of every Jewish blessing in prayers-data.js into modern Israeli pronunciation
// ("Baruch atah Adonai Eloheinu melech ha'olam"), straight from the nikud. Run: node scripts/translit-israeli.mjs
// Capital letters are copied word by word from the old transliteration (names like Yisrael, Tziyon, Shabbat).
// Words the rules get wrong go in FIX (key: the transliterated word, value: the right one).
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../prayers-data.js', import.meta.url);

const SHVA = 'ְ', CH_E = 'ֱ', CH_A = 'ֲ', CH_O = 'ֳ', CHIRIK = 'ִ', TZERE = 'ֵ', SEGOL = 'ֶ',
  PATACH = 'ַ', KAMATZ = 'ָ', CHOLAM = 'ֹ', CHOLAM_V = 'ֺ', KUBUTZ = 'ֻ', DAGESH = 'ּ',
  SHIN = 'ׁ', SIN = 'ׂ', KAMATZ_K = 'ׇ';
const FULL = new RegExp('[' + CH_E + '-' + KUBUTZ + KAMATZ_K + ']');          // any vowel except plain shva
const BGDKPT = 'בגדכפת';
const LABELS = { 'בעשרה': 'with ten or more', 'בשבת': 'on Shabbat', 'בשבת וביום טוב': 'on Shabbat and Yom Tov' };
const FIX = { 'hiv': 'hi', 'l': 'lo', "v'l": "v'lo", "y'r'u": "y'ru" };
// Names and words that start with a capital, after any prefix (v', l', ha, u...).
const NAMES = ["adonai", "eloheinu", "elohim", "shabbat", "yisra'el", "tziyon", "y'rushalayim", "david", "ya'akov", "avraham", "yitzchak",
  "mitzrayim", "ester", "mord'chai", "haman", "matityahu", "yochanan", "eliyahu", "shushan", "yavan", "chanukah", "purim", "pesach",
  "shavu'ot", "sukkot", "rosh", "yom"];
const PREFIX = /^(v'|l'|b'|k'|m'|ha|ba|la|va|ka|u|uv'|ul'|ub'|mi|me|she|sheha|veha|v'ha|l'ha)?/;
export function capitals(t) {
  t = t.replace(/(^|[.:]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase())
    .replace(/(\((?:on Shabbat|on Shabbat and Yom Tov|with ten or more): )([A-Z])/g, (m, a, b) => a + b.toLowerCase())
    .replace(/\byom hakipurim\b/gi, 'Yom HaKippurim');
  return t.replace(/[A-Za-z']+/g, w => {
    const lw = w.toLowerCase();
    if (lw === 'yom' || lw === 'rosh') return w;                // only in fixed names below
    for (const n of NAMES) {
      if (n === 'yom' || n === 'rosh') continue;
      if (lw === n) return n[0].toUpperCase() + n.slice(1);
      const pm = lw.match(PREFIX);
      if (pm && pm[0] && lw.slice(pm[0].length) === n && (w === lw || w[0] === w[0].toUpperCase())) return (w[0] === w[0].toUpperCase() ? pm[0][0].toUpperCase() + pm[0].slice(1) : pm[0]) + n[0].toUpperCase() + n.slice(1);
    }
    return w;
  }).replace(/\byom tov\b/gi, m => m[0] + 'om Tov').replace(/\b([Yy])om Tov\b/g, 'Yom Tov');
}
const isVowelChar = c => /[aeiou]/.test(c);

// One Hebrew word (letters + points) -> Latin.
export function word(w) {
  const L = [];
  const re = /([א-ת])([ְ-ׇ]*)/g; let m;
  while ((m = re.exec(w))) L.push({ ch: m[1], p: m[2] });
  // some texts mark sin with a cholam point; a shin that also has another vowel is that case
  for (const x of L) if (x.ch === 'ש' && x.p.includes(CHOLAM) && !x.p.includes(SIN) && !x.p.includes(SHIN) && /[\u05B0-\u05B8\u05BB]/.test(x.p)) x.p = x.p.replace(CHOLAM, SIN);
  if (!L.length) return w;
  const has = (i, c) => i >= 0 && i < L.length && L[i].p.includes(c);
  const full = i => i >= 0 && i < L.length && FULL.test(L[i].p);
  const skeleton = L.map(x => x.ch).join('');
  // a vav that is itself the vowel: shuruk (dagesh, no vowel) or cholam male (cholam, letter before has no point at all)
  const shuruk = i => L[i].ch === 'ו' && L[i].p === DAGESH && i > 0 && !full(i - 1) && !has(i - 1, SHVA);
  const shurukStart = i => L[i].ch === 'ו' && L[i].p === DAGESH && i === 0;
  const cholamMale = i => L[i].ch === 'ו' && L[i].p === CHOLAM && i > 0 && !full(i - 1) && !has(i - 1, SHVA);
  const vowelVav = i => i < L.length && (shuruk(i) || cholamMale(i));
  let out = '';
  for (let i = 0; i < L.length; i++) {
    const { ch, p } = L[i];
    const last = i === L.length - 1;
    if (shurukStart(i)) { out += 'u'; continue; }
    if (vowelVav(i)) { out += cholamMale(i) ? 'o' : 'u'; continue; }
    if (ch === 'ו' && !p && last && i > 0 && L[i - 1].ch !== 'י' && !full(i - 1)) { out += 'u'; continue; }   // יָהו / a missing shuruk dot at the end      // יָהו at the end: "-yahu"
    const dag = p.includes(DAGESH);
    // consonant
    let c;
    switch (ch) {
      case 'א': case 'ע': c = (out && (full(i) || vowelVav(i + 1)) && !/[aeiou]$/.test(out) ? "'" : (out && isVowelChar(out.slice(-1)) && (full(i) || vowelVav(i + 1) || has(i, SHVA))) ? "'" : ''); break;
      case 'ב': c = dag ? 'b' : 'v'; break;
      case 'ג': c = 'g'; break;
      case 'ד': c = 'd'; break;
      case 'ה': c = (last && !dag && !FULL.test(p)) ? (/[ae]$/.test(out) ? 'h' : '') : 'h'; break;
      case 'ו': c = 'v'; break;
      case 'ז': c = 'z'; break;
      case 'ח': c = 'ch'; break;
      case 'ט': c = 't'; break;
      case 'י': {
        const prev = i > 0 ? L[i - 1].p : '';
        if (!p && !vowelVav(i + 1)) {                           // a yud with no point of its own
          if (i > 0 && /[ִֵֶ]/.test(prev)) { c = prev.includes(TZERE) ? 'i' : ''; if (prev.includes(TZERE) && out.endsWith('ei')) c = ''; break; }   // chirik/tzere/segol + yud
          if (i > 0 && /[ַָ]/.test(prev)) { c = (i + 1 < L.length && L[i + 1].ch === 'ו' && !L[i + 1].p && i + 1 === L.length - 1) ? '' : 'i'; break; }   // -av (ָיו) / -ai
          c = 'y'; break;
        }
        c = 'y'; break;
      }
      case 'כ': case 'ך': c = dag ? 'k' : 'ch'; break;
      case 'ל': c = 'l'; break;
      case 'מ': case 'ם': c = 'm'; break;
      case 'נ': case 'ן': c = 'n'; break;
      case 'ס': c = 's'; break;
      case 'פ': case 'ף': c = dag ? 'p' : 'f'; break;
      case 'צ': case 'ץ': c = 'tz'; break;
      case 'ק': c = 'k'; break;
      case 'ר': c = 'r'; break;
      case 'ש': c = p.includes(SIN) ? 's' : 'sh'; break;
      case 'ת': c = 't'; break;
    }
    // furtive patach under a last ח / ע / הּ: the a comes first (ruach, yodea)
    if (last && i > 0 && p.includes(PATACH) && 'חע'.includes(ch) || (last && ch === 'ה' && dag && p.includes(PATACH))) { out += 'a' + c.replace("'", ''); continue; }
    out += c;
    // vowel
    let v = '';
    if (p.includes(KAMATZ) || p.includes(KAMATZ_K)) {
      const katan = p.includes(KAMATZ_K)
        || (i + 1 < L.length && L[i + 1].p.includes(CH_O))                                           // before a chataf kamatz (tzohorayim)
        || (ch === 'כ' && L[i + 1] && L[i + 1].ch === 'ל' && !L[i + 1].p && i + 1 === L.length - 1)   // kol
        || (/קדש/.test(skeleton.slice(i, i + 3)) && has(i + 1, SHVA))                                  // kodsho, kodsh'cha
        || (/חכמ/.test(skeleton.slice(i, i + 3)) && has(i + 1, SHVA))                                  // chochmah
        || (i + 2 < L.length && L[i + 1].p === SHVA && BGDKPT.includes(L[i + 2].ch) && L[i + 2].p.includes(DAGESH) && !'ואהחע'.includes(L[i + 1].ch));   // korban
      v = katan ? 'o' : 'a';
    }
    else if (p.includes(PATACH) || p.includes(CH_A)) v = 'a';
    else if (p.includes(TZERE)) v = (L[i + 1] && !L[i + 1].p && (L[i + 1].ch === 'י' || (L[i + 1].ch === 'א' && i + 1 === L.length - 1))) ? 'ei' : 'e';
    else if (p.includes(SEGOL) || p.includes(CH_E)) v = 'e';
    else if (p.includes(CHIRIK)) v = 'i';
    else if (p.includes(CHOLAM) || p.includes(CHOLAM_V) || p.includes(CH_O)) v = 'o';
    else if (p.includes(KUBUTZ)) v = 'u';
    else if (p.includes(SHVA)) {
      // vocal shva: first letter, under a doubled letter, second of two shvas, or the first of two identical letters
      const doubled = p.includes(DAGESH) && !(BGDKPT.includes(ch) && (i === 0 || !full(i - 1)));
      const second = i > 0 && has(i - 1, SHVA) && !last;
      const base = x => ({ 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' }[x] || x);
      const twin = L[i + 1] && base(L[i + 1].ch) === base(ch);
      const afterU = i === 1 && shurukStart(0);                    // וּבְ at the start: "uv'"
      const vocal = !last && !vowelVav(i + 1) && (i === 0 || afterU || doubled || second || twin);
      if (vocal) v = "'";
      else if (ch === 'י' && i > 0 && L[i - 1].p.includes(PATACH) && !last) v = "'";   // vay'hi, vay'chulu
    }
    // shva before shuruk at the start (וּ) is part of the vav, nothing to add
    out += v;
  }
  out = out.replace(/''+/g, "'").replace(/^'|'$/g, '').replace(/yishora'el/g, "yisra'el").replace(/shabat/g, 'shabbat').replace(/suk(?=[ao])/g, 'sukk');
  return FIX[out] || out;
}

// God's name is read "Adonai"; the parenthesis labels in plain Hebrew become English.
export function line(he) {
  const t = String(he).normalize('NFC');
  const tokens = t.split(/(\([^)]*\)|[\s־]+|[,.:;/])/).filter(x => x !== undefined && x !== '');
  const out = [];
  for (const tok of tokens) {
    if (/^\(/.test(tok)) {
      const inner = tok.slice(1, -1), k = inner.split(':')[0].replace(/[֑-ׇ]/g, '').trim();
      if (LABELS[k] && /:/.test(inner)) out.push('(' + LABELS[k] + ':' + ' ' + line(inner.split(':').slice(1).join(':')).trim() + ')');
      else out.push('(' + line(inner) + ')');
      continue;
    }
    if (/^[\s־]+$/.test(tok)) { out.push(' '); continue; }
    if (/^[,.:;/]$/.test(tok)) { out.push(tok === '/' ? ' /' : tok); continue; }
    const bare = tok.replace(/[֑-ׇ]/g, '');
    if (bare === 'יי' || bare === 'יהוה') { out.push('Adonai'); continue; }
    const pre = bare.match(/^([ובלכמה])(?:יי|יהוה)$/);
    if (pre) { out.push({ 'ו': 'va', 'ב': 'b', 'ל': 'l', 'כ': 'k', 'מ': 'm', 'ה': 'ha' }[pre[1]] + "'Adonai"); continue; }
    out.push(word(tok));
  }
  return out.join('').replace(/\b(eloheinu|elohim)\b/g, w => w[0].toUpperCase() + w.slice(1)).replace(/\s+/g, ' ').replace(/\s+([,.:;])/g, '$1').trim();
}

// Copy capitals from the old Chabad transliteration, word by word, when the word counts line up.
export function capitalsFrom(oldTr, newTr) {
  const ow = oldTr.replace(/\([^)]*\)/g, '()').split(/\s+/), nw = newTr.replace(/\([^)]*\)/g, '()').split(/\s+/);
  const words = newTr.split(/(\([^)]*\)|\s+)/);
  if (ow.length !== nw.length) return { text: newTr[0].toUpperCase() + newTr.slice(1), matched: false };
  let wi = 0;
  const fixed = words.map(part => {
    if (!part || /^\s+$/.test(part)) return part;
    if (/^\(/.test(part)) { wi++; return part; }
    const o = ow[wi++] || '';
    const k = o.search(/[A-Z]/);
    if (k < 0) return part;
    const at = Math.min(k, part.length - 1);
    return part.slice(0, at) + part[at].toUpperCase() + part.slice(at + 1);
  });
  return { text: fixed.join(''), matched: true };
}

if (process.argv[1] && process.argv[1].endsWith('translit-israeli.mjs')) {
  const src = readFileSync(FILE, 'utf8');
  const start = src.indexOf('= {') + 2;
  const head = src.slice(0, start), data = JSON.parse(src.slice(start).replace(/;\s*$/, ''));
  for (const p of data.jewish) for (const l of p.lines) {
    l.tr = capitals(line(l.he));
  }
  writeFileSync(FILE, head + JSON.stringify(data) + ';\n');
  console.log('rewrote the transliteration of ' + data.jewish.reduce((n, p) => n + p.lines.length, 0) + ' lines');
}
