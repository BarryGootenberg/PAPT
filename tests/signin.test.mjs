// Sign-in: student PINs (made by the kid, 4–6 digits, hint), parent master password, sessions on every call,
// a student can only ever be themselves, parent can see and reset PINs.
import worker from '../relay/worker.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const kv = new Map([['profiles', JSON.stringify({ v: 1, list: [
  { id: 'kid1', name: 'Ari', avatar: '🦊', grade: 7, levels: {}, archived: false },
  { id: 'kid2', name: 'Noa', avatar: '🐼', grade: 3, levels: {}, archived: false },
] })]]);
const KV = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } };
globalThis.fetch = async url => { throw new Error('unexpected ' + url); };
const env = { ANTHROPIC_API_KEY: 'k', FAMILY_CODE: 'fam', PARENT_SECRET: 'dad-pass', ALLOWED_ORIGIN: 'https://x.io', SIGNIN: 'on', KV, ANY_PIN: 'off' };   // normal PIN rules (open sign-in is tested below)
const call = async (path, { method = 'GET', body, session, secret, profile } = {}) => {
  const h = { Origin: 'https://x.io', 'x-family-code': 'fam', 'content-type': 'application/json', 'CF-Connecting-IP': '9.9.9.9' };
  if (session) h['x-session'] = session;
  if (secret) h['x-parent-secret'] = secret;
  if (profile) h['x-profile-id'] = profile;
  const r = await worker.fetch(new Request('https://relay' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, body: await r.json().catch(() => null) };
};

// ---- without a session only ping, the profile list and sign-in work
ok((await call('/ping')).status === 200, '/ping works signed out');
const prof = await call('/profiles');
ok(prof.status === 200 && prof.body.profiles.length === 2 && prof.body.hasPin.kid1 === false && prof.body.signin === true, '/profiles lists kids and who has a PIN (no PINs shown)');
ok(!JSON.stringify(prof.body).includes('pin":"'), 'profile list never carries a PIN');
const blocked = await call('/me');
ok(blocked.status === 401 && blocked.body.signin === true, 'everything else asks to sign in');
ok((await call('/state', { profile: 'kid1' })).status === 401, 'a profile id alone does not get in');

// ---- first sign-in: the kid makes a PIN
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '1234' } })).body.needsPin === true, 'no PIN yet → make one');
ok((await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '12', hint: 'x' } })).status === 400, 'PIN must be 4 digits');
ok((await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: 'abcd', hint: 'x' } })).status === 400, 'PIN must be numbers');
ok((await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '4821', hint: 'it is 4821' } })).status === 400, 'hint cannot contain the PIN');
const made = await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '4821', hint: 'dog birthday' } });
ok(made.status === 200 && made.body.token && made.body.role === 'student' && made.body.profile.name === 'Ari', 'PIN made, signed in');
ok((await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '9999', hint: 'x' } })).status === 409, 'cannot make a second PIN over the first');
const s1 = made.body.token;

// ---- the session works, and a student is always themselves
const me = await call('/me', { session: s1, profile: 'kid2' });
ok(me.status === 200 && me.body.role === 'student' && me.body.profile.id === 'kid1', 'student session is that student even if the device sends another id');
ok((await call('/parent/pins', { session: s1 })).status === 401, 'a student session cannot open parent routes');
ok((await call('/parent/pins', { session: s1, secret: 'guess' })).status === 401, 'a made-up parent password does not help');
ok((await call('/me', { session: s1.slice(0, -3) + 'abc' })).status === 401, 'a tampered token is refused');

// ---- signing in, wrong PINs, hint
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '4821' } })).body.token, 'right PIN signs in');
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '0000' } })).status === 401, 'wrong PIN refused');
ok((await call('/signin/hint', { method: 'POST', body: { id: 'kid1' } })).body.hint === 'dog birthday', 'Forgot my PIN shows the hint');
for (let i = 0; i < 5; i++) await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '0000' } });
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '4821' } })).status === 429, '5 wrong tries → wait');
kv.delete('pinfail:kid1');

// ---- change own PIN (only while a parent has it unlocked)
kv.set('pinopen:kid1', 'test');
ok((await call('/me/pin', { method: 'POST', session: s1, body: { old: '1111', pin: '5555', hint: 'new' } })).status === 401, 'changing needs the current PIN');
const ch = await call('/me/pin', { method: 'POST', session: s1, body: { old: '4821', pin: '7070', hint: 'new clue' } });
ok(ch.status === 200 && ch.body.token, 'student changes their own PIN');
ok((await call('/me', { session: s1 })).status === 401, 'old session signs out after a PIN change');
const s2 = ch.body.token;
ok(!kv.has('pinopen:kid1'), 'changing the PIN locks it again');
ok((await call('/me', { session: s2 })).status === 200, 'new session works');

// ---- parent
ok((await call('/signin/parent', { method: 'POST', body: { password: 'nope' } })).status === 401, 'wrong parent password refused');
const par = await call('/signin/parent', { method: 'POST', body: { password: 'dad-pass' } });
ok(par.status === 200 && par.body.role === 'parent', 'parent signs in with the master password');
const ps = par.body.token;
const viewAs = await call('/me', { session: ps, profile: 'kid2' });
ok(viewAs.body.role === 'parent' && viewAs.body.profile.id === 'kid2', 'parent can open any child');
const pins = await call('/parent/pins', { session: ps });
const p1 = pins.body.pins.find(p => p.id === 'kid1'), p2 = pins.body.pins.find(p => p.id === 'kid2');
ok(p1.pin === '7070' && p1.hint === 'new clue' && p2.hasPin === false, 'parent sees each PIN and hint');
ok((await call('/parent/pins', { secret: 'dad-pass' })).status === 200, 'the parent password header still works (older Parent screens)');
ok((await call('/parent/pins', { method: 'POST', session: ps, body: { id: 'kid1', action: 'reset' } })).status === 200, 'parent resets a PIN');
ok((await call('/me', { session: s2 })).status === 401, 'reset signs the kid out everywhere');
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '7070' } })).body.needsPin === true, 'after a reset the kid makes a new PIN');
// He picks his own PIN on his first sign-in after the reset, and it keeps working after a refresh (a fresh sign-in).
const own = await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '9182', hint: 'my jersey' } });
ok(own.status === 200 && own.body.token && own.body.role === 'student', 'after a reset he creates his own PIN and is signed in');
ok((await call('/me', { session: own.body.token })).status === 200, 'his new session works');
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '9182' } })).body.token, 'after a refresh his own PIN signs him in');
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '7070' } })).status === 401, 'the old PIN no longer works');
ok((await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '1111', hint: 'x' } })).status === 409, 'nobody else can make a second PIN for him once he has one');
ok((await call('/parent/pins', { session: ps })).body.pins.find(p => p.id === 'kid1').pin === '9182', 'the parent can still see the PIN he picked');
// ---- PIN lock: locked by default; a parent unlocks, the child makes a new PIN at sign-in, it locks itself again
const lk = () => call('/parent/pins', { session: ps }).then(r => r.body.pins.find(p => p.id === 'kid1'));
ok((await lk()).locked === true, 'a PIN is locked by default');
ok((await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '5555', hint: 'five' } })).status === 409, 'locked: nobody can make a new PIN for him');
ok((await call('/parent/pins', { method: 'POST', session: ps, body: { id: 'kid1', action: 'unlock' } })).status === 200 && (await lk()).locked === false, 'the parent unlocks his PIN');
ok((await call('/profiles')).body.hasPin.kid1 === false, 'unlocked: the sign-in screen shows "make a new PIN" for him');
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '9182' } })).body.needsPin === true, 'unlocked: typing the old PIN takes him to "make a new PIN"');
const fresh = await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '2468', hint: 'evens' } });
ok(fresh.status === 200 && fresh.body.token, 'he types a new PIN and is signed in');
ok((await lk()).locked === true && (await lk()).pin === '2468', 'the new PIN locks itself right away');
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '2468' } })).body.token && (await call('/signin/student', { method: 'POST', body: { id: 'kid1', pin: '9182' } })).status === 401, 'the new PIN works and the old one does not');
ok((await call('/signin/student/create', { method: 'POST', body: { id: 'kid1', pin: '1357', hint: 'odds' } })).status === 409, 'locked again: no accidental second change');
ok((await call('/me/pin', { method: 'POST', session: fresh.body.token, body: { old: '2468', pin: '1357', hint: 'odds' } })).status === 423, 'locked: he can\'t change it from his profile either');
await call('/parent/pins', { method: 'POST', session: ps, body: { id: 'kid1', action: 'unlock' } });
ok((await call('/parent/pins', { method: 'POST', session: ps, body: { id: 'kid1', action: 'lock' } })).status === 200 && (await lk()).locked === true && (await call('/profiles')).body.hasPin.kid1 === true, 'the parent can lock it again by hand');
ok((await call('/parent/pins', { method: 'POST', session: ps, body: { id: 'kid2', action: 'set', pin: '2468', hint: 'even' } })).status === 200, 'parent can also set a PIN');
ok((await call('/signin/student', { method: 'POST', body: { id: 'kid2', pin: '2468' } })).body.token, 'kid signs in with the PIN the parent set');

// ---- sign-in off (relay setting) keeps the old behavior
const off = Object.assign({}, env, { SIGNIN: 'off' });
const r = await worker.fetch(new Request('https://relay/me', { headers: { Origin: 'https://x.io', 'x-family-code': 'fam' } }), off);
ok(r.status === 200, 'SIGNIN=off: no sign-in needed');

// ---- app wiring
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const home = read('index.html'), card = read('card.html'), profJs = read('profile.js'), src = read('relay/worker.js');
ok(home.includes('id="s-signin"') && home.includes("Who's signing in?") && home.includes('I\'m a parent'), 'sign-in screen: students and parent');
ok(home.includes('inputmode="numeric"') && home.includes('id="si-pad"') && home.includes('Forgot my PIN?'), 'PIN box, number pad, Forgot my PIN');
ok(home.includes('html[data-role="student"] #parentBtn{display:none!important}'), 'Parent Center is hidden from students');
ok(home.includes('id="signOutBtn"') && home.includes('id="pinsCard"') && home.includes("/parent/pins"), 'Sign out + parent PIN panel');
ok(!/class="tool" href="card\.html"/.test(home) && !/class="tool" href="bossfight\.html\?subject=review"/.test(home), 'Player Card and Review fight left Study Tools');
ok(home.includes('id="meBtn"') && home.includes('id="meSheet"') && !home.includes('id="profileBtn"') && home.includes('href="card.html" data-i18n="home.profile"'), 'My Profile opens from the avatar (bottom button removed); the sheet links to the full card');
ok(/<h1( data-tx)?>My Profile<\/h1>/.test(card) && card.includes('id="meTags"') && card.includes("/me/interests") && card.includes('bossfight.html?subject=review') && card.includes('/me/pin'), 'My Profile: interests, Review fight, change PIN');
ok(profJs.includes("'x-session'") && profJs.includes('PAPT_SESSION') && profJs.includes('body.signin'), 'every page sends the session and goes to sign-in when asked');
ok(src.includes('Interests and hobbies HE added himself') && src.includes('for (const k of KID_LISTS) clean[k] = cleanInterests(was[k])'), 'tutor sees his own interests; parent form never wipes them');
ok(read('wrangler.toml').includes('SIGNIN = "on"'), 'sign-in is on in the live relay settings');
ok(home.includes("if (!$('r-newGrade').dataset.touched) fillSelect($('r-newGrade'), GRADE_OPTS, '1');") && home.includes("$(id).dataset.touched = '1'"), 'a reload of the children list never resets the grade the parent picked for a new child');

// ---- open sign-in for the 9th grader (any PIN works for now)
{
  const AU = await import('../relay/auth.js');
  const store = new Map();
  const kvO = { get: async k => store.has(k) ? store.get(k) : null, put: async (k, v) => { store.set(k, v); }, delete: async k => { store.delete(k); } };
  const envO = { KV: kvO, SESSION_SECRET: 'test-secret-123', AUTH_SECRET: 'test-secret-123', PARENT_SECRET: 'dad-pass', ANY_PIN: 'off' };
  const ctx = { profileExists: async id => ['k6324c122a9', 'main'].includes(id), publicProfile: id => ({ id }) };
  ok(AU.OPEN_PIN.has('k6324c122a9') && !AU.OPEN_PIN.has('main'), 'only the 9th grader is on open sign-in');
  ok((await AU.pinStatus(envO, ['k6324c122a9']))['k6324c122a9'] === true, 'the picker shows "Type your PIN" for him (never the create screen)');
  const a1 = await AU.route(envO, '/signin/student', 'POST', { id: 'k6324c122a9', pin: '0000' }, ctx);
  const a2 = await AU.route(envO, '/signin/student', 'POST', { id: 'k6324c122a9', pin: '5550' }, ctx);
  const a3 = await AU.route(envO, '/signin/student/create', 'POST', { id: 'k6324c122a9', pin: '1234', hint: '' }, ctx);
  ok(a1.token && a2.token && a3.token && a1.role === 'student', '0000, 5550 and a "new PIN" all sign him in');
  const t1 = await AU.readToken(envO, a1.token), t3 = await AU.readToken(envO, a3.token);
  ok(t1 && t3 && t1.p === 'k6324c122a9', 'his sessions stay valid (each sign-in does not sign out the others)');
  let bad = null; try { await AU.route(envO, '/signin/student', 'POST', { id: 'k6324c122a9', pin: 'abc' }, ctx); } catch (e) { bad = e.status; }
  ok(bad === 400, 'it still has to be numbers');
  for (let i = 0; i < 7; i++) await AU.route(envO, '/signin/student', 'POST', { id: 'k6324c122a9', pin: String(1000 + i) }, ctx);
  ok((await AU.route(envO, '/signin/student', 'POST', { id: 'k6324c122a9', pin: '9999' }, ctx)).token, 'many sign-ins in a row never lock him out');
  let mainNeeds = await AU.route(envO, '/signin/student', 'POST', { id: 'main', pin: '0000' }, ctx);
  ok(mainNeeds.needsPin === true, 'with the switch off, the 7th grader is back on normal PIN rules');
  // ---- until further notice: ANY 4-digit PIN for every child (Oran, Dec 16 2026)
  const envA = Object.assign({}, envO, { ANY_PIN: '' });
  ok(AU.ANY_PIN_FOR_ALL === true && AU.anyPinOn(envA), 'any-PIN sign-in is on for everyone');
  const st = await AU.pinStatus(envA, ['main', 'k6324c122a9']);
  ok(st.main === true && st.k6324c122a9 === true, 'both kids get "Type your PIN" (no make-a-PIN screen, no hint)');
  for (const [id, pin] of [['main', '0000'], ['main', '4821'], ['k6324c122a9', '7777'], ['main', '1234']]) {
    const r = await AU.route(envA, '/signin/student', 'POST', { id, pin }, ctx);
    ok(r.token && r.role === 'student' && (await AU.readToken(envA, r.token)).p === id, id + ' signs in with ' + pin);
  }
  for (const pin of ['123', '12345', '123456', 'abcd', '']) { let st2 = null; try { await AU.route(envA, '/signin/student', 'POST', { id: 'main', pin }, ctx); } catch (e) { st2 = e.status; } ok(st2 === 400, 'only exactly 4 numbers: "' + pin + '" is refused'); }
  store.set('pin:main', JSON.stringify({ pin: '9182', hint: 'jersey', v: 'old1', set: '' }));
  const keep = await AU.route(envA, '/signin/student', 'POST', { id: 'main', pin: '5555' }, ctx);
  ok(keep.token && JSON.parse(store.get('pin:main')).pin === '9182', 'a saved real PIN is kept for when the switch goes off');
  for (let i = 0; i < 8; i++) await AU.route(envA, '/signin/student', 'POST', { id: 'main', pin: String(2000 + i) }, ctx);
  ok((await AU.route(envA, '/signin/student', 'POST', { id: 'main', pin: '3141' }, ctx)).token, 'no lockout after many different PINs');
  let parentBad = null; try { await AU.route(envA, '/signin/parent', 'POST', { password: '1234' }, Object.assign({}, ctx, { parentOk: async p => p === 'dad-pass' })); } catch (e) { parentBad = e.status; }
  ok(parentBad === 401, 'the parent password is still required for the parent');
  ok(AU.validPin('1234') && !AU.validPin('123456') && !AU.validPin('12345678'), 'PINs are exactly 4 digits everywhere');
}
ok(home.includes("err.status === 409") && home.includes('You already have a PIN. Type it to sign in.'), 'sign-in screen: a stale "make a PIN" screen switches to "Type your PIN" instead of repeating the error');
ok(!home.includes("Your tutor is not set up for you yet. Ask a parent") && /const kidSelf = PAPT_SESSION\.role === 'student'/.test(home) && home.includes("tx('Set up your tutor')"), 'a signed-in student with no tutor profile sets it up himself (no loop back to sign-in)');
ok(/\$\('pinFields'\)\.hidden = kidSelf; \$\('pinHelp'\)\.hidden = kidSelf; \$\('p-notesBox'\)\.hidden = kidSelf/.test(home), 'the student version hides the parent PIN and the coach notes');
