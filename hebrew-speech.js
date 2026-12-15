// Hebrew read-aloud for the Hebrew class in the Boss Fight.
// "Play hint" on a Hebrew round reads the question and the hint in Hebrew, the way an Israeli teacher talks today:
// modern Israeli Hebrew in normal everyday spelling, never the Chabad prayer pronunciation (that stays in Prayers only).
// Key: the English question exactly as written in bossfight.html / bank.js. Value: [question in Hebrew, hint in Hebrew].
// Only the word being taught has nikud, inside "quotes", so the voice says that word exactly right; the rest is plain
// modern text, which is what makes the voice sound natural instead of formal.
// Rules for new entries: everyday words for a beginner, said to a boy, normal spelling (בוקר, not בקר), no digits or
// English inside (they would switch voices), and the Hebrew question must not give away the answer.
// Questions the tutor writes on the fly bring their own question_he / hint_he from the relay.
(typeof window !== 'undefined' ? window : globalThis).PAPT_HE_SPEAK = {
 "What does \"שלום\" (shalom) mean?": [
  "מה הפירוש של המילה \"שָׁלוֹם\"?",
  "אומרים אותה כשמגיעים, וגם כשהולכים."
 ],
 "What does \"תודה\" (toda) mean?": [
  "מה הפירוש של המילה \"תּוֹדָה\"?",
  "אומרים אותה כשמישהו נותן לך משהו."
 ],
 "What is the first letter of the Hebrew alphabet?": [
  "מה האות הראשונה באלף־בית העברי?",
  "השם \"אָלֶף־בֵּית\" בא משתי האותיות הראשונות."
 ],
 "Which way is Hebrew written and read?": [
  "לאיזה כיוון כותבים וקוראים עברית?",
  "הפוך מאנגלית."
 ],
 "What does \"אמא\" (ima) mean?": [
  "מה הפירוש של \"אִמָּא\"?",
  "אבא ואמא הם ההורים שלך."
 ],
 "What is a \"כלב\" (kelev)?": [
  "מה זה \"כֶּלֶב\"?",
  "הוא עושה הב הב!"
 ],
 "What number is \"שלוש\" (shalosh)?": [
  "איזה מספר זה \"שָׁלוֹשׁ\"?",
  "הוא בא אחרי שתיים."
 ],
 "What does \"בוקר טוב\" (boker tov) mean?": [
  "מה הפירוש של \"בֹּקֶר טוֹב\"?",
  "בוקר זה ההתחלה של היום, כשאתה קם מהמיטה."
 ],
 "How many letters are in the Hebrew alphabet?": [
  "כמה אותיות יש באלף־בית העברי?",
  "יש בו ארבע אותיות פחות מבאנגלית."
 ],
 "What does \"מה שלומך?\" (ma shlomcha?) mean?": [
  "מה הפירוש של \"מַה שְּׁלוֹמְךָ\"?",
  "המילה שלום מתחבאת בפנים."
 ],
 "\"ילד\" (yeled) is a boy. What is a girl?": [
  "המילה \"יֶלֶד\" היא בלשון זכר. מה המילה בלשון נקבה?",
  "הרבה מילים בלשון נקבה מוסיפות צליל של \"אָה\" בסוף."
 ],
 "What is the plural of \"ספר\" (sefer, book)?": [
  "מה הרבים של \"סֵפֶר\"?",
  "רוב המילים בלשון זכר מקבלות בסוף \"אִים\"."
 ],
 "\"גדול\" (gadol) means big. What does \"קטן\" (katan) mean?": [
  "מה הפירוש של \"קָטָן\"?",
  "ההפך של גדול."
 ],
 "What day is \"יום ראשון\" (yom rishon)?": [
  "איזה יום זה \"יוֹם רִאשׁוֹן\"?",
  "ראשון זה מספר אחד בתור. איזה יום פותח את השבוע בישראל?"
 ],
 "What does \"אני\" (ani) mean?": [
  "מה הפירוש של \"אֲנִי\"?",
  "משתמשים במילה הזאת כשמדברים על עצמך."
 ],
 "What is \"מים\" (mayim)?": [
  "מה זה \"מַיִם\"?",
  "שותים אותם, והם יוצאים מהברז."
 ],
 "How many Hebrew letters change shape at the end of a word?": [
  "כמה אותיות בעברית משנות צורה בסוף מילה?",
  "אלה האותיות הסופיות של כף, מם, נון, פא וצדי."
 ],
 "How does a boy say \"I love\"?": [
  "איך בן אומר שהוא אוהב משהו?",
  "תתחיל עם המילה אני. בלשון נקבה מוסיפים בסוף \"אֶת\"."
 ],
 "Which word means \"you\" when talking to a girl?": [
  "באיזו מילה פונים לבת, במקום \"אַתָּה\"?",
  "למילה של בנים יש הברה אחת יותר."
 ],
 "How do you say \"a good book\"?": [
  "איך מחברים את \"סֵפֶר\" וגם \"טוֹב\" לביטוי אחד?",
  "בעברית מילת התיאור באה אחרי שם העצם, ומתאימה לו."
 ],
 "How do you say \"the house\"?": [
  "איך מוסיפים ה״א הידיעה למילה \"בַּיִת\"?",
  "זאת אות אחת שנדבקת להתחלה של המילה."
 ],
 "What does \"הספר שלי\" (hasefer sheli) mean?": [
  "מה הפירוש של \"הַסֵּפֶר שֶׁלִּי\"?",
  "\"שֶׁל\" אומר למי זה שייך, והסוף \"אִי\" מצביע עליי."
 ],
 "What are the dots and dashes under Hebrew letters called?": [
  "איך קוראים לסימנים הקטנים שמתחת לאותיות?",
  "הם מראים את התנועות, ורוב הספרים למבוגרים בלי אותם."
 ],
 "Most Hebrew words are built from a root. How many letters does a root usually have?": [
  "רוב המילים בעברית בנויות משורש. כמה אותיות יש בדרך כלל בשורש?",
  "תחשוב על המילים \"כָּתַב\", \"מִכְתָּב\" וגם \"כְּתִיבָה\"."
 ],
 "What does \"אבא\" (aba) mean?": [
  "מה הפירוש של \"אַבָּא\"?",
  "הוא בא בזוג עם אמא."
 ],
 "What does \"כן\" (ken) mean?": [
  "מה הפירוש של \"כֵּן\"?",
  "ההפך של \"לֹא\"."
 ],
 "What does \"לא\" (lo) mean?": [
  "מה הפירוש של \"לֹא\"?",
  "ההפך של \"כֵּן\"."
 ],
 "What does \"בבקשה\" (bevakasha) mean?": [
  "מה הפירוש של \"בְּבַקָּשָׁה\"?",
  "אומרים את זה כשמבקשים משהו יפה."
 ],
 "What is a \"חתול\" (chatul)?": [
  "מה זה \"חָתוּל\"?",
  "הוא עושה מיאו."
 ],
 "What is a \"בית\" (bayit)?": [
  "מה זה \"בַּיִת\"?",
  "המקום שבו אתה גר."
 ],
 "What is a \"ספר\" (sefer)?": [
  "מה זה \"סֵפֶר\"?",
  "קוראים אותו."
 ],
 "What number is \"אחת\" (achat)?": [
  "איזה מספר זה \"אַחַת\"?",
  "המספר הכי ראשון."
 ],
 "What number is \"עשר\" (eser)?": [
  "איזה מספר זה \"עֶשֶׂר\"?",
  "תספור את כל האצבעות שלך."
 ],
 "What number is \"שתיים\" (shtayim)?": [
  "איזה מספר זה \"שְׁתַּיִם\"?",
  "כמו זוג."
 ],
 "What color is \"אדום\" (adom)?": [
  "איזה צבע זה \"אָדֹם\"?",
  "הצבע של עגבנייה."
 ],
 "What color is \"כחול\" (kachol)?": [
  "איזה צבע זה \"כָּחֹל\"?",
  "הצבע של השמיים."
 ],
 "What is the second letter of the Hebrew alphabet?": [
  "מה האות השנייה באלף־בית?",
  "קודם \"אָלֶף\", אחריה \"גִּימֶל\". מה באמצע?"
 ],
 "What is the last letter of the Hebrew alphabet?": [
  "מה האות האחרונה באלף־בית?",
  "היא נשמעת כמו \"טֵית\", אבל היא לא טית."
 ],
 "What does \"לילה טוב\" (laila tov) mean?": [
  "מה הפירוש של \"לַיְלָה טוֹב\"?",
  "לילה זה כשחושך בחוץ והולכים לישון."
 ],
 "What is \"לחם\" (lechem)?": [
  "מה זה \"לֶחֶם\"?",
  "מכינים ממנו כריך."
 ],
 "What day is \"יום שבת\" (yom Shabbat)?": [
  "איזה יום זה \"יוֹם שַׁבָּת\"?",
  "יום המנוחה."
 ],
 "What day is \"יום שישי\" (yom shishi)?": [
  "איזה יום זה \"יוֹם שִׁישִׁי\"?",
  "שישי בא מהמספר שש. היום השישי."
 ],
 "What does \"אח\" (ach) mean?": [
  "מה הפירוש של \"אָח\"?",
  "\"אָח\" וגם \"אָחוֹת\" הם זוג."
 ],
 "What does \"אחות\" (achot) mean?": [
  "מה הפירוש של \"אָחוֹת\"?",
  "זאת המילה של בנות, מול \"אָח\"."
 ],
 "What does \"הוא\" (hu) mean?": [
  "מה הפירוש של \"הוּא\"?",
  "המילה הזאת באה בזוג עם \"הִיא\"."
 ],
 "What does \"אנחנו\" (anachnu) mean?": [
  "מה הפירוש של \"אֲנַחְנוּ\"?",
  "יותר מבן אדם אחד, וגם אני בפנים."
 ],
 "\"תלמיד\" (talmid) is a male student. Which word is a female student?": [
  "המילה \"תַּלְמִיד\" היא בלשון זכר. מה המילה בלשון נקבה?",
  "מוסיפים בסוף את האות ה״א, שנשמעת \"אָה\"."
 ],
 "What is the plural of \"ילד\" (yeled, boy)?": [
  "מה הרבים של \"יֶלֶד\"?",
  "ברבים, מילים בלשון זכר נגמרות הרבה פעמים עם \"אִים\"."
 ],
 "What is the plural of \"ילדה\" (yalda, girl)?": [
  "מה הרבים של \"יַלְדָּה\"?",
  "ברבים, מילים בלשון נקבה נגמרות הרבה פעמים עם \"וֹת\"."
 ],
 "\"חם\" (cham) means hot. What does \"קר\" (kar) mean?": [
  "מה הפירוש של \"קַר\"?",
  "ההפך של חם."
 ],
 "\"טוב\" (tov) means good. What does \"רע\" (ra) mean?": [
  "מה הפירוש של \"רַע\"?",
  "ההפך של טוב."
 ],
 "What does \"איפה\" (eifo) mean?": [
  "מה הפירוש של \"אֵיפֹה\"?",
  "שואלים את זה על מקום."
 ],
 "What does \"מה השעה?\" (ma hasha'a?) mean?": [
  "מה הפירוש של \"מָה הַשָּׁעָה\"?",
  "שעה זה שישים דקות."
 ],
 "What does \"סליחה\" (slicha) mean?": [
  "מה הפירוש של \"סְלִיחָה\"?",
  "אומרים את זה כשנתקלים במישהו בטעות."
 ],
 "What is \"יד\" (yad)?": [
  "מה זה \"יָד\"?",
  "כותבים איתה."
 ],
 "Which letter makes no sound of its own and just carries a vowel?": [
  "איזו אות לא עושה צליל משלה, ורק נושאת תנועה?",
  "זאת האות הראשונה."
 ],
 "How does a girl say \"I love\"?": [
  "איך בת אומרת \"אֲנִי אוֹהֵב\", בלשון נקבה?",
  "פעלים בהווה בלשון נקבה נגמרים הרבה פעמים עם \"אֶת\"."
 ],
 "What does \"אנחנו לומדים\" (anachnu lomdim) mean?": [
  "מה הפירוש של \"אֲנַחְנוּ לוֹמְדִים\"?",
  "אנחנו זה כמה אנשים, וגם אני ביניהם."
 ],
 "What does \"אכלתי\" (achalti) mean?": [
  "מה הפירוש של \"אָכַלְתִּי\"?",
  "הסוף \"תִּי\" אומר: אני עשיתי את זה, בעבר."
 ],
 "What does \"אני אלך\" (ani elech) mean?": [
  "מה הפירוש של \"אֲנִי אֵלֵךְ\"?",
  "האל״ף בהתחלה אומרת: אני אעשה את זה, בעתיד."
 ],
 "What does \"החבר שלך\" (hachaver shelcha) mean, said to a boy?": [
  "מה הפירוש של \"הֶחָבֵר שֶׁלְּךָ\", כשמדברים עם בן?",
  "\"שֶׁלְּךָ\" אומר: שייך לך."
 ],
 "What does \"שלנו\" (shelanu) mean?": [
  "מה הפירוש של \"שֶׁלָּנוּ\"?",
  "המילה הזאת קשורה למילה \"אֲנַחְנוּ\"."
 ],
 "How do you say \"a big house\"?": [
  "איך מחברים את \"בַּיִת\" וגם \"גָּדוֹל\" לביטוי אחד?",
  "שם התואר בא אחרי שם העצם, ומתאים לו."
 ],
 "How do you say \"the good girl\"?": [
  "איך מחברים את \"יַלְדָּה\" וגם \"טוֹב\", עם ה״א הידיעה, לביטוי אחד?",
  "שתי המילים מקבלות ה״א בהתחלה, וגם את הסוף של נקבה."
 ],
 "What does \"בבית\" (babayit) mean?": [
  "מה הפירוש של \"בַּבַּיִת\"?",
  "האות בי״ת בהתחלה אומרת: בתוך."
 ],
 "What does \"לבית הספר\" (le-beit hasefer) mean?": [
  "מה הפירוש של \"לְבֵית הַסֵּפֶר\"?",
  "בית ספר זה המקום שבו לומדים. האות למ״ד בהתחלה אומרת: אל."
 ],
 "How do you say \"bread and milk\"?": [
  "איך אומרים ביחד: \"לֶחֶם\", וגם \"חָלָב\"?",
  "האות וי״ו שנדבקת למילה אומרת: וגם."
 ],
 "What does \"למה?\" (lama?) mean?": [
  "מה הפירוש של \"לָמָּה\"?",
  "שואלים את זה כשרוצים לדעת את הסיבה."
 ],
 "What does \"כמה זה עולה?\" (kama ze ole?) mean?": [
  "מה הפירוש של \"כַּמָּה זֶה עוֹלֶה\"?",
  "שואלים את זה בחנות."
 ],
 "כתב (katav, wrote), מכתב (michtav, letter) and כתובת (ktovet, address) share a root. What is it about?": [
  "\"כָּתַב\", \"מִכְתָּב\" וגם \"כְּתֹבֶת\" באים מאותו שורש. על מה השורש הזה?",
  "תסתכל על האותיות שחוזרות: כף, תו, בית."
 ],
 "Which holiday name means \"head of the year\"?": [
  "איזה חג נקרא על שם ההתחלה של השנה?",
  "\"רֹאשׁ\" זה החלק העליון של הגוף, וגם \"שָׁנָה\" זה שנים עשר חודשים."
 ],
 "What number is \"עשרים\" (esrim)?": [
  "איזה מספר זה \"עֶשְׂרִים\"?",
  "הוא נראה כמו הרבים של עשר."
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
