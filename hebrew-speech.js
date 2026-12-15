// Hebrew read-aloud for the Hebrew class in the Boss Fight.
// "Play hint" on a Hebrew round reads the question and the hint in Hebrew, the way a friendly 20-year-old Israeli talks in
// 2026: casual modern Hebrew with a little clean slang (יאללה, סבבה, אחלה, וואלה, תכלס, בקטנה, קטן עליך), never formal and
// never the prayer reading. The student picks a young guy or a young woman for the voice (voice.js, heVoice).
// Key: the English question exactly as written in bossfight.html / bank.js. Value: [question in Hebrew, hint in Hebrew].
// Only the word being taught has nikud, inside "quotes", so the voice says that word exactly right; the rest is plain
// modern text, which is what makes the voice sound natural.
// Rules for new entries: everyday words for a beginner, said to a boy, normal spelling (בוקר, not בקר), no digits or
// English inside (they would switch voices), slang only kid-safe, nothing that only fits a male or a female speaker
// (both voices read the same lines), and the Hebrew question must not give away the answer.
// Questions the tutor writes on the fly bring their own question_he / hint_he from the relay.
(typeof window !== 'undefined' ? window : globalThis).PAPT_HE_SPEAK = {
 "What does \"שלום\" (shalom) mean?": [
  "תכלס, מה זה אומר \"שָׁלוֹם\"?",
  "וואלה, אומרים את זה כשבאים, וגם כשהולכים. מילה אחת, שתי עבודות."
 ],
 "What does \"תודה\" (toda) mean?": [
  "יאללה, מה זה \"תּוֹדָה\"?",
  "מישהו נותן לך משהו? זה מה שאומרים לו."
 ],
 "What is the first letter of the Hebrew alphabet?": [
  "בוא נתחיל מההתחלה: מה האות הראשונה באלף־בית?",
  "תכלס, השם \"אָלֶף־בֵּית\" בנוי משתי האותיות הראשונות."
 ],
 "Which way is Hebrew written and read?": [
  "שאלה בקטנה: לאיזה כיוון כותבים וקוראים עברית?",
  "בדיוק הפוך מאנגלית."
 ],
 "What does \"אמא\" (ima) mean?": [
  "מה זה \"אִמָּא\"?",
  "יש לך שניים כאלה בבית: אבא, והיא."
 ],
 "What is a \"כלב\" (kelev)?": [
  "מה זה \"כֶּלֶב\"?",
  "הוא עושה הב הב ומכשכש בזנב. חמוד ברמות."
 ],
 "What number is \"שלוש\" (shalosh)?": [
  "איזה מספר זה \"שָׁלוֹשׁ\"?",
  "בא ישר אחרי שתיים. קטן עליך."
 ],
 "What does \"בוקר טוב\" (boker tov) mean?": [
  "מה זה אומר \"בֹּקֶר טוֹב\"?",
  "בוקר זה כשאתה קם מהמיטה, עוד חצי ישן."
 ],
 "How many letters are in the Hebrew alphabet?": [
  "כמה אותיות יש באלף־בית העברי?",
  "תכלס, יש פחות מבאנגלית. בדיוק ארבע פחות."
 ],
 "What does \"מה שלומך?\" (ma shlomcha?) mean?": [
  "מה זה אומר \"מַה שְּׁלוֹמְךָ\"?",
  "תסתכל טוב, המילה שלום מתחבאת שם בפנים."
 ],
 "\"ילד\" (yeled) is a boy. What is a girl?": [
  "המילה \"יֶלֶד\" היא בלשון זכר. איך אומרים את זה על בת?",
  "הרבה מילים של בנות מקבלות בסוף צליל של \"אָה\". סבבה?"
 ],
 "What is the plural of \"ספר\" (sefer, book)?": [
  "יש לך ערימה של \"סֵפֶר\". איך אומרים את זה ברבים?",
  "רוב המילים של בנים מקבלות בסוף \"אִים\". יאללה."
 ],
 "\"גדול\" (gadol) means big. What does \"קטן\" (katan) mean?": [
  "מה זה \"קָטָן\"?",
  "בדיוק ההפך של גדול."
 ],
 "What day is \"יום ראשון\" (yom rishon)?": [
  "איזה יום זה \"יוֹם רִאשׁוֹן\"?",
  "ראשון זה הראשון בתור. איזה יום פותח את השבוע בארץ?"
 ],
 "What does \"אני\" (ani) mean?": [
  "מה זה \"אֲנִי\"?",
  "זאת המילה כשאתה מדבר על עצמך. כן, עליך, יא מלך."
 ],
 "What is \"מים\" (mayim)?": [
  "מה זה \"מַיִם\"?",
  "שותים את זה כל היום, וזה יוצא מהברז. חם בחוץ? צריך מלא."
 ],
 "How many Hebrew letters change shape at the end of a word?": [
  "כמה אותיות בעברית משנות צורה בסוף מילה?",
  "אלה האותיות הסופיות של כף, מם, נון, פא וצדי. תספור אותן."
 ],
 "How does a boy say \"I love\"?": [
  "איך בן אומר שהוא אוהב משהו? נגיד, פיצה.",
  "תתחיל עם המילה אני. ותזכור, בנות מוסיפות בסוף \"אֶת\", אז אתה לא."
 ],
 "Which word means \"you\" when talking to a girl?": [
  "באיזו מילה פונים לבת, במקום \"אַתָּה\"?",
  "המילה של בנים ארוכה בהברה אחת. של בנות קצרה, בקטנה."
 ],
 "How do you say \"a good book\"?": [
  "איך מחברים את \"סֵפֶר\" וגם \"טוֹב\" לביטוי אחד?",
  "בעברית התיאור בא אחרי השם, ומתאים לו. הפוך מאנגלית, אחי."
 ],
 "How do you say \"the house\"?": [
  "איך מוסיפים ה״א הידיעה למילה \"בַּיִת\"?",
  "זאת אות אחת, והיא נדבקת להתחלה של המילה. ממש בקטנה."
 ],
 "What does \"הספר שלי\" (hasefer sheli) mean?": [
  "מה זה אומר \"הַסֵּפֶר שֶׁלִּי\"?",
  "\"שֶׁל\" אומר של מי זה, והסוף \"אִי\" מצביע על מי שמדבר."
 ],
 "What are the dots and dashes under Hebrew letters called?": [
  "איך קוראים לסימנים הקטנים שמתחת לאותיות?",
  "הם מראים את התנועות. בספרים של גדולים, תכלס, אין אותם בכלל."
 ],
 "Most Hebrew words are built from a root. How many letters does a root usually have?": [
  "רוב המילים בעברית בנויות משורש. כמה אותיות יש בדרך כלל בשורש?",
  "תחשוב על \"כָּתַב\", \"מִכְתָּב\" וגם \"כְּתִיבָה\". איזה אותיות חוזרות?"
 ],
 "What does \"אבא\" (aba) mean?": [
  "מה זה \"אַבָּא\"?",
  "הוא בא בזוג עם אמא. ראש המשפחה, או לפחות ככה הוא חושב."
 ],
 "What does \"כן\" (ken) mean?": [
  "מה זה \"כֵּן\"?",
  "ההפך של \"לֹא\". קל."
 ],
 "What does \"לא\" (lo) mean?": [
  "מה זה \"לֹא\"?",
  "ההפך של \"כֵּן\". אתה כבר יודע את זה."
 ],
 "What does \"בבקשה\" (bevakasha) mean?": [
  "מה זה \"בְּבַקָּשָׁה\"?",
  "מילת הקסם, כשמבקשים משהו יפה."
 ],
 "What is a \"חתול\" (chatul)?": [
  "מה זה \"חָתוּל\"?",
  "הוא עושה מיאו, ושונא אמבטיות."
 ],
 "What is a \"בית\" (bayit)?": [
  "מה זה \"בַּיִת\"?",
  "המקום שבו אתה גר, עם המיטה והמקרר."
 ],
 "What is a \"ספר\" (sefer)?": [
  "מה זה \"סֵפֶר\"?",
  "קוראים אותו, דף אחרי דף. כמו מסך, רק מנייר."
 ],
 "What number is \"אחת\" (achat)?": [
  "איזה מספר זה \"אַחַת\"?",
  "המספר הכי ראשון שיש."
 ],
 "What number is \"עשר\" (eser)?": [
  "איזה מספר זה \"עֶשֶׂר\"?",
  "תספור את כל האצבעות שלך בידיים."
 ],
 "What number is \"שתיים\" (shtayim)?": [
  "איזה מספר זה \"שְׁתַּיִם\"?",
  "כמו זוג נעליים."
 ],
 "What color is \"אדום\" (adom)?": [
  "איזה צבע זה \"אָדֹם\"?",
  "הצבע של עגבנייה, ושל רמזור שאומר לעצור."
 ],
 "What color is \"כחול\" (kachol)?": [
  "איזה צבע זה \"כָּחֹל\"?",
  "תרים את הראש בבוקר. השמיים, נו."
 ],
 "What is the second letter of the Hebrew alphabet?": [
  "מה האות השנייה באלף־בית?",
  "קודם \"אָלֶף\", אחריה \"גִּימֶל\". מה תקוע באמצע?"
 ],
 "What is the last letter of the Hebrew alphabet?": [
  "מה האות האחרונה באלף־בית?",
  "היא נשמעת כמו \"טֵית\", אבל היא לא טית. מבלבל, אה?"
 ],
 "What does \"לילה טוב\" (laila tov) mean?": [
  "מה זה אומר \"לַיְלָה טוֹב\"?",
  "לילה זה כשחושך בחוץ והולכים לישון. כן, גם אתה."
 ],
 "What is \"לחם\" (lechem)?": [
  "מה זה \"לֶחֶם\"?",
  "מכינים ממנו כריך, או טוסט עם גבינה. אש."
 ],
 "What day is \"יום שבת\" (yom Shabbat)?": [
  "איזה יום זה \"יוֹם שַׁבָּת\"?",
  "יום המנוחה. אין בית ספר, חבל על הזמן."
 ],
 "What day is \"יום שישי\" (yom shishi)?": [
  "איזה יום זה \"יוֹם שִׁישִׁי\"?",
  "שישי בא מהמספר שש. היום השישי, והכי שווה בשבוע."
 ],
 "What does \"אח\" (ach) mean?": [
  "מה זה \"אָח\"?",
  "תחשוב על \"אָח\" וגם \"אָחוֹת\". הם באים בזוג."
 ],
 "What does \"אחות\" (achot) mean?": [
  "מה זה \"אָחוֹת\"?",
  "זאת המילה של בנות, מול \"אָח\"."
 ],
 "What does \"הוא\" (hu) mean?": [
  "מה זה \"הוּא\"?",
  "המילה הזאת באה בזוג עם \"הִיא\"."
 ],
 "What does \"אנחנו\" (anachnu) mean?": [
  "מה זה \"אֲנַחְנוּ\"?",
  "יותר מבן אדם אחד, וגם מי שמדבר בפנים. כל החבר׳ה."
 ],
 "\"תלמיד\" (talmid) is a male student. Which word is a female student?": [
  "המילה \"תַּלְמִיד\" היא בלשון זכר. מה המילה בלשון נקבה?",
  "מוסיפים בסוף ה״א, שנשמעת \"אָה\". סבבה."
 ],
 "What is the plural of \"ילד\" (yeled, boy)?": [
  "מה הרבים של \"יֶלֶד\"? הרבה כאלה, בחצר.",
  "ברבים, מילים של בנים נגמרות הרבה פעמים עם \"אִים\"."
 ],
 "What is the plural of \"ילדה\" (yalda, girl)?": [
  "מה הרבים של \"יַלְדָּה\"?",
  "ברבים, מילים של בנות נגמרות הרבה פעמים עם \"וֹת\"."
 ],
 "\"חם\" (cham) means hot. What does \"קר\" (kar) mean?": [
  "מה זה \"קַר\"?",
  "ההפך של חם. תחשוב על המקרר."
 ],
 "\"טוב\" (tov) means good. What does \"רע\" (ra) mean?": [
  "מה זה \"רַע\"?",
  "ההפך של טוב. לא אחלה בכלל."
 ],
 "What does \"איפה\" (eifo) mean?": [
  "מה זה \"אֵיפֹה\"?",
  "שואלים את זה על מקום. נגיד, כשהטלפון נעלם."
 ],
 "What does \"מה השעה?\" (ma hasha'a?) mean?": [
  "מה זה אומר \"מָה הַשָּׁעָה\"?",
  "שעה זה שישים דקות. מסתכלים על השעון."
 ],
 "What does \"סליחה\" (slicha) mean?": [
  "מה זה \"סְלִיחָה\"?",
  "אומרים את זה כשנתקלים במישהו בטעות. קורה."
 ],
 "What is \"יד\" (yad)?": [
  "מה זה \"יָד\"?",
  "כותבים איתה, ונותנים איתה כיף."
 ],
 "Which letter makes no sound of its own and just carries a vowel?": [
  "איזו אות לא עושה צליל משלה, ורק נושאת תנועה?",
  "זאת האות הראשונה. שקטה, אבל מלכה."
 ],
 "How does a girl say \"I love\"?": [
  "איך בת אומרת \"אֲנִי אוֹהֵב\", בלשון נקבה?",
  "פעלים בהווה של בנות נגמרים הרבה פעמים עם \"אֶת\"."
 ],
 "What does \"אנחנו לומדים\" (anachnu lomdim) mean?": [
  "מה זה אומר \"אֲנַחְנוּ לוֹמְדִים\"?",
  "אנחנו זה כמה אנשים ביחד. כמו עכשיו, אתה ואני."
 ],
 "What does \"אכלתי\" (achalti) mean?": [
  "מה זה אומר \"אָכַלְתִּי\"?",
  "הסוף \"תִּי\" אומר: אני עשיתי את זה, כבר. בעבר."
 ],
 "What does \"אני אלך\" (ani elech) mean?": [
  "מה זה אומר \"אֲנִי אֵלֵךְ\"?",
  "האל״ף בהתחלה אומרת: אני אעשה את זה, אחר כך. בעתיד."
 ],
 "What does \"החבר שלך\" (hachaver shelcha) mean, said to a boy?": [
  "מה זה \"הֶחָבֵר שֶׁלְּךָ\", כשמדברים עם בן?",
  "\"שֶׁלְּךָ\" אומר: שייך לך."
 ],
 "What does \"שלנו\" (shelanu) mean?": [
  "מה זה \"שֶׁלָּנוּ\"?",
  "המילה הזאת קשורה למילה \"אֲנַחְנוּ\". של כולנו ביחד."
 ],
 "How do you say \"a big house\"?": [
  "איך מחברים את \"בַּיִת\" וגם \"גָּדוֹל\" לביטוי אחד?",
  "התיאור בא אחרי השם, ומתאים לו. יאללה, תרכיב."
 ],
 "How do you say \"the good girl\"?": [
  "איך מחברים את \"יַלְדָּה\" וגם \"טוֹב\", עם ה״א הידיעה, לביטוי אחד?",
  "שתי המילים מקבלות ה״א בהתחלה, וגם סוף של בנות. אתה על זה."
 ],
 "What does \"בבית\" (babayit) mean?": [
  "מה זה אומר \"בַּבַּיִת\"?",
  "הבי״ת בהתחלה אומרת: בתוך."
 ],
 "What does \"לבית הספר\" (le-beit hasefer) mean?": [
  "מה זה אומר \"לְבֵית הַסֵּפֶר\"?",
  "בית ספר זה המקום שבו לומדים, כן, ההוא. הלמ״ד בהתחלה אומרת: אל."
 ],
 "How do you say \"bread and milk\"?": [
  "איך אומרים ביחד: \"לֶחֶם\", וגם \"חָלָב\"?",
  "הוי״ו שנדבקת למילה אומרת: וגם. בקטנה."
 ],
 "What does \"למה?\" (lama?) mean?": [
  "מה זה \"לָמָּה\"?",
  "שואלים את זה כשרוצים לדעת את הסיבה. ילדים שואלים את זה כל היום."
 ],
 "What does \"כמה זה עולה?\" (kama ze ole?) mean?": [
  "מה זה אומר \"כַּמָּה זֶה עוֹלֶה\"?",
  "שואלים את זה בחנות, לפני שקונים."
 ],
 "כתב (katav, wrote), מכתב (michtav, letter) and כתובת (ktovet, address) share a root. What is it about?": [
  "\"כָּתַב\", \"מִכְתָּב\" וגם \"כְּתֹבֶת\" באים מאותו שורש. על מה השורש הזה?",
  "תסתכל על האותיות שחוזרות: כף, תו, בית. וואלה, זה מסגיר הכול."
 ],
 "Which holiday name means \"head of the year\"?": [
  "איזה חג נקרא על שם ההתחלה של השנה?",
  "\"רֹאשׁ\" זה החלק העליון של הגוף, וגם \"שָׁנָה\" זה שנים עשר חודשים."
 ],
 "What number is \"עשרים\" (esrim)?": [
  "איזה מספר זה \"עֶשְׂרִים\"?",
  "הוא נראה כמו הרבים של עשר. פצצה של רמז."
 ]
};

// ---------------------------------------------------------------- what the voice actually gets
// The screen shows nikud on the word being taught, but the voice gets plain modern text: Google's Hebrew voice reads
// everyday unvocalized Hebrew naturally, while nikud can make it stress the wrong syllable (it read יֶלֶד as ye-LED,
// which is a different word, instead of YE-led, "boy").
// HE_FIX: words the voice still says wrong. Key: the word without nikud. Value: what to send the voice instead.
// Add a word here when the 🚩 button (or a parent) reports it; the screen never shows these respellings.
(function (root) {
  const NIKUD = /[֑-ֽֿ-ׇ]/g;
  const HE_FIX = {
    'ילד': 'ילד',          // boy: plain spelling is read YE-led; keep it plain (no nikud)
  };
  root.PAPT_HE_FIX = HE_FIX;
  root.PAPT_HE_SPOKEN = text => String(text || '')
    .replace(/"/g, '')
    .replace(NIKUD, '')
    .replace(/[א-ת]+/g, w => (Object.prototype.hasOwnProperty.call(HE_FIX, w) ? HE_FIX[w] : w));
})(typeof window !== 'undefined' ? window : globalThis);
