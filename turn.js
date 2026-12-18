/* turn.js: characters with no background that turn when you drag them.
 *
 *   PAPT_TURN.show(img, 'art/c-ace.webp')     // or an id: 'c-ace', 'b-math'
 *
 * Uses assets/characters/manifest.json. Each row has the transparent cut-out (src).
 * A row with "turn": N also has N turnaround drawings, going clockwise from the front:
 *   assets/characters/turn/<id>/0.webp … (N-1).webp   (0 = front, N/2 = back)
 * With those, dragging steps all the way round (360°). Without them, dragging tilts the
 * front picture a little and it springs back, until the turnaround art arrives.
 * If a character has no cut-out yet, the old picture stays and nothing turns.
 */
(function () {
  'use strict';
  let man = null;
  const load = () => man || (man = fetch('assets/characters/manifest.json').then(r => r.json())
    .then(j => Object.fromEntries((j.characters || []).map(c => [c.id, c]))).catch(() => ({})));
  const idOf = s => { const m = /(?:^|\/)([bc]-[\w-]+?)(?:\.webp)?$/.exec(s || ''); return m ? m[1] : ''; };
  const STEP = 34;      // px of drag per drawing
  const TILT = 28;      // degrees, front-only tilt

  function wire(img) {
    if (img._turn) return img._turn;
    const t = img._turn = { frames: null, i: 0, x0: 0, i0: 0, down: false };
    const box = img.parentElement;
    box.classList.add('turnable');
    const go = i => {
      if (!t.frames) return;
      const n = t.frames.length;
      t.i = ((i % n) + n) % n;
      img.src = t.frames[t.i];
      box.dataset.angle = Math.round(t.i * 360 / n);
    };
    box.addEventListener('pointerdown', e => {
      if (e.button > 0 || !box.classList.contains('cut')) return;
      t.down = true; t.x0 = e.clientX; t.i0 = t.i;
      try { box.setPointerCapture(e.pointerId); } catch (er) { /* synthetic pointer */ }
      img.style.transition = 'none';
    });
    box.addEventListener('pointermove', e => {
      if (!t.down) return;
      const dx = e.clientX - t.x0;
      if (t.frames) go(t.i0 + Math.round(dx / STEP));
      else img.style.transform = 'perspective(900px) rotateY(' + Math.max(-TILT, Math.min(TILT, dx / 4)) + 'deg)';
    });
    const up = () => {
      if (!t.down) return;
      t.down = false;
      img.style.transition = 'transform .45s cubic-bezier(.3,1.6,.5,1)';
      if (!t.frames) img.style.transform = '';
    };
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    box.addEventListener('lostpointercapture', up);
    box.addEventListener('dblclick', () => go(0));
    // arrow keys for people who can't drag
    box.tabIndex = 0;
    box.addEventListener('keydown', e => {
      if (!box.classList.contains('cut')) return;
      const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (!d) return;
      e.preventDefault();
      if (t.frames) go(t.i + d);
      else { img.style.transform = 'perspective(900px) rotateY(' + d * TILT + 'deg)'; setTimeout(() => { img.style.transform = ''; }, 380); }
    });
    return t;
  }

  async function show(img, srcOrId) {
    if (!img) return;
    const id = idOf(srcOrId) || srcOrId;
    const want = img._want = id;
    const rows = await load();
    if (img._want !== want) return;              // a newer show() won
    const row = rows[id], box = img.parentElement, t = wire(img);
    t.frames = null; t.i = 0; img.style.transform = '';
    if (!row || !row.src) { box.classList.remove('cut', 'turns'); delete box.dataset.angle; return; }
    box.classList.add('cut');
    box.classList.toggle('turns', !!row.turn);
    box.classList.toggle('full-body', !!row.fullBody);
    if (row.turn > 1) {
      t.frames = Array.from({ length: row.turn }, (_, k) => 'assets/characters/turn/' + id + '/' + k + '.webp');
      t.frames.forEach(f => { new Image().src = f; });   // preload so the turn is smooth
      img.src = t.frames[0]; box.dataset.angle = 0;
    } else {
      img.src = row.src; delete box.dataset.angle;
    }
    box.setAttribute('aria-label', (img.alt || '') + (row.turn ? ' – drag to turn all the way round' : ' – drag to tilt'));
  }

  window.PAPT_TURN = { show, idOf };
})();
