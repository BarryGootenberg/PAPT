/* fight.js: the fighters really fight. Mixed martial arts moves built from the 8 turnaround views.
 *
 *   PAPT_FIGHT.stance(img, 'L' | 'R')          // face the other fighter (3/4 view), breathing idle
 *   PAPT_FIGHT.exchange({ atk, def, atkId, side, down, secs, stage })
 *        atk/def: the <figure> of the attacker and the defender, side: 'L' when the left fighter attacks
 *   PAPT_FIGHT.reset(fig)                      // clear a finished move (and a knockout)
 *   PAPT_FIGHT.moves(id)                       // that fighter's moves, for the picker
 *
 * Every fighter has a fighting family (from their style) and their own pick of moves from it, plus a finisher
 * used for the knockout. Views: 0 front, 1 three-quarter toward screen right, 2 profile right, 4 back, 6 profile
 * left, 7 three-quarter left. The left fighter faces right (1, strikes in 2); the right one mirrors (7, 6).
 * Timing matches the 3-second flip-book in bossfight.html: the blow lands at 32%, when POW! and the flash show.
 * prefers-reduced-motion: no jumps or spins, a short step and a flash.
 */
(function () {
  'use strict';
  const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const HIT = 0.32;

  // ---- who fights how
  const FAMILY = {
    counter: { pool: ['jabCross', 'hook', 'elbow', 'teep'], fin: 'hook', name: 'Counter-striker' },
    sweep:   { pool: ['sweep', 'roundhouse', 'jabCross', 'headKick'], fin: 'headKick', name: 'Feint and kick' },
    burst:   { pool: ['superman', 'jabCross', 'flyingKnee', 'hook'], fin: 'superman', name: 'Blitzer' },
    redirect:{ pool: ['throw', 'elbow', 'clinch', 'teep'], fin: 'throw', name: 'Judo and clinch' },
    spring:  { pool: ['uppercut', 'flyingKnee', 'takedown', 'hook'], fin: 'flyingKnee', name: 'Explosive brawler' },
    circle:  { pool: ['roundhouse', 'teep', 'jabCross', 'elbow'], fin: 'roundhouse', name: 'Muay Thai' },
    spin:    { pool: ['spinBack', 'roundhouse', 'elbow', 'sweep'], fin: 'spinBack', name: 'Spinning kicks' },
  };
  // The first 31 fighters by their fighting style; the Tutr-100 fighters by the style in their roster row.
  const BY_ID = {
    volt: 'spring', kai: 'counter', rio: 'circle', shade: 'spring', blaze: 'redirect', vesper: 'sweep', pip: 'burst', ace: 'counter',
    rook: 'burst', sylas: 'circle', theo: 'counter', valen: 'sweep', dash: 'burst', seraph: 'circle', jasper: 'sweep', scarlet: 'spring',
    nix: 'redirect', amethyst: 'circle', rena: 'spring', sunny: 'spin', noctis: 'counter', rivet: 'spring', zahra: 'sweep', juniper: 'burst',
    kiko: 'spin', crimson: 'counter', nova: 'spin', ivy: 'redirect', celestine: 'counter', aria: 'circle', sable: 'counter',
    lumi: 'sweep', nadia: 'burst', ember: 'redirect', tala: 'spring', mira: 'circle', anya: 'spin', zuri: 'counter', mei: 'sweep',
    petra: 'burst', yara: 'redirect', odette: 'spring', indra: 'circle', freya: 'spin', leila: 'counter', cleo: 'sweep', sora: 'burst',
    vera: 'redirect', ines: 'spring', nia: 'circle', asha: 'spin', opal: 'counter', kira: 'sweep', esme: 'burst', hana: 'redirect',
    gaia: 'spring', tess: 'circle', alma: 'spin', dara: 'counter', ayla: 'sweep', rhea: 'burst', uma: 'redirect', selene: 'spring',
    imani: 'circle', maeve: 'spin', loa: 'counter', orion: 'sweep', bram: 'burst', malik: 'redirect', kenji: 'spring', enzo: 'circle',
    cyrus: 'spin', otis: 'counter', atlas: 'sweep', ezra: 'burst', tariq: 'redirect', jules: 'spring', hugo: 'circle', ravi: 'spin',
    omar: 'counter', arlo: 'sweep', felix: 'burst', levi: 'redirect', dante: 'spring', cato: 'circle', samir: 'spin', tobin: 'counter',
    remy: 'sweep', idris: 'burst', elio: 'redirect', nico: 'spring', bo: 'circle', luca: 'spin', oak: 'counter', andre: 'sweep',
    axel: 'burst', diego: 'redirect', finn: 'spring', jin: 'circle', koa: 'spin',
  };
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  // Three moves of the family, a different three (and order) for each fighter, and the family finisher.
  function moves(id) {
    const fam = FAMILY[BY_ID[id]] || FAMILY.counter, h = hash(id);
    const p = fam.pool.slice(), drop = h % p.length; p.splice(drop, 1);
    const k = (h >> 3) % p.length, set = p.slice(k).concat(p.slice(0, k));
    return { family: BY_ID[id] || 'counter', style: fam.name, set, fin: fam.fin };
  }
  const BOSS = { family: 'boss', style: 'Boss', set: ['uppercut', 'superman', 'teep', 'hook'], fin: 'superman' };

  // ---- the moves. Keys: [t, pose]. x: 1 = contact distance toward the other fighter; y in % of own height (− = up);
  // r in degrees (+ = lean toward the other fighter); s scale; f view relative to facing the other fighter
  // (0 front, 1 three-quarter, 2 profile, 3 rear three-quarter, 4 back, 5–7 on round). react: what the blow does.
  const M = {
    jabCross: { react: 'struck', keys: [[0, { f: 1 }], [.1, { x: -.05, f: 1 }], [.2, { x: .7, f: 2 }], [.24, { x: .9, r: 4, f: 2 }], [.27, { x: .75, f: 2 }], [HIT, { x: 1, r: 6, f: 2 }], [.42, { x: .9, f: 2 }], [.72, { x: 0, f: 1 }], [1, { f: 1 }]] },
    hook:     { react: 'spun', keys: [[0, { f: 1 }], [.12, { x: -.08, r: -6, f: 0 }], [.26, { x: .85, r: -4, f: 1 }], [HIT, { x: 1, r: 12, f: 3 }], [.44, { x: .95, r: 6, f: 2 }], [.75, { x: 0, f: 1 }], [1, { f: 1 }]] },
    uppercut: { react: 'launched', keys: [[0, { f: 1 }], [.14, { x: .3, y: 7, s: .96, f: 2 }], [.26, { x: .9, y: 6, f: 2 }], [HIT, { x: 1, y: -10, r: -8, s: 1.04, f: 2 }], [.44, { x: .95, y: -14, r: -10, f: 2 }], [.6, { x: .6, y: 0, f: 1 }], [.85, { x: 0, f: 1 }], [1, { f: 1 }]] },
    superman: { react: 'struck', blur: 1, keys: [[0, { f: 1 }], [.1, { x: -.1, y: 4, s: .97, f: 1 }], [.2, { x: .4, y: -16, r: 10, f: 2 }], [HIT, { x: 1.05, y: -6, r: 18, s: 1.05, f: 2 }], [.42, { x: .95, y: 0, r: 4, f: 2 }], [.75, { x: 0, f: 1 }], [1, { f: 1 }]] },
    roundhouse:{ react: 'struck', keys: [[0, { f: 1 }], [.12, { x: .2, f: 1 }], [.24, { x: .75, r: -14, y: -2, f: 2 }], [HIT, { x: .95, r: -22, y: -4, f: 3 }], [.44, { x: .9, r: -12, f: 3 }], [.6, { x: .5, f: 2 }], [.85, { x: 0, f: 1 }], [1, { f: 1 }]] },
    headKick: { react: 'spun', keys: [[0, { f: 1 }], [.1, { x: -.06, f: 1 }], [.24, { x: .8, r: -20, y: -6, f: 2 }], [HIT, { x: .95, r: -30, y: -9, s: 1.03, f: 3 }], [.46, { x: .9, r: -16, y: -3, f: 3 }], [.7, { x: .3, f: 2 }], [1, { f: 1 }]] },
    spinBack: { react: 'launched', blur: 1, spin: 1, keys: [[0, { f: 1 }], [.1, { x: .2, f: 2 }], [.17, { x: .45, f: 3 }], [.24, { x: .7, f: 4 }], [HIT, { x: 1, r: -16, y: -4, f: 4 }], [.42, { x: .9, r: -8, f: 5 }], [.5, { x: .7, f: 6 }], [.57, { x: .5, f: 7 }], [.64, { x: .35, f: 0 }], [.8, { x: 0, f: 1 }], [1, { f: 1 }]] },
    flyingKnee:{ react: 'launched', blur: 1, keys: [[0, { f: 1 }], [.12, { x: .1, y: 6, s: .95, f: 1 }], [.22, { x: .6, y: -22, r: 6, f: 2 }], [HIT, { x: 1, y: -18, r: 12, s: 1.06, f: 2 }], [.42, { x: .9, y: -6, f: 2 }], [.5, { x: .8, y: 2, s: .97, f: 2 }], [.8, { x: 0, f: 1 }], [1, { f: 1 }]] },
    teep:     { react: 'pushed', keys: [[0, { f: 1 }], [.14, { x: .1, r: -6, f: 2 }], [.26, { x: .8, r: -14, f: 2 }], [HIT, { x: 1, r: -18, f: 2 }], [.42, { x: .85, r: -6, f: 2 }], [.75, { x: 0, f: 1 }], [1, { f: 1 }]] },
    elbow:    { react: 'struck', keys: [[0, { f: 1 }], [.16, { x: .5, f: 1 }], [.27, { x: .95, r: -6, f: 1 }], [HIT, { x: 1.05, r: 10, f: 3 }], [.42, { x: 1, r: 4, f: 2 }], [.75, { x: 0, f: 1 }], [1, { f: 1 }]] },
    clinch:   { react: 'shaken', keys: [[0, { f: 1 }], [.18, { x: 1.05, f: 2 }], [.24, { x: 1.1, y: -3, r: 6, f: 2 }], [.28, { x: 1.05, y: 0, f: 2 }], [HIT, { x: 1.12, y: -4, r: 8, f: 2 }], [.38, { x: 1.05, y: 0, f: 2 }], [.44, { x: 1.12, y: -4, r: 8, f: 2 }], [.5, { x: 1.05, f: 2 }], [.8, { x: 0, f: 1 }], [1, { f: 1 }]] },
    takedown: { react: 'floored', keys: [[0, { f: 1 }], [.14, { x: .2, y: 8, r: 10, s: .95, f: 2 }], [.26, { x: .85, y: 14, r: 28, f: 2 }], [HIT, { x: 1.1, y: 14, r: 34, f: 2 }], [.48, { x: 1.2, y: 16, r: 30, f: 2 }], [.62, { x: 1, y: 6, r: 10, f: 2 }], [.85, { x: 0, f: 1 }], [1, { f: 1 }]] },
    throw:    { react: 'thrown', keys: [[0, { f: 1 }], [.16, { x: .9, f: 2 }], [.24, { x: 1.05, f: 3 }], [HIT, { x: 1.05, y: 4, r: -10, s: .98, f: 4 }], [.46, { x: 1, y: 2, r: -6, f: 3 }], [.6, { x: .8, f: 2 }], [.85, { x: 0, f: 1 }], [1, { f: 1 }]] },
    sweep:    { react: 'floored', spin: 1, keys: [[0, { f: 1 }], [.12, { x: .4, y: 12, s: .94, f: 2 }], [.2, { x: .7, y: 16, f: 3 }], [.26, { x: .85, y: 17, f: 4 }], [HIT, { x: .95, y: 17, f: 5 }], [.4, { x: .9, y: 16, f: 6 }], [.48, { x: .8, y: 12, f: 7 }], [.56, { x: .7, y: 6, f: 0 }], [.8, { x: .1, f: 1 }], [1, { f: 1 }]] },
  };
  // Defender reactions, starting when the blow lands. x is in % of own width; − = away from the attacker (a throw
  // goes the other way, over the attacker). r: + = toward the attacker. Falls go forward, into the middle of the
  // ring, so nobody drops off the edge of the stage.
  const R = {
    struck:   [[0, {}], [HIT - .01, {}], [HIT + .02, { x: -14, r: -9, b: 2.4 }], [.44, { x: -10, r: -6, b: 1.2 }], [.75, { x: -2 }], [1, {}]],
    spun:     [[0, {}], [HIT - .01, {}], [HIT + .02, { x: -12, r: -14, b: 2.6 }], [.4, { x: -16, r: -20, b: 1.2 }], [.55, { x: -10, r: 6 }], [.8, { x: -2 }], [1, {}]],
    launched: [[0, {}], [HIT - .01, {}], [HIT + .03, { x: -10, y: -16, r: -16, b: 2.6 }], [.46, { x: -20, y: -8, r: -12, b: 1.2 }], [.56, { x: -22, y: 2, s: .97 }], [.8, { x: -4 }], [1, {}]],
    pushed:   [[0, {}], [HIT - .01, {}], [HIT + .03, { x: -26, r: -6, b: 2.2 }], [.5, { x: -34, r: -2 }], [.85, { x: -6 }], [1, {}]],
    shaken:   [[0, {}], [.22, {}], [.25, { x: -4, y: 2, b: 1.8 }], [.29, { x: -2 }], [HIT + .01, { x: -6, y: 3, r: -5, b: 2.4 }], [.39, { x: -3 }], [.45, { x: -8, y: 3, b: 2 }], [.55, { x: -12, r: -6 }], [.85, { x: -2 }], [1, {}]],
    floored:  [[0, {}], [HIT - .01, {}], [HIT + .04, { x: -6, y: 4, r: -12, b: 2.2 }], [.42, { x: 4, y: 10, r: 50, b: 1 }], [.5, { x: 6, y: 14, r: 80 }], [.66, { x: 6, y: 14, r: 80 }], [.82, { x: 2, y: 4, r: 20 }], [1, {}]],
    thrown:   [[0, {}], [HIT - .01, {}], [HIT + .04, { x: 20, y: -30, r: 120, b: 2.2 }], [.46, { x: 40, y: 8, r: 200, b: 1.2 }], [.62, { x: 40, y: 10, r: 200 }], [.82, { x: 10, y: 2, r: 340 }], [1, { r: 360 }]],
  };
  const KO = { // the defender stays down
    struck: [[0, {}], [HIT - .01, {}], [HIT + .03, { x: -16, r: -14, b: 2.6 }], [.44, { x: -10, y: 2, r: -6, b: 1.2 }], [.56, { x: -2, y: 8, r: 40, b: 1 }], [.68, { x: 2, y: 15, r: 84, b: .6, g: 1 }], [.74, { x: 2, y: 13, r: 80, g: 1 }], [.8, { x: 2, y: 15, r: 84, b: .55, g: 1 }], [1, { x: 2, y: 15, r: 84, b: .55, g: 1 }]],
    thrown: [[0, {}], [HIT - .01, {}], [HIT + .04, { x: 20, y: -30, r: 120, b: 2.2 }], [.5, { x: 40, y: 12, r: 264, b: 1 }], [.7, { x: 40, y: 15, r: 274, b: .6, g: 1 }], [1, { x: 40, y: 15, r: 274, b: .55, g: 1 }]],
  };

  const viewFor = (rel, side) => side === 'L' ? ((rel % 8) + 8) % 8 : ((8 - rel) % 8 + 8) % 8;
  const imgOf = fig => fig && fig.querySelector('img');

  function stance(img, side, tries = 0) {
    if (!img || !window.PAPT_TURN) return;
    if (!PAPT_TURN.go(img, viewFor(1, side))) { if (tries < 40) setTimeout(() => stance(img, side, tries + 1), 100); return; }
    img.parentElement.classList.add('stance', side === 'L' ? 'st-l' : 'st-r');
  }

  function ease(t) { return t * t * (3 - 2 * t); }
  function at(keys, t, field, d) {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    const k = t1 === t0 ? 1 : ease(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
    const va = a[field] ?? d, vb = b[field] ?? d;
    return va + (vb - va) * k;
  }
  // Turn key poses into Web Animations keyframes (24 a second, held: crisp like the rest of the fight).
  function frames(keys, dir, reach) {
    const out = [], n = 72;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = at(keys, t, 'x', 0) * (reach == null ? 1 : reach), y = at(keys, t, 'y', 0), r = at(keys, t, 'r', 0), s = at(keys, t, 's', 1);
      const b = at(keys, t, 'b', 1), g = at(keys, t, 'g', 0);
      out.push({ offset: t, transform: `translate(${(x * dir).toFixed(2)}%, ${y.toFixed(2)}%) rotate(${(r * dir).toFixed(2)}deg) scale(${s.toFixed(3)})`, filter: `brightness(${b.toFixed(2)}) grayscale(${g.toFixed(2)})` });
    }
    return out;
  }

  function spark(stage, def, side, big, low) {
    if (!stage || !def) return;
    const sr = stage.getBoundingClientRect(), dr = def.getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'impact' + (big ? ' big' : '');
    el.style.left = ((side === 'L' ? dr.left + dr.width * .3 : dr.right - dr.width * .3) - sr.left) + 'px';
    el.style.top = (dr.top + dr.height * (low || .35) - sr.top) + 'px';
    stage.appendChild(el);
    setTimeout(() => el.remove(), 700);
    stage.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' }], { duration: big ? 380 : 240 });
  }

  const timers = new WeakMap();
  function reset(fig) {
    if (!fig) return;
    (fig.getAnimations ? fig.getAnimations() : []).forEach(a => a.cancel());
    (timers.get(fig) || []).forEach(clearTimeout); timers.delete(fig);
    fig.classList.remove('fighting', 'blur');
  }

  // One exchange: the attacker throws a move, the defender takes it.
  function exchange(o) {
    const { atk, def, side, down } = o, secs = o.secs || 3, ms = secs * 1000;
    if (!atk || !def || !atk.animate) return false;
    reset(atk); reset(def);
    const set = o.atkId && BY_ID[o.atkId] ? moves(o.atkId) : BOSS;
    const name = down ? set.fin : set.set[(o.n || 0) % set.set.length];
    const mv = M[name] || M.jabCross, dir = side === 'L' ? 1 : -1;
    const ai = imgOf(atk), di = imgOf(def);
    // contact distance, as a share of the attacker's width: centers apart minus about a third of each body
    const ar = atk.getBoundingClientRect(), dr = def.getBoundingClientRect();
    const gap = Math.abs((dr.left + dr.width / 2) - (ar.left + ar.width / 2)) - .3 * (ar.width + dr.width);
    let reach = Math.max(0, gap) / ar.width * 100;
    if (reduce()) {
      atk.animate([{ transform: 'none' }, { transform: `translateX(${(dir * Math.min(reach, 20)).toFixed(1)}%)`, offset: HIT }, { transform: 'none' }], { duration: ms * .6 });
      def.animate([{ filter: 'none' }, { filter: 'brightness(2)', offset: HIT }, { filter: 'none' }], { duration: ms * .6 });
      if (down) def.animate([{ filter: 'grayscale(1) brightness(.6)' }], { duration: ms, fill: 'forwards' });
      return name;
    }
    atk.classList.add('fighting'); def.classList.add('fighting');
    atk.style.zIndex = 3; def.style.zIndex = 2;
    atk.animate(frames(mv.keys, dir, reach), { duration: ms, easing: 'linear' });
    const react = down ? (mv.react === 'thrown' ? KO.thrown : KO.struck) : R[mv.react] || R.struck;
    // the defender reels away from the attacker (mirror of the attacker's direction); a throw carries them over
    // the attacker's shoulder, so its 40 % is stretched to land just behind the attacker
    const centers = Math.abs((dr.left + dr.width / 2) - (ar.left + ar.width / 2)) / dr.width * 100;
    const over = mv.react === 'thrown' ? (centers + 30) / 40 : null;
    def.animate(frames(react, -dir, over), { duration: ms, easing: 'linear', fill: down ? 'forwards' : 'none' });
    // swap the attacker's view as the move turns the body
    const tl = [];
    let last = -1;
    for (const [t, p] of mv.keys) {
      if (p.f == null || p.f === last) continue; last = p.f;
      tl.push(setTimeout(() => window.PAPT_TURN && PAPT_TURN.go(ai, viewFor(p.f, side)), t * ms));
    }
    if (mv.blur) { tl.push(setTimeout(() => atk.classList.add('blur'), .14 * ms)); tl.push(setTimeout(() => atk.classList.remove('blur'), (HIT + .02) * ms)); }
    tl.push(setTimeout(() => spark(o.stage, def, side, down || mv.react === 'launched' || mv.react === 'thrown', { sweep: .88, takedown: .6, clinch: .55, teep: .5 }[name]), HIT * ms));
    tl.push(setTimeout(() => { atk.classList.remove('fighting'); def.classList.remove('fighting'); atk.style.zIndex = ''; def.style.zIndex = ''; stance(ai, side); if (!down) stance(di, side === 'L' ? 'R' : 'L'); }, ms));
    timers.set(atk, tl);
    return name;
  }

  window.PAPT_FIGHT = { stance, exchange, reset, moves, MOVE_NAMES: Object.keys(M), FAMILY };
})();
