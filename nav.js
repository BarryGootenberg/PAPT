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
  const css = `
.pnav-top{position:sticky;top:0;z-index:50;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;background:rgba(18,10,36,.92);backdrop-filter:blur(6px);border-bottom:2px solid #3f2c70}
.pnav-btn{display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:10px 20px;border-radius:14px;border:3px solid #000;box-shadow:4px 4px 0 #000;font:400 24px/1 "Bangers","Impact",sans-serif;letter-spacing:.06em;text-decoration:none;cursor:pointer}
.pnav-btn:active{transform:translate(2px,2px);box-shadow:2px 2px 0 #000}
.pnav-back{background:#f5c542;color:#231500}
.pnav-home{background:#2ee6d6;color:#00221f}
.pnav-btn .i{font-size:26px;line-height:1}
.pnav-bar{position:fixed;left:0;right:0;bottom:0;z-index:50;display:grid;grid-template-columns:repeat(5,1fr);background:#0e0820;border-top:3px solid #3f2c70;padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
.pnav-bar a{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 2px;border-radius:12px;color:#b9a9dc;text-decoration:none;font:600 12px/1.1 "Rubik",system-ui,sans-serif;text-align:center}
.pnav-bar a .i{font-size:26px;line-height:1}
.pnav-bar a[aria-current="page"]{background:#f5c542;color:#231500}
body.pnav-pad{padding-bottom:84px}
@media (min-width:700px){.pnav-bar a{font-size:14px}.pnav-bar a .i{font-size:30px}}
.pnav-top :focus-visible,.pnav-bar :focus-visible{outline:3px solid #fff;outline-offset:2px}`;
  function build() {
    if (document.querySelector('.pnav-top')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const here = location.pathname;
    const top = document.createElement('nav');
    top.className = 'pnav-top'; top.setAttribute('aria-label', 'Back and home');
    top.innerHTML = '<button type="button" class="pnav-btn pnav-back" id="pnavBack"><span class="i" aria-hidden="true">⬅</span> Back</button>' +
      '<a class="pnav-btn pnav-home" href="./"><span class="i" aria-hidden="true">🏠</span> Home</a>';
    document.body.insertBefore(top, document.body.firstChild);
    document.getElementById('pnavBack').addEventListener('click', () => {
      // A page can handle Back itself first (for example, closing an open entry). It returns true when it did.
      if (typeof window.PAPT_onBack === 'function' && window.PAPT_onBack()) return;
      let fromHere = false;
      try { fromHere = document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { /* no referrer */ }
      if (fromHere && history.length > 1) history.back(); else location.href = './';
    });
    if (document.body.dataset.nav === 'top') return;
    const bar = document.createElement('nav');
    bar.className = 'pnav-bar'; bar.setAttribute('aria-label', 'Main');
    bar.innerHTML = TABS.map(t => `<a href="${t.href}"${t.match.test(here) ? ' aria-current="page"' : ''}><span class="i" aria-hidden="true">${t.icon}</span>${t.label}</a>`).join('');
    document.body.appendChild(bar);
    document.body.classList.add('pnav-pad');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
