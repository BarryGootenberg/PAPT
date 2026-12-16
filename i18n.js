// PAPT interface language (uiLang): English, Spanish or Hebrew (right to left).
// Loaded in <head> right after theme.js and the three dictionaries in i18n/, on every page.
// It sets <html lang> and <html dir> before the page draws, so there is no left-to-right flash in Hebrew,
// and it hides the body until the page's tagged text is swapped (only when the language is not English).
//
// uiLang is ONLY the app's buttons, menus and labels, plus the language the tutor talks in.
// It never changes what is being studied: a Spanish interface can still run 7th grade English grammar,
// and an English interface can still run the Hebrew class. Lesson content keeps its own language.
//
// In HTML:  <b data-i18n="home.check.title">Check My Work</b>
//           <textarea data-i18n-attr="placeholder:composer.placeholder|aria-label:composer.aria"></textarea>
// In JS:    PAPT_I18N.t('streak.days', { count: 3 })     -> "3 days in a row" / "3 días seguidos" / "3 ימים ברצף"
//           window.addEventListener('papt:langchange', e => repaint(e.detail.lang))
//
// Page text (phrase tables, i18n/phrases.<lang>.js): the English sentence IS the key, so code stays readable.
// In HTML:  <h2 data-tx>Choose your fighter</h2>        <input data-tx-attr="placeholder|aria-label" ...>
// In JS:    tx('Round {n} of {total}', { n: 3, total: 10 })   (tests/i18n.test.mjs checks every tx('...') has a translation)
// Pages other than Home reload when the language changes (simplest way to repaint everything their scripts drew).
(function (root) {
  'use strict';
  const KEY = 'papt-ui-lang-v1';
  const LANGS = [
    { id: 'en', name: 'English', native: 'English', dir: 'ltr', locale: 'en-US' },
    { id: 'es', name: 'Spanish', native: 'Español', dir: 'ltr', locale: 'es-US' },
    { id: 'he', name: 'Hebrew', native: 'עברית', dir: 'rtl', locale: 'he-IL' },
  ];
  const IDS = LANGS.map(l => l.id);
  const DICTS = root.PAPT_I18N_DICTS || (root.PAPT_I18N_DICTS = {});
  const PHRASES = root.PAPT_I18N_PHRASES || (root.PAPT_I18N_PHRASES = {});
  const get = (k, d) => { try { return root.localStorage.getItem(k) || d; } catch (e) { return d; } };
  const put = (k, v) => { try { root.localStorage.setItem(k, v); } catch (e) { /* private mode: just this visit */ } };

  // First visit: follow the device language if it is one of ours, else English.
  function guess() {
    try {
      for (const l of (root.navigator && (root.navigator.languages || [root.navigator.language])) || []) {
        const p = String(l || '').slice(0, 2).toLowerCase();
        if (p === 'iw') return 'he';                 // old Android code for Hebrew
        if (IDS.includes(p)) return p;
      }
    } catch (e) { /* no navigator */ }
    return 'en';
  }
  function current() { const v = get(KEY, ''); return IDS.includes(v) ? v : guess(); }
  function info(id) { return LANGS.find(l => l.id === (id || current())) || LANGS[0]; }

  let lang = current();
  const plurals = {};
  function pluralCat(n) {
    try { return (plurals[lang] || (plurals[lang] = new Intl.PluralRules(info(lang).locale))).select(n); } catch (e) { return n === 1 ? 'one' : 'other'; }
  }

  // t(key, vars): looks in the current language, then English, then shows the key itself (easy to spot, never blank).
  // A value can be a plain string or a plural set { one, two, many, other }; pass vars.count to pick one.
  function t(key, vars) {
    let v = (DICTS[lang] && DICTS[lang][key]);
    if (v === undefined) v = DICTS.en && DICTS.en[key];
    if (v === undefined) return key;
    if (typeof v === 'object') {
      const n = vars && typeof vars.count === 'number' ? vars.count : 0;
      v = (n === 0 && v.zero) || v[pluralCat(n)] || v.other || '';
    }
    if (!vars) return v;
    return v.replace(/\{(\w+)\}/g, (m, k) => {
      if (!(k in vars)) return m;
      const x = vars[k];
      return typeof x === 'number' ? fmtNum(x) : String(x);
    });
  }
  // tx(english, vars): page text. Looks the English sentence up in the phrase table; English (or a missing line) shows as is.
  // A plural phrase passes vars.count and an English set: tx({ one: '{count} hit', other: '{count} hits' }, { count })
  function fill(v, vars) {
    if (!vars) return v;
    return v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? (typeof vars[k] === 'number' ? fmtNum(vars[k]) : String(vars[k])) : m));
  }
  const norm = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  // Hebrew speaks to the student in the second person, so it depends on whether the child is a boy or a girl
  // (set on the child's profile in the Parent Center, kept on this device by the home page).
  const GKEY = 'papt-ui-gender-v1';
  const girl = () => { try { return root.localStorage.getItem(GKEY) === 'girl'; } catch (e) { return false; } };
  function tx(en, vars) {
    if (en && typeof en === 'object') {                 // plural set, keyed by its "other" form
      const tr = (PHRASES[lang] && PHRASES[lang][en.other]) || en;
      const set = typeof tr === 'object' ? tr : en;
      const n = vars && typeof vars.count === 'number' ? vars.count : 0;
      return fill((n === 0 && set.zero) || set[pluralCat(n)] || set.other || '', vars);
    }
    const s = norm(en);
    const fem = lang === 'he' && girl() && PHRASES.he_f && PHRASES.he_f[s];   // Hebrew for a girl, where it differs
    const tr = fem || (lang !== 'en' && PHRASES[lang] && PHRASES[lang][s]);
    return fill(typeof tr === 'string' ? tr : s, vars);
  }
  function has(key) { return !!((DICTS[lang] && key in DICTS[lang]) || (DICTS.en && key in DICTS.en)); }
  function fmtNum(n) { try { return new Intl.NumberFormat(info(lang).locale).format(n); } catch (e) { return String(n); } }
  function fmtDate(d, opts) { try { return new Intl.DateTimeFormat(info(lang).locale, opts || { dateStyle: 'medium' }).format(d); } catch (e) { return String(d); } }

  const memo = typeof WeakMap === 'function' ? new WeakMap() : new Map();
  // Swap every tagged element under rootEl. Safe to run again after a page draws new parts.
  function applyDom(rootEl) {
    const scope = rootEl || (root.document && root.document);
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.getAttribute('data-i18n')); });
    scope.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.getAttribute('data-i18n-html')); });   // dictionary text only, never user text
    // data-tx: the element's own English text. Its English is remembered, and re-read if a script changed the text since.
    scope.querySelectorAll('[data-tx]').forEach(el => {
      if (el.children && el.children.length) return;    // a script has since filled it with other elements: leave it alone
      const m = memo.get(el) || {};
      if (m.out === undefined || el.textContent !== m.out) m.src = norm(el.textContent);
      m.out = tx(m.src); if (el.textContent !== m.out) el.textContent = m.out;
      memo.set(el, m);
    });
    scope.querySelectorAll('[data-tx-attr]').forEach(el => {
      const m = memo.get(el) || {}; m.attrs = m.attrs || {};
      for (const a of el.getAttribute('data-tx-attr').split('|')) {
        const cur = el.getAttribute(a); if (cur == null) continue;
        const r = m.attrs[a] || (m.attrs[a] = {});
        if (r.out === undefined || cur !== r.out) r.src = norm(cur);
        r.out = tx(r.src); el.setAttribute(a, r.out);
      }
      memo.set(el, m);
    });
    scope.querySelectorAll('[data-i18n-attr]').forEach(el => {
      for (const pair of el.getAttribute('data-i18n-attr').split('|')) {
        const i = pair.indexOf(':'); if (i < 1) continue;
        el.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      }
    });
  }

  // <html lang/dir> right now (before the body exists), so the first paint is already the right way round.
  function stampRoot() {
    const html = root.document && root.document.documentElement; if (!html) return;
    const l = info(lang);
    html.lang = l.id; html.dir = l.dir;
    if (html.dataset) html.dataset.uiLang = l.id;
  }

  function setLang(id, opts) {
    if (!IDS.includes(id)) return false;
    const changed = id !== lang;
    lang = id;
    if (!(opts && opts.noSave)) put(KEY, id);
    stampRoot();
    applyDom();
    if (id !== 'en' && !PHRASES[id]) loadPhrases(id, () => { applyDom(); if (root.dispatchEvent && typeof root.CustomEvent === 'function') root.dispatchEvent(new root.CustomEvent('papt:phrases', { detail: { lang: id } })); });
    if (changed && root.dispatchEvent && typeof root.CustomEvent === 'function') root.dispatchEvent(new root.CustomEvent('papt:langchange', { detail: { lang: id, dir: info(id).dir } }));
    // Pages whose scripts draw text reload to repaint it all. A page that repaints itself sets window.PAPT_I18N_LIVE = true.
    if (changed && !root.PAPT_I18N_LIVE && !(opts && opts.noReload) && root.location && typeof root.location.reload === 'function') root.setTimeout(() => root.location.reload(), 60);
    return true;
  }

  stampRoot();
  // Page text tables are big, so only the active language's loads: written into <head> right here (same origin,
  // synchronous), so it is in place before any page script runs. A later switch on a live page loads it on demand.
  function phraseSrc(id) {
    let base = 'i18n/';
    try { const me = root.document.currentScript || [...root.document.getElementsByTagName('script')].find(x => /(^|\/)i18n\.js(\?|$)/.test(x.src)); if (me && me.src) base = me.src.replace(/i18n\.js(\?.*)?$/, 'i18n/'); } catch (e) { /* default path */ }
    return base + 'phrases.' + id + '.js';
  }
  const SRC_BASE = root.document ? phraseSrc('') : '';
  function loadPhrases(id, done) {
    if (id === 'en' || PHRASES[id] || !root.document) { if (done) done(); return; }
    const s = root.document.createElement('script'); s.src = SRC_BASE.replace(/phrases\.\.js$/, 'phrases.' + id + '.js');
    s.onload = s.onerror = () => { if (done) done(); };
    (root.document.head || root.document.documentElement).appendChild(s);
  }
  if (lang !== 'en' && !PHRASES[lang] && root.document && root.document.readyState === 'loading' && typeof root.document.write === 'function') {
    try { root.document.write('<script src="' + SRC_BASE.replace(/phrases\.\.js$/, 'phrases.' + lang + '.js') + '"><\/script>'); } catch (e) { loadPhrases(lang); }
  }
  if (lang === 'he' && girl() && !PHRASES.he_f && root.document && root.document.readyState === 'loading' && typeof root.document.write === 'function') {
    try { root.document.write('<script src="' + SRC_BASE.replace(/phrases\.\.js$/, 'phrases.he-f.js') + '"><\/script>'); } catch (e) { /* masculine Hebrew this visit */ }
  }
  // Zero flicker for non-English: keep the body hidden until the tagged English text is swapped.
  // The 600 ms fallback means a broken page still shows, even if something throws before DOMContentLoaded.
  const doc = root.document;
  if (doc && doc.documentElement && lang !== 'en') {
    doc.documentElement.classList.add('i18n-pending');
    const st = doc.createElement('style'); st.id = 'i18n-pending-style';
    st.textContent = 'html.i18n-pending body{visibility:hidden}';
    (doc.head || doc.documentElement).appendChild(st);
    root.setTimeout && root.setTimeout(() => doc.documentElement.classList.remove('i18n-pending'), 600);
  }
  if (doc && doc.addEventListener) doc.addEventListener('DOMContentLoaded', () => { applyDom(); doc.documentElement.classList.remove('i18n-pending'); });
  // Another tab changed the language: follow it.
  if (root.addEventListener) root.addEventListener('storage', e => { if (e.key === KEY) setLang(current(), { noSave: true }); });

  root.PAPT_I18N = { LANGS, KEY, t, tx, has, lang: () => lang, dir: () => info(lang).dir, isRtl: () => info(lang).dir === 'rtl', info, setLang, applyDom, fmtNum, fmtDate, current };
  if (typeof root.tx === 'undefined') root.tx = tx;   // short name for page scripts
})(typeof window !== 'undefined' ? window : globalThis);
