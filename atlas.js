// PAPT World Atlas: map + era filter + event drawer (Overview, Books & Sources, Images, Did you get it?).
// Data: window.PAPT_WORLD (atlas/world.js) and window.PAPT_ATLAS (atlas-data.js, built by scripts/build-atlas.mjs).
// Pictures come only through the relay (/atlas/image), which checks each one before it can be shown.
(function () {
  'use strict';
  const W = window.PAPT_WORLD, DATA = window.PAPT_ATLAS || { events: [] };
  const EVENTS = DATA.events;
  const ERAS = [['all', tx('All eras')], ['ancient', tx('Ancient')], ['medieval', tx('Medieval')], ['early_modern', tx('Early Modern')], ['modern', tx('Modern')]];
  const ERA_NAME = Object.fromEntries(ERAS);
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : String(k));
    return n;
  }
  function svg(tag, attrs) { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); return n; }
  function relay() {
    try { const a = JSON.parse(localStorage.getItem('papt-app-v1') || '{}') || {}; return a.relay && a.code ? { url: String(a.relay).replace(/\/+$/, ''), code: a.code } : null; } catch (e) { return null; }
  }
  async function call(path, opts = {}) {
    const r = relay();
    if (!r) throw new Error('offline');
    const res = await fetch(r.url + path, Object.assign({}, opts, { headers: Object.assign({ 'x-family-code': r.code }, opts.body ? { 'content-type': 'application/json' } : {}) }));
    return res;
  }

  // ---------------------------------------------------------------- map
  let era = 'all';
  const view = { x: 0, y: 0, w: W.w, h: W.h };
  const map = $('map');
  function setView() { map.setAttribute('viewBox', [view.x, view.y, view.w, view.h].map(n => n.toFixed(1)).join(' ')); scalePins(); }
  function clampView() {
    view.w = Math.min(W.w, Math.max(W.w / 8, view.w)); view.h = view.w * W.h / W.w;
    view.x = Math.min(W.w - view.w, Math.max(0, view.x)); view.y = Math.min(W.h - view.h, Math.max(0, view.y));
  }
  function zoomAt(f, cx, cy) {
    const nw = view.w / f;
    view.x = cx - (cx - view.x) * (nw / view.w); view.y = cy - (cy - view.y) * (nw / view.w); view.w = nw;
    clampView(); setView();
  }
  function drawMap() {
    map.setAttribute('viewBox', '0 0 ' + W.w + ' ' + W.h);
    map.append(svg('path', { class: 'sea', d: W.sphere }), svg('path', { class: 'grid', d: W.grid }), svg('path', { class: 'land', d: W.land }), svg('path', { class: 'borders', d: W.borders }));
    const pins = svg('g', { id: 'pins' });
    map.append(pins);
    setView();
  }
  function scalePins() {
    const px = map.getBoundingClientRect().width || W.w;
    const s = view.w / px * (px < 700 ? 1.15 : 1);   // map units per screen pixel: pins keep the same size on screen at every zoom and screen size
    for (const g of map.querySelectorAll('.stop')) g.setAttribute('transform', 'translate(' + g.dataset.x + ' ' + g.dataset.y + ') scale(' + s + ')');
    map.classList.toggle('far', W.w / view.w < 2.2);   // stop names show once zoomed in, so they never pile up
    // With many events, pin names show once zoomed in (the dot and its tap still work; each pin has its name for screen readers).
    map.classList.toggle('pins-far', map.querySelectorAll('.pin').length > 12 && W.w / view.w < 3.2);
    for (const g of map.querySelectorAll('.pin')) g.setAttribute('transform', 'translate(' + g.dataset.x + ' ' + g.dataset.y + ') scale(' + s + ')');
  }
  function drawPins() {
    const g = $('pins');
    g.textContent = '';
    // Routes first, under the pins: a dashed caravan line through the sourced stops; tapping it opens the event.
    for (const ev of shown()) for (const r of ev.routes || []) {
      const line = svg('polyline', { class: 'route', points: r.stops.map(st => st.x + ',' + st.y).join(' '), role: 'button', tabindex: '-1', 'aria-label': r.name + ': ' + r.stops.map(st => st.name).join(', ') });
      line.addEventListener('click', e => { e.stopPropagation(); open(ev.id); });
      g.append(line);
      for (const st of r.stops) {
        const d = svg('g', { class: 'stop', 'data-x': st.x, 'data-y': st.y, role: st.id ? 'button' : null, tabindex: st.id ? '0' : null, 'aria-label': st.id ? st.name : null });
        d.append(svg('circle', { class: 'stop-hit', r: 12 }), svg('circle', { r: 5 }));
        if (st.id) {
          const go = e => { e.stopPropagation(); if (window.PAPT_PLACES) window.PAPT_PLACES.openStop(ev.id, st.id); };
          d.addEventListener('click', go);
          d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
        }
        const t = svg('text', { x: 0, y: 15 }); t.textContent = st.name; d.append(t);
        g.append(d);
      }
    }
    for (const ev of shown()) {
      const pin = svg('g', { class: 'pin', tabindex: '0', role: 'button', 'aria-label': ev.title + ', ' + ev.date_display, 'data-x': ev.pin.x, 'data-y': ev.pin.y });
      pin.append(svg('circle', { class: 'halo', r: 14 }), svg('circle', { class: 'dot', r: 8 }));
      const t = svg('text', { x: 14, y: 5 }); t.textContent = ev.title; pin.append(t);
      pin.addEventListener('click', e => { e.stopPropagation(); open(ev.id); });
      pin.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(ev.id); } });
      g.append(pin);
    }
    map.classList.toggle('many', shown().length > 12);   // no pulsing halos when there are lots of pins (smooth on the tablet)
    scalePins();
  }
  // Drag to pan, pinch or wheel to zoom.
  const pts = new Map();
  let lastPinch = 0, moved = false;
  function toMap(cx, cy) { const b = map.getBoundingClientRect(); return { x: view.x + (cx - b.left) / b.width * view.w, y: view.y + (cy - b.top) / b.height * view.h }; }
  map.addEventListener('pointerdown', e => { if (e.target.closest('.pin, .stop, .route')) return; map.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; map.classList.add('drag'); });
  map.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId), b = map.getBoundingClientRect();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      const dx = (e.clientX - prev.x) / b.width * view.w, dy = (e.clientY - prev.y) / b.height * view.h;
      if (Math.abs(dx) + Math.abs(dy) > 0.5) moved = true;
      view.x -= dx; view.y -= dy; clampView(); setView();
    } else if (pts.size === 2) {
      const [a, c] = [...pts.values()], d = Math.hypot(a.x - c.x, a.y - c.y);
      if (lastPinch) { const m = toMap((a.x + c.x) / 2, (a.y + c.y) / 2); zoomAt(d / lastPinch, m.x, m.y); }
      lastPinch = d; moved = true;
    }
  });
  const up = e => {
    const tap = pts.has(e.pointerId) && pts.size === 1 && !moved && e.type === 'pointerup';
    pts.delete(e.pointerId); if (pts.size < 2) lastPinch = 0; if (!pts.size) map.classList.remove('drag');
    if (!tap) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const c = hit && hit.closest && hit.closest('.ctry');
    if (c && window.PAPT_PLACES) { const k = COUNTRY_BY_Q[c.dataset.q]; window.PAPT_PLACES.openCountry(c.dataset.q, k); }
  };
  map.addEventListener('pointerup', up); map.addEventListener('pointercancel', up);
  map.addEventListener('wheel', e => { e.preventDefault(); const m = toMap(e.clientX, e.clientY); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, m.x, m.y); }, { passive: false });
  // The same + / − / ⟲ buttons drive the 3D globe when it is showing (atlas-globe.js).
  const G = () => window.PAPT_GLOBE && window.PAPT_GLOBE.active ? window.PAPT_GLOBE : null;
  $('zin').addEventListener('click', () => { if (G()) return G().zoom(1); zoomAt(1.5, view.x + view.w / 2, view.y + view.h / 2); });
  $('zout').addEventListener('click', () => { if (G()) return G().zoom(-1); zoomAt(1 / 1.5, view.x + view.w / 2, view.y + view.h / 2); });
  $('zreset').addEventListener('click', () => { if (G()) return G().reset(); Object.assign(view, { x: 0, y: 0, w: W.w, h: W.h }); setView(); });

  // Countries on the flat map: loaded only when the flat map is actually showing (the globe has its own copy).
  const COUNTRY_BY_Q = {};
  let ctryLoading = false;
  function loadCountries() {
    if (ctryLoading || map.hasAttribute('hidden')) return;
    ctryLoading = true;
    const s = document.createElement('script');
    s.src = 'atlas/countries.js';
    s.onload = () => {
      const list = window.PAPT_COUNTRIES || [];
      const g = svg('g', { id: 'ctry' });
      for (const c of list) { COUNTRY_BY_Q[c.q] = { en: c.en, es: c.es, he: c.he }; g.append(svg('path', { class: 'ctry', d: c.d, 'data-q': c.q })); }
      map.insertBefore(g, $('pins'));
      if (window.PAPT_PLACES) window.PAPT_PLACES.setNames(list);
    };
    document.head.append(s);
  }
  window.PAPT_FLAT_SELECT = q => { for (const p of map.querySelectorAll('.ctry.on')) p.classList.remove('on'); if (q) for (const p of map.querySelectorAll('.ctry[data-q="' + q + '"]')) p.classList.add('on'); };
  new MutationObserver(loadCountries).observe(map, { attributes: true, attributeFilter: ['hidden'] });
  setTimeout(loadCountries, 0);
  // ---------------------------------------------------------------- eras + list
  // An event can belong to more than one era (the Silk Road is Ancient and Medieval); its main era is ev.era.
  const inEra = (ev, k) => k === 'all' || (ev.eras || [ev.era]).includes(k);
  const shown = () => EVENTS.filter(ev => inEra(ev, era));
  function drawEras() {
    const box = $('eras');
    box.textContent = '';
    for (const [k, name] of ERAS) {
      const n = EVENTS.filter(ev => inEra(ev, k)).length;
      box.append(el('button', { type: 'button', class: 'era', 'data-era': k, 'aria-pressed': String(era === k), onclick: () => {
        era = k; drawEras(); drawPins(); drawList();
        if (window.PAPT_GLOBE && window.PAPT_GLOBE.setEra) window.PAPT_GLOBE.setEra(k);
      } }, name + (k === 'all' ? '' : ' · ' + n)));
    }
  }
  function drawList() {
    const box = $('list');
    box.textContent = '';
    const evs = shown();
    if (!evs.length) { box.append(el('p', { class: 'empty' }, tx('No events in this era yet. More are on the way.'))); return; }
    for (const ev of evs) box.append(el('button', { type: 'button', class: 'ev', 'data-era': ev.era, onclick: () => { if (window.PAPT_GLOBE && window.PAPT_GLOBE.focus) window.PAPT_GLOBE.focus(ev.id); open(ev.id); } }, el('span', { class: 'tag' }, ERA_NAME[ev.era]), el('b', null, ev.title), el('span', null, ev.date_display + ' · ' + ev.region)));
  }

  // ---------------------------------------------------------------- drawer
  let cur = null, tab = 'overview', hidden = new Set(), hiddenLoaded = false;
  const urls = new Map();
  function open(id, push = true) {
    const ev = EVENTS.find(e => e.id === id);
    if (!ev) return;
    cur = ev; tab = 'overview';
    $('dEra').textContent = ERA_NAME[ev.era];
    $('dTitle').textContent = ev.title;
    $('dWhen').textContent = ev.date_display + ' · ' + ev.region;
    $('drawer').hidden = false; $('scrim').hidden = false;
    document.body.style.overflow = 'hidden';
    if (push) history.replaceState(null, '', '?event=' + encodeURIComponent(id));
    drawTab();
    $('dClose').focus();
    if (!hiddenLoaded) loadHidden();
  }
  window.PAPT_ATLAS_OPEN = id => open(id);   // the globe's pins open the same drawer
  function close() {
    stopVoice();
    $('drawer').hidden = true; $('scrim').hidden = true; document.body.style.overflow = '';
    history.replaceState(null, '', location.pathname);
    cur = null;
  }
  $('dClose').addEventListener('click', close);
  $('scrim').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur && !$('big').open) close(); });
  window.PAPT_onBack = () => { if ($('big').open) { $('big').close(); return true; } if (cur) { close(); return true; } return false; };
  for (const b of $('tabs').querySelectorAll('button')) b.addEventListener('click', () => { tab = b.dataset.tab; drawTab(); });
  function drawTab() {
    stopVoice();
    for (const b of $('tabs').querySelectorAll('button')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    const body = $('dBody');
    body.textContent = '';
    body.scrollTop = 0;
    ({ overview: drawOverview, read: drawRead, pics: drawPics, quiz: drawQuiz })[tab](body, cur);
  }

  // read-aloud: one button at a time
  let speaking = null;
  function stopVoice() { if (window.PAPT_VOICE) window.PAPT_VOICE.stop(); if (speaking) { speaking.textContent = tx('🔊 Listen'); speaking = null; } }
  function listen(text) {
    if (!window.PAPT_VOICE || !window.PAPT_VOICE.ok) return null;
    const b = el('button', { type: 'button', class: 'btn' }, tx('🔊 Listen'));
    b.addEventListener('click', () => {
      if (speaking === b) { stopVoice(); return; }
      stopVoice(); speaking = b; b.textContent = tx('⏹ Stop');
      window.PAPT_VOICE.speak(text, { onend: () => { if (speaking === b) { b.textContent = tx('🔊 Listen'); speaking = null; } } });
    });
    return b;
  }
  // Nothing in the Atlas leads out of PAPT: credits name the source and show its address as plain text, not a link.
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const link = (href, text) => el('span', { class: 'cite', title: href }, text + (host(href) && !/^(CC|PD)/.test(text) ? ' (' + host(href) + ')' : ''));

  function drawOverview(body, ev) {
    body.append(el('h3', null, tx('What to know')), el('ul', { class: 'know' }, ev.must_know.map(f => el('li', null, f.fact))));
    const ov = ev.overview;
    body.append(el('h3', null, tx('The story')));
    const text = ov.paragraphs.join('\n\n');
    const l = listen(text);
    if (l) body.append(el('div', { class: 'row', style: 'margin:0 0 10px' }, l));
    for (const p of ov.paragraphs) body.append(el('p', { class: 'para' }, p));
    const stops = (ev.routes || []).flatMap(r => r.stops).filter(st => st.id);
    if (stops.length) {
      const lang = window.PAPT_I18N ? PAPT_I18N.lang() : 'en';
      body.append(el('h3', null, tx('🐪 Stops along the way')), el('p', { class: 'meta' }, tx('Tap a city to see what the Silk Road brought it and what it cost it.')),
        el('div', { class: 'pchips' }, stops.map((st, i) => el('button', { type: 'button', class: 'pchip', onclick: () => window.PAPT_PLACES && PAPT_PLACES.openStop(ev.id, st.id) },
          el('span', { class: 'ic', 'aria-hidden': 'true' }, String(i + 1)), el('span', null, (st.names && st.names[lang]) || st.name)))));
    }
    body.append(el('p', { class: 'credit' }, tx('From:') + ' ', link(ov.url, ov.source + ' · "' + ov.title + '"'), ', ', link(ov.license_url, ov.license), '. ' + tx('Saved and checked on {date}.', { date: ov.retrieved })));
  }
  function sourceCard(s, isBook) {
    const card = el('article', { class: 'card', id: 'src-' + s.id });
    card.append(el('h4', null, s.title));
    card.append(el('p', { class: 'meta' }, [s.author, isBook ? s.year : s.date_display, s.chapter].filter(Boolean).join(' · ')));
    if (s.context_label) card.append(el('span', { class: 'ctx' }, '⚠️ ' + s.context_label));
    card.append(el('blockquote', null, s.excerpt));
    const row = el('div', { class: 'row' });
    const l = listen(s.excerpt); if (l) row.append(l);
    row.append(el('span', { class: 'src' }, tx('Source:') + ' ', link(s.source_url, s.source_name || tx('original'))));
    card.append(row);
    return card;
  }
  function drawRead(body, ev) {
    body.append(el('h3', null, tx('Written at the time')));
    body.append(el('p', { class: 'meta' }, tx('Real words from people who lived through it, exactly as they wrote them.')));
    for (const s of ev.primary_sources) body.append(sourceCard(s, false));
    if (ev.books.length) {
      body.append(el('h3', null, tx('From history books')));
      for (const b of ev.books) body.append(sourceCard(b, true));
    }
  }

  async function loadHidden() {
    hiddenLoaded = true;
    try { const r = await call('/atlas/hidden'); if (r.ok) hidden = new Set((await r.json()).hidden || []); } catch (e) { /* offline: show what loads */ }
    if (cur && tab === 'pics') drawTab();
  }
  async function picture(ev, im) {
    const k = ev.id + '/' + im.id;
    if (urls.has(k)) return urls.get(k);
    const p = (async () => {
      const r = await call('/atlas/image?e=' + encodeURIComponent(ev.id) + '&i=' + encodeURIComponent(im.id));
      if (!r.ok) throw new Error('blocked');
      return URL.createObjectURL(await r.blob());
    })();
    urls.set(k, p);
    p.catch(() => urls.delete(k));
    return p;
  }
  function credit(im) {
    return el('span', null, im.credit + ' · ', link(im.license_url, im.license), ' · ', link(im.source_url, 'record'));
  }
  function drawPics(body, ev) {
    if (!relay()) { body.append(el('div', { class: 'nopics' }, el('span', { style: 'font-size:28px' }, '📍'), tx('Pictures show once Tutr is connected. Open the Home page once, then come back.'))); return; }
    const list = ev.images.filter(im => !hidden.has(ev.id + '/' + im.id));
    const maps = list.filter(im => im.kind === 'map' || im.kind === 'document'), things = list.filter(im => !(im.kind === 'map' || im.kind === 'document'));
    const none = el('div', { class: 'nopics', hidden: true }, el('span', { style: 'font-size:28px' }, '📍'), tx('The pictures for this event are being checked. Read the story and sources in the meantime.'));
    let left = list.length;
    const gone = (tile) => { tile.remove(); if (--left <= 0) none.hidden = false; };
    const section = (title, items) => {
      if (!items.length) return;
      body.append(el('h3', null, title));
      const g = el('div', { class: 'gallery' });
      for (const im of items) {
        const img = el('img', { alt: im.title, hidden: true });
        const frame = el('button', { type: 'button', class: 'frame', 'aria-label': tx('Show bigger: {title}', { title: im.title }) }, el('span', { class: 'wait' }, tx('Loading…')), img);
        const flag = el('button', { type: 'button', class: 'flag', title: tx('Hide this picture') }, tx('🚩 Hide this'));
        const cap = el('div', { class: 'cap' }, el('b', null, im.title + (im.year ? ' (' + im.year + ')' : '')), el('span', null, im.caption),
          im.museum_name ? el('span', { class: 'badge' }, '🏛️ ' + im.museum_name + (im.museum_city ? ', ' + im.museum_city : '')) : null, el('span', null, credit(im)), flag);
        const tile = el('figure', { class: 'pic', style: 'margin:0' }, frame, cap);
        g.append(tile);
        picture(ev, im).then(u => { img.src = u; img.hidden = false; frame.querySelector('.wait').remove(); }).catch(() => gone(tile));
        frame.addEventListener('click', () => { if (!img.hidden) showBig(im, img.src); });
        flag.addEventListener('click', async () => {
          hidden.add(ev.id + '/' + im.id); gone(tile);
          try { await call('/atlas/report', { method: 'POST', body: JSON.stringify({ e: ev.id, i: im.id }) }); } catch (e) { /* hidden on this device anyway */ }
        });
      }
      body.append(g);
    };
    section(tx('Maps and documents'), maps);
    section(tx('Objects and people'), things);
    body.append(none);
    if (!list.length) none.hidden = false;
  }
  function showBig(im, src) {
    $('bigImg').src = src; $('bigImg').alt = im.title;
    $('bigTitle').textContent = im.title + (im.year ? ' (' + im.year + ')' : '');
    $('bigCap').textContent = im.caption;
    const c = $('bigCredit'); c.textContent = ''; c.append(credit(im));
    if (im.museum_name) c.append(' · ', im.museum_name + (im.accession_number ? ' ' + im.accession_number : ''));
    $('big').showModal();
  }
  $('bigClose').addEventListener('click', () => $('big').close());

  function drawQuiz(body, ev) {
    body.append(el('h3', null, tx('Did you get it?')), el('p', { class: 'meta' }, tx('{n} quick questions about what you read. Pick an answer for each, then check.', { n: ev.quiz.length })));
    const picks = {};
    const all = [...ev.primary_sources, ...ev.books];
    const blocks = ev.quiz.map((q, n) => {
      const opts = q.options.map((o, i) => el('button', { type: 'button', class: 'opt', 'aria-pressed': 'false', onclick: e => {
        picks[q.id] = i;
        for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      } }, o));
      const fb = el('p', { class: 'fb', hidden: true });
      const box = el('div', { class: 'q' }, el('p', null, (n + 1) + '. ' + q.q), el('div', { class: 'opts' }, opts), fb);
      body.append(box);
      return { q, opts, fb };
    });
    const out = el('div', { class: 'result', hidden: true, role: 'status' });
    const btn = el('button', { type: 'button', class: 'btn primary' }, tx('Check my answers'));
    body.append(el('div', { class: 'row' }, btn), out);
    btn.addEventListener('click', async () => {
      if (Object.keys(picks).length < ev.quiz.length) { out.hidden = false; out.textContent = tx('Pick an answer for every question first.'); return; }
      btn.disabled = true; out.hidden = false; out.textContent = tx('Checking…');
      try {
        const r = await call('/atlas/check', { method: 'POST', body: JSON.stringify({ e: ev.id, answers: picks }) });
        const d = await r.json();
        if (!r.ok || d.error) throw new Error(d.error || 'error');
        for (const b of blocks) {
          const res = d.results.find(x => x.id === b.q.id);
          if (!res) continue;
          b.opts.forEach((o, i) => { o.disabled = true; o.classList.toggle('right', i === res.answer); o.classList.toggle('wrong', i === picks[b.q.id] && !res.right); });
          b.fb.hidden = false; b.fb.textContent = (res.right ? '✅ ' : '💡 ') + res.explain;
          const src = b.q.source_ref === 'overview' ? null : all.find(s => s.id === b.q.source_ref);
          const stopRef = /^stop:(.+)$/.exec(b.q.source_ref || '');
          if (!res.right) b.fb.append(' ', el('button', { type: 'button', class: 'btn', style: 'min-height:36px;margin-top:6px', onclick: () => {
            if (stopRef && window.PAPT_PLACES) { PAPT_PLACES.openStop(ev.id, stopRef[1]); return; }
            tab = src ? 'read' : 'overview'; drawTab();
            if (src) { const c = document.getElementById('src-' + src.id); if (c) c.scrollIntoView({ block: 'start' }); }
          } }, tx('📖 Read where this is answered')));
        }
        out.textContent = tx('You got {score} of {total}.', { score: d.score, total: d.total }) + ' ' + (d.score === d.total ? tx('Every one right!') : d.rematch ? tx('The ones you missed are in your Skill Rematch, so you can win them back.') : tx('Read the parts you missed, then try again later.'));
        const again = el('button', { type: 'button', class: 'btn', style: 'margin-inline-start:8px', onclick: drawTab }, tx('↺ Try again'));
        out.append(' ', again);
      } catch (e) {
        btn.disabled = false;
        out.textContent = e.message === 'offline' ? tx('Checking needs Tutr to be connected. Open the Home page once, then come back.') : tx('Could not check right now. Try again in a minute.');
      }
    });
  }

  // ---------------------------------------------------------------- start
  drawMap(); drawEras(); drawPins(); drawList();
  window.addEventListener('resize', scalePins);
  const want = new URLSearchParams(location.search).get('event');
  if (want) open(want, false);
})();
