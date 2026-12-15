// PAPT navigation: the same big, simple controls on every page.
// Top: a large Back button (goes to the page you came from, or Home) and a Home button.
// Bottom: a tab bar with the main places. Pages opt out of the bottom bar with <body data-nav="top">.
(function () {
  'use strict';
  const TABS = [
    { href: './', icon: '🏠', label: 'Home', match: /\/(index\.html)?$/ },
    { href: 'bossfight.html', icon: '⚔️', label: 'Boss Fight', match: /bossfight\.html$/ },
    { href: 'encyclopedia.html', icon: '📚', label: 'Learn', match: /encyclopedia\.html$/ },
    { href: 'prayers.html', icon: '🙏', label: 'Prayers', match: /prayers\.html$/ },
    { href: 'barmitzvah.html', icon: '📜', label: 'Bar Mitzvah', match: /barmitzvah\.html$/ },
  ];
  // Colors come from the active theme (theme.css). The fallbacks keep it readable if theme.css fails to load.
  const css = `
.pnav-top{position:sticky;top:0;z-index:50;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;background:color-mix(in srgb,var(--bg,#07111f) 88%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid var(--line,#1f4f86)}
.pnav-right{display:flex;gap:8px}
.pnav-btn{display:inline-flex;align-items:center;gap:8px;min-height:50px;padding:10px 20px;border-radius:14px;border:1px solid var(--line,#1f4f86);font:700 18px/1 var(--body,system-ui,sans-serif);text-decoration:none;cursor:pointer;transition:filter .12s,transform .12s}
.pnav-btn:hover{filter:brightness(1.08)}
.pnav-btn:active{transform:translateY(1px)}
.pnav-back{background:linear-gradient(135deg,var(--accent,#2f9bff),color-mix(in srgb,var(--accent,#2f9bff) 60%,var(--accent2,#31d0ff)));color:var(--accent-ink,#00142b);border-color:transparent;box-shadow:0 8px 20px -8px var(--accent,#2f9bff)}
.pnav-home,.pnav-theme{background:var(--panel2,#11284a);color:var(--ink,#eaf4ff)}
.pnav-theme{padding:10px 14px}
.pnav-btn .i{font-size:22px;line-height:1}
.pnav-bar{position:fixed;left:0;right:0;bottom:0;z-index:50;display:grid;grid-template-columns:repeat(5,1fr);gap:4px;background:color-mix(in srgb,var(--panel,#0d1f36) 94%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid var(--line,#1f4f86);padding:6px 6px calc(6px + env(safe-area-inset-bottom))}
.pnav-bar a{display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 2px;border-radius:12px;color:var(--muted,#8fb0d3);text-decoration:none;font:600 12px/1.1 var(--body,system-ui,sans-serif);text-align:center}
.pnav-bar a .i{font-size:24px;line-height:1}
.pnav-bar a[aria-current="page"]{background:color-mix(in srgb,var(--accent,#2f9bff) 20%,transparent);color:var(--ink,#eaf4ff);box-shadow:inset 0 0 0 1px var(--accent,#2f9bff)}
body.pnav-pad{padding-bottom:84px}
@media (min-width:700px){.pnav-bar a{font-size:14px}.pnav-bar a .i{font-size:28px}}
.pnav-top :focus-visible,.pnav-bar :focus-visible{outline:3px solid var(--accent2,#31d0ff);outline-offset:2px}`;
  function build() {
    if (document.querySelector('.pnav-top')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const here = location.pathname;
    const top = document.createElement('nav');
    top.className = 'pnav-top'; top.setAttribute('aria-label', 'Back and home');
    top.innerHTML = '<button type="button" class="pnav-btn pnav-back" id="pnavBack"><span class="i" aria-hidden="true">⬅</span> Back</button>' +
      '<span class="pnav-right"><button type="button" class="pnav-btn pnav-theme" id="pnavTheme" aria-label="Change theme"><span class="i" aria-hidden="true">🎨</span></button>' +
      '<a class="pnav-btn pnav-home" href="./"><span class="i" aria-hidden="true">🏠</span> Home</a></span>';
    document.body.insertBefore(top, document.body.firstChild);
    document.getElementById('pnavBack').addEventListener('click', () => {
      // A page can handle Back itself first (for example, closing an open entry). It returns true when it did.
      if (typeof window.PAPT_onBack === 'function' && window.PAPT_onBack()) return;
      let fromHere = false;
      try { fromHere = document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { /* no referrer */ }
      if (fromHere && history.length > 1) history.back(); else location.href = './';
    });
    document.getElementById('pnavTheme').addEventListener('click', () => { if (window.PAPT_THEME) window.PAPT_THEME.open(); });
    if (document.body.dataset.nav === 'top') return;
    const bar = document.createElement('nav');
    bar.className = 'pnav-bar'; bar.setAttribute('aria-label', 'Main');
    bar.innerHTML = TABS.map(t => `<a href="${t.href}"${t.match.test(here) ? ' aria-current="page"' : ''}><span class="i" aria-hidden="true">${t.icon}</span>${t.label}</a>`).join('');
    document.body.appendChild(bar);
    document.body.classList.add('pnav-pad');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
