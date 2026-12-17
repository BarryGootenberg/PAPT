// The Hideout lesson engine: pure rules shared by hideout.html, the tests and scripts/check-life-skills.mjs.
// Spec: claude/tutr-hideout-life-skills-spec.md (section 6 = the content format).
//
// One engine runs every life skill. A skill has 1–3 variants (each one = a star on the skill's card); a variant has
// steps; each step is { state, show, say, interact? } drawn on ONE stateful SVG per object (the variant's scene).
// The step's state names turn on classes (s-<name>) on the scene, and the scene's own CSS (theme variables) draws it.
// Interactions: order, pick, tool, hotspot, fold, branch (+ form: local-only text that never leaves the device).
// No per-lesson code, no AI calls, no XP. Nothing here touches the network.
(function (root) {
  'use strict';
  const BRANCHES = [
    { id: 'kitchen', name: 'Kitchen', icon: '🍳', station: 'Kitchen counter' },
    { id: 'fixer', name: 'Fixer', icon: '🔧', station: 'Workbench' },
    { id: 'home', name: 'Home Base', icon: '👕', station: 'Closet' },
    { id: 'money', name: 'Money', icon: '💰', station: 'Desk' },
    { id: 'work', name: 'Work & Social', icon: '🗣️', station: 'Comms panel' },
    { id: 'safety', name: 'Survival & Safety', icon: '🛡️', station: 'Gear locker' },
    { id: 'self', name: 'Self-Care', icon: '🧘', station: 'Chill corner' },
    { id: 'ai', name: 'Work Smart with AI', icon: '🤖', station: 'Holo terminal' },   // added Dec 17 2026; lessons coming
  ];
  const BANDS = ['1-2', '3-5', '6-8', '9-12'];
  const HAZARDS = {
    heat: { icon: '🔥', title: 'Heat', line: 'Something here gets hot. Keep hands and sleeves clear.' },
    blade: { icon: '🔪', title: 'Sharp', line: 'Sharp edges. Cut away from your body, slow and steady.' },
    electric: { icon: '⚡', title: 'Electricity', line: 'Power OFF or unplugged before you touch anything.' },
    car: { icon: '🚗', title: 'Car', line: 'Engine off, keys out, parking brake on. Follow the car\'s manual.' },
    chemical: { icon: '🧪', title: 'Chemicals', line: 'Never mix cleaners. Open a window and wear gloves.' },
  };
  const TYPES = ['order', 'pick', 'tool', 'hotspot', 'fold', 'branch', 'form'];
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const LICENSE_OK = /^(public domain|cc0|cc by(-sa)?( \d\.\d)?|original)\b/i;

  // Grade 0 (K) .. 12 → band. K shares the 1-2 band.
  function bandOf(grade) {
    const g = Number(grade);
    if (!Number.isFinite(g) || g <= 2) return '1-2';
    if (g <= 5) return '3-5';
    if (g <= 8) return '6-8';
    return '9-12';
  }
  const bandIx = b => BANDS.indexOf(b);

  // What this child sees of a variant: play (their band or below), teaser (one band up, locked), hidden (further).
  function variantAccess(variant, childBand) {
    const d = bandIx(variant.band) - bandIx(childBand);
    return d <= 0 ? 'play' : d === 1 ? 'teaser' : 'hidden';
  }
  function skillAccess(skill, childBand) {
    const v = (skill.variants || []).map(x => variantAccess(x, childBand));
    if (v.includes('play')) return 'play';
    if (v.includes('teaser')) return 'teaser';
    return 'hidden';
  }
  // Hazards or "together" put up the warning card and the "Is a parent with you?" question before step 1.
  const needsGate = skill => Boolean(skill.together || (skill.hazards && skill.hazards.length));

  // ---------------------------------------------------------------- answer checks (pure)
  const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  function checkOrder(picked, answer) {
    if (!Array.isArray(picked) || !Array.isArray(answer) || picked.length !== answer.length) return { ok: false, firstWrong: 0 };
    for (let i = 0; i < answer.length; i++) if (!same(picked[i], answer[i])) return { ok: false, firstWrong: i };
    return { ok: true };
  }
  const checkPick = (choice, answer) => ({ ok: same(choice, answer) });
  // A fold is a drag in the right direction, far enough (in scene units). Sideways wobble up to the same distance is fine.
  function checkFold(dx, dy, dir, min) {
    const v = DIRS[dir]; if (!v) return { ok: false, progress: 0 };
    const along = dx * v[0] + dy * v[1], side = Math.abs(dx * v[1] - dy * v[0]);
    const need = Math.max(10, Number(min) || 60);
    return { ok: along >= need && side <= Math.max(need, along), progress: Math.max(0, Math.min(1, along / need)) };
  }
  // Branch (dialogue): returns the node, or null if the id is unknown. An end node has no choices.
  const branchNode = (it, id) => (it && it.nodes && it.nodes[id]) || null;
  const isEnd = node => !node || !Array.isArray(node.choices) || !node.choices.length;

  // Stable shuffle (same lesson → same order, so a replay isn't a different puzzle mid-break).
  function shuffle(list, seed) {
    const a = list.slice();
    let h = 2166136261;
    for (const ch of String(seed || 'x')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    for (let i = a.length - 1; i > 0; i--) { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; const j = Math.abs(h) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.length > 1 && a.every((x, i) => x === list[i])) a.push(a.shift());   // never hand over the answer order
    return a;
  }

  // ---------------------------------------------------------------- Skill Cards
  // learned: [{ skill_id, variant }]  quests: [{ skill_id, status }]
  // Common = any star · Holo = real-world quest confirmed by a parent · Gold = every star + quest · Legend = whole branch Gold.
  function cardFor(skill, learned, quests, branchSkills) {
    const mine = new Set((learned || []).filter(l => l.skill_id === skill.id).map(l => l.variant));
    const stars = (skill.variants || []).filter(v => mine.has(v.id)).length;
    const max = (skill.variants || []).length;
    const holo = (quests || []).some(q => q.skill_id === skill.id && q.status === 'confirmed');
    const gold = stars === max && max > 0 && (holo || !skill.irl_quest);
    let rarity = stars ? (gold ? 'gold' : holo ? 'holo' : 'common') : 'locked';
    if (gold && branchSkills && branchSkills.length > 1 && branchSkills.every(s => s === skill || cardFor(s, learned, quests).rarity === 'gold')) rarity = 'legend';
    return { stars, max, holo, rarity };
  }

  // ---------------------------------------------------------------- content checker
  // scenes (optional): { 'shirt-tee.svg': { ids: Set, states: Set } } read from each scene file.
  function words(s) { return String(s || '').trim().split(/\s+/).filter(Boolean).length; }
  function validateSkill(skill, scenes) {
    const E = [], W = [];
    const err = m => E.push(m), warn = m => W.push(m);
    const s = skill || {};
    const m = /^([a-z]+)\.[a-z0-9-]{1,60}$/.exec(s.id || '');
    if (!m) err('id must look like "<branch>.<kebab-name>"');
    if (!BRANCHES.some(b => b.id === s.branch)) err('branch must be one of ' + BRANCHES.map(b => b.id).join(', '));
    else if (m && m[1] !== s.branch) err('id must start with its branch');
    if (!s.title || s.title.length > 28) err('title: 1–28 characters');
    if (!s.tagline || s.tagline.length > 60) err('tagline: 1–60 characters');
    if (/^learn about/i.test(s.tagline || '')) err('tagline must not sound like school ("Learn about…")');
    if (!Number.isInteger(s.tier) || s.tier < 1 || s.tier > 4) err('tier: 1–4');
    if (s.requires && !Array.isArray(s.requires)) err('requires: a list of skill ids');
    if (s.tier === 1 && s.requires && s.requires.length) err('tier 1 skills have no requires');
    const hz = Array.isArray(s.hazards) ? s.hazards : null;
    if (!hz) err('hazards: a list (can be empty)');
    else for (const h of hz) if (!HAZARDS[h]) err('unknown hazard "' + h + '"');
    if (typeof s.together !== 'boolean') err('together: true or false');
    if (s.safety && (!Array.isArray(s.safety) || s.safety.length > 3 || s.safety.some(x => String(x).length > 90))) err('safety: up to 3 lines, 90 characters each');
    if (!s.hideout_item || !s.hideout_item.id || !s.hideout_item.name || s.hideout_item.name.length > 24) err('hideout_item: { id, name ≤ 24 }');
    if (!s.card || !s.card.name || (s.card.flavor || '').length > 60) err('card: { name, flavor ≤ 60 }');
    if (s.irl_quest != null && (!s.irl_quest.title || !s.irl_quest.do || s.irl_quest.do.length > 120)) err('irl_quest: null or { title, do ≤ 120 }');
    if (s.speedrun != null && (!s.speedrun.label || !(s.speedrun.par_seconds > 0))) err('speedrun: null or { label, par_seconds }');
    if (!Array.isArray(s.sources) || !s.sources.length) err('sources: at least one');
    else for (const src of s.sources) {
      if (!src || !src.title || !src.license) err('each source needs title + license');
      else if (!LICENSE_OK.test(src.license)) err('source license not allowed: "' + src.license + '" (public domain, CC0, CC BY, CC BY-SA or Original only)');
      if (src && /overcomingobstacles|undraw|svgrepo|ck12/i.test(src.url || '')) err('source not allowed: ' + src.url);
    }
    const vs = Array.isArray(s.variants) ? s.variants : [];
    if (!vs.length || vs.length > 3) err('variants: 1–3');
    const lowest = vs.reduce((lo, v) => (bandIx(v.band) >= 0 && (lo < 0 || bandIx(v.band) < lo) ? bandIx(v.band) : lo), -1);
    // Safety caps (spec): cars and chemicals are 9-12 + together; heat and blades below 6-8 need together; electric is 6-8+.
    if (hz) {
      if ((hz.includes('car') || hz.includes('chemical')) && (lowest < 3 || !s.together)) err('car/chemical skills are 9-12 only and together: true');
      if (hz.includes('electric') && lowest < 2) err('electric skills start at 6-8');
      if ((hz.includes('heat') || hz.includes('blade')) && lowest < 2 && !s.together) err('heat/blade skills below 6-8 need together: true');
    }
    const ids = new Set();
    vs.forEach((v, vi) => {
      const at = 'variant ' + (v && v.id || vi + 1) + ': ';
      if (!v || !/^[a-z0-9-]{1,40}$/.test(v.id || '')) err(at + 'id: kebab-case');
      else if (ids.has(v.id)) err(at + 'duplicate id'); else ids.add(v.id);
      if (v.star !== vi + 1) err(at + 'stars go 1, 2, 3 in order');
      if (!v.title || v.title.length > 32) err(at + 'title: 1–32 characters');
      if (!BANDS.includes(v.band)) err(at + 'band must be ' + BANDS.join(' / '));
      if (vi && bandIx(v.band) < bandIx(vs[vi - 1].band)) err(at + 'a later star can\'t be a younger band');
      if (!/^[a-z0-9-]+\.svg$/.test(v.scene || '')) err(at + 'scene: a file name like shirt-tee.svg');
      const sc = scenes && scenes[v.scene];
      if (scenes && !sc) err(at + 'scene file not found: ' + v.scene);
      const steps = Array.isArray(v.steps) ? v.steps : [];
      if (steps.length < 2 || steps.length > 10) err(at + '2–10 steps');
      steps.forEach((st, si) => {
        const sa = at + 'step ' + (si + 1) + ': ';
        if (!Array.isArray(st.state)) err(sa + 'state: a list of names');
        else if (sc) for (const n of st.state) if (!sc.states.has(n)) err(sa + 'state "' + n + '" is not declared in ' + v.scene);
        if (!st.show || st.show.length > 100) err(sa + 'show: 1–100 characters');
        if (!st.say || words(st.say) > 25) err(sa + 'say: 1–25 words');
        if (st.show && st.say && same(st.show, st.say)) err(sa + 'say and show must not be the same text');
        const it = st.interact;
        if (it == null) return;
        if (!TYPES.includes(it.type)) { err(sa + 'interact.type must be one of ' + TYPES.join(', ')); return; }
        const needId = (k) => { if (!/^#[a-z0-9-]+$/.test(it[k] || '')) err(sa + it.type + '.' + k + ': "#element-id"'); else if (sc && !sc.ids.has(it[k].slice(1))) err(sa + it[k] + ' is not in ' + v.scene); };
        if (it.done != null) {
          if (!Array.isArray(it.done)) err(sa + 'interact.done: a list of state names');
          else if (sc) for (const n of it.done) if (!sc.states.has(n)) err(sa + 'done state "' + n + '" is not declared in ' + v.scene);
        }
        if (it.type === 'hotspot') { needId('target'); if (!it.prompt) err(sa + 'hotspot.prompt'); }
        if (it.type === 'fold') { needId('line'); if (!DIRS[it.dir]) err(sa + 'fold.dir: left/right/up/down'); }
        if (it.type === 'order') {
          if (!Array.isArray(it.items) || it.items.length < 2 || it.items.length > 6) err(sa + 'order.items: 2–6');
          else if (!Array.isArray(it.answer) || it.answer.length !== it.items.length || it.answer.some(a => !it.items.includes(a))) err(sa + 'order.answer: every item, in the right order');
        }
        if (it.type === 'pick' || it.type === 'tool') {
          const opts = (it.options || []).map(o => (typeof o === 'string' ? o : o && o.label));
          if (opts.length < 2 || opts.length > 5) err(sa + it.type + '.options: 2–5');
          if (!opts.includes(it.answer)) err(sa + it.type + '.answer must be one of the options');
          if (!it.prompt) err(sa + it.type + '.prompt');
        }
        if (it.type === 'branch') {
          const nodes = it.nodes || {};
          if (!nodes[it.start]) err(sa + 'branch.start must name a node');
          let ends = 0;
          for (const [k, n] of Object.entries(nodes)) {
            if (!n || !n.text) err(sa + 'branch node "' + k + '" needs text');
            if (isEnd(n)) { ends++; continue; }
            for (const c of n.choices) {
              if (!c.label || !nodes[c.next]) err(sa + 'branch node "' + k + '": every choice needs a label and a real next');
              if (typeof c.good !== 'boolean' || !c.why) err(sa + 'branch node "' + k + '": every choice needs good + why');
            }
          }
          if (!ends) err(sa + 'branch needs at least one end node');
        }
        if (it.type === 'form') {
          if (!Array.isArray(it.fields) || !it.fields.length) err(sa + 'form.fields');
          if (it.local !== true) err(sa + 'form.local must be true (typed text never leaves the device)');
        }
      });
      if (!steps.some(st => st.interact)) warn(at + 'no interaction at all: make the kid DO something');
    });
    return { ok: !E.length, errors: E, warnings: W };
  }

  // Read a scene's ids and declared states from its SVG text (data-states="a b c" on the root <svg>).
  function sceneInfo(svgText) {
    const ids = new Set(), states = new Set();
    for (const m of String(svgText).matchAll(/\sid="([a-z0-9-]+)"/g)) ids.add(m[1]);
    const d = /<svg[^>]*\sdata-states="([^"]*)"/.exec(String(svgText));
    if (d) for (const n of d[1].split(/\s+/).filter(Boolean)) states.add(n);
    return { ids, states };
  }

  root.TUTR_LS = { BRANCHES, BANDS, HAZARDS, TYPES, bandOf, variantAccess, skillAccess, needsGate, checkOrder, checkPick, checkFold, branchNode, isEnd, shuffle, cardFor, validateSkill, sceneInfo };
})(typeof window !== 'undefined' ? window : globalThis);
