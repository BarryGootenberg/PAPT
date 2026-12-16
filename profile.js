// PAPT: who is learning on this device. Loaded first on every page.
// The device keeps only the picked child's id. Every call to the relay that carries the family code also carries
// that id (x-profile-id), and the relay looks up the child's grade itself. Changing the child needs the parent password
// (index.html, "Who's learning?").
(function (root) {
  'use strict';
  const KEY = 'papt-profile-v1';
  const read = () => { try { return root.localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  root.PAPT_PROFILE = {
    get id() { return read(); },
    set(id) { try { if (id) root.localStorage.setItem(KEY, String(id)); else root.localStorage.removeItem(KEY); } catch (e) { /* private mode */ } },
  };
  if (typeof root.fetch !== 'function') return;
  const send = root.fetch.bind(root);
  root.fetch = function (input, init) {
    try {
      const id = read();
      const h = init && init.headers;
      if (id && h && !(typeof Headers !== 'undefined' && h instanceof Headers) && h['x-family-code'] != null && h['x-profile-id'] == null) {
        init = Object.assign({}, init, { headers: Object.assign({}, h, { 'x-profile-id': id }) });
      }
    } catch (e) { /* send it as it is */ }
    return send(input, init);
  };
})(typeof window !== 'undefined' ? window : globalThis);
