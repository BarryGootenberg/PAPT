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
  function clip(lang, text) {
    const k = lang + '|' + text;
    if (clips.has(k)) return clips.get(k);
    const r = relay();
    const p = root.fetch(r.url + '/tts', { method: 'POST', headers: { 'content-type': 'application/json', 'x-family-code': r.code }, body: JSON.stringify({ lang, text }) })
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
    if (player) { try { player.pause(); player.onended = player.onerror = null; } catch (e) { /* not playing */ } }
    if (ok) { try { root.speechSynthesis.cancel(); } catch (e) { /* nothing playing */ } }
  }
  // speak(text, { onend, math, prefer }) reads each language piece with its own voice. math: read math symbols in words.
  // Natural voice first; any piece it can't get is read by the device voice, and so is the rest of that reading.
  // A language this device has no voice for is skipped (an English voice reading Hebrew letters is gibberish).
  // Returns the list of pieces with the voice used for each (handy for the Voice check and for tests).
  function speak(text, opts = {}) {
    stop();
    const mine = ++session, plan = [];
    const pieces = split(text, opts.prefer).map(p => ({ lang: p.lang, text: p.lang === 'en' && opts.math !== false ? spoken(p.text) : p.text }));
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

  // ---------------------------------------------------------------- Chabad pronunciation
  // Google's Hebrew voice only speaks modern Israeli Hebrew. To make it sound Chabad (Lubavitch), the text sent to the
  // voice is respelled; the screen keeps the normal spelling. The rules were checked against recordings of Rabbi Dovid
  // Hurwitz reading the morning blessings (analysed privately, never stored in the app):
  //   God's name -> "Adonoy" (short middle vowel, strong "noy" at the end)
  //   kamatz -> "o" (Boruch, atoh, ho-)          tav without a dagesh -> "s" (mitzvosov, Shabbos)
  //   tzere -> "ei" (Eloheinu, melech stays e)   cholam in the stressed syllable -> "oy" (ho-OY-lom, TOY-roh)
  // Chabad stresses the next-to-last syllable, so that is where cholam becomes "oy"; elsewhere it stays "o" (E-lo-HEI-nu).
  // The changed text is also a different cache key, so Chabad clips are saved apart from Israeli ones.
  const NAME_SAY = 'אֲדֹנוֹי';   // אֲדֹנוֹי
  const VOWEL = /[ֱ-ׇֻ]/;
  function chabadWord(w) {
    const cl = [];
    const re = /([א-ת])([ְ-ׇ]*)/g; let m;
    while ((m = re.exec(w))) cl.push([m[1], m[2]]);
    if (!cl.length) return w;
    // vowel nuclei: a letter with a vowel point, or a vav that is itself the vowel (shuruk / cholam male)
    const isVowelVav = i => cl[i][0] === 'ו' && i > 0 && !VOWEL.test(cl[i - 1][1]) && (cl[i][1] === 'ּ' || /[ֹֺ]/.test(cl[i][1]));
    const nuclei = [];
    cl.forEach((c, i) => { if (isVowelVav(i) || (VOWEL.test(c[1]) && !(c[0] === 'ו' && /[ֹֺ]/.test(c[1]) && isVowelVav(i)))) nuclei.push(i); });
    const stressed = nuclei.length >= 2 ? nuclei[nuclei.length - 2] : -1;
    let out = '';
    let skip = 0;
    cl.forEach(([ch, marks], i) => {
      if (skip) { skip--; return; }
      const next = cl[i + 1];
      // -ָיו at the end of a word (mitzvosov, yodov): the yud is silent, so say "ov"
      if (/[\u05B8]/.test(marks) && next && next[0] === '\u05D9' && !next[1] && cl[i + 2] && cl[i + 2][0] === '\u05D5' && !cl[i + 2][1] && i + 2 === cl.length - 1) {
        if (ch === '\u05EA' && !marks.includes('\u05BC')) ch = '\u05E1';
        out += ch + marks.replace(/\u05B8/g, '') + '\u05D5\u05B9\u05D1'; skip = 2; return;
      }
      if (ch === '\u05D5' && /[\u05B8\u05C7]/.test(marks)) marks = marks.replace('\u05BC', '');   // a doubled vav with kamatz is still "vo"

      if (ch === 'ת' && !marks.includes('ּ')) ch = 'ס';                          // soft tav -> s
      let tail = '';
      if (/[ָׇ]/.test(marks)) { marks = marks.replace(/[ָׇ]/g, ''); tail = 'וֹ'; }   // kamatz -> written "o"
      else if (marks.includes('ֵ') && !(next && next[0] === 'י')) tail = 'י';      // tzere -> "ei"
      const cholam = /[ֹֺ]/.test(marks);
      if (cholam && i === stressed && !(next && next[0] === 'י')) tail += 'י';            // stressed cholam -> "oy"
      out += ch + marks + tail;
    });
    return out;
  }
  function chabad(text) {
    let t = String(text || '').normalize('NFD').replace(/[֑-ֽ֯]/g, '');
    // God's name, with or without a prefix letter (לַ, בַּ, וַ ...). Marked first so the vowel rules leave it alone.
    t = t.replace(/([ובלמכה][ְ-ּ]*)?(?:י[ְ-ּ]*ה[ְ-ּ]*ו[ְ-ּ]*ה[ְ-ּ]*|י[ְ-ּ]*י[ְ-ּ]*)(?=[\s,.:;־)]|$)/g,
      (m, pre) => (pre ? pre.replace(/[ְ-ּ]/g, '') + 'ַ' : '') + '\u0001');
    t = t.replace(/[א-ת][ְ-ׇא-ת]*/g, chabadWord);
    return t.replace(/\u0001/g, NAME_SAY).normalize('NFC');
  }

  if (ok) { try { root.speechSynthesis.getVoices(); } catch (e) { /* fine */ } }
  root.PAPT_VOICE = { chabad, ok: ok || HAS_AUDIO, deviceOk: ok, LANGS, cloudOn, cloudReady, split, langOf, spoken, list, pick, quality, setChoice, rate, setRate, settings, ready, speak, stop };
})(typeof window !== 'undefined' ? window : globalThis);
