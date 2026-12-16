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
  function has(key) { return !!((DICTS[lang] && key in DICTS[lang]) || (DICTS.en && key in DICTS.en)); }
  function fmtNum(n) { try { return new Intl.NumberFormat(info(lang).locale).format(n); } catch (e) { return String(n); } }
  function fmtDate(d, opts) { try { return new Intl.DateTimeFormat(info(lang).locale, opts || { dateStyle: 'medium' }).format(d); } catch (e) { return String(d); } }

  // Swap every tagged element under rootEl. Safe to run again after a page draws new parts.
  function applyDom(rootEl) {
    const scope = rootEl || (root.document && root.document);
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.getAttribute('data-i18n')); });
    scope.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.getAttribute('data-i18n-html')); });   // dictionary text only, never user text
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
    if (changed && root.dispatchEvent && typeof root.CustomEvent === 'function') root.dispatchEvent(new root.CustomEvent('papt:langchange', { detail: { lang: id, dir: info(id).dir } }));
    return true;
  }

  stampRoot();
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

  root.PAPT_I18N = { LANGS, KEY, t, has, lang: () => lang, dir: () => info(lang).dir, isRtl: () => info(lang).dir === 'rtl', info, setLang, applyDom, fmtNum, fmtDate, current };
})(typeof window !== 'undefined' ? window : globalThis);
