// Tutr picture hints: [viz type key=value ...] tags in tutor messages become small drawings made by the app from fixed
// templates (Mistake-to-Mastery spec section 6). The model never writes SVG: it only names a template and a few values.
// Every value is checked against an allowlist and clamped; text goes in with textContent only, never as HTML markup.
// An unknown type or a bad value draws nothing (the tutor's text steps still explain it).
//
//   [viz fraction_bar parts=8 shaded=3,2 label="3/8 + 2/8"]
//   [viz numberline from=-5 to=5 step=1 start=-3 hops=4,2]
//   [viz area_grid rows=3 cols=4 shade=5 outline=true]
//   [viz balance_scale left="2x + 3" right="11" op="="]
//   [viz sentence_diagram subject="My brother and I" verb="went" object="the store" extra="yesterday"]
//
// Colors come from CSS variables (--viz-primary, --viz-secondary, --viz-track, --viz-label, --viz-highlight,
// --viz-stroke), set per theme in theme.css. Color is never the only signal: shading is also hatched, hops are
// numbered, and sentence parts carry S / V / O letters with solid, double and dashed underlines.
(function (root) {
  'use strict';
  const TYPES = ['fraction_bar', 'numberline', 'area_grid', 'balance_scale', 'sentence_diagram'];
  const TAG = /\[viz\s+([a-z_]+)((?:\s+[a-z]+=(?:"[^"\]]{0,60}"|[^\s\]"]{1,40}))*)\s*\]/gi;
  const NUM = /^-?\d{1,4}(?:\.\d{1,3})?$/;

  const clampInt = (v, lo, hi) => { if (!NUM.test(String(v))) return null; const n = Math.round(Number(v)); return n < lo || n > hi ? null : n; };
  const clampNum = (v, lo, hi) => { if (!NUM.test(String(v))) return null; const n = Number(v); return n < lo || n > hi ? null : n; };
  const shortText = (v, n) => { const s = String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim(); return s.slice(0, n); };
  const list = (v, max) => String(v || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, max + 1);

  function parseAttrs(s) {
    const out = {}, re = /([a-z]+)=("([^"]*)"|[^\s"]+)/gi;
    let m;
    while ((m = re.exec(s || ''))) out[m[1].toLowerCase()] = m[3] !== undefined ? m[3] : m[2];
    return out;
  }

  // Checks and clamps one tag's values. Returns null when anything is off, so nothing half-right is drawn.
  function clean(type, a) {
    if (!TYPES.includes(type)) return null;
    if (type === 'fraction_bar') {
      const parts = clampInt(a.parts, 1, 12);
      const shaded = list(a.shaded, 3);
      if (parts === null || !shaded.length || shaded.length > 3) return null;
      const s = shaded.map(x => clampInt(x, 0, parts));
      if (s.some(x => x === null)) return null;
      return { type, parts, shaded: s, label: shortText(a.label, 30) };
    }
    if (type === 'numberline') {
      const from = clampNum(a.from, -1000, 1000), to = clampNum(a.to, -1000, 1000);
      let step = a.step === undefined ? 1 : clampNum(a.step, 0.001, 1000);
      if (from === null || to === null || step === null || to <= from) return null;
      if ((to - from) / step > 20) step = Math.ceil((to - from) / 20);     // at most 20 ticks
      const start = a.start === undefined ? from : clampNum(a.start, from, to);
      const hops = list(a.hops, 6).map(x => clampNum(x, -1000, 1000));
      if (start === null || hops.length > 6 || hops.some(x => x === null || x === 0)) return null;
      let at = start;
      for (const h of hops) { at += h; if (at < from - 1e-9 || at > to + 1e-9) return null; }   // hops stay on the line
      return { type, from, to, step, start, hops };
    }
    if (type === 'area_grid') {
      const rows = clampInt(a.rows, 1, 12), cols = clampInt(a.cols, 1, 12);
      if (rows === null || cols === null) return null;
      const shade = a.shade === undefined ? 0 : clampInt(a.shade, 0, rows * cols);
      if (shade === null) return null;
      return { type, rows, cols, shade, outline: String(a.outline) === 'true' };
    }
    if (type === 'balance_scale') {
      const left = shortText(a.left, 14), right = shortText(a.right, 14), op = ['=', '<', '>', '≠'].includes(a.op) ? a.op : '=';
      if (!left || !right) return null;
      return { type, left, right, op };
    }
    if (type === 'sentence_diagram') {
      const subject = shortText(a.subject, 30), verb = shortText(a.verb, 20);
      if (!subject || !verb) return null;
      return { type, subject, verb, object: shortText(a.object, 30), extra: shortText(a.extra, 30) };
    }
    return null;
  }

  // Splits tutor text into text pieces and picture specs: [{ text } | { viz }]. A bad tag is dropped from the text.
  function split(text) {
    const out = [];
    let at = 0, m;
    TAG.lastIndex = 0;
    while ((m = TAG.exec(text))) {
      if (m.index > at) out.push({ text: text.slice(at, m.index) });
      const spec = clean(m[1].toLowerCase(), parseAttrs(m[2]));
      if (spec) out.push({ viz: spec });
      at = TAG.lastIndex;
    }
    if (at < text.length) out.push({ text: text.slice(at) });
    return out;
  }

  // ---------------------------------------------------------------- layout: plain shapes, no DOM (tested in Node)
  const C = { primary: 'var(--viz-primary)', secondary: 'var(--viz-secondary)', track: 'var(--viz-track)', label: 'var(--viz-label)', hi: 'var(--viz-highlight)', stroke: 'var(--viz-stroke)' };
  const fmt = n => (Math.round(n * 1000) / 1000).toString().replace('-', '−');
  function layout(spec) {
    const s = [];
    const rect = (x, y, w, h, a) => s.push({ tag: 'rect', attrs: Object.assign({ x, y, width: w, height: h }, a) });
    const line = (x1, y1, x2, y2, a) => s.push({ tag: 'line', attrs: Object.assign({ x1, y1, x2, y2, stroke: C.stroke, 'stroke-width': 2 }, a) });
    const text = (x, y, t, a) => s.push({ tag: 'text', attrs: Object.assign({ x, y, fill: C.label, 'font-size': 14, 'text-anchor': 'middle' }, a), text: String(t) });
    let w = 320, h = 120, title = '';
    if (spec.type === 'fraction_bar') {
      const cw = 280 / spec.parts;
      h = spec.shaded.length * 46 + (spec.label ? 28 : 8);
      spec.shaded.forEach((k, b) => {
        const y = 8 + b * 46;
        for (let i = 0; i < spec.parts; i++) {
          rect(20 + i * cw, y, cw, 30, { fill: C.track, stroke: C.stroke, 'stroke-width': 1.5 });
          if (i < k) rect(20 + i * cw, y, cw, 30, { fill: 'url(#viz-hatch)', stroke: C.stroke, 'stroke-width': 1.5, 'data-shaded': 1 });
        }
        text(305, y + 20, k + '/' + spec.parts, { 'text-anchor': 'start', 'font-size': 13 });
      });
      w = 340;
      if (spec.label) text(170, h - 8, spec.label, { 'font-weight': 700 });
      title = spec.label || spec.shaded.map(k => k + '/' + spec.parts).join(', ');
    } else if (spec.type === 'numberline') {
      const n = Math.round((spec.to - spec.from) / spec.step), x0 = 24, x1 = 316, px = v => x0 + (v - spec.from) / (spec.to - spec.from) * (x1 - x0);
      h = 110; line(x0, 80, x1, 80);
      for (let i = 0; i <= n; i++) { const v = spec.from + i * spec.step; line(px(v), 74, px(v), 86, { 'stroke-width': 1.5 }); text(px(v), 102, fmt(v), { 'font-size': 11 }); }
      let at = spec.start;
      s.push({ tag: 'circle', attrs: { cx: px(at), cy: 80, r: 5, fill: C.hi, stroke: C.stroke, 'stroke-width': 1.5 } });
      spec.hops.forEach((hp, i) => {
        const a = px(at), b = px(at + hp), mid = (a + b) / 2, up = 80 - Math.min(48, 16 + Math.abs(b - a) / 3);
        s.push({ tag: 'path', attrs: { d: `M${a} 80 Q${mid} ${up} ${b} 80`, fill: 'none', stroke: i % 2 ? C.secondary : C.primary, 'stroke-width': 3, 'marker-end': 'url(#viz-arrow)' } });
        text(mid, up + 10, (i + 1) + ': ' + (hp > 0 ? '+' : '') + fmt(hp), { 'font-size': 12, 'font-weight': 700 });
        at += hp;
      });
      s.push({ tag: 'circle', attrs: { cx: px(at), cy: 80, r: 6, fill: C.primary, stroke: C.stroke, 'stroke-width': 2 } });
      w = 340; title = 'Number line from ' + fmt(spec.from) + ' to ' + fmt(spec.to) + ', start ' + fmt(spec.start) + (spec.hops.length ? ', hops ' + spec.hops.map(fmt).join(', ') + ', land on ' + fmt(at) : '');
    } else if (spec.type === 'area_grid') {
      const cell = Math.min(24, Math.floor(260 / Math.max(spec.rows, spec.cols)));
      w = spec.cols * cell + 40; h = spec.rows * cell + 36;
      let k = 0;
      for (let r = 0; r < spec.rows; r++) for (let c = 0; c < spec.cols; c++, k++) {
        rect(20 + c * cell, 8 + r * cell, cell, cell, { fill: k < spec.shade ? 'url(#viz-hatch)' : C.track, stroke: C.stroke, 'stroke-width': 1, 'data-shaded': k < spec.shade ? 1 : undefined });
      }
      if (spec.outline) rect(20, 8, spec.cols * cell, spec.rows * cell, { fill: 'none', stroke: C.hi, 'stroke-width': 4 });
      text(w / 2, h - 8, spec.rows + ' × ' + spec.cols + ' = ' + spec.rows * spec.cols + (spec.shade ? ' · ' + spec.shade + ' shaded' : ''), { 'font-size': 13 });
      title = spec.rows + ' by ' + spec.cols + ' grid' + (spec.shade ? ', ' + spec.shade + ' shaded' : '');
    } else if (spec.type === 'balance_scale') {
      w = 320; h = 130;
      const tilt = spec.op === '<' ? 10 : spec.op === '>' ? -10 : 0;
      line(160, 30, 160, 112, { 'stroke-width': 4 });
      s.push({ tag: 'path', attrs: { d: 'M130 118 L190 118 L160 104 Z', fill: C.stroke } });
      line(50, 38 - tilt, 270, 38 + tilt, { 'stroke-width': 4 });
      rect(18, 46 - tilt, 112, 34, { rx: 8, fill: C.track, stroke: C.primary, 'stroke-width': 3 });
      rect(190, 46 + tilt, 112, 34, { rx: 8, fill: C.track, stroke: C.secondary, 'stroke-width': 3 });
      text(74, 68 - tilt, spec.left, { 'font-weight': 700 });
      text(246, 68 + tilt, spec.right, { 'font-weight': 700 });
      text(160, 22, spec.op, { 'font-size': 18, 'font-weight': 800 });
      title = spec.left + ' ' + spec.op + ' ' + spec.right;
    } else if (spec.type === 'sentence_diagram') {
      const parts = [[spec.subject, 'S', 'solid'], [spec.verb, 'V', 'double'], spec.object ? [spec.object, 'O', 'dashed'] : null, spec.extra ? [spec.extra, '', 'none'] : null].filter(Boolean);
      let x = 12; h = 74;
      for (const [word, letter, style] of parts) {
        const ww = Math.max(36, word.length * 8.2 + 10);
        text(x + ww / 2, 28, word, { 'font-size': 15, 'font-weight': letter ? 700 : 400 });
        if (style === 'solid') line(x, 36, x + ww, 36, { stroke: C.primary, 'stroke-width': 3 });
        if (style === 'double') { line(x, 35, x + ww, 35, { stroke: C.secondary, 'stroke-width': 2 }); line(x, 40, x + ww, 40, { stroke: C.secondary, 'stroke-width': 2 }); }
        if (style === 'dashed') line(x, 36, x + ww, 36, { stroke: C.hi, 'stroke-width': 3, 'stroke-dasharray': '6 4' });
        if (letter) text(x + ww / 2, 60, letter, { 'font-size': 13, 'font-weight': 800 });
        x += ww + 14;
      }
      w = Math.max(200, x);
      title = parts.map(p => (p[1] ? p[1] + ': ' : '') + p[0]).join(', ');
    }
    return { w, h, shapes: s, title };
  }

  // ---------------------------------------------------------------- DOM
  const SVGNS = 'http://www.w3.org/2000/svg';
  let drawn = 0;
  function draw(spec, doc) {
    doc = doc || root.document;
    if (!spec || !doc) return null;
    const L = layout(spec), svg = doc.createElementNS(SVGNS, 'svg'), n = ++drawn;
    const ids = v => String(v).replace('url(#viz-hatch)', 'url(#viz-hatch-' + n + ')').replace('url(#viz-arrow)', 'url(#viz-arrow-' + n + ')');
    svg.setAttribute('viewBox', '0 0 ' + Math.round(L.w) + ' ' + Math.round(L.h));
    svg.setAttribute('class', 'viz viz-' + spec.type);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', L.title);
    svg.style.maxWidth = Math.round(L.w * 1.35) + 'px';   // small pictures stay small instead of filling the bubble
    const defs = doc.createElementNS(SVGNS, 'defs');
    const pat = doc.createElementNS(SVGNS, 'pattern');
    for (const [k, v] of [['id', 'viz-hatch-' + n], ['patternUnits', 'userSpaceOnUse'], ['width', 8], ['height', 8], ['patternTransform', 'rotate(45)']]) pat.setAttribute(k, v);
    const bg = doc.createElementNS(SVGNS, 'rect'); for (const [k, v] of [['width', 8], ['height', 8], ['fill', C.primary]]) bg.setAttribute(k, v);
    const hl = doc.createElementNS(SVGNS, 'line'); for (const [k, v] of [['x1', 0], ['y1', 0], ['x2', 0], ['y2', 8], ['stroke', C.stroke], ['stroke-width', 2], ['stroke-opacity', .55]]) hl.setAttribute(k, v);
    pat.append(bg, hl);
    const mk = doc.createElementNS(SVGNS, 'marker');
    for (const [k, v] of [['id', 'viz-arrow-' + n], ['viewBox', '0 0 10 10'], ['refX', 9], ['refY', 5], ['markerWidth', 6], ['markerHeight', 6], ['orient', 'auto-start-reverse']]) mk.setAttribute(k, v);
    const tip = doc.createElementNS(SVGNS, 'path'); tip.setAttribute('d', 'M0 0 L10 5 L0 10 Z'); tip.setAttribute('fill', C.stroke);
    mk.append(tip); defs.append(pat, mk); svg.append(defs);
    for (const sh of L.shapes) {
      const el = doc.createElementNS(SVGNS, sh.tag);
      for (const [k, v] of Object.entries(sh.attrs)) if (v !== undefined) el.setAttribute(k, ids(v));
      if (sh.text !== undefined) el.textContent = sh.text;       // text only, never markup
      svg.append(el);
    }
    return svg;
  }

  const api = { TYPES, split, clean, parseAttrs, layout, draw };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PAPT_VIZ = api;
})(typeof window !== 'undefined' ? window : globalThis);
