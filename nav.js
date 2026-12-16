// PAPT navigation: the same simple controls on every page, floating over the page (no bars, so pages get the whole screen).
// Top left: Back (goes to the page you came from, or Home). Top right: Theme and Home.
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
body.pnav-pad{padding-top:62px}
body.pnav-pad .wrap{min-height:calc(100dvh - 62px)}
@media (max-width:600px){.pnav-btn{min-height:42px;padding:8px 13px;font-size:15px}.pnav-home .t{display:none}}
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
    right.innerHTML = '<button type="button" class="pnav-btn pnav-theme" id="pnavTheme"><span class="i" aria-hidden="true">🎨</span></button>' +
      '<a class="pnav-btn pnav-home" href="./"><span class="i" aria-hidden="true">🏠</span><span class="t"></span></a>';
    const paint = () => {
      left.setAttribute('aria-label', tr('nav.backLabel', 'Back'));
      right.setAttribute('aria-label', tr('nav.rightLabel', 'Theme and home'));
      left.querySelector('.t').textContent = tr('nav.back', 'Back');
      right.querySelector('.pnav-home .t').textContent = tr('nav.home', 'Home');
      right.querySelector('.pnav-theme').setAttribute('aria-label', tr('nav.theme', 'Change theme'));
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
    document.getElementById('pnavTheme').addEventListener('click', () => { if (window.PAPT_THEME) window.PAPT_THEME.open(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
