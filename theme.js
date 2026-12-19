// PAPT themes: 10 looks the student can pick from. Loaded in <head> on every page so the page never flashes the wrong colors.
// The choice is saved on this device. theme.css holds the colors; this file applies them and draws the picker.
(function (root) {
  'use strict';
  const KEY = 'papt-theme-v1', AV_KEY = 'papt-tutor-avatar-v1';
  const THEMES = [
    { id: 'neon', name: 'Neon Blue', sw: ['#07111f', '#2f9bff', '#31d0ff'] },
    { id: 'emerald', name: 'Emerald Ops', sw: ['#0b1210', '#2fd07a', '#f2c94c'] },
    { id: 'rose', name: 'Rose Quartz', sw: ['#1a1016', '#f2a38a', '#c98bd6'] },
    { id: 'ember', name: 'Ember Forge', sw: ['#121014', '#ff6a2b', '#ffc24a'] },
    { id: 'galaxy', name: 'Galaxy', sw: ['#120f24', '#a98bff', '#e3a3ff'] },
    { id: 'forge', name: 'Steel & Orange', sw: ['#0f141b', '#ff7a1a', '#9aa8b8'] },
    { id: 'reef', name: 'Teal Reef', sw: ['#0d1b1e', '#4fd1c5', '#ff8a6b'] },
    { id: 'royal', name: 'Royal Gold', sw: ['#0b1030', '#f2c14e', '#4c7dff'] },
    { id: 'candy', name: 'Candy Pop', sw: ['#1a0f24', '#ff5fb2', '#ffc857'] },
    { id: 'blush', name: 'Blush Light', sw: ['#fbeff0', '#e8857c', '#9b6bd1'], light: true },
  ];
  const AVATARS = ['ace', 'alma', 'amethyst', 'andre', 'anya', 'aria', 'arlo', 'asha', 'atlas', 'axel', 'ayla', 'blaze', 'bo', 'bram', 'cato', 'celestine', 'cleo', 'crimson', 'cyrus', 'dante', 'dara', 'dash', 'diego', 'elio', 'ember', 'enzo', 'esme', 'ezra', 'felix', 'finn', 'freya', 'gaia', 'hana', 'hugo', 'idris', 'imani', 'indra', 'ines', 'ivy', 'jasper', 'jin', 'jules', 'juniper', 'kai', 'kenji', 'kiko', 'kira', 'koa', 'leila', 'levi', 'loa', 'luca', 'lumi', 'maeve', 'malik', 'mei', 'mira', 'nadia', 'nia', 'nico', 'nix', 'noctis', 'nova', 'oak', 'odette', 'omar', 'opal', 'orion', 'otis', 'petra', 'pip', 'ravi', 'remy', 'rena', 'rhea', 'rio', 'rivet', 'rook', 'sable', 'samir', 'scarlet', 'selene', 'seraph', 'shade', 'sora', 'sunny', 'sylas', 'tala', 'tariq', 'tess', 'theo', 'tobin', 'uma', 'valen', 'vera', 'vesper', 'volt', 'yara', 'zahra', 'zuri'];
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode: just this visit */ } };
  function current() { const id = get(KEY, 'neon'); return THEMES.find(t => t.id === id) ? id : 'neon'; }
  function apply(id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    const html = document.documentElement;
    html.dataset.theme = t.id;
    html.style.colorScheme = t.light ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = t.sw[0];
  }
  function avatar() { const a = get(AV_KEY, 'theo'); return AVATARS.includes(a) ? a : 'theo'; }
  function paintAvatars() { document.querySelectorAll('[data-tutor-avatar]').forEach(img => { img.src = 'art/t-' + avatar() + '.webp'; }); }
  apply(current());

  // ---- the picker (a sheet that slides over the page)
  // Interface language lives in i18n.js; the sheet just shows it. Falls back to English text if i18n.js is missing.
  const tr = (k, d) => (root.PAPT_I18N ? root.PAPT_I18N.t(k) : d);
  function langRow() {
    const I = root.PAPT_I18N; if (!I) return '';
    const cur = I.lang();
    return '<h3>' + tr('sheet.lang', 'App language') + '</h3><p class="theme-sub">' + tr('sheet.langSub', '') + '</p>' +
      '<div class="lang-grid" role="radiogroup" aria-label="' + tr('sheet.lang', 'App language') + '">' +
      I.LANGS.map(l => `<button type="button" class="lang-opt" role="radio" data-lang="${l.id}" lang="${l.id}" dir="${l.dir}" aria-checked="${l.id === cur}">${l.native}</button>`).join('') + '</div>';
  }
  function paintSheetText(wrap) {
    wrap.setAttribute('aria-label', tr('sheet.aria', 'Pick a theme'));
    wrap.querySelector('.theme-head h2').textContent = tr('sheet.title', 'Make it yours');
    wrap.querySelector('.theme-x').setAttribute('aria-label', tr('sheet.close', 'Close'));
    wrap.querySelector('.theme-sub').textContent = tr('sheet.sub', 'Pick a look. It changes the whole app on this device.');
    wrap.querySelector('.av-head').textContent = tr('sheet.avatars', 'Tutor picture');
    const lr = wrap.querySelector('.lang-row'); if (lr) lr.innerHTML = langRow();
  }

  // ---- the picker (a sheet that slides over the page)
  function open() {
    if (document.getElementById('themeSheet')) return;
    const wrap = document.createElement('div');
    wrap.id = 'themeSheet'; wrap.className = 'theme-sheet'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    const cur = current(), av = avatar();
    wrap.innerHTML = '<div class="theme-panel"><div class="theme-head"><h2></h2><button type="button" class="theme-x">✕</button></div>' +
      '<p class="theme-sub"></p>' +
      '<div class="theme-grid">' + THEMES.map(t => `<button type="button" class="theme-opt" data-id="${t.id}" aria-pressed="${t.id === cur}" style="--c:${t.sw[1]}"><span class="theme-sw" style="background:linear-gradient(135deg,${t.sw[0]} 0 45%,${t.sw[1]} 45% 75%,${t.sw[2]} 75%)"></span><span>${t.name}</span></button>`).join('') + '</div>' +

      '<h3 class="av-head"></h3><div class="av-grid">' + AVATARS.map(a => `<button type="button" class="av-opt" data-av="${a}" aria-pressed="${a === av}"><img src="art/t-${a}.webp" alt="${a}" loading="lazy"></button>`).join('') + '</div></div>';
    paintSheetText(wrap);
    document.body.appendChild(wrap);
    const onLang = () => paintSheetText(wrap);
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); root.removeEventListener('papt:langchange', onLang); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    root.addEventListener('papt:langchange', onLang);
    wrap.addEventListener('click', e => {
      if (e.target === wrap || e.target.closest('.theme-x')) return close();
      const t = e.target.closest('.theme-opt');
      if (t) { set(KEY, t.dataset.id); apply(t.dataset.id); wrap.querySelectorAll('.theme-opt').forEach(b => b.setAttribute('aria-pressed', String(b === t))); }
      const a = e.target.closest('.av-opt');
      if (a) { set(AV_KEY, a.dataset.av); paintAvatars(); wrap.querySelectorAll('.av-opt').forEach(b => b.setAttribute('aria-pressed', String(b === a))); }
      const l = e.target.closest('.lang-opt');
      if (l && root.PAPT_I18N) { root.PAPT_I18N.setLang(l.dataset.lang); const f = wrap.querySelector(`.lang-opt[data-lang="${l.dataset.lang}"]`); if (f) f.focus(); }
    });
    const first = wrap.querySelector('.theme-opt[aria-pressed="true"]') || wrap.querySelector('.theme-opt'); if (first) first.focus();
  }
  // Another tab changed the theme: follow it.
  root.addEventListener('storage', e => { if (e.key === KEY) apply(current()); if (e.key === AV_KEY) paintAvatars(); });
  document.addEventListener('DOMContentLoaded', paintAvatars);
  root.PAPT_THEME = { THEMES, current, apply, open, avatar, paintAvatars };
})(typeof window !== 'undefined' ? window : globalThis);
