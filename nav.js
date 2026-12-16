// PAPT navigation: the same simple controls on every page, floating over the page (no bars, so pages get the whole screen).
// Top left: Back (goes to the page you came from, or Home). Top right: Theme and Home.
// Every place is reached from Home (Challenge Arena, Study Tools), so there is no bottom tab bar.
(function () {
  'use strict';
  // Colors come from the active theme (theme.css). The fallbacks keep it readable if theme.css fails to load.
  const css = `
.pnav-fab{position:fixed;top:12px;z-index:60;display:flex;gap:8px}
.pnav-fab.l{left:12px}.pnav-fab.r{right:12px}
.pnav-btn{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:8px 16px;border-radius:999px;border:1px solid var(--line,#1f4f86);font:700 16px/1 var(--body,system-ui,sans-serif);text-decoration:none;cursor:pointer;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 10px 24px -12px rgba(0,0,0,.7)}
.pnav-btn:hover{filter:brightness(1.1)}
.pnav-btn:active{transform:translateY(1px)}
.pnav-back{background:linear-gradient(135deg,var(--accent,#2f9bff),color-mix(in srgb,var(--accent,#2f9bff) 60%,var(--accent2,#31d0ff)));color:var(--accent-ink,#00142b);border-color:transparent}
.pnav-home,.pnav-theme{background:color-mix(in srgb,var(--panel2,#11284a) 85%,transparent);color:var(--ink,#eaf4ff)}
.pnav-theme{padding:8px 12px}
.pnav-btn .i{font-size:19px;line-height:1}
body.pnav-on{padding-top:66px}
@media (max-width:600px){.pnav-btn{min-height:42px;padding:8px 13px;font-size:15px}.pnav-home .t{display:none}}
.pnav-fab :focus-visible{outline:3px solid var(--accent2,#31d0ff);outline-offset:2px}`;
  function build() {
    if (document.querySelector('.pnav-fab')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const left = document.createElement('nav');
    left.className = 'pnav-fab l'; left.setAttribute('aria-label', 'Back');
    left.innerHTML = '<button type="button" class="pnav-btn pnav-back" id="pnavBack"><span class="i" aria-hidden="true">⬅</span> Back</button>';
    const right = document.createElement('nav');
    right.className = 'pnav-fab r'; right.setAttribute('aria-label', 'Theme and home');
    right.innerHTML = '<button type="button" class="pnav-btn pnav-theme" id="pnavTheme" aria-label="Change theme"><span class="i" aria-hidden="true">🎨</span></button>' +
      '<a class="pnav-btn pnav-home" href="./"><span class="i" aria-hidden="true">🏠</span><span class="t">Home</span></a>';
    document.body.append(left, right);
    document.body.classList.add('pnav-on');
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
