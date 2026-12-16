// PAPT voice: reads text out loud in the right language, English, Spanish and Hebrew each with their own voice.
// A mixed sentence (an English question about a Spanish or Hebrew phrase) is split so each part is read in its language.
// First choice: the natural voice from our relay (Google Chirp 3: HD, saved clips replay for free, capped below
// Google's free tier). If that is off, offline, used up for the month, or fails, it falls back to the device's own
// voices: "Natural"/"Online" voices (Edge), Premium/Enhanced (Apple) and Google voices (Android, Chrome) are preferred.
// The natural voice is always on; a parent can pick the backup device voice per language in the Voice check.
(function (root) {
  'use strict';
  const ok = typeof root.speechSynthesis !== 'undefined' && typeof root.SpeechSynthesisUtterance !== 'undefined';
  const KEY = 'papt-voice-v1';
  const LANGS = { en: 'en-US', es: 'es-US', he: 'he-IL' };

  // ---------------------------------------------------------------- which language is this piece of text?
  const HEB = /[֐-׿]/;
  const ES_MARK = /[ñáéíóúü¿¡]/i;
  const ES_WORDS = new Set('el la los las un una unos unas y del al en con por para que qué es son está están estoy estás soy eres somos ser estar tengo tiene tienes tenemos hay muy bien yo tú usted él ella nosotros ellos ellas mi mis tu tus su sus como cómo dónde cuándo porque pero sí se lo le te nos hola gracias adiós buenos buenas días noches tarde amigo amiga casa libro rojo roja grande pequeño escuela hablo hablas habla comer como come vivir vivo vive voy vas va vamos van ir'.split(' '));
  const EN_WORDS = new Set('the a an and or of to in on is are was were what which how why does do did say says said correct correctly phrase word words means mean meaning you your it this that these those with for from by be not right answer question pick choose sentence translate spanish hebrew english'.split(' '));
  // prefer: the language of the class (a Spanish fight passes 'es'), used for quoted words with no English in them,
  // like "verde" or "quince", which carry too little text to tell on their own.
  function langOf(chunk, prefer, quoted) {
    if (HEB.test(chunk)) return 'he';
    const words = chunk.toLowerCase().match(/[a-zñáéíóúü]+/g) || [];
    let es = 0, en = 0;
    for (const w of words) { if (ES_WORDS.has(w)) es++; if (EN_WORDS.has(w)) en++; if (ES_MARK.test(w)) es += 2; }
    if (/[¿¡]/.test(chunk)) es += 2;
    if (es > en && (es >= 2 || prefer === 'es')) return 'es';     // one stray word like "al" or "un" is not enough
    if (quoted && prefer === 'es' && en === 0 && words.length) return 'es';
    return 'en';
  }
  // Splits text into pieces that each have one language: quoted phrases, ¿...? and ¡...! on their own, then sentences,
  // then Hebrew runs inside a sentence. Neighbouring pieces in the same language are joined back up (max ~220 chars,
  // because some browsers cut off a single long utterance).
  function split(text, prefer) {
    const out = [];
    const quoted = String(text || '').split(/(“[^”]{1,200}”|"[^"]{1,200}"|«[^»]{1,200}»|¿[^?]{1,200}\?|¡[^!]{1,200}!)/);
    let before = '';
    for (const part of quoted) {
      if (!part || !part.trim()) continue;
      const isQuote = /^[“"«¿¡]/.test(part);
      const asksForSpanish = isQuote && /(how do you say|how would you say|say|means?|word for|translate|the spanish for)\s*$/i.test(before.trim());   // "How do you say "please"": the quote is English
      before = part;
      const sentences = isQuote ? [part] : part.split(/(?<=[.!?:;])\s+/);
      for (const s of sentences) {
        for (const bit of s.split(/([֐-׿][֐-׿\s'"׳״\-־,.]*[֐-׿.,]?)/)) {
          if (!bit || !bit.trim()) continue;
          const clean = isQuote ? bit.replace(/^[“"«]|[”"»]$/g, '') : bit;
          if (!/[\p{L}\p{N}]/u.test(clean)) { if (out.length) out[out.length - 1].text += clean.trim(); continue; }   // lone punctuation stays with its sentence
          out.push({ lang: asksForSpanish && !ES_MARK.test(clean) ? 'en' : langOf(clean, prefer, isQuote), text: clean.trim() });
        }
      }
    }
    const merged = [];
    for (const p of out) {
      const last = merged[merged.length - 1];
      if (last && last.lang === p.lang && last.text.length + p.text.length < 220) last.text += (/^[.,?!;:)]/.test(p.text) ? '' : ' ') + p.text;
      else merged.push(Object.assign({}, p));
    }
    return merged;
  }

  // ---------------------------------------------------------------- math read the way a teacher says it (English only)
  function spoken(t) {
    return String(t || '')
      .replace(/\b(\d+)\/(\d+)\/(\d+)\b/g, '$1 $2 $3')
      .replace(/\s*°F/g, ' degrees Fahrenheit').replace(/\s*°C/g, ' degrees Celsius')
      .replace(/π/g, ' pi ')
      .replace(/([\w)])\s*−\s*/g, '$1 minus ')
      .replace(/([\w)])\s+-\s+/g, '$1 minus ')
      .replace(/(^|[\s(=])[−-](?=\d|[a-z](?![a-z]))/g, '$1negative ')
      .replace(/([\w)])\s*[×*]\s*/g, '$1 times ')
      .replace(/÷/g, ' divided by ')
      .replace(/\s*\+\s*/g, ' plus ')
      .replace(/(\d)\s*\(/g, '$1 times the quantity (')
      .replace(/(\d|\)|(?<![a-z])[a-z])\s*\/\s*(?=\d|\(|[a-z](?![a-z]))/g, '$1 over ')
      .replace(/\$(\d[\d,]*(?:\.\d+)?)/g, '$1 dollars')
      .replace(/%/g, ' percent').replace(/²/g, ' squared').replace(/³/g, ' cubed')
      .replace(/\s*=\s*/g, ' equals ').replace(/\s*≤\s*/g, ' is at most ').replace(/\s*≥\s*/g, ' is at least ')
      .replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // ---------------------------------------------------------------- choosing the best voice
  const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe organ|fred|junior|ralph|kathy|princess)\b/i;
  const GOOD = { en: /aria|jenny|ava|andrew|emma|brian|michelle|samantha|allison|nicky/i, es: /dalia|jorge|elvira|alvaro|álvaro|paulina|monica|mónica|paloma|salome|salomé|elena|lupe|ximena|marisol/i, he: /hila|avri|carmit|asaf/i };
  const langMatch = (v, lang) => { const l = String(v.lang || '').toLowerCase().replace('_', '-'); return lang === 'he' ? l.startsWith('he') || l.startsWith('iw') : l.startsWith(lang); };
  function score(v, lang) {
    const n = v.name || '', l = String(v.lang || '').toLowerCase().replace('_', '-');
    let s = 0;
    if (/natural|neural/i.test(n)) s += 50;
    if (/online/i.test(n)) s += 20;
    if (/premium/i.test(n)) s += 45;
    if (/enhanced/i.test(n)) s += 35;
    if (/google/i.test(n)) s += 18;
    if (v.localService === false) s += 5;
    if (GOOD[lang] && GOOD[lang].test(n)) s += 10;
    if (lang === 'en' && l === 'en-us') s += 10;
    if (lang === 'es' && (l === 'es-us' || l === 'es-mx' || l === 'es-419')) s += 10;
    if (lang === 'es' && l === 'es-es') s += 5;
    if (ANDROID) s += 15;          // Android lists its voices by language only, so quality can't be told from the name
    if (/compact|espeak|eloquence/i.test(n)) s -= 30;
    if (NOVELTY.test(n)) s -= 100;
    return s;
  }
  const ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
  const quality = s => (s >= 45 ? 'natural' : s >= 15 ? 'good' : 'basic');
  function voices() { try { return ok ? root.speechSynthesis.getVoices() || [] : []; } catch (e) { return []; } }
  function list(lang) {
    return voices().filter(v => langMatch(v, lang)).map(v => ({ voice: v, name: v.name, lang: v.lang, score: score(v, lang), quality: quality(score(v, lang)) }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }
  function settings() { try { return JSON.parse(root.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(s) { try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }
  function pick(lang) {
    const all = list(lang);
    const want = settings()[lang];
    return (want && all.find(x => x.name === want)) || all[0] || null;
  }
  function setChoice(lang, name) { const s = settings(); if (name) s[lang] = name; else delete s[lang]; save(s); }
  function rate() { const r = Number(settings().rate); return r >= 0.6 && r <= 1.4 ? r : 0.95; }
  function setRate(r) { const s = settings(); s.rate = r; save(s); }

  // Voices load a moment after the page; some browsers only list them after the voiceschanged event.
  let readyP = null;
  function ready() {
    if (!ok) return Promise.resolve([]);
    if (voices().length) return Promise.resolve(voices());
    if (!readyP) readyP = new Promise(res => {
      const done = () => res(voices());
      try { root.speechSynthesis.addEventListener('voiceschanged', done, { once: true }); } catch (e) { /* old browser */ }
      setTimeout(done, 1500);
    });
    return readyP;
  }

  // ---------------------------------------------------------------- the natural voice (relay)
  const HAS_AUDIO = typeof root.Audio !== 'undefined' && typeof root.fetch !== 'undefined' && typeof root.URL !== 'undefined' && typeof root.URL.createObjectURL === 'function';
  // A tiny silent clip played during the tap, so phones allow the real clip that arrives a moment later.
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
  function relay() { try { const a = JSON.parse(root.localStorage.getItem('papt-app-v1') || '{}') || {}; return a.relay && a.code ? { url: String(a.relay).replace(/\/+$/, ''), code: a.code } : null; } catch (e) { return null; } }
  function cloudOn() { return true; }           // always on: there is no switch to turn the natural voice off
  let cloudRestUntil = 0;                       // after a failure, skip the relay for a while instead of waiting on it every line
  function cloudReady() { return HAS_AUDIO && cloudOn() && Date.now() >= cloudRestUntil && Boolean(relay()); }
  const clips = new Map();                      // text -> Promise<blob URL>, so a replayed line starts at once
  // redo: ask the relay for a fresh recording of this line (skipping its saved copy), used when a clip came back looped.
  function clip(lang, text, redo) {
    const who = lang === 'he' ? heVoice() : '';
    const k = lang + who + '|' + text;
    if (clips.has(k) && !redo) return clips.get(k);
    const r = relay();
    const body = Object.assign({ lang, text }, who ? { voice: who } : {}, redo ? { redo: true } : {});
    const p = root.fetch(r.url + '/tts', { method: 'POST', headers: { 'content-type': 'application/json', 'x-family-code': r.code }, body: JSON.stringify(body) })
      .then(res => {
        if (!res.ok || !/audio/.test(res.headers.get('content-type') || '')) {
          cloudRestUntil = Date.now() + (res.status === 400 ? 0 : 10 * 60 * 1000);
          throw new Error('no clip ' + res.status);
        }
        return res.blob();
      })
      .then(b => root.URL.createObjectURL(b));
    p.catch(() => clips.delete(k));
    clips.set(k, p);
    if (clips.size > 200) clips.delete(clips.keys().next().value);
    return p;
  }
  let player = null;
  function getPlayer() { if (!player) { player = new root.Audio(); player.preload = 'auto'; } return player; }

  // ---------------------------------------------------------------- speaking
  let session = 0;
  function stop() {
    session++;
    if (player) { try { player.pause(); player.onended = player.onerror = player.onloadedmetadata = null; } catch (e) { /* not playing */ } }
    if (ok) { try { root.speechSynthesis.cancel(); } catch (e) { /* nothing playing */ } }
  }
  // Google's generative voice sometimes loops a phrase ("אשר אין בה מום, אשר אין בה מום..."). A looped clip is much longer than
  // its text should take: about 0.085 s per character for Hebrew, a bit less for English and Spanish. Past 1.7x that (plus a
  // second), the app asks once for a fresh recording, which replaces the saved bad one.
  const tooLong = (seconds, text) => isFinite(seconds) && seconds > String(text).length * 0.085 * 1.7 + 1;
  const redone = new Set();
  // speak(text, { onend, math, prefer, phrases }) reads each language piece with its own voice. math: read math symbols in words.
  // Natural voice first; any piece it can't get is read by the device voice, and so is the rest of that reading.
  // A language this device has no voice for is skipped (an English voice reading Hebrew letters is gibberish).
  // Returns the list of pieces with the voice used for each (handy for the Voice check and for tests).
  function speak(text, opts = {}) {
    stop();
    const mine = ++session, plan = [];
    let pieces = split(text, opts.prefer).map(p => ({ lang: p.lang, text: p.lang === 'en' && opts.math !== false ? spoken(p.text) : p.text }));
    // phrases: one clip per phrase (cut at commas and stops) instead of one per sentence. Short clips keep the voice from
    // looping on long Torah verses. Very short bits stay joined to the phrase before them.
    if (opts.phrases) pieces = pieces.flatMap(p => p.text.split(/(?<=[,;:.])\s+/).reduce((acc, t) => {
      if (acc.length && (t.length < 12 || acc[acc.length - 1].text.length < 12)) acc[acc.length - 1].text += ' ' + t; else acc.push({ lang: p.lang, text: t });
      return acc;
    }, []));
    const done = () => { if (mine === session && opts.onend) opts.onend(); };
    if (cloudReady() && pieces.length) {
      for (const p of pieces) plan.push({ lang: p.lang, text: p.text, voice: 'natural' });
      const a = getPlayer();
      try { a.src = SILENT; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* unlock not needed here */ }
      playCloud(pieces, 0, mine, done);
      return plan;
    }
    return device(pieces, mine, done, plan);
  }
  function playCloud(pieces, i, mine, done) {
    if (mine !== session) return;
    if (i >= pieces.length) return done();
    const now = clip(pieces[i].lang, pieces[i].text);
    if (i + 1 < pieces.length) clip(pieces[i + 1].lang, pieces[i + 1].text).catch(() => {});   // fetch the next line while this one plays
    now.then(url => {
      if (mine !== session) return;
      const a = getPlayer();
      const key = pieces[i].lang + '|' + pieces[i].text;
      a.onloadedmetadata = () => {
        if (mine !== session || redone.has(key) || !tooLong(a.duration, pieces[i].text)) return;
        redone.add(key);                                                       // only once per line, so a long line can't loop the app
        a.onended = a.onerror = null; try { a.pause(); } catch (e) { /* fine */ }
        clip(pieces[i].lang, pieces[i].text, true).then(() => playCloud(pieces, i, mine, done)).catch(() => device(pieces.slice(i), mine, done, []));
      };
      a.onended = () => playCloud(pieces, i + 1, mine, done);
      a.onerror = () => device(pieces.slice(i), mine, done, []);
      a.src = url;
      a.playbackRate = rate();
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => { if (mine === session) { a.onended = a.onerror = null; device(pieces.slice(i), mine, done, []); } });
    }).catch(() => device(pieces.slice(i), mine, done, []));
  }
  function device(pieces, mine, done, plan) {
    if (mine !== session) return plan;
    if (!ok) { done(); return plan; }
    let left = 0;
    const finish = () => { if (--left <= 0) done(); };
    for (const p of pieces) {
      const v = pick(p.lang);
      plan.push({ lang: p.lang, text: p.text, voice: v ? v.name : null });
      if (!v && p.lang !== 'en') continue;
      const u = new root.SpeechSynthesisUtterance(p.text);
      u.lang = v ? v.lang : LANGS[p.lang];
      if (v) u.voice = v.voice;
      u.rate = rate(); u.pitch = 1;
      u.onend = u.onerror = finish;
      left++;
      root.speechSynthesis.speak(u);
    }
    if (!left) done();
    return plan;
  }

  // ---------------------------------------------------------------- prayers and Torah, read in modern Israeli Hebrew
  // Blessings and the parasha are read the way an Israeli reads them today: the voice gets plain Hebrew with NO nikud and
  // no trope (nikud made Google's voice stress words oddly and sound stiff), God's name said "Adonai", and words joined by a
  // maqaf read as two words. The screen keeps the text exactly as printed, nikud and all.
  // In the Torah, יֱהֹוִה (after אֲדֹנָי) is read "Elohim". God's name is spelled the way it is said (אדונאי), because plain
  // אדני could be read "adoni".
  const NAME_SAY = '\u05D0\u05D3\u05D5\u05E0\u05D0\u05D9';             // אדונאי
  const ELOHIM_SAY = '\u05D0\u05DC\u05D5\u05D4\u05D9\u05DD';           // אלוהים
  const P = '[\u05B0-\u05BC\u05C1\u05C2\u05C7]*';
  const NAME = new RegExp('(^|[\\s(\u05BE])([\u05D5\u05D1\u05DC\u05DB\u05DE\u05D4]' + P + ')?(\u05D9' + P + '\u05D4' + P + '\u05D5' + P + '\u05D4' + P + '|\u05D9' + P + '\u05D9' + P + ')(?=[\\s,.:;)\u05BE\u05C3]|$)', 'g');
  // Nikud text -> everyday full spelling (ktiv male), so plain letters still read right: kubutz and cholam get a vav
  // (כֻּלּוֹ -> כולו, קֹדֶשׁ -> קודש), chirik before a vowel gets a yud (קִדְּשָׁנוּ -> קידשנו), a consonant vav in the middle
  // of a word is doubled (צִוָּנוּ -> ציוונו). Works on one word at a time, before the points are dropped.
  const KEEP_SHORT = new Set(['משה', 'זאת', 'לא', 'ראש', 'כל']);
  // Common prayer words whose everyday spelling the rules can't guess (plain letters, as the rules leave them -> as written today).
  const LITURGY_FIX = { 'והיגיענו': 'והגיענו', 'וקימנו': 'וקיימנו', 'שהחינו': 'שהחיינו', 'קדשו': 'קודשו', 'קדשך': 'קודשך',
    // לֵאמֹר is said "le-MOR" (the alef is silent); plain לאמור gets read "le-emor", so it is sent spelled the way it sounds,
    // with nikud on this one word only, so it can't be read any other way.
    'לאמור': '\u05DC\u05B5\u05DE\u05D5\u05B9\u05E8', 'לאמר': '\u05DC\u05B5\u05DE\u05D5\u05B9\u05E8',
    'אלהם': 'אליהם', 'חכמה': 'חוכמה', 'צהרים': 'צוהריים', 'ירושלים': 'ירושלים', 'עלינו': 'עלינו' };
  function fullSpelling(w) {
    const L = []; const re = /([\u05D0-\u05EA])([\u05B0-\u05C7]*)/g; let m;
    while ((m = re.exec(w))) L.push([m[1], m[2]]);
    if (L.length < 2 || KEEP_SHORT.has(L.map(x => x[0]).join(''))) return w;
    const FULLV = /[\u05B1-\u05BB\u05C7]/;
    const vowelVav = i => L[i] && L[i][0] === '\u05D5' && i > 0 && !/[\u05B0-\u05BB]/.test(L[i - 1][1].replace('\u05BC', '')) && (L[i][1] === '\u05BC' || L[i][1] === '\u05B9');
    let out = '';
    L.forEach(([ch, p], i) => {
      const next = L[i + 1];
      if (ch === '\u05D5' && i > 0 && i < L.length - 1 && !vowelVav(i) && /[\u05B0-\u05BB]/.test(p.replace('\u05BC', '')) && !(L[i - 1][0] === '\u05D5')) {
        out += '\u05D5\u05D5'; return;                                            // consonant vav: וו (the cholam on it needs no extra vav)
      }
      out += ch;
      if (!next) return;
      if (p.includes('\u05BB')) out += '\u05D5';                               // kubutz -> ו
      else if (p.includes('\u05B9') && ch !== '\u05D5' && next[0] !== '\u05D0' && !vowelVav(i + 1)) out += '\u05D5';   // cholam -> ו (not before a silent alef)
      else if (p.includes('\u05B4') && next[0] !== '\u05D9' && !(i === 0 && ch === '\u05DE' && next[1].includes('\u05BC')) &&   // (מִכָּל: the prefix min takes no yud)
        (FULLV.test(next[1]) || (next[1].includes('\u05B0') && next[1].includes('\u05BC')) || vowelVav(i + 1))) out += '\u05D9';   // chirik -> י
    });
    return out;
  }
  function liturgy(text) {
    let t = String(text || '').normalize('NFD')
      .replace(/\((?:בשבת|ביום טוב|בעשרה|בראש השנה|בסוכות)[^)]*\)/g, ' ')   // "on Shabbat" inserts are not read out
      // The big pause marks of the trope (etnachta, segol, shalshelet, zakef, revia) become commas, so the voice pauses where a
      // reader would. One long run-on verse made Google's voice loop a phrase ("אשר אין בה מום" three times).
      .replace(/[^\s\u05C3]*[\u0591-\u0595\u0597][^\s\u05C3]*(?=\s|$)/g, w => (/[,.:;]$/.test(w) ? w : w + ','))
      .replace(/[\u0591-\u05AF\u05BD\u05C0\u05C4\u05C5]/g, '')            // trope, meteg, paseq, upper/lower dots
      .replace(/\u05C3/g, '.').replace(/\u05BE/g, ' ').replace(/\{[פס]\}/g, ' ');
    t = t.replace(NAME, (m, lead, pre, name) => {
      const say = /\u05B1|\u05D5\u05B4/.test(name) ? ELOHIM_SAY : NAME_SAY;   // יֱהֹוִה is read Elohim
      return lead + (pre ? pre[0] : '') + say;                          // לאדונאי, באדונאי
    });
    t = t.replace(/[\u05D0-\u05EA][\u05B0-\u05C7\u05D0-\u05EA]*/g, fullSpelling);
    t = t.replace(/[\u05B0-\u05BC\u05BF\u05C1\u05C2\u05C7]/g, '');          // drop the nikud for the voice only
    t = t.replace(/[\u05D0-\u05EA]+/g, w => LITURGY_FIX[w] || w);
    const fix = root.PAPT_HE_FIX || {};                                  // words the voice says wrong, fixed in hebrew-speech.js
    t = t.replace(/[\u05D0-\u05EA]+/g, w => (Object.prototype.hasOwnProperty.call(fix, w) ? fix[w] : w));
    return t.replace(/\s+/g, ' ').replace(/\s+([.,:;])/g, '$1').trim().normalize('NFC');
  }

  // ---------------------------------------------------------------- the Hebrew natural voice: a young guy or a young woman
  // Both are Google Chirp 3: HD Hebrew voices picked to sound like an Israeli in their twenties. The student or parent picks
  // one; it is used for every Hebrew line (Hebrew class, prayers, parasha). Saved on this device.
  function heVoice() { return settings().heVoice === 'f' ? 'f' : 'm'; }
  function setHeVoice(v) { const s = settings(); s.heVoice = v === 'f' ? 'f' : 'm'; save(s); clips.clear(); }

  if (ok) { try { root.speechSynthesis.getVoices(); } catch (e) { /* fine */ } }
  root.PAPT_VOICE = { tooLong, liturgy, heVoice, setHeVoice, ok: ok || HAS_AUDIO, deviceOk: ok, LANGS, cloudOn, cloudReady, split, langOf, spoken, list, pick, quality, setChoice, rate, setRate, settings, ready, speak, stop };
})(typeof window !== 'undefined' ? window : globalThis);
