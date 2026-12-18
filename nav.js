// PAPT navigation: the same simple controls on every page, floating over the page (no bars, so pages get the whole screen).
// Top left: Back (goes to the page you came from, or Home). Top right: Theme and a "Go to" menu (Home and every main page).
// A page that doesn't need the Theme button (the theme lives in the child's profile) sets <body data-nav-theme="off">.
// Every place is reached from Home (Challenge Arena, Study Tools), so there is no bottom tab bar.
(function () {
  'use strict';
  // Colors come from the active theme (theme.css). The fallbacks keep it readable if theme.css fails to load.
  const css = `
.pnav-fab{position:fixed;top:12px;z-index:60;display:flex;gap:8px}
.pnav-fab.l{inset-inline-start:12px}.pnav-fab.r{inset-inline-end:12px}
html[dir=rtl] .pnav-back .i{display:inline-block;transform:scaleX(-1)}
.pnav-btn{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:8px 16px;border-radius:999px;border:1px solid var(--line,#1f4f86);font:700 16px/1 var(--body,system-ui,sans-serif);text-decoration:none;cursor:pointer;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 10px 24px -12px rgba(0,0,0,.7)}
.pnav-btn:hover{filter:brightness(1.1)}
.pnav-btn:active{transform:translateY(1px)}
.pnav-back{background:linear-gradient(135deg,var(--accent,#2f9bff),color-mix(in srgb,var(--accent,#2f9bff) 60%,var(--accent2,#31d0ff)));color:var(--accent-ink,#00142b);border-color:transparent}
.pnav-home,.pnav-theme{background:color-mix(in srgb,var(--panel2,#11284a) 85%,transparent);color:var(--ink,#eaf4ff)}
.pnav-theme{padding:8px 12px}
.pnav-btn .i{font-size:19px;line-height:1}
.pnav-menu{position:relative}
.pnav-caret{font-size:11px;opacity:.75;transition:transform .15s}
.pnav-home[aria-expanded="true"] .pnav-caret{transform:rotate(180deg)}
.pnav-list{position:absolute;top:calc(100% + 8px);inset-inline-end:0;min-width:236px;display:flex;flex-direction:column;gap:2px;padding:6px;background:var(--panel2,#11284a);border:1px solid var(--line,#1f4f86);border-radius:16px;box-shadow:0 22px 44px -16px rgba(0,0,0,.85)}
.pnav-list a{display:flex;align-items:center;gap:11px;padding:11px 12px;border-radius:11px;color:var(--ink,#eaf4ff);text-decoration:none;font:600 15px/1.2 var(--body,system-ui,sans-serif)}
.pnav-list a .i{font-size:19px;width:24px;text-align:center}
.pnav-list a:hover,.pnav-list a:focus-visible{background:color-mix(in srgb,var(--accent,#2f9bff) 20%,transparent);outline:none}
.pnav-list a[aria-current="page"]{color:var(--accent,#2f9bff)}
.pnav-list a[aria-current="page"]::after{content:"•";margin-inline-start:auto}
.pnav-list[hidden]{display:none!important}
.pnav-list hr{border:0;border-top:1px solid var(--line,#1f4f86);margin:4px 6px}
.pnav-btn .i img{display:block;width:28px;height:28px;filter:drop-shadow(0 3px 6px rgba(0,0,0,.45))}
.pnav-theme{width:52px;height:52px;padding:0!important;justify-content:center}
.pnav-home{min-height:52px;padding:6px 18px 6px 10px}
.pnav-home,.pnav-theme{background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),color-mix(in srgb,var(--panel2,#11284a) 70%,transparent)!important;border-color:color-mix(in srgb,var(--line,#1f4f86) 70%,rgba(255,255,255,.18))!important;box-shadow:0 10px 26px -14px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.1)}
.pnav-list{min-width:268px;padding:8px;gap:3px;border-radius:20px;background:linear-gradient(180deg,rgba(255,255,255,.06),transparent 40%),color-mix(in srgb,var(--panel2,#11284a) 78%,transparent)!important;-webkit-backdrop-filter:blur(20px) saturate(150%);backdrop-filter:blur(20px) saturate(150%);border-color:color-mix(in srgb,var(--line,#1f4f86) 70%,rgba(255,255,255,.14))!important;box-shadow:0 30px 60px -20px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.1)}
.pnav-list a{padding:8px 12px;font-weight:700;font-size:16px;border:1px solid transparent}
.pnav-list a .i{width:36px;flex:0 0 36px}
.pnav-list a .i img{display:block;width:34px;height:34px;filter:drop-shadow(0 4px 8px rgba(0,0,0,.45))}
.pnav-list a[aria-current="page"]{color:var(--ink,#eaf4ff);background:rgba(255,255,255,.07);border-color:color-mix(in srgb,var(--accent,#2f9bff) 45%,transparent);box-shadow:inset 0 -1px 0 color-mix(in srgb,var(--accent,#2f9bff) 60%,transparent)}
.pnav-list a[aria-current="page"]::after{content:"›";font-size:20px;opacity:.7}
body.pnav-pad{padding-top:62px}
body.pnav-pad .wrap{min-height:calc(100dvh - 62px)}
@media (max-width:600px){.pnav-btn{min-height:42px;padding:8px 13px;font-size:15px}}
.pnav-list>button{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:8px 14px;border:0;border-radius:10px;background:transparent;color:inherit;font:600 15px/1.2 var(--body,system-ui);text-align:start;cursor:pointer}
.pnav-list>button:hover,.pnav-list>button:focus-visible{background:color-mix(in srgb,var(--accent,#4aa8ff) 18%,transparent)}
.pnav-list>button[aria-checked="true"]{background:color-mix(in srgb,var(--accent,#4aa8ff) 26%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent,#4aa8ff) 55%,transparent)}
.pnav-list>button[aria-checked="true"]::after{content:"✓";margin-inline-start:auto;font-weight:800}
.pnav-list .lc{display:inline-grid;place-items:center;min-width:34px;height:26px;border-radius:7px;border:1px solid currentColor;font:700 11px/1 var(--body,system-ui);opacity:.75}
.pnav-lang .c{font-size:11px;opacity:.7}
.pnav-fab :focus-visible{outline:3px solid var(--accent2,#31d0ff);outline-offset:2px}`;
  function build() {
    if (document.querySelector('.pnav-fab')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const tr = (k, d) => (window.PAPT_I18N ? window.PAPT_I18N.t(k) : d);
    const left = document.createElement('nav');
    left.className = 'pnav-fab l';
    left.innerHTML = '<button type="button" class="pnav-btn pnav-back" id="pnavBack"><span class="i" aria-hidden="true">⬅</span> <span class="t"></span></button>';
    const right = document.createElement('nav');
    right.className = 'pnav-fab r';
    // Top right: the language switch (the app's only one) and the Go to menu of every main place.
    const ic3d = (name, emoji) => '<img src="art/ui2/' + name + '.webp" alt="" width="34" height="34" onerror="this.replaceWith(document.createTextNode(\'' + emoji + '\'))">';
    const I = () => window.PAPT_I18N;
    const PLACES = [
      ['./', '🏠', 'nav.go.home', 'Home', 'home'],
      ['bossfight.html', '⚔️', 'nav.go.arena', 'Boss Fight', 'swords'], null,
      ['encyclopedia.html', '📚', 'nav.go.ency', 'Encyclopedia', 'navbooks'],
      ['encyclopedia.html#dictionary', '📖', 'nav.go.dict', 'Dictionary', 'navdict'],
      ['atlas.html', '🌍', 'nav.go.atlas', 'World Atlas', 'navglobe'],
      ['hideout.html', '🛋️', 'nav.go.hideout', 'The Hideout', 'sofa'],
      ['tests.html', '📅', 'nav.go.tests', 'My Tests', 'calendar'], null,
      ['prayers.html', '🙏', 'nav.go.prayers', 'Prayers', 'hands'],
      ['barmitzvah.html', '📜', 'nav.go.barmitzvah', 'Bar Mitzvah', 'navscroll'],
    ];
    right.innerHTML =
      '<div class="pnav-menu"><button type="button" class="pnav-btn pnav-home pnav-lang" id="pnavLang" aria-haspopup="true" aria-expanded="false" aria-controls="pnavLangList"><span class="i" aria-hidden="true">' + ic3d('navglobe', '🌐') + '</span> <span class="t"></span> <span class="c" aria-hidden="true">▾</span></button>' +
      '<div class="pnav-list" id="pnavLangList" role="menu" hidden></div></div>' +
      '<div class="pnav-menu"><button type="button" class="pnav-btn pnav-home" id="pnavGo" aria-haspopup="true" aria-expanded="false" aria-controls="pnavList"><span class="i" aria-hidden="true">' + ic3d('compass', '🧭') + '</span> <span class="t"></span> <span class="c" aria-hidden="true">▾</span></button>' +
      '<div class="pnav-list" id="pnavList" role="menu" hidden></div></div>';
    const here = () => {
      const file = location.pathname.split('/').pop() || '';
      const page = file === '' || file === 'index.html' ? './' : file;
      const dict = page === 'encyclopedia.html' && /^#(dictionary|slang|symbols)$/.test(location.hash);
      return dict ? 'encyclopedia.html#dictionary' : page;
    };
    const menus = [];
    const menu = (btn, list, fill) => {
      const m = { btn, list, fill };
      m.open = () => { menus.forEach(o => o !== m && o.close()); fill(); list.hidden = false; btn.setAttribute('aria-expanded', 'true'); const f = list.querySelector('[aria-checked="true"]') || list.querySelector('a,button'); if (f) f.focus(); };
      m.close = (refocus) => { if (list.hidden) return; list.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (refocus) btn.focus(); };
      btn.addEventListener('click', e => { e.stopPropagation(); if (list.hidden) m.open(); else m.close(); });
      menus.push(m); return m;
    };
    const langList = right.querySelector('#pnavLangList'), lang = right.querySelector('#pnavLang');
    const list = right.querySelector('#pnavList'), go = right.querySelector('#pnavGo');
    const langMenu = menu(lang, langList, () => {
      langList.textContent = '';
      const i18n = I(); if (!i18n) return;
      for (const l of i18n.LANGS) {
        const a = document.createElement('button'); a.type = 'button'; a.setAttribute('role', 'menuitemradio');
        a.setAttribute('aria-checked', String(l.id === i18n.lang())); a.lang = l.id; a.dir = l.dir;
        a.innerHTML = '<span class="lc">' + l.id.toUpperCase() + '</span>';
        a.append(document.createTextNode(l.native));
        a.addEventListener('click', () => { langMenu.close(true); if (l.id !== i18n.lang()) i18n.setLang(l.id); });
        langList.append(a);
      }
    });
    const goMenu = menu(go, list, () => {
      list.textContent = '';
      const cur = here();
      for (const p of PLACES) {
        if (!p) { list.append(document.createElement('hr')); continue; }
        const a = document.createElement('a'); a.href = p[0]; a.setAttribute('role', 'menuitem');
        const i = document.createElement('span'); i.className = 'i'; i.setAttribute('aria-hidden', 'true'); i.innerHTML = ic3d(p[4], p[1]);
        a.append(i, document.createTextNode(tr(p[2], p[3])));
        if (p[0] === cur) a.setAttribute('aria-current', 'page');
        a.addEventListener('click', () => goMenu.close());
        list.append(a);
      }
    });
    document.addEventListener('click', e => { if (!right.contains(e.target)) menus.forEach(m => m.close()); });
    document.addEventListener('keydown', e => {
      const m = menus.find(o => !o.list.hidden); if (!m) return;
      if (e.key === 'Escape') { e.preventDefault(); m.close(true); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [...m.list.querySelectorAll('a,button')], i = items.indexOf(document.activeElement);
        const n = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[n].focus();
      }
    });
    const paint = () => {
      left.setAttribute('aria-label', tr('nav.backLabel', 'Back'));
      left.querySelector('.t').textContent = tr('nav.back', 'Back');
      const i18n = I(), cur = i18n ? i18n.info(i18n.lang()) : { native: 'English' };
      lang.querySelector('.t').textContent = cur.native;
      const ll = tr('sheet.lang', 'App language');
      lang.setAttribute('aria-label', ll + ': ' + cur.native);
      right.setAttribute('aria-label', tr('nav.rightLabel', 'Go to'));
      go.querySelector('.t').textContent = tr('nav.menu', 'Go to');
      go.setAttribute('aria-label', tr('nav.menuLabel', 'Go to another page'));
      menus.forEach(m => { if (!m.list.hidden) m.fill(); });
    };
    paint();
    window.addEventListener('papt:langchange', paint);
    document.body.append(left, right);
    document.body.classList.add('pnav-on');
    // Make room under the buttons only when something on this page would sit under them (most pages leave the corners free).
    const fit = () => {
      document.body.classList.remove('pnav-pad');
      const boxes = [left, right].map(f => f.getBoundingClientRect());
      const big = innerWidth * innerHeight * 0.25;
      const LEAF = /^(BUTTON|A|IMG|INPUT|SELECT|TEXTAREA|LABEL|H1|H2|H3|P|SVG|CANVAS|SUMMARY)$/;
      const hit = [...document.body.querySelectorAll('*')].some(el => {
        if (el.closest('.pnav-fab') || el.closest('dialog')) return false;
        if (el.children.length && !LEAF.test(el.tagName.toUpperCase())) return false;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.width * r.height > big) return false;
        const top = r.top + scrollY, bottom = r.bottom + scrollY;
        return boxes.some(f => r.left < f.right + 6 && r.right > f.left - 6 && top < f.bottom + 6 && bottom > f.top - 6);
      });
      if (hit) document.body.classList.add('pnav-pad');
    };
    window.PAPT_NAV_FIT = fit;
    fit(); setTimeout(fit, 400); setTimeout(fit, 1500);
    let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 150); });
    document.getElementById('pnavBack').addEventListener('click', () => {
      // A page can handle Back itself first (for example, closing an open entry). It returns true when it did.
      if (typeof window.PAPT_onBack === 'function' && window.PAPT_onBack()) return;
      let fromHere = false;
      try { fromHere = document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { /* no referrer */ }
      if (fromHere && history.length > 1) history.back(); else location.href = './';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  // When a new version of the app finishes installing right after the page opens, reload once so the change shows now
  // (the saved copy is shown first and the new one is fetched in the background). Never reloads in the middle of using a page.
  try {
    const sw = navigator.serviceWorker, opened = Date.now();
    if (sw && sw.controller) {
      let done = false;
      sw.addEventListener('controllerchange', () => { if (done || Date.now() - opened > 20000) return; done = true; location.reload(); });
    }
  } catch (e) { /* no service worker */ }
})();
