// The free device voice: which language each piece of text is read in, and math read the way a teacher says it.
import '../voice.js';
import '../bank.js';
import '../encyclopedia.js';
const V = globalThis.PAPT_VOICE, B = globalThis.PAPT_BANK, E = globalThis.PAPT_ENCYCLOPEDIA;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const langs = (t, prefer) => V.split(t, prefer).map(p => p.lang).join(',');
ok(langs('What does "abuela" mean?', 'es') === 'en,es,en', 'a quoted Spanish word in a Spanish question gets the Spanish voice');
ok(langs('How do you say "please" in Spanish?', 'es') === 'en', '"How do you say ..." keeps the English word in English');
ok(langs('Ser is for what something IS. Yo soy de Florida. Ella es alta.') === 'en,es', 'a Spanish sentence inside an English explanation is read in Spanish');
ok(langs('¿Dónde está la biblioteca? Use estar for location.') === 'es,en', '¿...? questions are Spanish');
ok(langs('The root כ-ת-ב is about writing.') === 'en,he,en', 'Hebrew words in English text go to the Hebrew voice');
ok(V.split('כל הכבוד! בוא נפתור את זה ביחד.').length === 1, 'punctuation inside Hebrew stays with the Hebrew voice');
ok(langs('What does the prefix "un-" mean in "unhappy"?') === 'en' && langs('What does "D.C. al Fine" mean?') === 'en', 'one stray Spanish-looking word does not switch voices');
const sp = B.spanish.flat().filter(q => V.split(q[1], 'es').some(p => p.lang === 'es')).length;
ok(sp >= 40, 'most Spanish-class questions have a Spanish part read in Spanish (' + sp + ' of ' + B.spanish.flat().length + ')');
const other = Object.entries(B).filter(([k]) => k !== 'spanish').flatMap(([, v]) => v.flat()).filter(q => V.split(q[1]).some(p => p.lang === 'es')).length;
ok(other === 0, 'questions in other classes are never read in Spanish');
const encyOther = E.filter(e => e.cls !== 'spanish').flatMap(e => [e.title, e.hook, ...e.body, ...e.facts]).filter(t => V.split(t).some(p => p.lang === 'es')).length;
ok(encyOther === 0, 'Encyclopedia entries outside Spanish are read in English and Hebrew only');
ok(V.spoken('−4(x − 2) = 12') === 'negative 4 times the quantity x minus 2 equals 12', 'math: ' + V.spoken('−4(x − 2) = 12'));
ok(V.spoken('x/5 + 3 = 7') === 'x over 5 plus 3 equals 7' && V.spoken('What is 25% of $140?') === 'What is 25 percent of 140 dollars?', 'math: fractions, plus, percent and dollars');
ok(V.spoken('A = πr²') === 'A equals pi r squared' && V.spoken('the 50/30/20 rule') === 'the 50 30 20 rule' && V.spoken('at least 80 °F') === 'at least 80 degrees Fahrenheit', 'Encyclopedia symbols: pi, squared, 50/30/20, °F');
ok(V.spoken('two-step equations') === 'two-step equations', 'hyphenated words are not read as minus');

// Chabad read-aloud: the voice gets a respelled text (the screen keeps the normal spelling).
{
  const V = globalThis.PAPT_VOICE;
  const c = V.chabad('בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, לְהַדְלִיק נֵר שֶׁל שַׁבַּת קֹדֶשׁ. אָמֵן');
  const ok2 = (x, m) => { console.log((x ? 'PASS ' : 'FAIL ') + m); if (!x) process.exitCode = 1; };
  ok2(c.includes('בּוֹרוּךְ'), 'Chabad: kamatz is read "o" (Boruch)');
  ok2(c.includes('אֲדֹנוֹי') && !/יְיָ/.test(c), 'Chabad: God\'s name is read "Adonoy"');
  ok2(V.chabad('הָעוֹלָם').includes('עוֹי') && !V.chabad('אֱלֹהֵינוּ').includes('לֹי'), 'Chabad: stressed cholam is "oy" (ho-OY-lom), unstressed stays "o" (Eloheinu)');
  ok2(V.chabad('בְּמִצְוֹתָיו').endsWith('סוֹב'), 'Chabad: -otav is read "-osov"');
  ok2(c.includes('שַׁבַּס'), 'Chabad: soft tav is read "s" (Shabbos)');
  ok2(c.includes('נֵיר') && c.includes('אוֹמֵין'), 'Chabad: tzere is read "ei" (neir, omein)');
}
