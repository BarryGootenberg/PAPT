# PAPT (shown to users as Tutr)

A private AI tutor app for one 7th grader. The tutor never does homework: it checks work the student already did, gives hints, teaches, and runs a boss fight at the end.

## What is in this repo

| File | What it is |
|---|---|
| `index.html` | The app (served by GitHub Pages) |
| `bossfight.html`, `art/` | Boss Fight practice arena and its artwork |
| `404.html` | Turns short invite links (`/i/<code>`) into the app's claim screen |
| `relay/guests.js` | Guest passes: single-claim invites with a clock and a call cap |
| `relay/worker.js` | The relay. Paste it into a Cloudflare Worker. It holds the secrets and talks to Claude |
| `relay/knowledge.js` | Dictionary + big encyclopedia routes for the relay (D1 `KB`, R2 `ENC`) |
| `scripts/ingest_knowledge.py` | Builds and uploads the dictionary (and, optionally, a Simple Wikipedia dump) |
| `scripts/ingest_curated_k12.py` | Builds and uploads the curated K-12 library, practice items and standards tree |
| `relay/k12.js` | K-12 library search, standards, practice and live Wikipedia summaries for the relay |
| `discover.js` | The Encyclopedia's Discover list: 480+ hand-picked topics; a fresh set every day, each opened live through `/wiki/more` |
| `lingo.html` | Digital Lingo: one hub for slang, shorthand, symbols and keyboard shortcuts (Windows / Mac / Chromebook), with search and one-tap copy. Data in `shorthand-data.js` (`SHORTCUTS`) |
| `tests.html` | My Tests: the student's test calendar. Add a test (subject, kind, date, what's on it, up to 6 photos of the material); Tutr reads the photos and makes a study plan; "Study now" opens the tutor in test-prep mode. Parents see it all under Upcoming tests in the Parent Center. Relay: `relay/tests.js` (D1 binding MDB) |
| `art/ui/`, `art/brand/` | UI v3 3D icons (WebP) and the Tutr logo. App icons: `art/icon-*.png`, `favicon.ico`. Use Tutr™ (not ®) until the trademark is registered |
| `stt.js` | Voice input for the chat box: 🎤 next to Send, speech recognized on the device only (Chrome/Edge 139+, EN/ES/HE), fills the box and never sends by itself. No audio leaves the device; hidden where on-device isn't possible. Test: `tests/stt.test.mjs` |

## What must never be in this repo

API keys, the family code, GitHub tokens, the student's profile, homework photos, or session results. Secrets live only in the Cloudflare Worker's settings. Results live only in the private `PAPT-data` repo.

## Relay settings (Cloudflare > Worker > Settings > Variables and Secrets)

| Name | Type | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | Secret | Anthropic API key |
| `FAMILY_CODE` | Secret | A long code only the parent knows |
| `GITHUB_TOKEN` | Secret | Fine-grained token, `PAPT-data` only, Contents: Read and write |
| `ALLOWED_ORIGIN` | Text | `https://barrygootenberg.github.io` |
| `DATA_REPO` | Text | `BarryGootenberg/PAPT-data` |
| `MODEL` | Text, optional | Default `claude-sonnet-5-5` |
| `STUDENT_AREA` | Secret, optional | The school district, e.g. the county. Kept out of this public repo |
| `DAILY_LIMIT` | Text, optional | Messages per day, default 300 (needs a KV binding named `KV`) |
| `GOOGLE_TTS_KEY` | Secret, optional | Google Cloud API key, restricted to **Cloud Text-to-Speech API** only. Turns on the natural voice |
| `TTS_VOICE` | Text, optional | Chirp 3: HD voice for all languages, default `Achird`. `TTS_VOICE_EN`, `TTS_VOICE_ES`, `TTS_VOICE_HE` override one language |
| `TTS_MONTHLY_CHARS` | Text, optional | Characters sent to Google per month before switching to device voices. Default 900000 (Google's free tier is 1,000,000) |
| `STUDENT_GRADE` | Text, optional | Grade for library search and the skill list, 0 (K) to 12. Default 7. The grade picked on the Parent screen (saved in KV) wins over this |
| `STANDARDS_JURISDICTION` | Text, optional | State whose standards feed the skill list. Default `Florida` |
| `WIKI_CONTACT` | Text, optional | Contact (URL or email) sent to Wikipedia in the User-Agent. Default: `ALLOWED_ORIGIN` |

## Guest passes (Tutr invites)

`relay/guests.js`, table `guest_passes` in D1 `papt-mastery` (binding `MDB`, made on first use; also `migrations/0002_guest_passes.sql`). Parent Center → **Invites & guest passes**: pick a label, 2h / 24h / 48h / 7d, a tutor-call cap (default 150), a grade and the tutor's language, and copy the link `…/i/<6-char code>`. Everything about the pass lives on the relay; the link holds only the code.

- `404.html` turns `…/i/<code>` into `…/?i=<code>`; the app POSTs `/guest/claim` and wipes the code from the address bar. A plain link open (chat-app previews) claims nothing.
- One atomic UPDATE claims it: the clock starts then, a random token is minted and only its SHA-256 is stored. A second device gets "already claimed".
- Guest calls send `x-guest` instead of the family code (a guest never gets it). Every call is checked against the hash, `expires_at`, the status and the cap; `/chat`, `/wrapup`, `/quiz` and new (uncached) voice clips count. Past a limit: `403 { "error": "guest_expired" }` and the app locks.
- Guests run as `guest_<code>` with no data repo, no Skill Rematch tables, no family district and no household daily-message count, so nothing reaches the kids' progress, mistake logs or weekly reports. Parent screens, profile writes and PIN routes are refused.
- Opened on a family device, the family's own sign-in is put aside and comes back with "Back to my Tutr" when the pass ends.
- Rows are deleted 7 days after a pass ends (weekly cron, and each time the parent opens the list).

## The Hideout (life skills + Earned Break)

`hideout.html` + `hideout-engine.js` + `relay/hideout.js` (D1 `papt-mastery`, binding `MDB`, tables made on first use). A loft that fills up as kids learn real-life skills, with its own section on the home screen. **No XP, Power or Health.** Open any time by default; the Parent Center can set a daily limit and can switch on earned breaks (20 min of work → 5 min break). Hideout minutes and schoolwork minutes are counted per day on the relay (idle time never counts); the 2nd day in a week with more Hideout than schoolwork sends the parent one note, and the weekly report lists them. Lessons are static files in `life-skills/` (one JSON per skill, one stateful SVG per object, six interaction types), so no AI runs while kids play. **215 skills, 435 stars, 7 stations** (Kitchen, Fixer, Home Base, Money, Work & Social, Survival & Safety, Self-Care). Real-world quests wait for the parent's ✅; resume text stays in the browser. Import a content writer's reply with `node scripts/import-life-skills.mjs reply.md` (splits the `### FILE:` blocks, lists `_flag` notes in `life-skills/FLAGS.md`, keeps scene briefs in `life-skills/briefs/`, then runs the checker); check content any time with `node scripts/check-life-skills.mjs`. Spec: the project doc `tutr-hideout-life-skills-spec.md`.

## Skill Rematch (Mistake-to-Mastery, Phase 1)

`relay/mastery.js` with D1 `papt-mastery` (binding `MDB`, tables made on first use; see `migrations/0001_mastery.sql`). The tutor logs real misses on his own work with a hidden `log_mistake` tool. Concept and procedure misses go to a skill queue; at 3 queued skills, or 2 at "Done for today", a **Skill Rematch** card appears on the home page. Each question is a fresh twin (library practice item first, otherwise written by the model with math answers computed by the relay). Answers never leave the relay; the relay checks them. A win is an FSRS review plus a bonus hit on the weekly Raid Boss. The parent screen has an audit of the latest twins and tags (👍/👎) and the tunable settings. If a D1 write fails, the event waits in KV and is written on the next request. Spec: the PAPT project doc `papt-mistake-to-mastery-spec.md`.

## Natural voice

`relay/tts.js` reads text with Google's Chirp 3: HD voices in English, Spanish and Hebrew. Every clip is saved in the R2 bucket `papt-tts` (binding `TTS`) and replayed from there for free. A monthly character count in KV stops calls to Google at `TTS_MONTHLY_CHARS`, so the free tier is never passed; Google has no monthly cap of its own. Until the 1st, and whenever the relay can't make a clip, the app uses the device voices. The parent gets one inbox note when the month's allowance runs out.

## K-12 knowledge stack

The tutor's `look_up` tool now has a **library** shelf (tried first for anything from school) and a live **encyclopedia** shelf.

| Piece | Source | Grade info | License |
|---|---|---|---|
| Textbook chunks (~500 tokens) | 16 OpenStax books: Prealgebra, Elementary/Intermediate Algebra, Precalculus, Statistics, Physics, Concepts of Biology, Biology for AP, Chemistry, Astronomy, U.S. History, Life Liberty and the Pursuit of Happiness, World History 1-2, American Government, Intro to Python | per book (6-8 or 9-12) | mostly CC BY-NC-SA 4.0; Physics, Statistics, Life Liberty: CC BY 4.0 |
| Short lessons + practice questions | ScienceQA (text-only questions) | native `grade1`..`grade12` | CC BY-NC-SA 4.0 |
| Word problems | GSM8K | banded K-5 / 6-8 by a step-count heuristic | MIT |
| Web explanations | FineWeb-Edu `sample-10BT`, score >= 4, kid-safety filter, max 1,500 per subject and band | reading level (Flesch-Kincaid) | ODC-By; each page keeps its own copyright (URL stored) |
| Standards tree | Learning Commons Knowledge Graph: Florida + Multi-State (Common Core, NGSS) | per standard | CC BY 4.0 |
| Live facts | Wikipedia REST `page/summary` with a contact User-Agent, cached a day | - | CC BY-SA 4.0 |

`hendrycks/competition_math` is **not** used: Hugging Face disabled it after a DMCA takedown. Several sources are NonCommercial: fine for family use, check again before PAPT is sold.

Storage: D1 `papt-k12` (binding `K12`) holds the chunk index (contentless FTS5), practice items and standards; R2 `papt-knowledge` (binding `KR2`) holds chunk text as `{grade_band}/{source}/00001.jsonl` bundles. Search filters by each chunk's grade range around `STUDENT_GRADE` (text setting, default 7). Skill tracking (FSRS) takes its SKILL LIST from the standards tree for that grade and accepts any real benchmark code from another grade, so a 5th-grade gap is tracked under its real code. `STANDARDS_JURISDICTION` (default `Florida`) picks the state.

Optional: `python scripts/ingest_curated_k12.py vectorize` adds meaning-based search (Vectorize + Workers AI). The free plan stores about 13,000 chunks, so it embeds the textbooks first and stops at 12,000; then uncomment the `[[vectorize]]` and `[ai]` blocks in `wrangler.toml`.

The Simple Wikipedia dump (`ingest_knowledge.py encyclopedia`) is now optional; live Wikipedia covers what the library doesn't.

## Children (Who's learning?)
One household, one family code. Children are added, changed and archived on the Parent screen (parent password), under Children.
Each device picks its child once in "Who's learning?" (the parent password is needed to switch). The app only sends the child's id
(`x-profile-id`); the relay looks up the grade (K-12) and any subject Level itself on every request (`relay/profiles.js`, KV key
`profiles`). The first child was made from the old grade setting and keeps the existing files; every other child's progress lives
under `kids/<id>/` in the data repo and under their own `student_id` in D1. Reading bands: K-2 = `1-2`, `3-5`, `6-8`, `9-12`.

## K-12 content on the PC ($0): readers, simplifier, age tags
Double-click `scripts\library-k5.bat` on Cryptoranium (needs Ollama with the local model; set `PAPT_LOCAL_MODEL` if its name differs).
- `scripts/ingest_readers.py`: real readers and curriculum, only from sources whose license allows AI use. Automatic: OpenStax
  high school books (College Algebra, Biology 2e, Principles of Economics, on top of the first library's Precalculus, Physics,
  Chemistry, U.S. History...), Open Up Resources math (Illustrative Math 6-8, HS Algebra 1, Geometry, Algebra 2; CC BY 4.0),
  Project Gutenberg, Standard Ebooks, NASA Space Place / Climate Kids. Manual drop folders in `data/raw/readers/`: Core Knowledge
  PDFs and StoryWeaver ePubs (K-5), OpenSciEd readings (6-8, free registration). All linked to Florida benchmarks.
  CK-12 is never used (its Terms of Use forbid AI use): no fetcher, and a CK-12 folder or page is refused.
- `scripts/simplify_local.py`: K-5 Science / Social Studies benchmarks still uncovered get a rewrite of Simple Wikipedia / OpenStax facts,
  kept only if it passes the reading-level, fact and age checks. `export` / `import` hand hard K-2 topics to Claude Max or Gemini.
- `scripts/k12_suitability.py`: tags every chunk with the youngest band that may see it (or blocked). The relay hides chunks above the
  child's band, blocked chunks from everyone, and untagged chunks from K-5 until they are tagged. The Encyclopedia is not age-filtered.
Tests: `tests/profiles.test.mjs`, `python tests/test_local_ai.py`.

## Big library (dictionary + encyclopedia)

The Encyclopedia page searches a big library through the relay once its data is loaded. Until then it just shows the hand-written entries.

- **Dictionary**: Wiktionary via Kaikki, US English only (US pronunciation, no British-only senses, no vulgar or offensive senses). D1 table `dictionary`.
- **Encyclopedia**: all of Simple English Wikipedia (about 7th-grade reading level), plus full-Wikipedia articles picked for Math, Science, US/World History, Civics and Computer Science. Titles and summaries are searched with D1 FTS5. Full articles (Markdown + ~500-token chunks) sit in R2 bucket `papt-encyclopedia`, packed into ~8 MB bundles. D1 keeps each article's byte range, so opening one is a single R2 read.
- Text is CC BY-SA 4.0; the article page credits Wikipedia and links to the source.

**Easiest:** double-click `scripts\library-setup.bat`. It installs what it needs, builds the K-12 stack and the dictionary, uploads to R2, loads the first day of D1 and (if you say Y) adds a nightly Windows task, "PAPT library nightly load", that keeps loading until it's all in (standards, practice, library, dictionary) and then deletes itself. Log: `data\state\nightly.log`.

Or by hand: build and load it from this folder (Python 3.11+, Node, `npx wrangler login` done once):

```
pip install requests pyarrow huggingface_hub orjson
python scripts/ingest_knowledge.py dictionary
python scripts/ingest_knowledge.py encyclopedia --workers 12
python scripts/ingest_knowledge.py upload-r2
python scripts/ingest_knowledge.py upload-d1 --what dictionary
python scripts/ingest_knowledge.py upload-d1 --what encyclopedia
```

**D1 free plan writes only 100,000 rows a day.** `upload-d1` loads at most ~90,000 a day (counted per UTC day, across runs), then stops and says so. Run it again after 8 PM Florida time (midnight UTC) and it continues where it left off. `--what all` does the dictionary first, then the encyclopedia. Nothing is ever charged. On Workers Paid, add `--daily-row-budget 0` to load it all at once.

Every step can be re-run safely after a crash: downloads resume, finished Wikipedia shards are skipped, and uploaded parts are remembered in `data/state/`.

## Orbital Drop (a second game around the Boss Fight rounds)

Picked on the **Game** step of `bossfight.html` (or opened with `bossfight.html?mode=orbit`; Home has a 🚀 link). Same rounds, hints, sticky notes, mistake logging, review ratings, XP, Health and raid hits as Boss Fight: only the picture above the question changes (`ORBIT()` hooks in `clash`, `playSound`, `enterFinal` and the end screen). Each right answer lifts the rocket through the troposphere, stratosphere, mesosphere and thermosphere to 100 km, with one short fact per layer; shields are shown as fuel cells. A won launch opens the skydive (`orbit-drop.js`): the World Atlas's local Blue Marble tiles on a MapLibre globe (no live tiles), tap a country to aim or jump anywhere, steer with arrow keys / WASD or a finger, outfit change at 60, 15 and 2 km, parachute, then a landing card that opens that country in the Atlas. The fight is saved before the jump. Orbital Drop wins never unlock final boss forms (`fight.orbit` in `relay/progress.js`).

- **Pilots** come from the existing art: `scripts/extract_characters.py` cuts the 30 fighters and 12 final bosses out of `art/c-*` and `art/b-*` (rembg's anime model, CPU) into `assets/characters/*.webp` + `manifest.json` (name, kind, face point, which picture edges the character runs off). `art/` is never written. Locked fighters stay locked as pilots. Check `assets/characters/FLAGS.md`; fix face points in `scripts/character-faces.json` and re-run.
- **`character-animator.js`**: one rAF loop, transform + `--tilt/--vx/--vy` only; states `idle`, `skydive`, one-shots `boost`, `peel`, `land`; honors reduced motion.
- **Art**: `art/od-*.webp` (rocket, flame, 4 diver outfits, parachute, cloud, aurora, game card). Test: `tests/orbit.test.mjs`.

## World Atlas globe (v1.5, Slice A)

`atlas-globe.js` draws a 3D globe with MapLibre GL JS v5 (`vendor/maplibre`, BSD-3). Everything it loads is in this repo: satellite tiles `atlas/tiles/bluemarble/{z}/{x}/{y}.webp` (zoom 0–5, made by `scripts/build-atlas-tiles.py` from a NASA Blue Marble world image, public domain), place names `atlas/labels/ne_places.geojson` (`scripts/build-atlas-labels.py`, Natural Earth, public domain) and Noto Sans letters `atlas/fonts/` (OFL, pre-built by Protomaps). No WebGL, or no tiles within 3 seconds: the flat d3 map stays. The 🗺️ Flat map / 🌍 Globe button is remembered on the device. Spec: the PAPT project doc `papt-atlas-v1.5-spec.md`.
