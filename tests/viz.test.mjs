// Picture hints (viz.js): templates only, allowlisted and clamped values, text never as markup, contrast on all 10 themes.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL('../viz.js', import.meta.url), 'utf8'), sandbox);
const V = sandbox.window.PAPT_VIZ;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const one = t => V.split(t).filter(p => p.viz).map(p => p.viz);

// Parsing and clamping.
ok(one('[viz fraction_bar parts=8 shaded=3,2 label="3/8 + 2/8"]')[0].shaded.join() === '3,2', 'fraction bars parse');
ok(one('[viz fraction_bar parts=40 shaded=3]').length === 0 && one('[viz fraction_bar parts=8 shaded=9]').length === 0 && one('[viz fraction_bar parts=8 shaded=1,1,1,1]').length === 0, 'too many parts, overshaded, or more than 3 bars draw nothing');
ok(one('[viz numberline from=-5 to=5 step=1 start=-3 hops=4,2]')[0].hops.join() === '4,2', 'number lines parse');
ok(one('[viz numberline from=0 to=1000 step=1]')[0].step === 50, 'a number line never has more than 20 ticks');
ok(one('[viz numberline from=0 to=10 start=8 hops=5]').length === 0, 'a hop off the end of the line draws nothing');
ok(one('[viz area_grid rows=13 cols=4]').length === 0 && one('[viz area_grid rows=3 cols=4 shade=13]').length === 0, 'grids are capped at 12 and shading at the cell count');
ok(one('[viz balance_scale left="2x + 3" right="11" op="="]')[0].left === '2x + 3', 'balance scales parse');
ok(one('[viz sentence_diagram subject="My brother and I" verb="went"]')[0].subject === 'My brother and I', 'sentence diagrams parse');
ok(one('[viz pie_chart parts=4]').length === 0 && one('[viz numberline from=a to=b]').length === 0, 'unknown types and non-numbers draw nothing');
const parts = V.split('Look:\n[viz bogus x=1]\nNow try it.');
ok(parts.every(p => p.text !== undefined) && parts.map(p => p.text).join('').includes('Now try it.') && !parts.some(p => /\[viz/.test(p.text || '')), 'a bad tag is dropped and the text stays');
// Text can never become markup.
const evil = one('[viz balance_scale left="<img src=x onerror=alert(1)>" right="1"]')[0];
ok(!evil || !/[<>]/.test(evil.left), 'angle brackets are stripped from labels');
const src = readFileSync('viz.js', 'utf8');
ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(src), 'viz.js never writes HTML');
// Layout: nothing escapes the canvas, shading is hatched (not color only), hops are numbered.
for (const t of ['[viz fraction_bar parts=12 shaded=12,0,6 label="x"]', '[viz numberline from=-10 to=10 start=-10 hops=5,5,5,5]', '[viz area_grid rows=12 cols=12 shade=144 outline=true]', '[viz balance_scale left="aaaaaaaaaaaaaa" right="b" op=">"]', '[viz sentence_diagram subject="The tall girl" verb="kicked" object="the red ball" extra="hard"]']) {
  const spec = one(t)[0], L = V.layout(spec);
  const inside = L.shapes.filter(s => s.tag === 'rect').every(s => s.attrs.x >= 0 && s.attrs.y >= -20 && s.attrs.x + s.attrs.width <= L.w + 0.5);
  ok(spec && inside && L.title, spec.type + ': fits its canvas and has a spoken title');
}
ok(V.layout(one('[viz fraction_bar parts=4 shaded=3]')[0]).shapes.filter(s => s.attrs['data-shaded']).every(s => s.attrs.fill === 'url(#viz-hatch)'), 'shaded parts are hatched as well as colored');
ok(V.layout(one('[viz numberline from=0 to=10 start=1 hops=3,4]')[0]).shapes.some(s => s.text === '2: +4'), 'hops are numbered');
ok(['S', 'V', 'O'].every(l => V.layout(one('[viz sentence_diagram subject="I" verb="ran" object="home"]')[0]).shapes.some(s => s.text === l)), 'sentence parts carry S, V and O letters');

// Contrast on every theme (spec: shaded vs. track >= 3:1, labels vs. background >= 4.5:1).
const css = readFileSync('theme.css', 'utf8');
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const themes = [...css.matchAll(/html\[data-theme="(\w+)"\]\{(--bg:[^}]*)\}/g)];
ok(themes.length === 10, 'all 10 themes found');
const base = /html\[data-theme\]\{(--viz-primary:[^}]*)\}/.exec(css)[1];
for (const [, id, body] of themes) {
  const v = Object.fromEntries([...body.matchAll(/--([\w-]+):(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2]]));
  const over = (new RegExp('html\\[data-theme="' + id + '"\\]\\{(--viz-[^}]*)\\}').exec(css) || [])[1] || '';
  const viz = {};
  for (const [, k, val] of (base + ';' + over).matchAll(/--(viz-[\w-]+):([^;]+)/g)) viz[k] = val.trim();
  const col = k => { const x = viz[k]; const m = /^var\(--([\w-]+)\)$/.exec(x); return m ? v[m[1]] : x; };
  const track = col('viz-track'), bg = v.panel;
  ok(['viz-primary', 'viz-secondary', 'viz-highlight'].every(k => ratio(col(k), track) >= 3), id + ': shading and lines >= 3:1 against the track');
  ok(ratio(col('viz-label'), bg) >= 4.5 && ratio(col('viz-stroke'), track) >= 3, id + ': labels >= 4.5:1');
}
