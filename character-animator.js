// Tutr character animator: makes any single cut-out character picture move, with no sprite sheets and no libraries.
// One requestAnimationFrame loop drives every attached character. Each frame writes only `transform` (translate3d,
// rotate, scale) and three CSS variables (--tilt in deg, --vx and --vy from -1 to 1) that styles can react to.
//
//   const pilot = PAPT_ANIM.attach(element);   // element: the <img> or a wrapper around it
//   pilot.set('idle' | 'skydive' | 'still');   // looping states
//   pilot.play('boost' | 'peel' | 'land');      // one-shots, layered on top of the current state
//   pilot.steer(vx, vy);                        // -1..1, from arrow keys / WASD / a finger drag (skydive)
//   pilot.destroy();
//
// prefers-reduced-motion: no bobbing or flutter, and the one-shots become a short, small pulse.
(function () {
  'use strict';
  const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const live = new Set();
  let raf = 0, last = 0;

  // One-shot curves: given p (0..1), return { x, y, r, sx, sy } offsets. Durations in seconds.
  const SHOTS = {
    // Anticipation squash, then a stretch upward with a slight nose-up tilt, then settle.
    boost: { secs: 0.9, f: p => p < 0.16 ? lerpShot(p / 0.16, Z, { y: 6, sx: 1.07, sy: 0.9 })
      : p < 0.45 ? lerpShot((p - 0.16) / 0.29, { y: 6, sx: 1.07, sy: 0.9 }, { y: -22, r: -4, sx: 0.93, sy: 1.12 })
      : lerpShot((p - 0.45) / 0.55, { y: -22, r: -4, sx: 0.93, sy: 1.12 }, Z) },
    // A crisp pop when an altitude layer changes or orbit is reached.
    peel: { secs: 0.45, f: p => { const k = Math.sin(Math.PI * p); return { x: 0, y: -6 * k, r: 0, sx: 1 + 0.12 * k, sy: 1 + 0.12 * k }; } },
    // Touchdown: squash down, one small bounce, then a sway that dies away (as if hanging under the canopy).
    land: { secs: 1.6, f: p => {
      if (p < 0.12) return lerpShot(p / 0.12, Z, { y: 10, sx: 1.12, sy: 0.84 });
      if (p < 0.3) return lerpShot((p - 0.12) / 0.18, { y: 10, sx: 1.12, sy: 0.84 }, { y: -8, sx: 0.97, sy: 1.04 });
      const q = (p - 0.3) / 0.7, d = 1 - q;
      return { x: 0, y: -8 * d * d, r: 7 * Math.sin(q * Math.PI * 3) * d, sx: 1, sy: 1 };
    } },
  };
  const Z = { x: 0, y: 0, r: 0, sx: 1, sy: 1 };
  function lerpShot(t, a, b) {
    t = t * t * (3 - 2 * t);
    const o = {};
    for (const k of ['x', 'y', 'r', 'sx', 'sy']) { const d = k[0] === 's' ? 1 : 0, va = a[k] ?? d, vb = b[k] ?? d; o[k] = va + (vb - va) * t; }
    return o;
  }

  function attach(el, opts) {
    opts = opts || {};
    const c = { el, state: opts.state || 'idle', shots: [], vx: 0, vy: 0, tvx: 0, tvy: 0, tilt: 0, t0: performance.now() / 1000, phase: Math.random() * 6 };
    el.style.willChange = 'transform';
    if (!el.style.transformOrigin) el.style.transformOrigin = opts.origin || '50% 60%';
    c.set = s => { c.state = s; if (s !== 'skydive') { c.tvx = c.tvy = 0; } return c; };
    c.play = name => { if (SHOTS[name]) c.shots.push({ name, t0: performance.now() / 1000 }); wake(); return c; };
    c.steer = (vx, vy) => { c.tvx = clamp(vx); c.tvy = clamp(vy); return c; };
    c.destroy = () => { live.delete(c); el.style.transform = ''; el.style.willChange = ''; };
    live.add(c); wake();
    return c;
  }
  const clamp = v => Math.max(-1, Math.min(1, Number(v) || 0));

  function frame(now) {
    raf = 0;
    const t = now / 1000, dt = Math.min(0.05, last ? t - last : 0.016);
    last = t;
    const rm = reduce();
    for (const c of live) {
      if (!c.el.isConnected) { live.delete(c); continue; }
      // Smooth the steering so a key tap or a jerky finger still banks smoothly.
      const k = Math.min(1, dt * 7);
      c.vx += (c.tvx - c.vx) * k; c.vy += (c.tvy - c.vy) * k;
      let x = 0, y = 0, r = 0, sx = 1, sy = 1;
      const tt = t + c.phase;
      if (c.state === 'idle' && !rm) {
        y = Math.sin(tt * 2.2) * 6; sy = 1 + Math.sin(tt * 2.2 + 1.1) * 0.015; sx = 2 - sy;
      } else if (c.state === 'skydive') {
        c.tilt += (c.vx * 24 - c.tilt) * k;
        r = c.tilt; x = c.vx * 14; y = c.vy * 9;
        if (!rm) { sx = 1 + Math.sin(tt * 19) * 0.014; sy = 1 + Math.sin(tt * 17 + 1.3) * 0.014; y += Math.sin(tt * 3.1) * 3; }
      }
      c.shots = c.shots.filter(s => {
        const shot = SHOTS[s.name], secs = rm ? Math.min(0.3, shot.secs) : shot.secs, p = (t - s.t0) / secs;
        if (p >= 1) return false;
        const o = rm ? SHOTS.peel.f(p) : shot.f(p), m = rm ? 0.3 : 1;
        x += o.x * m; y += o.y * m; r += o.r * m; sx *= 1 + (o.sx - 1) * m; sy *= 1 + (o.sy - 1) * m;
        return true;
      });
      c.el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) rotate(' + r.toFixed(2) + 'deg) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
      c.el.style.setProperty('--tilt', c.tilt.toFixed(2) + 'deg');
      c.el.style.setProperty('--vx', c.vx.toFixed(3));
      c.el.style.setProperty('--vy', c.vy.toFixed(3));
    }
    // Keep looping while anything moves; a still character with no one-shots lets the loop sleep.
    for (const c of live) if (c.shots.length || c.state === 'skydive' || (c.state === 'idle' && !rm)) { wake(); break; }
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) wake(); });

  window.PAPT_ANIM = { attach, SHOTS: Object.keys(SHOTS) };
})();
