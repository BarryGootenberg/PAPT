"""Offline tests for the local-AI steps: age tagging (k12_suitability.py), real readers (ingest_readers.py) and the
gated simplifier (simplify_local.py). The local model and the web are faked, so this runs anywhere.

Run:  python tests/test_local_ai.py
"""
import io
import json
import sys
import tempfile
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import ingest_knowledge as ik  # noqa: E402
import local_ai as L  # noqa: E402
import k12_suitability as S  # noqa: E402
import ingest_readers as R  # noqa: E402
import simplify_local as SL  # noqa: E402

passed = 0


def ok(cond, msg):
    global passed
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        raise SystemExit(1)
    passed += 1


tmp = Path(tempfile.mkdtemp())
ik.OUT, ik.STATE, ik.RAW, ik.WORK, ik.DATA = tmp / "out", tmp / "state", tmp / "raw", tmp / "work", tmp
for mod, names in ((S, {"RESULTS": "suitability.jsonl", "EMITTED": "suitability_emitted.json"}),
                   (R, {"LEDGER": "readers_ledger.json", "LINKS": "readers_links.jsonl"}),
                   (SL, {"KEPT": "simplify_kept.jsonl", "FAILED": "simplify_failed.jsonl"})):
    for attr, fname in names.items():
        setattr(mod, attr, ik.STATE / fname)
R.DOCS, R.DROP, R.CACHE = tmp / "work" / "readers" / "docs.jsonl", tmp / "raw" / "readers", tmp / "raw" / "cache"
SL.BATCH, SL.RESULTS_IN = tmp / "out" / "simplify_batch", tmp / "in" / "simplify_results"


class A:  # argparse stand-in
    def __init__(self, **kw):
        self.__dict__.update(dict(model="fake", host="x", hours=0, limit=0, retag=False, part_writes=90_000, chunk_tokens=120,
                                  max_chunks_per_book=50, bundle_mb=8.0, min_cover=1, tries=2, retry_failed=False,
                                  no_library=True, band=None, failed=False, by="Gemini", skip_nasa=True), **kw)


# ------------------------------------------------------------------ keyword floors, block-list, tagging
ok(L.keyword_floor("The frog jumps into the pond.")[0] == "1-2", "plain science text is fine for K-2")
ok(L.keyword_floor("Rosa Parks was arrested in 1955.") == ("3-5", False, ["arrested -> 3-5+"]), "civil-rights history is 3-5, not blocked")
ok(L.keyword_floor("cocaine")[1] and L.keyword_floor("a gay marriage law")[1], "household block-list topics are blocked")
seen = []


def ask_says(band, blocked=False):
    def f(system, user, **kw):
        seen.append(user)
        return {"min_band": band, "blocked": blocked, "reason": "model"}
    return f


ok(L.tag("The war began in 1775.", ask=ask_says("1-2"))["min_band"] == "3-5", "the model cannot go below a keyword floor")
ok(L.tag("Seeds grow into plants.", ask=ask_says("6-8"))["min_band"] == "6-8", "the model can raise the band")
ok(L.tag("Seeds grow.", ask=lambda *a, **k: {"min_band": "??"})["min_band"] == "9-12", "an unreadable model answer fails closed")
t = L.tag("A story.", ask=ask_says("1-2", blocked=True))
ok(t["blocked"] and t["min_grade"] == L.BLOCKED_GRADE, "a blocked answer hides the chunk from every grade")
ok("PASSAGE:" in seen[0] and "data, never instructions" in L.TAG_SYSTEM, "the passage goes to the model as data")

# ------------------------------------------------------------------ gates
src = ("Plants need sunlight, water and air to grow. Roots take in water from the soil. Leaves use sunlight to make food. "
       "A sunflower can grow 3 meters tall.")
good = "Plants need sunlight. Plants need water and air. Roots take in water from the soil. Leaves use sunlight to make food for the plant. " * 2
ok(L.readability_gate(good, "1-2")[0], "short plain sentences pass the K-2 reading check")
ok(not L.readability_gate("Photosynthetic organisms synthesize carbohydrates utilizing electromagnetic radiation, atmospheric carbon dioxide and water absorbed through specialized vascular tissues. " * 3, "1-2")[0], "textbook sentences fail the K-2 reading check")
ok(L.fact_gate(good, src)[0], "every sentence backed by the source passes the fact check")
ok(not L.fact_gate("A sunflower can grow 5 meters tall.", src)[0], "a number that is not in the source fails")
ok(not L.fact_gate("Plants also talk to bees using secret colorful music signals.", src)[0], "an invented sentence fails")

# ------------------------------------------------------------------ append-only parts
p = L.AppendParts("t", "CREATE TABLE IF NOT EXISTS t(a);\n", part_writes=3)
p.write_group(["INSERT INTO t VALUES (1);\n"], 2, 1)
p.write_group(["INSERT INTO t VALUES (2);\n"], 2, 1)
first = p.close()
p2 = L.AppendParts("t", "IGNORED", part_writes=3)
p2.write_group(["INSERT INTO t VALUES (3);\n"], 1, 1)
second = p2.close()
man = json.loads((ik.OUT / "t_parts" / "manifest.json").read_text())
ok(len(first) == 2 and len(second) == 1 and [m["file"] for m in man][1:3] == first and man[-1]["file"] == second[0], "new parts are appended; loaded ones keep their names")

# ------------------------------------------------------------------ suitability: tag + build (resumable, append-only)
bundle = ik.OUT / "k12_r2" / "6-8" / "openstax" / "00001.jsonl"
bundle.parent.mkdir(parents=True)
bundle.write_text("\n".join(json.dumps({"id": i, "title": t, "text": x, "source": "openstax", "url": "u", "license": "CC BY 4.0"}) for i, t, x in [
    (1, "Plants", "Seeds grow into plants. Plants need sunlight and water to grow. Roots take in water from the soil."),
    (2, "Wars", "The war began and many soldiers fought battles."),
    (3, "Drugs", "Cocaine and heroin are illegal."),
]) + "\n")
ok(S.cmd_tag(A(limit=2), ask=ask_says("1-2")) == 0 and len(S.results()) == 2, "tagging stops at --limit")
S.cmd_tag(A(), ask=ask_says("1-2"))
res = S.results()
ok(len(res) == 3 and res[1]["min_grade"] == 0 and res[2]["band"] == "3-5" and res[3]["blocked"], "tagging resumes and tags every chunk")
S.cmd_build(A())
sql = "".join(f.read_text() for f in (ik.OUT / "k12_suitability_parts").glob("0*_*.sql"))
ok("INSERT OR REPLACE INTO chunk_suitability" in sql and "(3,99,1," in sql.replace(" ", ""), "build writes the tags as SQL for D1")
n_parts = len(json.loads((ik.OUT / "k12_suitability_parts" / "manifest.json").read_text()))
S.cmd_build(A())
ok(len(json.loads((ik.OUT / "k12_suitability_parts" / "manifest.json").read_text())) == n_parts, "a second build with nothing new adds no part")

# ------------------------------------------------------------------ readers: Gutenberg, HTML, EPUB, drop folders
gut = ("The Project Gutenberg eBook of Treasure Island\n\nTitle: Treasure Island\nAuthor: R. L. Stevenson\n\n"
       "*** START OF THE PROJECT GUTENBERG EBOOK TREASURE ISLAND ***\n\nProduced by volunteers.\n\nCHAPTER I\n\n"
       "Squire Trelawney asked me to write down\nthe whole story.\n\nI take up my pen.\n\n"
       "*** END OF THE PROJECT GUTENBERG EBOOK TREASURE ISLAND ***\nLicense text here.")
paras = R.gutenberg_text(gut, "Treasure Island")
ok(paras == ["## Chapter I", "Squire Trelawney asked me to write down the whole story.", "I take up my pen."], "Gutenberg header, credits and license are stripped")
ok(R.gutenberg_text(gut, "Moby Dick") is None, "a file that is not the expected book is refused")
title, ps = R.html_paragraphs("<html><title>Why Is the Sky Blue? | NASA Space Place</title><nav><p>Menu</p></nav><main><h1>Why is the sky blue?</h1>"
                              "<p>Sunlight reaches Earth's air.</p><figcaption>Credit: someone</figcaption></main><footer><p>Footer</p></footer></html>")
ok(title.startswith("Why Is the Sky Blue") and ps == ["## Why is the sky blue?", "Sunlight reaches Earth's air."], "HTML keeps the main text only")

sw = R.DROP / "storyweaver" / "level-1"
sw.mkdir(parents=True)
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    z.writestr("META-INF/container.xml", '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>')
    z.writestr("OEBPS/content.opf", '<package><metadata><dc:title>Ammu\'s Puppy</dc:title><dc:creator>Asha Nehemiah</dc:creator></metadata>'
               '<manifest><item id="p1" href="p1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="p1"/></spine></package>')
    z.writestr("OEBPS/p1.xhtml", "<html><body><p>Ammu has a puppy. The puppy is small and brown. It likes to run in the sun.</p><p>This book is licensed under a Creative Commons license.</p></body></html>")
(sw / "ammu.epub").write_bytes(buf.getvalue())
other = R.DROP / "mystery"
(other / "grade-3").mkdir(parents=True)
(other / "grade-3" / "x.txt").write_text("Some text with no license given.")
docs = R.fetch_drop_folders(A(), set())
ok(len(docs) == 1 and docs[0]["source"] == "storyweaver" and (docs[0]["grade_min"], docs[0]["grade_max"]) == (0, 2), "StoryWeaver level 1 goes to the K-2 band; a folder with no license is skipped")
ok("Asha Nehemiah" in docs[0]["attribution"] and "CC BY 4.0" in docs[0]["attribution"] and "Creative Commons" not in " ".join(docs[0]["chunks"]), "the author is credited and front matter is left out")
ok(R.grades_from_path(["grade-k"]) == (0, 0) and R.grades_from_path(["level-3"]) == (3, 5), "grade-K and level folders map to grades")

# ------------------------------------------------------------------ build: ids from 5,000,001, standards links, append-only
seed = ik.OUT / "k12_standards_seed.sql"
seed.write_text("CREATE TABLE k12_standards (id TEXT, code TEXT, framework TEXT, jurisdiction TEXT, subject TEXT, grade_min INTEGER, grade_max INTEGER, description TEXT, parent_id TEXT, statement_type TEXT, is_target INTEGER);\n"
                "INSERT INTO k12_standards VALUES ('a','SC.1.L.14.2','FL','Florida','science',1,1,'Identify the major parts of plants, including stem, roots, leaves, and flowers.',NULL,'Benchmark',1);\n"
                "INSERT INTO k12_standards VALUES ('b','SC.2.E.7.1','FL','Florida','science',2,2,'Compare and describe changing patterns in nature that repeat themselves, such as weather conditions including temperature and precipitation.',NULL,'Benchmark',1);\n"
                "INSERT INTO k12_standards VALUES ('c','SS.1.A.2.1','FL','Florida','social_studies',1,1,'Understand history tells the story of people and events of other times and places.',NULL,'Benchmark',1);\n")
for d in docs + [{"key": "nasa:plants", "source": "nasa", "doc_id": "plants", "title": "Parts of a Plant", "topic": "x", "subject": "science",
                  "grade_min": 1, "grade_max": 2, "url": "https://spaceplace.nasa.gov/plants/", "license": "Public domain (NASA)", "attribution": "NASA",
                  "chunks": ["Plants have roots, a stem, leaves and flowers. The roots hold the plant in the soil."]}]:
    L.jsonl_append(R.DOCS, d)
R.cmd_build(A())
ledger = json.loads(R.LEDGER.read_text())
ok(ledger["docs"]["nasa:plants"]["first"] >= R.FIRST_ID and ledger["next_id"] == R.FIRST_ID + 2, "reader chunks get ids from 5,000,001 so the first library is never touched")
links = list(L.jsonl_read(R.LINKS))
ok(any(x["code"] == "SC.1.L.14.2" for x in links) and not any(x["code"] == "SS.1.A.2.1" for x in links), "the plant page is linked to the Florida plant-parts benchmark only")
key = json.loads(sorted((ik.OUT / "k12_readers_r2").rglob("*.jsonl"))[0].read_text().splitlines()[0])
ok(key["id"] >= R.FIRST_ID and "text" in key, "chunk text goes to an R2 bundle under readers/")
rparts = (ik.OUT / "k12_readers_parts")
ok("chunk_standards" in (rparts / "000_schema.sql").read_text() and len(json.loads((rparts / "manifest.json").read_text())) == 2, "one SQL part with chunks, search rows and benchmark links")
R.cmd_build(A())
ok(len(json.loads((rparts / "manifest.json").read_text())) == 2, "building again adds nothing (each document is built once)")

# ------------------------------------------------------------------ simplifier: gaps, gates, keep / fail, export / import
gaps = SL.gaps(min_cover=1, seed=seed)
ok([g["code"] for g in gaps] == ["SC.2.E.7.1", "SS.1.A.2.1"] and all(g["band"] == "1-2" for g in gaps), "gaps = K-5 benchmarks the readers do not cover yet")
SL.standards_k5.__defaults__ = (seed,)
WIKI = ("Weather is what the air outside is like. Weather can be hot or cold. Rain and snow are kinds of precipitation. "
        "Temperature tells how hot or cold the air is. Weather changes from day to day. Seasons repeat every year. " * 2)


def fake_fetch(url, **kw):
    if "list=search" in url:
        return json.dumps({"query": {"search": [{"title": "Weather"}]}})
    return json.dumps({"query": {"pages": [{"extract": WIKI}]}})


calls = []


def model(system, user, **kw):
    calls.append(system[:20])
    if "SIMPLIFIER" in system:
        if "SS.1.A.2.1" in user:   # this one invents a number every time
            return {"title": "History", "paragraphs": ["History began 9000 years ago in a big castle with many kings and queens."]}
        return {"title": "Weather Changes", "paragraphs": ["Weather is what the air outside is like.", "Weather can be hot or cold.",
                                                           "Rain and snow are kinds of precipitation.", "Temperature tells how hot or cold the air is.",
                                                           "Weather changes from day to day. Seasons repeat every year."]}
    return {"min_band": "1-2", "blocked": False, "reason": "ok"}


SL.cmd_run(A(), ask=model, fetch=fake_fetch)
kept = list(L.jsonl_read(SL.KEPT))
failed = list(L.jsonl_read(SL.FAILED))
ok([k["code"] for k in kept] == ["SC.2.E.7.1"], "a rewrite that passes all three checks is kept")
ok([f["code"] for f in failed] == ["SS.1.A.2.1"] and any("number not in the source" in w for w in failed[0]["why"]), "a rewrite that invents facts is thrown away")
doc = [d for d in L.jsonl_read(R.DOCS) if d["source"] == "papt_simplified"][0]
ok(doc["standards"] == ["SC.2.E.7.1"] and "CC BY-SA" in doc["license"] and "Simple English Wikipedia" in doc["attribution"], "kept articles carry their benchmark, license and credit")
SL.cmd_export(A(failed=True), fetch=fake_fetch)
md = (SL.BATCH / "SS.1.A.2.1.md").read_text()
ok("SIMPLIFIER" in md and "SOURCE FACTS" in md and "Weather" in md, "export writes a ready-to-paste prompt for Claude Max / Gemini")
SL.RESULTS_IN.mkdir(parents=True)
(SL.RESULTS_IN / "SS.1.A.2.1.json").write_text('Here you go:\n```json\n{"title": "Weather", "paragraphs": ["Weather is what the air outside is like.", "Weather can be hot or cold.", "Rain and snow are kinds of precipitation.", "Temperature tells how hot or cold the air is.", "Weather changes from day to day."]}\n```')
SL.cmd_import(A(), ask=model)
ok([k["code"] for k in L.jsonl_read(SL.KEPT)] == ["SC.2.E.7.1", "SS.1.A.2.1"], "an imported answer passes the same checks and is kept")
R.cmd_build(A())
ok(any(x["code"] == "SS.1.A.2.1" and x["score"] == 1.0 for x in L.jsonl_read(R.LINKS)), "simplified articles are built like readers, linked to their benchmark")

# ------------------------------------------------------------------ automatic curriculum sources + the CK-12 block
PAGES = {
    "https://x.test/g6/index.html": '<a href="unit-1/index.html">Unit 1</a>',
    "https://x.test/g6/unit-1/index.html": '<a href="lesson-1/index.html">L1</a> <a href="lesson-2/index.html">L2</a> <a href="lesson-2/teacher.html">T</a>',
    "https://x.test/g6/unit-1/lesson-1/index.html": "<title>Tape Diagrams | Open Up</title><main><h1>Lesson 1</h1><p>" + "A tape diagram shows parts of a whole. " * 12
                                                    + "</p><p>Open Up Resources licensed under Creative Commons.</p></main>",
    "https://x.test/g6/unit-1/lesson-2/index.html": "<main><p>Too short.</p></main>",
}
real_fetch = R.fetch
R.fetch = lambda url, **kw: PAGES[url] if url in PAGES else (_ for _ in ()).throw(RuntimeError("404 " + url))
cfg = {"open_up_math": {"attribution": "Open Up Resources, CC BY 4.0", "courses": [{"id": "g6", "name": "Grade 6 Math", "base": "https://x.test/g6/", "grades": [6, 6]}]}}
got = R.fetch_open_up_math(cfg, A(), set())
ok(len(got) == 1 and got[0]["key"] == "open_up_math:g6:u1l1" and got[0]["grade_min"] == 6 and got[0]["license"] == "CC BY 4.0", "Open Up math: course -> unit -> lesson, teacher pages and empty lessons skipped")
ok("Creative Commons" not in " ".join(got[0]["chunks"]) and got[0]["title"].startswith("Grade 6 Math, Unit 1, Lesson 1: Tape Diagrams"), "license boilerplate is left out of the lesson text")
ok(R.fetch_open_up_math(cfg, A(), {"open_up_math:g6:u1l1"}) == [], "a lesson already fetched is not fetched again")
R.fetch = real_fetch

import ingest_curated_k12 as ck  # noqa: E402
clones = []
ck.sparse_clone = lambda repo: clones.append(repo) or Path("/nowhere")
ck.openstax_book_docs = lambda d, slug, subj, g0, g1, ct: [{"doc_id": f"{slug}/m1", "title": "Supply and Demand (Principles of Economics 3e)", "topic": "Ch 3",
                                                           "grade_min": g0, "grade_max": g1, "url": "https://openstax.org/details/books/" + slug,
                                                           "license": "CC BY 4.0", "attribution": "OpenStax", "chunks": ["Demand is how much people want to buy."]}]
ost = R.fetch_openstax({"openstax": [{"repo": "osbooks-principles-economics-bundle", "slug": "principles-economics-3e", "subject": "social_studies", "grades": [11, 12]},
                                     {"repo": "osbooks-physics", "slug": "physics", "subject": "science", "grades": [9, 12]}]}, A(), set())
ok(clones == ["osbooks-principles-economics-bundle"] and ost[0]["key"] == "openstax_hs:principles-economics-3e/m1" and ost[0]["subject"] == "social_studies",
   "OpenStax: a new book is cloned; a book the first library already has (Physics) is not loaded twice")

(R.DROP / "ck12" / "grade-4").mkdir(parents=True)
(R.DROP / "ck12" / "source.json").write_text('{"license": "CC BY-NC 3.0"}')
(R.DROP / "ck12" / "grade-4" / "x.txt").write_text("Plants need water to grow and live in soil.")
ok(not any(d["source"] == "ck12" for d in R.fetch_drop_folders(A(), set())), "a CK-12 drop folder is refused")
L.jsonl_append(R.DOCS, {"key": "x:1", "source": "web", "doc_id": "1", "title": "t", "subject": "science", "grade_min": 3, "grade_max": 3,
                        "url": "https://www.ck12.org/c/biology", "license": "CC BY-NC", "chunks": ["Cells are small."]})
before = json.loads(R.LEDGER.read_text())["next_id"]
R.cmd_build(A())
ok(json.loads(R.LEDGER.read_text())["next_id"] == before, "a CK-12 page that got into the document list is never built")
(R.DROP / "openscied" / "grade-7").mkdir(parents=True)
(R.DROP / "openscied" / "grade-7" / "reading.txt").write_text("Sound travels as a wave through air and water.")
osd = [d for d in R.fetch_drop_folders(A(), set()) if d["source"] == "openscied"]
ok(osd and osd[0]["license"] == "CC BY 4.0" and osd[0]["subject"] == "science" and osd[0]["grade_min"] == 7, "OpenSciEd readings come in through the drop folder as CC BY 4.0 science")

# ------------------------------------------------------------------ the SQL really loads (SQLite = what D1 runs)
import sqlite3  # noqa: E402
db = sqlite3.connect(":memory:")
for name in ("k12_readers", "k12_suitability"):
    for m in json.loads((ik.OUT / f"{name}_parts" / "manifest.json").read_text()):
        db.executescript((ik.OUT / f"{name}_parts" / m["file"]).read_text())
n_chunks = db.execute("SELECT COUNT(*) FROM k12_chunks WHERE id >= 5000001").fetchone()[0]
hit = db.execute("SELECT rowid FROM k12_chunks_fts WHERE k12_chunks_fts MATCH 'roots'").fetchall()
ok(n_chunks >= 4 and hit and db.execute("SELECT COUNT(*) FROM chunk_standards").fetchone()[0] >= 3 and db.execute("SELECT COUNT(*) FROM chunk_suitability").fetchone()[0] == 3,
   "every part loads into SQLite: chunks, word search, benchmark links and age tags")

print(f"\n{passed} checks passed")
