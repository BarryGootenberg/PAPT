// AI Director book engine (Dec 17 2026). Reads aidirector/handbook.md (the manuscript Oran approved) and turns it
// into chapters, filtered for one reading level. No DOM here, so tests/aidirector.test.mjs can run it in Node.
//   bands: '1-2' (K shares it) Explorers · '3-5' Makers · '6-8' Builders · '9-12' Architects
//   - a list item or heading whose bold label names a tier or a grade range shows only for that band
//   - "Parent & Teacher" guides show only to a signed-in parent
//   - Part 5 (Builder's Workshop) is for 6-8 (preview) and 9-12 only; Track 5 is 9-12 only
//   - Appendix E (build notes) and F (change log) are for the build agent and never shown
(function (root) {
  'use strict';
  const BANDS = ['1-2', '3-5', '6-8', '9-12'];
  const TIER = { '1-2': 'Explorers', '3-5': 'Makers', '6-8': 'Builders', '9-12': 'Architects' };
  const GRADES = { '1-2': 'K–2', '3-5': '3–5', '6-8': '6–8', '9-12': '9–12' };
  const WORD = { explorers: '1-2', makers: '3-5', builders: '6-8', architects: '9-12' };
  // Approved art only (batch 1). More images get added here as they are approved.
  const ART = {
    part1: { src: 'art/aid/p01-shield.webp', alt: 'A girl holds a tablet behind a glowing shield that blocks floating data' },
    ch1: { src: 'art/aid/s01-maya-eli.webp', alt: 'Maya types an invitation on a laptop while her big brother Eli leans in to stop her' },
  };

  function bandOf(grade) {
    const g = Number(grade);
    if (grade === null || grade === undefined || grade === '' || !Number.isFinite(g) || g <= 2) return '1-2';
    if (g <= 5) return '3-5';
    if (g <= 8) return '6-8';
    return '9-12';
  }

  // Which bands a label names: tier words ("Explorers & Makers") and grade ranges ("(K–2)", "Grades 3–8").
  function tagsOf(label) {
    const set = new Set(), low = String(label || '').toLowerCase();
    for (const w in WORD) if (low.includes(w)) set.add(WORD[w]);
    for (const m of String(label || '').matchAll(/\b(K|\d{1,2})\s*[–-]\s*(\d{1,2})\b/g)) {
      const a = m[1] === 'K' ? 0 : Number(m[1]), z = Number(m[2]);
      if (z > 12 || a > z) continue;
      for (const b of BANDS) { const [lo, hi] = b.split('-').map(Number); if (a <= hi && z >= (lo === 1 ? 0 : lo)) set.add(b); }
    }
    return BANDS.filter(b => set.has(b));
  }

  const cleanTitle = s => String(s).replace(/\s*\*\*NEW[^*]*\*\*/g, '').replace(/\*\*/g, '').trim();
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

  // ---- split the manuscript into units (intro, parts, chapters, appendices)
  function parseBook(md) {
    const lines = String(md).replace(/\r/g, '').split('\n'), units = [];
    let cur = null, part = 0;
    const start = (u) => { cur = Object.assign({ lines: [] }, u); units.push(cur); };
    for (const l of lines) {
      let m;
      if ((m = l.match(/^# PART (\d+):\s*(.*)$/))) { part = Number(m[1]); start({ id: 'part' + part, kind: 'part', part, title: cleanTitle(m[2]) }); continue; }
      if ((m = l.match(/^# APPENDIX ([A-Z]):\s*(.*)$/))) { part = 0; start({ id: 'app' + m[1], kind: 'appendix', part: 0, letter: m[1], title: cleanTitle(m[2]) }); continue; }
      if ((m = l.match(/^## Chapter (\d+):\s*(.*)$/))) { start({ id: 'ch' + m[1], kind: 'chapter', part, num: Number(m[1]), title: cleanTitle(m[2]) }); continue; }
      if ((m = l.match(/^## (Mission Lab Track 5:.*)$/))) { start({ id: 'track5', kind: 'chapter', part, title: cleanTitle(m[1]) }); continue; }
      if (/^## Core Rules & Tier System/.test(l)) { start({ id: 'intro', kind: 'intro', part: 0, title: 'Start Here: The Rules of This Book' }); continue; }
      if (/^## Complete Table of Contents/.test(l) || /^### The Cast/.test(l)) { cur = null; continue; }
      if (cur) cur.lines.push(l);
    }
    for (const u of units) u.tags = u.kind === 'chapter' ? tagsOf(u.title.replace(/\(.*?Part \d+\)/, '')) : [];
    const track = units.find(u => u.id === 'track5'); if (track) track.tags = ['9-12'];
    return units.filter(u => !(u.kind === 'appendix' && /^[EF]$/.test(u.letter)));
  }

  // Can this band open this unit at all?
  function visible(unit, band) {
    if (unit.part === 5 && !['6-8', '9-12'].includes(band)) return false;
    if (unit.tags && unit.tags.length && !unit.tags.includes(band)) return false;
    return true;
  }

  // ---- markdown → blocks (the subset the manuscript uses)
  const LIST = /^(\s*)([*-]|\d+\.)\s+(.*)$/;
  function blocks(lines) {
    const out = []; let i = 0;
    while (i < lines.length) {
      const l = lines[i]; let m;
      if (!l.trim()) { i++; continue; }
      if (/^\s*```/.test(l)) { i++; while (i < lines.length && !/^\s*```/.test(lines[i])) i++; i++; continue; }
      if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { out.push({ t: 'h', lv: m[1].length, text: m[2].trim() }); i++; continue; }
      if (/^\s*(---|\*\*\*)\s*$/.test(l)) { out.push({ t: 'hr' }); i++; continue; }
      if (/^\s*>/.test(l)) { const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, '')); out.push({ t: 'quote', kids: blocks(q) }); continue; }
      if (/^\s*\|/.test(l)) {
        const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        out.push({ t: 'table', rows: rows.filter(r => !/^\s*\|\s*:?-{2,}/.test(r)).map(cells) }); continue;
      }
      if (LIST.test(l)) { const [b, n] = list(lines, i); out.push(b); i = n; continue; }
      const p = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*>|\s*\||\s*```)/.test(lines[i]) && !LIST.test(lines[i])) p.push(lines[i++].trim());
      out.push({ t: 'p', text: p.join(' ') });
    }
    return out;
  }
  function list(lines, i) {
    const ind = lines[i].match(LIST)[1].length, ordered = /\d/.test(lines[i].match(LIST)[2]), items = [];
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { let j = i + 1; while (j < lines.length && !lines[j].trim()) j++; const n = lines[j] && lines[j].match(LIST); if (n && n[1].length >= ind) { i = j; continue; } break; }
      const m = l.match(LIST);
      if (m && m[1].length === ind) { items.push({ text: m[3], kids: [] }); i++; continue; }
      if (m && m[1].length > ind && items.length) { const [sub, n] = list(lines, i); items[items.length - 1].kids.push(sub); i = n; continue; }
      if (!m && items.length && l.match(/^\s*/)[0].length > ind) { items[items.length - 1].text += ' ' + l.trim(); i++; continue; }
      break;
    }
    return [{ t: 'list', ordered, items }, i];
  }

  // ---- blocks → HTML for one band
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function inline(s) {
    let h = esc(s).replace(/^\[ \]\s*/, '<span class="box" aria-hidden="true"></span>');
    h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    h = h.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>');
    return h;
  }
  const lead = t => { const m = String(t).match(/^\*\*([^*]+)\*\*/); return m ? m[1] : ''; };
  const keepFor = (label, band) => { const tg = tagsOf(label); return !tg.length || tg.includes(band); };

  function render(bs, opt) {
    const band = opt.band, parent = opt.role === 'parent', out = [];
    let skip = 0;   // heading level we're skipping under (0 = not skipping)
    for (const b of bs) {
      if (b.t === 'h') {
        if (skip && b.lv <= skip) skip = 0;
        if (skip) continue;
        const parentOnly = /Parent & Teacher/.test(b.text);
        if ((parentOnly && !parent) || !keepFor(b.text, band)) { skip = b.lv; continue; }
        const lv = Math.min(6, Math.max(2, b.lv));
        out.push('<h' + lv + (parentOnly ? ' class="for-parent"' : '') + '>' + inline(b.text.replace(/^⚠️\s*/, '')) + '</h' + lv + '>');
        continue;
      }
      if (skip) continue;
      if (b.t === 'hr') continue;
      if (b.t === 'p') out.push('<p>' + inline(b.text) + '</p>');
      else if (b.t === 'table') out.push('<div class="tbl"><table><thead><tr>' + b.rows[0].map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' + b.rows.slice(1).map(r => '<tr>' + r.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
      else if (b.t === 'list') out.push(listHTML(b, opt));
      else if (b.t === 'quote') {
        const h = b.kids[0];
        if (h && h.t === 'h' && /DANGER ZONE/.test(h.text)) {
          const title = h.text.replace(/^⚠️\s*DANGER ZONE:\s*/, '');
          out.push('<section class="dz" data-dz="' + slug(title) + '"><h3><span class="dz-tag">⚠️ DANGER ZONE</span> ' + inline(title) + '</h3>' + render(b.kids.slice(1), opt) + '<button class="dz-ok" type="button" data-dz-ok="' + slug(title) + '">I understand</button></section>');
        } else out.push('<blockquote>' + render(b.kids, opt) + '</blockquote>');
      }
    }
    return out.join('\n');
  }
  function listHTML(b, opt) {
    const items = b.items.filter(it => keepFor(lead(it.text), opt.band) && !(/^\*\*Parent note/.test(it.text) && opt.role !== 'parent'));
    if (!items.length) return '';
    const tag = b.ordered ? 'ol' : 'ul';
    return '<' + tag + '>' + items.map(it => '<li>' + inline(it.text) + it.kids.map(k => listHTML(k, opt)).join('') + '</li>').join('') + '</' + tag + '>';
  }

  // One unit's HTML for a band and role (art first, then the text). Returns '' if the band can't open it.
  function unitHTML(unit, opt) {
    if (!visible(unit, opt.band)) return '';
    const art = ART[unit.id];
    const img = art ? '<figure class="art"><img src="' + art.src + '" alt="' + esc(art.alt) + '" loading="lazy" width="1344" height="756"></figure>' : '';
    return img + render(blocks(unit.lines), opt);
  }
  // Danger Zone ids in a unit, as the given band sees them (all bands see the same Danger Zones).
  const dangerIds = unit => [...unit.lines.join('\n').matchAll(/^> ### ⚠️ DANGER ZONE:\s*(.*)$/gm)].map(m => slug(m[1]));

  root.TUTR_AID = { BANDS, TIER, GRADES, ART, bandOf, tagsOf, parseBook, visible, blocks, render, unitHTML, dangerIds, inline, esc };
})(typeof window !== 'undefined' ? window : globalThis);
