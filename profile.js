// PAPT: who is learning on this device, and who is signed in. Loaded first on every page.
// The device keeps the picked child's id and the signed-in session (student PIN or parent password, checked by the
// relay). Every call to the relay that carries the family code also carries both (x-profile-id, x-session). A signed-in
// student is always themselves: the relay ignores any other profile id. If the relay says "sign in", every page
// goes back to the sign-in screen on the home page.
(function (root) {
  'use strict';
  const KEY = 'papt-profile-v1', SKEY = 'papt-session-v1';
  const read = () => { try { return root.localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const readS = () => { try { return JSON.parse(root.localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } };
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
  try { if (root.document) root.document.documentElement.dataset.role = (readS() || {}).role || ''; } catch (e) { /* fine */ }
  if (typeof root.fetch !== 'function') return;
  const send = root.fetch.bind(root);
  root.fetch = function (input, init) {
    let relayCall = false;
    try {
      const h = init && init.headers;
      if (h && !(typeof Headers !== 'undefined' && h instanceof Headers) && h['x-family-code'] != null) {
        relayCall = true;
        const add = {};
        const id = read(), s = readS();
        if (id && h['x-profile-id'] == null) add['x-profile-id'] = id;
        if (s && s.token && h['x-session'] == null) add['x-session'] = s.token;
        init = Object.assign({}, init, { headers: Object.assign({}, h, add) });
      }
    } catch (e) { /* send it as it is */ }
    const p = send(input, init);
    if (!relayCall) return p;
    return p.then(async res => {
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
