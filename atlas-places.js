// World Atlas: the place panel. Tap any country (globe or flat map) or a Silk Road stop and this panel slides in.
//   Country: Overview (facts, story, gifts to the world, Ask Genie) · Timeline (eras with tappable events) ·
//            Stories & Places · This year. Everything comes from the relay (/atlas/country, /atlas/item, /atlas/today),
//            which builds it from Wikipedia and Wikidata, checks it for kids and keeps it 30 days.
//   Silk Road stop: what happened there, what the route gave it, what it cost it, what was traded; written and checked
//            by hand (atlas/events/silk-road.json), in English, Spanish and Hebrew.
// Text is only ever set with textContent. Nothing here links out of Tutr: sources are named as plain text.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const lang = () => (window.PAPT_I18N && PAPT_I18N.lang && PAPT_I18N.lang()) || 'en';
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : String(k));
    return n;
  }
  function relay() {
    try { const a = JSON.parse(localStorage.getItem('papt-app-v1') || '{}') || {}; return a.relay && a.code ? { url: String(a.relay).replace(/\/+$/, ''), code: a.code } : null; } catch (e) { return null; }
  }
  async function call(path, opts = {}) {
    const r = relay();
    if (!r) throw new Error('offline');
    const res = await fetch(r.url + path, Object.assign({}, opts, { headers: Object.assign({ 'x-family-code': r.code }, opts.body ? { 'content-type': 'application/json' } : {}) }));
    let d = {};
    try { d = await res.json(); } catch (e) { /* not JSON */ }
    if (!res.ok || d.error) throw new Error(d.error || 'error');
    return d;
  }
  const ICON = { war: '⚔️', revolution: '✊', independence: '🗽', treaty: '🤝', discovery: '🔎', invention: '💡', culture: '🎭', leader: '👑', empire: '🏰', building: '🏛️', other: '📌' };

  // ---------------------------------------------------------------- the panel (built once)
  const scrim = el('div', { class: 'scrim pscrim', id: 'pScrim', hidden: true });
  const head = el('div', { class: 'dhead' });
  const tabs = el('div', { class: 'tabs ptabs', role: 'tablist', id: 'pTabs' });
  const body = el('div', { class: 'dbody', id: 'pBody', role: 'tabpanel' });
  const panel = el('aside', { class: 'drawer pdrawer', id: 'pDrawer', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pTitle' }, head, tabs, body);
  document.body.append(scrim, panel);
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); close(); } }, true);

  let cur = null;        // { kind: 'country', q, name, data, today, tab } or { kind: 'stop', ev, i }
  let speaking = null;
  function stopVoice() { if (window.PAPT_VOICE) window.PAPT_VOICE.stop(); if (speaking) { speaking.textContent = tx('🔊 Listen'); speaking = null; } }
  function listen(text) {
    if (!window.PAPT_VOICE || !window.PAPT_VOICE.ok || !text) return null;
    const b = el('button', { type: 'button', class: 'btn' }, tx('🔊 Listen'));
    b.addEventListener('click', () => {
      if (speaking === b) { stopVoice(); return; }
      stopVoice(); speaking = b; b.textContent = tx('⏹ Stop');
      window.PAPT_VOICE.speak(text, { lang: lang(), onend: () => { if (speaking === b) { b.textContent = tx('🔊 Listen'); speaking = null; } } });
    });
    return b;
  }
  function show() {
    panel.hidden = false; scrim.hidden = false; document.body.style.overflow = 'hidden';
    const c = $('pClose'); if (c) c.focus({ preventScroll: true });
  }
  function close() {
    stopVoice();
    panel.hidden = true; scrim.hidden = true;
    if ($('drawer') && $('drawer').hidden) document.body.style.overflow = '';
    if (cur && cur.kind === 'country' && window.PAPT_GLOBE && PAPT_GLOBE.select) PAPT_GLOBE.select(null);
    if (window.PAPT_FLAT_SELECT) window.PAPT_FLAT_SELECT(null);
    cur = null;
    if (/[?&](country|stop)=/.test(location.search)) history.replaceState(null, '', location.pathname);
  }
  function header(tag, title, sub) {
    head.textContent = '';
    head.append(el('div', null, el('span', { class: 'tag' }, tag), el('h2', { id: 'pTitle' }, title), sub ? el('p', null, sub) : null),
      el('button', { class: 'close', type: 'button', id: 'pClose', 'aria-label': tx('Close'), onclick: close }, '✕'));
  }
  function setTabs(list, active, onPick) {
    tabs.textContent = '';
    tabs.hidden = !list.length;
    tabs.style.gridTemplateColumns = 'repeat(' + Math.max(1, list.length) + ',1fr)';
    for (const [k, label] of list) tabs.append(el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === active), onclick: () => onPick(k) }, label));
  }
  const credit = (s) => el('p', { class: 'credit' }, s);

  // ---------------------------------------------------------------- one item (event, story, place): tap to read
  function itemDetail(it, onHide) {
    const box = el('div', { class: 'pitem', role: 'region', 'aria-label': it.label });
    box.append(el('p', { class: 'meta' }, tx('Loading…')));
    call('/atlas/item?t=' + encodeURIComponent(it.title) + '&lang=' + lang()).then(d => {
      box.textContent = '';
      if (!d.found) { box.append(el('p', { class: 'meta' }, tx('There is no kid-friendly summary for this one yet.'))); return; }
      box.append(el('h4', null, it.label || d.title), el('p', { class: 'para' }, d.extract));
      const row = el('div', { class: 'row' });
      const l = listen(d.extract); if (l) row.append(l);
      row.append(el('button', { type: 'button', class: 'flag', onclick: async e => {
        e.currentTarget.disabled = true;
        try { await call('/atlas/country/report', { method: 'POST', body: JSON.stringify({ t: it.title, q: cur && cur.q }) }); } catch (err) { /* still hide it here */ }
        onHide();
      } }, tx('🚩 Hide this')));
      box.append(row, credit(d.kid ? tx('Written for kids by Tutr from Wikipedia: "{title}" (CC BY-SA 4.0).', { title: d.source || d.title }) : tx('From Wikipedia: "{title}" (CC BY-SA 4.0).', { title: d.title })));
    }).catch(e => {
      box.textContent = '';
      box.append(el('p', { class: 'meta' }, e.message === 'offline' ? tx('This needs Tutr to be connected. Open the Home page once, then come back.') : tx('Could not load this right now. Try again in a minute.')));
    });
    return box;
  }
  // A row of chips; tapping one opens its summary right under the row (one open at a time).
  function chipRow(items, withYear) {
    const wrap = el('div', { class: 'pchips-wrap' });
    const row = el('div', { class: 'pchips' });
    let openFor = null, detail = null;
    for (const it of items) {
      const b = el('button', { type: 'button', class: 'pchip', 'aria-expanded': 'false' },
        el('span', { class: 'ic', 'aria-hidden': 'true' }, ICON[it.kind] || '📌'), el('span', null, it.label), withYear && it.year ? el('small', null, it.year) : null);
      b.addEventListener('click', () => {
        if (detail) detail.remove();
        for (const x of row.children) x.setAttribute('aria-expanded', 'false');
        if (openFor === it) { openFor = null; detail = null; return; }
        openFor = it; b.setAttribute('aria-expanded', 'true');
        detail = itemDetail(it, () => { b.remove(); if (detail) detail.remove(); detail = null; openFor = null; });
        wrap.append(detail);
      });
      row.append(b);
    }
    wrap.append(row);
    return wrap;
  }

  // ---------------------------------------------------------------- country
  async function openCountry(q, names) {
    if (!/^Q\d+$/.test(String(q || ''))) return;
    stopVoice();
    const l = lang();
    const name = (names && (names[l] || names.en)) || (cur && cur.q === q && cur.name) || '';
    cur = { kind: 'country', q, name, data: null, today: null, tab: 'overview', lang: l };
    header(tx('🌍 Country'), name || tx('Loading…'), '');
    setTabs([], '', () => {});
    body.textContent = '';
    body.append(el('div', { class: 'ploading' }, el('span', { class: 'spin', 'aria-hidden': 'true' }),
      el('p', null, tx('Genie is reading the history of {name}…', { name: name || tx('this country') })),
      el('p', { class: 'meta' }, tx('The first visit can take up to a minute. After that it opens right away.'))));
    show();
    if (window.PAPT_GLOBE && PAPT_GLOBE.select) PAPT_GLOBE.select(q);
    if (window.PAPT_FLAT_SELECT) window.PAPT_FLAT_SELECT(q);
    history.replaceState(null, '', '?country=' + q);
    const mine = cur;
    try {
      // Coming from an Orbital Drop landing: the skydive already fetched this country, so it opens at once.
      let d = null;
      try { const h = JSON.parse(sessionStorage.getItem('papt-atlas-handoff') || 'null'); if (h && h.q === q && h.lang === l && Date.now() - h.at < 30 * 60000 && h.d && h.d.facts) d = h.d; } catch (e) { /* none */ }
      if (!d) d = await call('/atlas/country?q=' + q + '&lang=' + l);
      if (cur !== mine) return;
      cur.data = d; cur.name = d.name || name;
      drawCountry();
    } catch (e) {
      if (cur !== mine) return;
      body.textContent = '';
      body.append(el('div', { class: 'nopics' }, el('span', { style: 'font-size:28px' }, '🧭'),
        el('span', null, e.message === 'offline' ? tx('This needs Tutr to be connected. Open the Home page once, then come back.') : (e.message && e.message !== 'error' ? e.message : tx('Could not load this right now. Try again in a minute.')))),
        el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn primary', onclick: () => openCountry(q, names) }, tx('↺ Try again'))));
    }
  }
  function drawCountry() {
    const d = cur.data;
    header(tx('🌍 Country'), d.name, [d.facts.continent[0], d.facts.capital[0] && tx('Capital: {city}', { city: d.facts.capital[0] })].filter(Boolean).join(' · '));
    const pick = k => { cur.tab = k; drawCountry(); };
    setTabs([['overview', tx('🧭 Overview')], ['timeline', tx('🕰️ Timeline')], ['stories', tx('📚 Stories & Places')], ['today', tx('📰 This year')]], cur.tab, pick);
    stopVoice();
    body.textContent = ''; body.scrollTop = 0;
    ({ overview: cOverview, timeline: cTimeline, stories: cStories, today: cToday })[cur.tab](d);
    if (cur.tab !== 'today') body.append(credit(tx('Written for kids by Tutr from Wikipedia: "{title}" (CC BY-SA 4.0). Facts from Wikidata.', { title: d.source.title })));
  }
  function cOverview(d) {
    const f = d.facts, l = lang();
    const rows = [
      ['🏛️', tx('Capital'), f.capital.join(', ')],
      ['🗣️', tx('Languages'), f.languages.join(', ')],
      ['💰', tx('Money'), f.money.join(', ')],
      ['👥', tx('People'), f.population ? Number(f.population).toLocaleString(l === 'he' ? 'he-IL' : l === 'es' ? 'es' : 'en-US') : ''],
      ['🌍', tx('Continent'), f.continent.join(', ')],
    ].filter(r => r[2]);
    body.append(el('div', { class: 'pfacts' }, rows.map(r => el('div', { class: 'pfact' }, el('span', { class: 'ic', 'aria-hidden': 'true' }, r[0]), el('small', null, r[1]), el('b', null, r[2])))));
    if (d.overview) {
      body.append(el('h3', null, tx('The story')), el('p', { class: 'para' }, d.overview));
      const ls = listen(d.overview + ' ' + d.eras.map(e => e.name + '. ' + e.text).join(' ')); if (ls) body.append(el('div', { class: 'row', style: 'margin:0 0 10px' }, ls));
    }
    if (d.gifts.length) body.append(el('h3', null, tx('🎁 What {name} gave the world', { name: d.name })), el('ul', { class: 'know' }, d.gifts.map(g => el('li', null, g))));
    const ask = tx('Tell me about the history of {name}. What are the most important things to know?', { name: d.name });
    body.append(el('div', { class: 'row' },
      el('button', { type: 'button', class: 'btn primary', onclick: () => { location.href = 'index.html?ask=' + encodeURIComponent(ask); } }, tx('💬 Ask Genie about {name}', { name: d.name })),
      el('button', { type: 'button', class: 'btn', onclick: () => { cur.tab = 'timeline'; drawCountry(); } }, tx('🕰️ See the timeline'))));
  }
  function cTimeline(d) {
    body.append(el('p', { class: 'meta' }, tx('Tap anything with an icon to read more about it.')));
    const line = el('ol', { class: 'ptime' });
    for (const e of d.eras) {
      const li = el('li', null, el('span', { class: 'pdot', 'aria-hidden': 'true' }), el('div', { class: 'pera' },
        el('h4', null, e.name, e.years ? el('small', null, e.years) : null), el('p', null, e.text), e.events.length ? chipRow(e.events, true) : null));
      line.append(li);
    }
    body.append(line);
  }
  function cStories(d) {
    const section = (title, items, empty) => {
      body.append(el('h3', null, title));
      if (!items.length) { body.append(el('p', { class: 'meta' }, empty)); return; }
      for (const it of items) {
        const card = el('article', { class: 'card' }, el('h4', null, it.label), el('p', { class: 'meta', style: 'margin:0' }, it.text || ''));
        const more = el('button', { type: 'button', class: 'btn', style: 'margin-top:8px' }, tx('📖 Read more'));
        let det = null;
        more.addEventListener('click', () => {
          if (det) { det.remove(); det = null; more.textContent = tx('📖 Read more'); return; }
          det = itemDetail(it, () => card.remove()); card.append(det); more.textContent = tx('Hide');
        });
        card.append(more);
        body.append(card);
      }
    };
    section(tx('📚 Stories, books and legends'), d.stories, tx('No stories found in the history article yet.'));
    section(tx('🏛️ Famous places and discoveries'), d.places, tx('No places found in the history article yet.'));
  }
  async function cToday(d) {
    body.append(el('h3', null, tx('📰 This year in {name}', { name: d.name })));
    const box = el('div', null, el('p', { class: 'meta' }, tx('Loading…')));
    body.append(box);
    const mine = cur;
    try {
      const t = cur.today || await call('/atlas/today?q=' + cur.q + '&lang=' + lang());
      if (cur !== mine || cur.tab !== 'today') return;
      cur.today = t;
      box.textContent = '';
      if (!t.items.length) { box.append(el('p', { class: 'meta' }, tx('No calm news found for this year yet. Check back later.'))); return; }
      const KIND = { sport: '⚽', science: '🔬', culture: '🎨', government: '🏛️', nature: '🌿', economy: '💼', other: '📌' };
      box.append(el('ul', { class: 'pnews' }, t.items.map(i => el('li', null, el('span', { class: 'ic', 'aria-hidden': 'true' }, KIND[i.kind] || '📌'),
        el('div', null, el('small', null, i.when), el('p', null, i.text))))));
      box.append(credit(tx('Picked for kids by Tutr from Wikipedia: "{title}" (CC BY-SA 4.0). Only calm news is shown.', { title: t.source.title })));
    } catch (e) {
      box.textContent = '';
      box.append(el('p', { class: 'meta' }, tx('Could not load this right now. Try again in a minute.')));
    }
  }

  // ---------------------------------------------------------------- Silk Road stops
  function stopsOf(ev) { return (ev.routes || []).flatMap(r => r.stops).filter(s => s.info); }
  function openStop(evId, stopId) {
    const ev = ((window.PAPT_ATLAS && PAPT_ATLAS.events) || []).find(e => e.id === evId);
    if (!ev) return;
    const list = stopsOf(ev), i = list.findIndex(s => s.id === stopId);
    if (i < 0) return;
    stopVoice();
    cur = { kind: 'stop', ev, i };
    drawStop();
    show();
    history.replaceState(null, '', '?stop=' + encodeURIComponent(evId + '/' + stopId));
  }
  function stopName(s) { const l = lang(); return (s.names && s.names[l]) || s.name; }
  function drawStop() {
    const list = stopsOf(cur.ev), s = list[cur.i], l = lang(), info = s.info[l] || s.info.en;
    header(tx('🐪 Silk Road stop'), stopName(s), tx('Stop {n} of {total}', { n: cur.i + 1, total: list.length }));
    setTabs([], '', () => {});
    stopVoice();
    body.textContent = ''; body.scrollTop = 0;
    body.append(el('h3', null, tx('What happened here')), el('p', { class: 'para' }, info.happened));
    const ls = listen([info.happened, ...info.gave, ...info.cost].join(' ')); if (ls) body.append(el('div', { class: 'row', style: 'margin:0 0 10px' }, ls));
    body.append(el('div', { class: 'pgive' }, el('h3', null, tx('🎁 What the Silk Road brought')), el('ul', null, info.gave.map(g => el('li', null, g)))));
    body.append(el('div', { class: 'pcost' }, el('h3', null, tx('⚠️ What it cost')), el('ul', null, info.cost.map(g => el('li', null, g)))));
    if (info.goods) body.append(el('p', { class: 'pgoods' }, el('b', null, tx('🧺 Traded here:') + ' '), info.goods));
    const nav = el('div', { class: 'row pstopnav' });
    if (cur.i > 0) nav.append(el('button', { type: 'button', class: 'btn', onclick: () => { cur.i--; drawStop(); } }, tx('← Previous stop')));
    if (cur.i < list.length - 1) nav.append(el('button', { type: 'button', class: 'btn', onclick: () => { cur.i++; drawStop(); } }, tx('Next stop →')));
    nav.append(el('button', { type: 'button', class: 'btn primary', onclick: () => { const q = s.country; openCountry(q, countryNames(q)); } }, tx('🌍 Explore the country today')));
    body.append(nav);
    body.append(credit(tx('Sources:') + ' ' + s.sources.map(x => x.name).join(' · ') + '. ' + tx('Checked by hand.')));
    if (window.PAPT_GLOBE && PAPT_GLOBE.flyTo) PAPT_GLOBE.flyTo(s.lng, s.lat);
  }

  // Country names for a Wikidata id, from the country shapes (filled in by the globe or the flat map once loaded).
  let NAMES = null;
  function countryNames(q) { return NAMES && NAMES[q] || null; }
  window.PAPT_PLACES = {
    openCountry, openStop, close, isOpen: () => !panel.hidden,
    setNames: list => { NAMES = NAMES || {}; for (const c of list) NAMES[c.q] = { en: c.en, es: c.es, he: c.he }; },
  };
  // Phone/tablet Back button and Escape close this panel first.
  const prevBack = window.PAPT_onBack;
  window.PAPT_onBack = () => { if (!panel.hidden) { close(); return true; } return prevBack ? prevBack() : false; };
  // Re-draw in the new language if it changes while open.
  window.addEventListener('papt:langchange', () => { if (!cur) return; if (cur.kind === 'stop') drawStop(); else openCountry(cur.q, countryNames(cur.q)); });
  // Deep links: ?country=Q79 or ?stop=silk-road/merv
  const p = new URLSearchParams(location.search);
  const want = p.get('country'), stop = p.get('stop');
  const startLinks = () => { if (want) openCountry(want, countryNames(want)); else if (stop) { const [e, s] = stop.split('/'); openStop(e, s); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startLinks); else setTimeout(startLinks, 0);
})();
