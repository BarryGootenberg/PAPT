// Tutr (internally PAPT): who is learning on this device, and who is signed in (or which guest pass). Loaded first on every page.
// The device keeps the picked child's id and the signed-in session (student PIN or parent password, checked by the
// relay). Every call to the relay that carries the family code also carries both (x-profile-id, x-session). A signed-in
// student is always themselves: the relay ignores any other profile id. If the relay says "sign in", every page
// goes back to the sign-in screen on the home page.
(function (root) {
  'use strict';
  const KEY = 'papt-profile-v1', SKEY = 'papt-session-v1', GKEY = 'tutr-guest-v1';
  const read = () => { try { return root.localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const readS = () => { try { return JSON.parse(root.localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } };
  const readG = () => { try { return JSON.parse(root.localStorage.getItem(GKEY) || 'null'); } catch (e) { return null; } };
  // Guest pass (from an /i/<code> invite): { token, code, label, expires_at, lang, expired }. While one is on this
  // device, every relay call carries the guest token instead of the family code, session and profile id.
  root.TUTR_GUEST = {
    get() { return readG(); },
    get active() { const g = readG(); return Boolean(g && g.token); },
    set(g) { try { root.localStorage.setItem(GKEY, JSON.stringify(g)); } catch (e) { /* private mode */ } },
    clear() { try { root.localStorage.removeItem(GKEY); } catch (e) { /* nothing saved */ } },
    markExpired() { const g = readG(); if (g && !g.expired) { g.expired = true; root.TUTR_GUEST.set(g); } },
  };
  root.PAPT_PROFILE = {
    get id() { return read(); },
    set(id) { try { if (id) root.localStorage.setItem(KEY, String(id)); else root.localStorage.removeItem(KEY); } catch (e) { /* private mode */ } },
  };
  root.PAPT_SESSION = {
    get() { return readS(); },
    get role() { const s = readS(); return s ? s.role : ''; },
    set(s) { try { root.localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { /* private mode */ } },
    clear() { try { root.localStorage.removeItem(SKEY); } catch (e) { /* nothing saved */ } },
  };
  // Mark the page so parent-only things can hide for students before anything paints.
  try { if (root.document) root.document.documentElement.dataset.role = readG() && readG().token ? 'guest' : (readS() || {}).role || ''; } catch (e) { /* fine */ }
  if (typeof root.fetch !== 'function') return;
  const send = root.fetch.bind(root);
  // Session heartbeat (signed-in students only): while the screen is in use, a light "still here" every minute keeps
  // the session open for the Parent Center. No taps, keys or scrolling for 3 minutes, or a hidden tab, sends nothing,
  // so idle time never counts toward session length.
  if (root.document && typeof root.addEventListener === 'function' && typeof root.setInterval === 'function') {
    let lastInput = Date.now();
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) root.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
    root.setInterval(() => {
      try {
        if (root.document.visibilityState !== 'visible' || Date.now() - lastInput > 180000) return;
        if (readG() || (readS() || {}).role !== 'student') return;
        const app = JSON.parse(root.localStorage.getItem('papt-app-v1') || '{}') || {};
        if (!app.relay || !app.code) return;
        root.fetch(app.relay + (root.TUTR_HIDEOUT ? '/activity?h=1' : '/activity'), {   // ?h=1: Hideout time never counts as work (Earned Break)
        method: 'POST', headers: { 'x-family-code': app.code, 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
      } catch (e) { /* next minute */ }
    }, 60000);
  }
  root.fetch = function (input, init) {
    let relayCall = false;
    try {
      const h = init && init.headers;
      if (h && !(typeof Headers !== 'undefined' && h instanceof Headers) && h['x-family-code'] != null) {
        relayCall = true;
        const g = readG();
        if (g && g.token) {
          const out = Object.assign({}, h);
          delete out['x-family-code']; delete out['x-session']; delete out['x-profile-id']; delete out['x-parent-secret'];
          out['x-guest'] = g.token;
          init = Object.assign({}, init, { headers: out });
        } else {
          const add = {};
          const id = read(), s = readS();
          if (id && h['x-profile-id'] == null) add['x-profile-id'] = id;
          if (s && s.token && h['x-session'] == null) add['x-session'] = s.token;
          init = Object.assign({}, init, { headers: Object.assign({}, h, add) });
        }
      }
    } catch (e) { /* send it as it is */ }
    const p = send(input, init);
    if (!relayCall) return p;
    return p.then(async res => {
      if (res.status === 403 && root.TUTR_GUEST.active) {
        try {
          const body = await res.clone().json();
          if (body && body.error === 'guest_expired') {
            root.TUTR_GUEST.markExpired();
            const onHome = /\/(index\.html)?$/.test(root.location.pathname);
            if (!onHome) root.location.href = 'index.html';
            else if (typeof root.dispatchEvent === 'function') root.dispatchEvent(new Event('tutr-guest-expired'));
          }
        } catch (e) { /* not a guest answer */ }
      }
      if (res.status === 401) {
        try {
          const body = await res.clone().json();
          if (body && body.signin) {
            root.PAPT_SESSION.clear();
            const onHome = /\/(index\.html)?$/.test(root.location.pathname);
            if (!onHome) root.location.href = 'index.html';
          }
        } catch (e) { /* not a sign-in answer */ }
      }
      return res;
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
