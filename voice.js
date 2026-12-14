// PAPT voice: reads text out loud with the best free voice on this device, in the right language.
// English, Spanish and Hebrew each get their own voice; a mixed sentence (an English question about a Spanish or
// Hebrew phrase) is split so each part is read by a voice of its language. Uses the browser's own speech engine:
// free, nothing is sent to our relay. "Natural"/"Online" voices (Edge), Premium/Enhanced voices (Apple) and Google
// voices (Android, Chrome) are preferred. A parent can pick a voice per language in the Voice check on the Parent screen.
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

  // ---------------------------------------------------------------- speaking
  let session = 0;
  function stop() { session++; if (ok) { try { root.speechSynthesis.cancel(); } catch (e) { /* nothing playing */ } } }
  // speak(text, { onend, math, prefer }) reads each language piece with its own voice. math: read math symbols in words.
  // A language this device has no voice for is skipped (an English voice reading Hebrew letters is gibberish).
  // Returns the list of pieces with the voice used for each (handy for the Voice check and for tests).
  function speak(text, opts = {}) {
    stop();
    const mine = ++session, plan = [];
    if (!ok) { if (opts.onend) opts.onend(); return plan; }
    const pieces = split(text, opts.prefer);
    let left = 0;
    const finish = () => { if (mine === session && --left <= 0 && opts.onend) opts.onend(); };
    for (const p of pieces) {
      const v = pick(p.lang);
      const say = p.lang === 'en' && opts.math !== false ? spoken(p.text) : p.text;
      plan.push({ lang: p.lang, text: say, voice: v ? v.name : null });
      if (!v && p.lang !== 'en') continue;
      const u = new root.SpeechSynthesisUtterance(say);
      u.lang = v ? v.lang : LANGS[p.lang];
      if (v) u.voice = v.voice;
      u.rate = rate(); u.pitch = 1;
      u.onend = u.onerror = finish;
      left++;
      root.speechSynthesis.speak(u);
    }
    if (!left && opts.onend) opts.onend();
    return plan;
  }

  if (ok) { try { root.speechSynthesis.getVoices(); } catch (e) { /* fine */ } }
  root.PAPT_VOICE = { ok, LANGS, split, langOf, spoken, list, pick, quality, setChoice, rate, setRate, settings, ready, speak, stop };
})(typeof window !== 'undefined' ? window : globalThis);
