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
    const withTheme = document.body.dataset.navTheme === 'on';   // Theme lives in the profile sheet now (Dec 17 2026)
    // Every main place in the app, one tap from anywhere. The current page is marked.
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
    // 3D icons (art/ui2). The emoji is the fallback if an image fails to load.
    const ic3d = (name, emoji) => '<img src="art/ui2/' + name + '.webp" alt="" width="34" height="34" onerror="this.replaceWith(document.createTextNode(\'' + emoji + '\'))">';
    right.innerHTML = (withTheme ? '<button type="button" class="pnav-btn pnav-theme" id="pnavTheme"><span class="i" aria-hidden="true">' + ic3d('palette', '🎨') + '</span></button>' : '') +
      '<div class="pnav-menu"><button type="button" class="pnav-btn pnav-home" id="pnavGo" aria-haspopup="true" aria-expanded="false" aria-controls="pnavList"><span class="i" aria-hidden="true">' + ic3d('compass', '🧭') + '</span><span class="t"></span><span class="pnav-caret" aria-hidden="true">▾</span></button>' +
      '<div class="pnav-list" id="pnavList" role="menu" hidden></div></div>';
    const list = right.querySelector('#pnavList'), go = right.querySelector('#pnavGo');
    const here = () => {
      const file = location.pathname.split('/').pop() || '';
      const page = file === '' || file === 'index.html' ? './' : file;
      const dict = page === 'encyclopedia.html' && /^#(dictionary|slang|symbols)$/.test(location.hash);
      return dict ? 'encyclopedia.html#dictionary' : page;
    };
    const fill = () => {
      list.textContent = '';
      const cur = here();
      for (const p of PLACES) {
        if (!p) { list.append(document.createElement('hr')); continue; }
        const a = document.createElement('a'); a.href = p[0]; a.setAttribute('role', 'menuitem');
        const i = document.createElement('span'); i.className = 'i'; i.setAttribute('aria-hidden', 'true'); i.innerHTML = ic3d(p[4], p[1]);
        a.append(i, document.createTextNode(tr(p[2], p[3])));
        if (p[0] === cur) a.setAttribute('aria-current', 'page');
        a.addEventListener('click', () => close());
        list.append(a);
      }
    };
    const open = () => { fill(); list.hidden = false; go.setAttribute('aria-expanded', 'true'); const f = list.querySelector('a'); if (f) f.focus(); };
    const close = (refocus) => { if (list.hidden) return; list.hidden = true; go.setAttribute('aria-expanded', 'false'); if (refocus) go.focus(); };
    go.addEventListener('click', e => { e.stopPropagation(); if (list.hidden) open(); else close(); });
    document.addEventListener('click', e => { if (!right.contains(e.target)) close(); });
    document.addEventListener('keydown', e => {
      if (list.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [...list.querySelectorAll('a')], i = items.indexOf(document.activeElement);
        const n = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[n].focus();
      }
    });
    const paint = () => {
      left.setAttribute('aria-label', tr('nav.backLabel', 'Back'));
      right.setAttribute('aria-label', tr('nav.rightLabel', 'Go to'));
      left.querySelector('.t').textContent = tr('nav.back', 'Back');
      go.querySelector('.t').textContent = tr('nav.menu', 'Go to');
      go.setAttribute('aria-label', tr('nav.menuLabel', 'Go to another page'));
      if (withTheme) right.querySelector('.pnav-theme').setAttribute('aria-label', tr('nav.theme', 'Change theme'));
      if (!list.hidden) fill();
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
    if (withTheme) document.getElementById('pnavTheme').addEventListener('click', () => { if (window.PAPT_THEME) window.PAPT_THEME.open(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
