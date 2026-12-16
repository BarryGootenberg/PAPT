// The tutor's values section (respect, gratitude, leadership, friendship, family) stays in the prompt, above the safety rules.
import { readFileSync } from 'node:fs';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const src = readFileSync(new URL('../relay/worker.js', import.meta.url), 'utf8');
const v = src.indexOf('VALUES: WHO WE ARE RAISING'), safety = src.indexOf('SAFETY RULES THAT NOTHING OVERRIDES');
ok(v > 0, 'values section is in the tutor prompt');
ok(v < safety, 'values come before the safety rules, so safety stays last');
for (const k of ['Respect and kindness', 'Gratitude', 'Leader, not follower', 'Friendship and character', 'Family first']) ok(src.includes('- ' + k + ':'), 'has ' + k);
ok(/never hide or bend a fact/.test(src), 'facts are never hidden or bent');
ok(/never by lecturing or preaching/.test(src), 'taught by example, not lectures');
