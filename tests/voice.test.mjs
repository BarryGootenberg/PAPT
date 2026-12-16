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

// Prayers and the parasha are read as plain modern Hebrew: no nikud and no trope for the voice, God's name said "Adonai".
{
  const V = globalThis.PAPT_VOICE;
  const ok2 = (x, m) => { console.log((x ? 'PASS ' : 'FAIL ') + m); if (!x) process.exitCode = 1; };
  const c = V.liturgy('בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, לְהַדְלִיק נֵר שֶׁל שַׁבַּת קֹדֶשׁ (בשבת: וְשַׁבָּת). אָמֵן');
  ok2(c === 'ברוך אתה אדונאי אלוהינו מלך העולם, להדליק נר של שבת קודש. אמן', 'a blessing goes to the voice as plain everyday Hebrew (full spelling, no nikud): ' + c);
  const s2 = V.liturgy('אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ, כֻּלּוֹ, מִכָּל, שֶׁהֶחֱיָנוּ וְקִיְּמָנוּ וְהִגִּיעָנוּ, לֹא');
  ok2(s2 === 'אשר קידשנו במצוותיו וציוונו, כולו, מכל, שהחיינו וקיימנו והגיענו, לא', 'short prayer spelling becomes the way Israelis write it: ' + s2);
  ok2(!/[\u0591-\u05C7]/.test(c), 'no vowel or trope marks reach the voice');
  ok2(!c.includes('בשבת') && !c.includes('('), 'the "on Shabbat" inserts are not read out');
  ok2(V.liturgy('הוֹדוּ לַיְיָ כִּי טוֹב') === 'הודו לאדונאי כי טוב' && V.liturgy('יִבְטַח בַּיְיָ') === 'יבטח באדונאי', 'with a prefix letter: la-Adonai, ba-Adonai');
  const t = V.liturgy('וַיְדַבֵּ֥ר יְהוָ֖ה אֶל־מֹשֶׁ֥ה לֵּאמֹֽר׃');
  ok2(t === 'וידבר אדונאי אל משה לֵמוֹר.' && V.liturgy('לֵאמֹר') === 'לֵמוֹר', 'לֵאמֹר is sent as "le-MOR" (silent alef), the one word that keeps nikud for the voice');
  ok2(true, 'Torah verses: plain letters, maqaf read as a space, sof pasuq is a full stop: ' + t);
  const chukat = V.liturgy('זֹ֚את חֻקַּ֣ת הַתּוֹרָ֔ה אֲשֶׁר־צִוָּ֥ה יְהוָ֖ה לֵאמֹ֑ר דַּבֵּ֣ר ׀ אֶל־בְּנֵ֣י יִשְׂרָאֵ֗ל וְיִקְח֣וּ אֵלֶ֜יךָ פָרָ֨ה אֲדֻמָּ֜ה תְּמִימָ֗ה אֲשֶׁ֤ר אֵֽין־בָּהּ֙ מ֔וּם אֲשֶׁ֛ר לֹא־עָלָ֥ה עָלֶ֖יהָ עֹֽל׃');
  ok2(chukat === 'זאת חוקת התורה, אשר ציווה אדונאי לֵמוֹר, דבר אל בני ישראל, ויקחו אליך פרה אדומה תמימה, אשר אין בה מום, אשר לא עלה עליה עול.', 'the trope\'s big pauses become commas, so a long verse is read in phrases: ' + chukat);
  ok2(!/,/.test(V.liturgy('בָּרוּךְ אַתָּה יְיָ')), 'prayers without trope get no extra commas');
  ok2(V.liturgy('אֲדֹנָ֣י יֱהֹוִ֔ה').replace(/,$/, '').endsWith('אלוהים'), 'יֱהֹוִה after Adonai is read "Elohim"');
  ok2(V.liturgy('יִשְׂרָאֵל') === 'ישראל' && V.liturgy('יַיִן') === 'יין', 'other words with yuds are left alone');
  ok2(V.heVoice() === 'm', 'the Hebrew voice starts as the young guy');
}
