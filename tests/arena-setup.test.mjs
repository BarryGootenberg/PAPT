// Boss Fight setup: one choice per screen, class locked when it came from a home tile, difficulty separate from the rival.
import { readFileSync } from 'node:fs';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const h = readFileSync(new URL('../bossfight.html', import.meta.url), 'utf8');
for (const step of ['class', 'hero', 'rival', 'diff', 'len', 'ready']) ok(h.includes('data-step="' + step + '"'), 'setup has a ' + step + ' step');
ok(/if \(chip\) \{ chip\.click\(\); classLocked = true; \}/.test(h) && h.includes("x !== 'class' || !classLocked"), 'a class picked on Home is locked (no class step)');
ok(['easy', 'medium', 'hard'].every(d => h.includes('data-diff="' + d + '"')), 'Easy, Medium and Hard are their own choice');
ok(h.includes("const diffOf = () => (st && st.diff) || diffKey;") && !h.includes("BOSSES[bossKey].tier === 'boss' ? 'hard'"), 'question difficulty comes from the difficulty pick, not the rival');
ok(h.includes('id="stepNext"') && h.includes('id="stepBack"') && h.includes('id="readyList"'), 'Next, Back and a ready check');
ok(h.includes("if (cur === 'start') { if (stepAt > 0) { showStep(stepAt - 1); return true; }"), 'the big Back button steps back through setup');
ok(readFileSync(new URL('../theme.css', import.meta.url), 'utf8').includes('.chip[aria-checked="true"]'), 'picked chips are visibly highlighted in every theme');

// Digital Literacy class: built from shorthand-data.js, rude terms left out, its own PAPT-DL skill codes, home tile.
{
  const bfs = readFileSync(new URL('../bossfight.html', import.meta.url), 'utf8');
  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  ok(/data-subject="dl"/.test(bfs) && /<script src="shorthand-data\.js"><\/script>/.test(bfs), 'Boss Fight has the Digital Literacy class and loads its data');
  ok(/t\.use !== 'avoid' && t\.cat !== 'rude'/.test(bfs) && /if \(s === 'dl' && DL_CODE\[skill\]\) r\.code = DL_CODE\[skill\]/.test(bfs), 'drills leave out rude terms and save under PAPT-DL codes');
  ok(/bossfight\.html\?subject=dl/.test(home), 'home has a Digital Literacy tile');
}
