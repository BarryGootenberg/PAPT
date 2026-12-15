// PAPT home motion: a ring of light from every press, the sky taking the color of the mode he picks,
// the sliding tab highlight and a soft spotlight that follows the pointer over cards.
// Only adds looks. All the real button behavior stays in index.html.
(function () {
  'use strict';
  const home = document.getElementById('s-home');
  if (!home) return;
  const body = document.body;
  const still = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // Two layers: the glow sits behind the glass panels (so it shines through them), the ring sits on top.
  const back = document.createElement('div'), front = document.createElement('div');
  back.className = 'fx-layer fx-back'; front.className = 'fx-layer fx-front';
  back.setAttribute('aria-hidden', 'true'); front.setAttribute('aria-hidden', 'true');
  body.prepend(back); body.append(front);

  function colorOf(el) {
    const own = el && getComputedStyle(el).getPropertyValue('--mc').trim();
    return own || getComputedStyle(body).getPropertyValue('--mode').trim() || '';
  }
  function burst(x, y, color) {
    if (still.matches) return;
    [['fx-glow', back], ['fx-ring', front]].forEach(([cls, layer]) => {
      const el = document.createElement('i');
      el.className = cls;
      el.style.left = x + 'px'; el.style.top = y + 'px';
      if (color) el.style.setProperty('--fx', color);
      layer.append(el);
      el.addEventListener('animationend', () => el.remove(), { once: true });
      setTimeout(() => el.remove(), 2000);   // in case the animation never runs
    });
  }

  const PRESSABLE = 'button, a, summary, [role="tab"]';
  home.addEventListener('click', e => {
    const el = e.target.closest(PRESSABLE);
    if (!el || !home.contains(el)) return;
    let x = e.clientX, y = e.clientY;
    if (!x && !y) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }   // keyboard press
    const start = el.closest('.start[data-start]');
    if (start) setMode(start);
    burst(x, y, colorOf(el.closest('.start, .tool, .boss') || el));
  });

  // ---- the three modes: the picked one glows and the sky turns its color while that chat goes on
  const MODES = { 'm-check': 'check', 'm-stuck': 'stuck', 'm-learn': 'learn' };
  function setMode(btn) {
    const id = Object.keys(MODES).find(c => btn.classList.contains(c));
    if (!id) return;
    body.dataset.mode = MODES[id];
    home.querySelectorAll('.start.on').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
  }
  function clearMode() {
    delete body.dataset.mode;
    home.querySelectorAll('.start.on').forEach(b => b.classList.remove('on'));
  }
  // The chat ended (Done for today) or never started: no message from him in the log, so no mode.
  const log = document.getElementById('log');
  if (log && window.MutationObserver) new MutationObserver(() => {
    if (!log.querySelector('.msg.kid') && body.dataset.mode && log.children.length) clearMode();
  }).observe(log, { childList: true });
  const done = document.getElementById('doneBtn');
  if (done) done.addEventListener('click', () => setTimeout(() => { if (!log || !log.querySelector('.msg.kid')) clearMode(); }, 0));

  // ---- the right panel's tabs: the highlight slides to the picked one
  const seg = document.getElementById('arenaTabs');
  if (seg) {
    const tabs = [...seg.querySelectorAll('[role="tab"]')];
    const paint = () => { const i = Math.max(0, tabs.findIndex(t => t.getAttribute('aria-selected') === 'true')); seg.style.setProperty('--i', i); };
    tabs.forEach(t => t.addEventListener('click', () => setTimeout(paint, 0)));
    paint();
  }

  // ---- a soft light that follows the pointer over cards
  home.addEventListener('pointermove', e => {
    const card = e.target.closest('.spot');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    card.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });
  home.querySelectorAll('.start, .tool, .boss, .raid-card').forEach(c => c.classList.add('spot'));
  // Quest buttons are made later by the page: give them the light too.
  if (window.MutationObserver) ['questList', 'questMirror'].forEach(id => {
    const box = document.getElementById(id);
    if (box) new MutationObserver(() => box.querySelectorAll('.start:not(.spot)').forEach(c => c.classList.add('spot'))).observe(box, { childList: true });
  });

  window.PAPT_FX = { burst, clearMode };
})();
