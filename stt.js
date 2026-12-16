/*
 * PAPT — on-device speech-to-text for the chat composer.
 *
 * Privacy contract:
 *  - Web Speech API only. No getUserMedia, MediaRecorder, AudioContext,
 *    audio blobs, or any upload. Nothing here calls fetch/XHR/WebSocket/beacon.
 *  - On-device first: recognition.processLocally = true whenever the browser can
 *    do it. If its language pack is only "downloadable", the student's mic tap asks
 *    the browser to install its own pack once (SR.install, still on-device).
 *  - Fallback (decided by Oran, Dec 16 2026, after on-device failed on his son's
 *    phone): where on-device isn't possible, the browser's regular speech service
 *    is used, like the mic on any website (the browser vendor turns the clip into
 *    text). Set config.allowCloudFallback = false to go back to on-device only.
 *  - Speech only fills the <textarea>. Never submits. Student reviews, then Send.
 *  - Host shell only: inside any iframe (Build Studio) this module is a no-op.
 *
 * Plain classic script, no build step. Load with:
 *   <script src="stt.js" defer></script>
 * Auto-attaches to every <textarea data-stt>. Manual: PAPT_STT.attach(el).
 * data-stt-send="<button id>": pressing that button (or Enter) mid-speech stops
 * listening and leaves the box to the page's own send(), which clears it.
 * Test: tests/stt.test.mjs.
 */
(function () {
  'use strict';

  var w = window;
  var doc = w.document;

  var IN_FRAME = (function () {
    try { return w.self !== w.top; } catch (e) { return true; }
  })();

  var SR = IN_FRAME ? null : (w.SpeechRecognition || w.webkitSpeechRecognition || null);

  var LOCALES = { en: 'en-US', es: 'es-US', he: 'he-IL' };
  var ORDER = ['en', 'es', 'he'];

  // Built-in copy so the module works even before the keys land in the i18n/ dictionaries.
  // Must stay identical to the stt.* keys in i18n/en.js, es.js, he.js.
  var FALLBACK = {
    en: {
      'stt.micLabel': 'Speak answer',
      'stt.stopLabel': 'Stop listening',
      'stt.listening': 'Listening on device...',
      'stt.packMissing': "Offline voice pack for this language isn't installed on this device—please type instead.",
      'stt.micBlocked': 'Microphone permission is blocked in your browser.',
      'stt.errorFallback': 'Voice input stopped. You can edit or type your answer.',
      'stt.langLabel': 'Voice language: {lang}',
      'stt.installing': "Getting this language's voice pack (one time)…"
    },
    es: {
      'stt.micLabel': 'Hablar respuesta',
      'stt.stopLabel': 'Detener micrófono',
      'stt.listening': 'Escuchando en el dispositivo...',
      'stt.packMissing': 'El paquete de voz sin conexión para este idioma no está instalado en este dispositivo; por favor escribe.',
      'stt.micBlocked': 'El permiso del micrófono está bloqueado en tu navegador.',
      'stt.errorFallback': 'La entrada de voz se detuvo. Puedes editar o escribir tu respuesta.',
      'stt.langLabel': 'Idioma de voz: {lang}',
      'stt.installing': 'Descargando el paquete de voz de este idioma (solo una vez)…'
    },
    he: {
      'stt.micLabel': 'הקלטת תשובה',
      'stt.stopLabel': 'עצור הקלטה',
      'stt.listening': 'מקשיב במכשיר...',
      'stt.packMissing': 'חבילת הזיהוי הקולי הלא-מקוונת עבור שפה זו אינה מותקנת במכשיר — אנא הקלד.',
      'stt.micBlocked': 'הרשאת המיקרופון חסומה בדפדפן.',
      'stt.errorFallback': 'הקלט הקולי נעצר. ניתן לערוך או להקליד את התשובה.',
      'stt.langLabel': 'שפת הקול: {lang}',
      'stt.installing': 'מוריד את חבילת הקול של השפה הזאת (פעם אחת)…'
    }
  };

  var config = {
    // true (Dec 16 2026): where on-device recognition isn't possible, use the browser's own speech service.
    allowCloudFallback: true,
    noticeMs: 6000
  };

  var subjectLang = null; // set by lesson/practice pages via PAPT_STT.setSubjectLang('he')

  /* ---------- helpers (pure, exported for tests) ---------- */

  function norm(code) {
    if (!code) return null;
    var c = String(code).slice(0, 2).toLowerCase();
    return LOCALES[c] ? c : null;
  }

  function uiLang() {
    return norm(doc && doc.documentElement && doc.documentElement.lang) || 'en';
  }

  // Priority: student's pill > textarea data-stt-lang > page subject > setSubjectLang() > UI language.
  function resolveLang(o) {
    o = o || {};
    return norm(o.override) || norm(o.textareaLang) || norm(o.bodyLang) ||
           norm(o.subjectLang) || norm(o.uiLang) || 'en';
  }

  var OPENERS = /[\s(\[{"'“‘«־—-]$/;
  var CLOSERS = /^[\s.,!?;:)\]}"'”’»׃—-]/;

  // Insert a speech chunk between the text before and after the caret,
  // adding one space only where the words would otherwise touch.
  function joinText(before, chunk, after) {
    before = before || ''; after = after || '';
    chunk = (chunk || '').replace(/\s+/g, ' ').trim();
    if (!chunk) return { value: before + after, caret: before.length };
    var pre = before && !OPENERS.test(before) ? ' ' : '';
    var post = after && !CLOSERS.test(after) ? ' ' : '';
    var head = before + pre + chunk;
    return { value: head + post + after, caret: head.length };
  }

  function canRunLocally() {
    if (!SR) return false;
    try { return 'processLocally' in new SR(); } catch (e) { return false; }
  }

  function isSupported() {
    if (!SR || IN_FRAME) return false;
    return canRunLocally() || config.allowCloudFallback === true;
  }

  function tr(key, vars) {
    var s = null;
    var fn = (w.PAPT_I18N && w.PAPT_I18N.t) || (w.i18n && w.i18n.t) || w.t;
    if (typeof fn === 'function') {
      try { s = fn(key, vars); } catch (e) { s = null; }
      if (s === key) s = null;
    }
    if (!s) s = (FALLBACK[uiLang()] || FALLBACK.en)[key] || FALLBACK.en[key] || key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  function langName(code) {
    try { return new Intl.DisplayNames([uiLang()], { type: 'language' }).of(code); }
    catch (e) { return code.toUpperCase(); }
  }

  /* ---------- styles (logical properties only, theme vars with fallbacks) ---------- */

  var styled = false;
  function injectStyles() {
    if (styled) return; styled = true;
    var css =
      '.papt-stt{display:inline-flex;align-items:center;gap:.375rem;margin-inline-start:.5rem;position:relative;flex:none}' +
      '.papt-stt[hidden],.papt-stt-status[hidden]{display:none!important}' +
      '.papt-stt button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '.papt-stt-mic{inline-size:44px;block-size:44px;border-radius:50%;display:grid;place-items:center;padding:0;' +
        'color:var(--text,#fff);background:var(--surface-2,rgba(255,255,255,.08));border:1px solid var(--border,rgba(255,255,255,.18));' +
        'transition:background .15s,box-shadow .15s,transform .1s}' +
      '.papt-stt-mic:active{transform:scale(.94)}' +
      '.papt-stt-mic:focus-visible,.papt-stt-pill:focus-visible{outline:2px solid var(--accent,#7c5cff);outline-offset:2px}' +
      '.papt-stt-mic svg{inline-size:20px;block-size:20px}' +
      '.papt-stt-mic[aria-pressed="true"]{background:var(--danger,#ff3b5c);border-color:transparent;color:#fff;' +
        'animation:papt-stt-pulse 1.4s ease-out infinite}' +
      '@keyframes papt-stt-pulse{0%{box-shadow:0 0 0 0 rgba(255,59,92,.55)}100%{box-shadow:0 0 0 14px rgba(255,59,92,0)}}' +
      '.papt-stt-pill{min-inline-size:2.4rem;padding:.3rem .5rem;border-radius:999px;font-weight:700;font-size:.72rem;letter-spacing:.06em;' +
        'color:var(--text,#fff);background:transparent;border:1px solid var(--border,rgba(255,255,255,.22))}' +
      '.papt-stt-status{position:absolute;inset-block-end:calc(100% + .4rem);inset-inline-end:0;white-space:nowrap;max-inline-size:min(80vw,26rem);' +
        'overflow:hidden;text-overflow:ellipsis;font-size:.8rem;padding:.3rem .6rem;border-radius:.5rem;unicode-bidi:plaintext;' +
        'color:var(--text,#fff);background:var(--surface-3,rgba(20,20,30,.92));border:1px solid var(--border,rgba(255,255,255,.18));pointer-events:none}' +
      '.papt-stt-status.is-live::before{content:"";display:inline-block;inline-size:.5rem;block-size:.5rem;border-radius:50%;' +
        'background:var(--danger,#ff3b5c);margin-inline-end:.4rem;vertical-align:middle}' +
      '.papt-stt-status.is-warn{white-space:normal;color:var(--text,#fff);border-color:var(--warn,#ffb020)}' +
      '@media (prefers-reduced-motion:reduce){.papt-stt-mic[aria-pressed="true"]{animation:none;box-shadow:0 0 0 3px rgba(255,59,92,.5)}}';
    var el = doc.createElement('style');
    el.id = 'papt-stt-style';
    el.textContent = css;
    doc.head.appendChild(el);
  }

  var MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/>' +
    '<path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
  var STOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>';

  /* ---------- controller ---------- */

  var controllers = [];

  function attach(ta, opts) {
    opts = opts || {};
    if (!ta || ta.__paptStt) return ta && ta.__paptStt;
    ta.setAttribute('dir', 'auto'); // Hebrew aligns RTL, EN/ES/math stay LTR

    var wrap = doc.createElement('span');
    wrap.className = 'papt-stt';
    var mic = doc.createElement('button');
    mic.type = 'button';
    mic.className = 'papt-stt-mic';
    mic.setAttribute('aria-pressed', 'false');
    var pill = doc.createElement('button');
    pill.type = 'button';
    pill.className = 'papt-stt-pill';
    var status = doc.createElement('div');
    status.className = 'papt-stt-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.hidden = true;
    wrap.appendChild(status);
    wrap.appendChild(pill);
    wrap.appendChild(mic);

    if (opts.mount) opts.mount.appendChild(wrap);
    else ta.insertAdjacentElement('afterend', wrap);

    var ctl = { textarea: ta, el: wrap, start: noop, stop: noop, repaint: noop, destroy: destroy };
    ta.__paptStt = ctl;

    if (!isSupported()) {
      wrap.hidden = true;
      wrap.style.display = 'none';
      return ctl;
    }
    injectStyles();

    var rec = null, listening = false, override = null, restartAfterEnd = false;
    var orig = '', origSel = [0, 0], before = '', after = '', finals = '', noticeTimer = 0, gotError = false, discard = false;

    function currentLang() {
      return resolveLang({
        override: override,
        textareaLang: ta.getAttribute('data-stt-lang'),
        bodyLang: doc.body && doc.body.getAttribute('data-subject-lang'),
        subjectLang: subjectLang,
        uiLang: uiLang()
      });
    }

    function paint() {
      var lang = currentLang();
      mic.innerHTML = listening ? STOP_SVG : MIC_SVG;
      var label = tr(listening ? 'stt.stopLabel' : 'stt.micLabel');
      mic.setAttribute('aria-label', label);
      mic.title = label;
      mic.setAttribute('aria-pressed', listening ? 'true' : 'false');
      pill.textContent = lang.toUpperCase();
      pill.setAttribute('lang', 'en');
      var pl = tr('stt.langLabel', { lang: langName(lang) });
      pill.setAttribute('aria-label', pl);
      pill.title = pl;
      if (listening) say(tr('stt.listening'), 'live');
    }

    function say(msg, kind) {
      clearTimeout(noticeTimer);
      status.className = 'papt-stt-status' + (kind === 'live' ? ' is-live' : kind === 'warn' ? ' is-warn' : '');
      status.textContent = msg;
      status.hidden = false;
      if (kind !== 'live') noticeTimer = setTimeout(hush, config.noticeMs);
    }
    function hush() { clearTimeout(noticeTimer); status.hidden = true; status.textContent = ''; }

    function render(chunk) {
      if (discard) return; // the page took the text (Send); never write into the cleared box
      var j = joinText(before, chunk, after);
      ta.value = j.value;
      try { ta.setSelectionRange(j.caret, j.caret); } catch (e) {}
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function setListening(on) { listening = on; paint(); if (!on && !gotError) hush(); }

    // How to listen for this language: 'local' (on-device pack ready), 'install' (the browser offers its on-device pack),
    // 'cloud' (the browser's regular speech service) or 'none'.
    // Chrome on-device API: SR.available() -> 'available' | 'downloadable' | 'downloading' | 'unavailable'.
    function plan(locale) {
      var cloud = config.allowCloudFallback === true ? 'cloud' : 'none';
      if (!canRunLocally()) return Promise.resolve(cloud);
      if (!SR.available) return Promise.resolve('local');
      try {
        return Promise.resolve(SR.available({ langs: [locale], processLocally: true })).then(function (s) {
          if (s === 'available') return 'local';
          if ((s === 'downloadable' || s === 'downloading') && typeof SR.install === 'function') return 'install';
          return cloud;
        }, function () { return cloud; });
      } catch (e) { return Promise.resolve(cloud); }
    }

    function start() {
      if (listening || rec) return;
      var lang = currentLang();
      var locale = LOCALES[lang];
      gotError = false;
      mic.disabled = true;
      plan(locale).then(function (how) {
        if (how === 'none') { mic.disabled = false; say(tr('stt.packMissing'), 'warn'); return; }
        if (how !== 'install') { mic.disabled = false; begin(locale, how === 'local'); return; }
        // One time per language: the browser downloads its own on-device pack, then listens. If that fails, fall back.
        say(tr('stt.installing'), 'info');
        var cloudOk = config.allowCloudFallback === true;
        Promise.resolve(SR.install({ langs: [locale], processLocally: true })).then(function (done) {
          mic.disabled = false; hush();
          if (done) begin(locale, true); else if (cloudOk) begin(locale, false); else say(tr('stt.packMissing'), 'warn');
        }, function () { mic.disabled = false; hush(); if (cloudOk) begin(locale, false); else say(tr('stt.packMissing'), 'warn'); });
      });
    }

    function begin(locale, onDevice) {
      var r;
      try { r = new SR(); } catch (e) { say(tr('stt.errorFallback'), 'warn'); return; }
      if (onDevice && 'processLocally' in r) r.processLocally = true;
      else if (!config.allowCloudFallback) { say(tr('stt.packMissing'), 'warn'); return; }

      r.lang = locale;
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;

      orig = ta.value;
      var s = ta.selectionStart, e = ta.selectionEnd;
      if (typeof s !== 'number') { s = e = orig.length; }
      origSel = [s, e];
      before = orig.slice(0, s);
      after = orig.slice(e);
      finals = '';
      discard = false;

      r.onresult = function (ev) {
        var f = '', interim = '';
        for (var i = 0; i < ev.results.length; i++) {
          var res = ev.results[i];
          var txt = res[0] ? res[0].transcript : '';
          if (res.isFinal) f += (f ? ' ' : '') + txt; else interim += txt;
        }
        finals = f;
        render(f + (f && interim ? ' ' : '') + interim);
      };

      r.onerror = function (ev) {
        var code = ev && ev.error;
        if (code === 'aborted' || code === 'no-speech') return;
        gotError = true;
        if (code === 'language-not-supported' || code === 'service-not-allowed') say(tr('stt.packMissing'), 'warn');
        else if (code === 'not-allowed' || code === 'audio-capture') say(tr('stt.micBlocked'), 'warn');
        else say(tr('stt.errorFallback'), 'warn');
      };

      r.onend = function () {
        rec = null;
        if (discard) { /* sent mid-speech: leave the box alone */ }
        else if (finals.trim()) render(finals); // drop any unfinalized interim tail
        else {
          ta.value = orig;
          try { ta.setSelectionRange(origSel[0], origSel[1]); } catch (e2) {}
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        }
        var wasSent = discard;
        setListening(false);
        if (!wasSent) ta.focus({ preventScroll: true });
        if (restartAfterEnd) { restartAfterEnd = false; start(); }
      };

      rec = r;
      try {
        r.start();
        setListening(true);
      } catch (err) {
        rec = null;
        say(tr('stt.errorFallback'), 'warn');
      }
    }

    function stop() { if (rec) { try { rec.stop(); } catch (e) {} } }
    function abort() { if (rec) { try { rec.abort(); } catch (e) {} } }

    mic.addEventListener('click', function () { listening ? stop() : start(); });

    pill.addEventListener('click', function () {
      var cur = currentLang();
      override = ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length];
      paint();
      if (listening) { restartAfterEnd = true; stop(); }
    });

    // If the student sends mid-utterance, stop listening and keep out of the box; never submit for them.
    function onSubmit() { if (listening) { restartAfterEnd = false; discard = true; abort(); } }
    function onKey(ev) {
      if (!listening) return;
      if (ev.key === 'Escape') { ev.preventDefault(); stop(); }
      else if (ev.key === 'Enter' && !ev.shiftKey && sendBtn) onSubmit();
    }
    ta.addEventListener('keydown', onKey);

    var form = ta.form || null;
    if (form) form.addEventListener('submit', onSubmit, true);
    var sendId = opts.sendButton ? null : ta.getAttribute('data-stt-send');
    var sendBtn = opts.sendButton || (sendId ? doc.getElementById(sendId) : null);
    if (sendBtn) sendBtn.addEventListener('click', onSubmit, true);

    function onLang() { paint(); }
    doc.addEventListener('papt:langchange', onLang);
    w.addEventListener('papt:langchange', onLang);
    function onHide() { if (listening) abort(); }
    doc.addEventListener('visibilitychange', onHide);

    function destroy() {
      abort();
      ta.removeEventListener('keydown', onKey);
      if (form) form.removeEventListener('submit', onSubmit, true);
      if (sendBtn) sendBtn.removeEventListener('click', onSubmit, true);
      doc.removeEventListener('papt:langchange', onLang);
      w.removeEventListener('papt:langchange', onLang);
      doc.removeEventListener('visibilitychange', onHide);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      delete ta.__paptStt;
    }

    ctl.start = start;
    ctl.stop = stop;
    ctl.isListening = function () { return listening; };
    ctl.lang = currentLang;
    ctl.repaint = paint;
    paint();
    hush();
    controllers.push(ctl);
    return ctl;
  }

  function noop() {}

  function autoAttach() {
    if (IN_FRAME) return;
    var list = doc.querySelectorAll('textarea[data-stt]');
    for (var i = 0; i < list.length; i++) attach(list[i]);
  }

  w.PAPT_STT = {
    attach: IN_FRAME ? function () { return null; } : attach,
    setSubjectLang: function (code) {
      subjectLang = norm(code);
      for (var i = 0; i < controllers.length; i++) controllers[i].repaint();
    },
    isSupported: isSupported,
    config: config,
    _internals: { resolveLang: resolveLang, joinText: joinText, norm: norm, LOCALES: LOCALES, FALLBACK: FALLBACK, IN_FRAME: IN_FRAME }
  };

  if (!IN_FRAME && doc && doc.querySelectorAll) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', autoAttach);
    else autoAttach();
  }
})();
