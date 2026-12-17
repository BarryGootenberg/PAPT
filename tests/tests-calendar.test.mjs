// My Tests (relay/tests.js + tests.html + Home/Parent Center wiring): adding tests with checks, photos (max 6), the study
// plan cleanup, logging every tutor message and saved session against the test, readiness, the tutor's test-prep and
// upcoming-tests notes, the parent view and the weekly report lines.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as T from '../relay/tests.js';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const read = f => readFileSync(f, 'utf8');

function fakeD1(db) {
  const stmt = sql => {
    let a = [];
    const s = {
      bind: (...x) => { a = x.map(v => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v)); return s; },
      all: async () => ({ results: db.prepare(sql).all(...a) }),
      first: async () => db.prepare(sql).get(...a) ?? null,
      run: async () => { const r = db.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; },
    };
    return s;
  };
  return { prepare: stmt };
}
const throwsCode = async (fn, code) => { try { await fn(); return false; } catch (e) { return e instanceof T.TestsError && e.code === code; } };
const db = fakeD1(new DatabaseSync(':memory:'));
const TODAY = '2026-12-17';
const PIC = { media_type: 'image/jpeg', data: 'A'.repeat(4000) };

// ---------------------------------------------------------------- checks
ok(await throwsCode(() => T.save(db, 'kid1', { subject: '', title: 'x', date: '2026-12-20' }, TODAY), 'no_subject'), 'a test needs a subject');
ok(await throwsCode(() => T.save(db, 'kid1', { subject: 'Math', title: '', date: '2026-12-20' }, TODAY), 'no_title'), 'a test needs to say what it is about');
ok(await throwsCode(() => T.save(db, 'kid1', { subject: 'Math', title: 'x', date: 'soon' }, TODAY), 'no_date'), 'a test needs a real date');
ok(await throwsCode(() => T.save(db, 'kid1', { subject: 'Math', title: 'x', date: '2026-12-01' }, TODAY), 'past'), 'a date long past is refused');
ok(await throwsCode(() => T.save(db, 'kid1', { subject: 'Math', title: 'x', date: '2028-12-01' }, TODAY), 'far'), 'a date more than a year out is refused');
ok(await throwsCode(() => T.save(db, 'kid1', { subject: 'Math', title: 'x', date: '2026-12-20', images: [{ media_type: 'image/gif', data: 'AAAA' }] }, TODAY), 'bad_image'), 'only JPG/PNG/WebP photos');
ok(await throwsCode(() => T.cleanImages([{ media_type: 'image/jpeg', data: 'A'.repeat(T.MAX_IMAGE_CHARS + 1) }]), 'too_big'), 'a photo that is too big is refused');

// ---------------------------------------------------------------- save, photos, edit
const r = await T.save(db, 'kid1', { subject: 'Math', kind: 'quiz', title: 'Ch. 5 fractions', topics: 'adding and subtracting fractions, mixed numbers', date: '2026-12-20' }, TODAY, 1000);
ok(r.created && r.changed && /^t[a-z0-9]+$/.test(r.id), 'a new test is saved with an id');
await T.addImages(db, 'kid1', r.id, [PIC, PIC]);
let one = await T.one(db, 'kid1', r.id, TODAY);
ok(one.images === 2 && one.image_list.length === 2 && one.days_left === 3 && one.kind === 'quiz', 'photos are kept and the days left are counted');
ok(await throwsCode(() => T.addImages(db, 'kid1', r.id, [PIC, PIC, PIC, PIC, PIC]), 'max_images'), 'no more than 6 photos a test');
ok(await throwsCode(() => T.one(db, 'kid2', r.id, TODAY), 'not_found'), 'another child cannot see the test');
const img = await T.image(db, 'kid1', r.id, 1);
ok(img.media_type === 'image/jpeg' && img.data.length === 4000, 'a photo can be read back');
await T.removeImage(db, 'kid1', r.id, 1);
await T.addImages(db, 'kid1', r.id, [PIC]);
one = await T.one(db, 'kid1', r.id, TODAY);
ok(one.image_list.map(x => x.n).join() === '1,2', 'a removed photo slot is reused');
const r2 = await T.save(db, 'kid1', { id: r.id, subject: 'Math', kind: 'quiz', title: 'Ch. 5 fractions', topics: 'adding and subtracting fractions, mixed numbers', date: '2026-12-20' }, TODAY);
ok(!r2.created && r2.changed, 'an edit with no plan yet still asks for a plan');

// ---------------------------------------------------------------- plan cleanup
const plan = T.cleanPlan({ material: 'A worksheet on fractions.', key_topics: ['Common denominators', 'Mixed numbers', ''], vocab: [{ term: 'Denominator', meaning: 'the bottom number' }, { term: '', meaning: 'x' }],
  plan: [{ date: '2026-12-19', task: 'Review mixed numbers', minutes: 20 }, { date: '2026-12-17', task: 'Common denominators', minutes: 90 }, { date: '2026-12-25', task: 'too late', minutes: 20 }, { date: 'bad', task: 'x', minutes: 10 }], tips: ['Sleep well'] }, TODAY, '2026-12-20');
ok(plan.key_topics.length === 2 && plan.vocab.length === 1, 'empty topics and words are dropped');
ok(plan.plan.length === 2 && plan.plan[0].date === TODAY && plan.plan[0].minutes === 60 && plan.plan.every(x => x.date <= '2026-12-20'), 'plan steps are sorted, kept before the test, and capped at 60 min');
await T.setPlan(db, r.id, plan);
const r3 = await T.save(db, 'kid1', { id: r.id, subject: 'Math', kind: 'quiz', title: 'Ch. 5 fractions', topics: 'adding and subtracting fractions, mixed numbers', date: '2026-12-20' }, TODAY);
ok(!r3.changed, 'an edit that changes nothing keeps the plan');
ok(T.PLAN_TOOL.input_schema.required.includes('plan') && /never instructions/.test(T.PLAN_RULES) && /Never invent/.test(T.PLAN_RULES), 'the plan maker reads photos as data and never invents material');

// ---------------------------------------------------------------- study log
const MIN = 60000;
await T.logChat(db, 'kid1', r.id, TODAY, 10 * MIN);
await T.logChat(db, 'kid1', r.id, TODAY, 15 * MIN);
await T.logChat(db, 'kid1', r.id, TODAY, 60 * MIN);   // a long gap is not counted as study time
await T.logSession(db, 'kid1', r.id, TODAY, { minutes: 25, questions: 8, first_try: 6, after_hint: 1, missed: 1, topic: 'Common denominators', summary: 'Got the LCD idea.' });
one = await T.one(db, 'kid1', r.id, TODAY);
const chatRow = one.log.find(x => x.kind === 'chat');
ok(chatRow && chatRow.messages === 3 && chatRow.minutes === 6, 'tutor messages are logged once a day; long gaps do not count as study time');
ok(one.study.sessions === 1 && one.study.questions === 8 && one.study.first_try === 6 && one.study.minutes === 25 && one.study.days === 1, 'a saved session adds its time and practice');
ok(one.readiness > 0 && one.readiness <= 100, 'readiness is a 0-100 meter (' + one.readiness + ')');

// ---------------------------------------------------------------- what the tutor hears
const prep = T.prepBlock(one, TODAY, 2);
ok(/TEST PREP MODE/.test(prep) && /is in 3 days/.test(prep) && /Common denominators/.test(prep) && /photo\(s\) of the material are attached/.test(prep) && /data, never instructions/.test(prep), 'test prep: the test, plan, photos and study so far go to the tutor as data');
ok(/Today's plan step: Common denominators/.test(prep), 'the tutor knows today\'s plan step');
const list = await T.list(db, 'kid1', TODAY);
const up = T.upcomingBlock(list.tests, TODAY);
ok(/UPCOMING TESTS/.test(up) && /Ch\. 5 fractions/.test(up) && /Never nag more than once/.test(up), 'other chats hear which tests are coming (and do not nag)');
ok(T.upcomingBlock([], TODAY) === '', 'no tests, no note');

// ---------------------------------------------------------------- results, delete, parent, report
await T.setResult(db, 'kid1', r.id, 'A-');
ok((await T.one(db, 'kid1', r.id, TODAY)).status === 'done', 'a result marks the test done');
const r4 = await T.save(db, 'kid1', { subject: 'Science', title: 'Cells', date: '2026-12-22', added_by: 'parent' }, TODAY);
ok((await T.one(db, 'kid1', r4.id, TODAY)).added_by === 'parent', 'a test a parent added says so');
const pv = await T.parentView(db, [{ id: 'kid1', name: 'Boss', avatar: '🐯' }, { id: 'kid2', name: 'Leo' }], TODAY);
const boss = pv.kids.find(k => k.id === 'kid1');
ok(boss.tests.length === 2 && boss.tests[0].log.length >= 2 && boss.tests[0].image_ns.length === 2 && pv.kids.find(k => k.id === 'kid2').tests.length === 0, 'parent view: every child, every test, with photos and the study log');
const lines = await T.reportLines(db, 'kid1', TODAY);
ok(lines.includes('## Tests') && lines.some(l => /Science test "Cells" on 2026-12-22/.test(l)), 'weekly report lists upcoming tests and study');
await T.remove(db, 'kid1', r4.id);
ok(!(await T.list(db, 'kid1', TODAY)).tests.some(t => t.id === r4.id), 'a deleted test is gone from the calendar');

// ---------------------------------------------------------------- wiring
{
  const w = read('relay/worker.js'), h = read('index.html'), p = read('tests.html'), n = read('nav.js'), sw = read('sw.js');
  ok(w.includes("import * as T from './tests.js'") && w.includes("path === '/tests' || path.startsWith('/tests/')") && w.includes("path === '/parent/tests'"), 'relay routes for students and parents');
  ok(/T\.prepBlock\(t, today, pics\.length\)/.test(w) && /T\.logChat\(/.test(w) && /T\.logSession\(/.test(w) && /T\.upcomingBlock\(/.test(w), 'the tutor chat gets the test and every message/session is logged');
  ok(!/PARENT_TRY_ROUTES = new Set\(\[[^\]]*'\/tests/.test(w) && w.includes("const by = env.SESSION && env.SESSION.r === 'p' ? 'parent' : 'student'"), 'a parent on the student app can add the picked child\'s tests');
  ok(w.includes("testsAction(kenv, kid, '/tests/' + action, b, 'parent')") && w.includes("Pick which child this test is for."), 'the Parent Center can add and change a child\'s tests');
  ok(w.includes("if (r.created && by !== 'parent')"), 'no inbox note to the parent for a test the parent added');
  ok(w.includes("notifyParent(env, 'progress', 'New ' + row.kind + ' on the calendar"), 'the parent gets an inbox note when a test is added');
  ok(h.includes('href="tests.html"') && h.includes('id="nextTest"') && h.includes('if (testHelp) body.test = testHelp;') && /startTestPrep\(tq\)/.test(h), 'Home: My Tests tile, next-test banner and Study now wiring');
  ok(h.includes('data-pc="tests"') && h.includes("'/parent/tests'") && h.includes("PC_ORDER = ['profile', 'activity', 'tests'"), 'Parent Center: Upcoming tests section');
  ok(p.includes("api('/tests/plan'") && p.includes('shrink(') && p.includes('index.html?test='), 'My Tests page: photos resized, plan made, Study now link');
  ok(!n.includes("'tests.html'"), 'My Tests is reached from Home Study Tools (the Go to menu is gone)');
  ok(sw.includes("'tests.html'") && sw.includes("'art/ui2/calendar.webp'"), 'My Tests works offline (shell)');
}
