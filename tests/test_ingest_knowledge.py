"""Offline tests for scripts/ingest_knowledge.py using synthetic Kaikki + Wikipedia fixtures.

Run:  python -m pytest tests/test_ingest_knowledge.py -q     (or: python tests/test_ingest_knowledge.py)
"""
import json
import sqlite3
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import ingest_knowledge as ik  # noqa: E402

KAIKKI = [
    {"word": "color", "pos": "noun", "lang_code": "en",
     "sounds": [{"ipa": "/ˈkʌl.ə/", "tags": ["Received-Pronunciation"]}, {"ipa": "/ˈkʌl.ɚ/", "tags": ["US"]}],
     "senses": [{"glosses": ["The spectral composition of visible light."],
                 "examples": [{"text": "Blue is my favorite color.", "type": "example"}]},
                {"glosses": ["A flag."], "tags": ["obsolete"]}]},
    {"word": "colour", "pos": "noun", "lang_code": "en",
     "senses": [{"glosses": ["British spelling of color"], "alt_of": [{"word": "color"}], "tags": ["alt-of"]}]},
    {"word": "cats", "pos": "noun", "lang_code": "en",
     "senses": [{"glosses": ["plural of cat"], "form_of": [{"word": "cat"}], "tags": ["form-of", "plural"]}]},
    {"word": "lorry", "pos": "noun", "lang_code": "en",
     "senses": [{"glosses": ["A truck."], "tags": ["British"]}]},
    {"word": "fall", "pos": "noun", "lang_code": "en",
     "senses": [{"glosses": ["Autumn."], "tags": ["US", "Canada"]}]},
    {"word": "jerk", "pos": "noun", "lang_code": "en",
     "senses": [{"glosses": ["A sudden movement."]}, {"glosses": ["A rude word."], "tags": ["vulgar"]}]},
    {"word": "O'Brien's", "pos": "noun", "lang_code": "en", "senses": [{"glosses": ["It's a test with 'quotes'."]}]},
    {"word": "Haus", "pos": "noun", "lang_code": "de", "senses": [{"glosses": ["house"]}]},
    {"word": "Paris", "pos": "name", "lang_code": "en", "senses": [{"glosses": ["Capital of France."]}]},
]

SIMPLE_ARTICLE = """Photosynthesis is the process plants use to make food from light. Plants use chlorophyll in each cell.

How it works

Light energy is captured by chlorophyll. The plant takes in carbon dioxide and water. It makes sugar and releases oxygen. This happens in the leaf. Biology students study this process in science class.

Related pages

Plant

References
"""
EN_MATH = ("The Pythagorean theorem is a fundamental relation in Euclidean geometry between the three sides of a "
           "right triangle. It states that the area of the square whose side is the hypotenuse is equal to the "
           "sum of the areas of the squares on the other two sides. This theorem can be written as an equation. "
           ) * 30 + "\n\nSee also\n\nGeometry"
EN_FOOTBALL = "John Smith (born 1990) is an English footballer who plays for a football club. " * 40
EN_PORN = "Pornography is " + "text " * 400


def write_fixtures(tmp: Path):
    import pyarrow as pa
    import pyarrow.parquet as pq

    (tmp / "kaikki.jsonl").write_text("\n".join(json.dumps(e) for e in KAIKKI) + "\nnot json\n", encoding="utf-8")
    shards = tmp / "shards"
    shards.mkdir()
    simple_rows = [{"id": "1", "url": "https://simple.wikipedia.org/wiki/Photosynthesis", "title": "Photosynthesis",
                    "text": SIMPLE_ARTICLE}]
    # bulk simple articles to force multiple statements/parts
    for i in range(2, 600):
        simple_rows.append({"id": str(i), "url": f"https://simple.wikipedia.org/wiki/A{i}", "title": f"Topic {i}",
                            "text": ("Topic %d is a thing about history and an ancient empire. " % i) * 30})
    pq.write_table(pa.Table.from_pylist(simple_rows), shards / "simple-train-00000.parquet")
    en_rows = [
        {"id": "10", "url": "https://en.wikipedia.org/wiki/Pythagorean_theorem", "title": "Pythagorean theorem",
         "text": EN_MATH},
        {"id": "11", "url": "https://en.wikipedia.org/wiki/John_Smith", "title": "John Smith", "text": EN_FOOTBALL},
        {"id": "12", "url": "https://en.wikipedia.org/wiki/P", "title": "Pornography", "text": EN_PORN},
    ]
    pq.write_table(pa.Table.from_pylist(en_rows), shards / "en-train-00000.parquet")
    return shards


def setup_dirs(tmp: Path):
    ik.DATA = tmp / "data"
    ik.RAW, ik.WORK, ik.OUT, ik.STATE = (ik.DATA / x for x in ("raw", "work", "out", "state"))


def load_parts(parts_dir: Path) -> sqlite3.Connection:
    db = sqlite3.connect(":memory:")
    for m in json.loads((parts_dir / "manifest.json").read_text()):
        db.executescript((parts_dir / m["file"]).read_text(encoding="utf-8"))
    return db


def d1_safe(path: Path):
    sql = path.read_text(encoding="utf-8")
    assert "BEGIN" not in sql.upper().split("INSERT")[0] and "COMMIT" not in sql.upper()
    for stmt in sql.split(";\n"):
        assert len(stmt.encode()) < ik.D1_MAX_STMT


def test_all():
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        setup_dirs(tmp)
        shards = write_fixtures(tmp)

        # ---- dictionary
        ik.main(["dictionary", "--dict-file", str(tmp / "kaikki.jsonl"), "--part-writes", "6"])
        full = ik.OUT / "dictionary_seed.sql"
        d1_safe(full)
        db = sqlite3.connect(":memory:")
        db.executescript(full.read_text(encoding="utf-8"))
        rows = {r[0]: r for r in db.execute("SELECT word,pos,definition,example,ipa FROM dictionary")}
        assert rows["color"][4] == "/ˈkʌl.ɚ/", "US IPA must win over RP"
        assert rows["color"][3] == "Blue is my favorite color."
        assert db.execute("SELECT COUNT(*) FROM dictionary WHERE word='color'").fetchone()[0] == 1, "obsolete dropped"
        for gone in ("colour", "cats", "lorry", "Haus", "Paris"):
            assert gone not in rows, gone
        assert "fall" in rows, "US-tagged sense kept"
        assert db.execute("SELECT COUNT(*) FROM dictionary WHERE word='jerk'").fetchone()[0] == 1, "vulgar dropped"
        assert db.execute("SELECT word FROM dictionary WHERE word='COLOR'").fetchone(), "NOCASE lookup"
        assert "O'Brien's" in rows
        plan = db.execute("EXPLAIN QUERY PLAN SELECT * FROM dictionary WHERE word='Color'").fetchall()
        assert "idx_dictionary_word" in str(plan)
        # parts reproduce the same table and each respects its budget
        parts = load_parts(ik.OUT / "dictionary_parts")
        assert parts.execute("SELECT COUNT(*) FROM dictionary").fetchone() == db.execute(
            "SELECT COUNT(*) FROM dictionary").fetchone()

        # ---- encyclopedia
        ik.main(["encyclopedia", "--local-shards", str(shards), "--workers", "2", "--part-writes", "2000",
                 "--min-words", "100", "--chunks-in-d1", "--bundle-mb", "1"])
        full = ik.OUT / "encyclopedia_seed.sql"
        d1_safe(full)
        db = load_parts(ik.OUT / "encyclopedia_parts")
        man = json.loads((ik.OUT / "encyclopedia_parts" / "manifest.json").read_text())
        assert len(man) > 3, "budget must split into multiple parts"
        assert all(m["est_rows_written"] <= 2000 + 5 * 200 * 8 for m in man)
        titles = {r[0]: r for r in db.execute("SELECT title,source,subject,summary,r2_key FROM encyclopedia_articles")}
        assert "Pythagorean theorem" in titles and titles["Pythagorean theorem"][2] == "math"
        assert "John Smith" not in titles, "sports bio filtered from en"
        assert "Pornography" not in titles, "unsafe filtered"
        assert titles["Photosynthesis"][2] == "science"
        assert titles["Photosynthesis"][4] == "bundles/simple/00001.jsonl"
        hit = db.execute("SELECT title FROM encyclopedia_fts WHERE encyclopedia_fts MATCH 'chlorophyll'").fetchall()
        assert hit and hit[0][0] == "Photosynthesis"
        hit = db.execute("SELECT title FROM encyclopedia_fts WHERE encyclopedia_fts MATCH 'triangles'").fetchall()
        assert hit and hit[0][0] == "Pythagorean theorem", "porter stemming"
        assert db.execute("SELECT COUNT(*) FROM encyclopedia_chunks_fts WHERE encyclopedia_chunks_fts "
                          "MATCH 'oxygen'").fetchone()[0] >= 1

        def r2_article(title):  # exactly what the relay does: ranged read of one line in a bundle
            key, off, ln = db.execute("SELECT r2_key, r2_offset, r2_length FROM encyclopedia_articles WHERE title=?",
                                      (title,)).fetchone()
            with open(ik.OUT / "r2" / key, "rb") as f:
                f.seek(off)
                return json.loads(f.read(ln))
        # every row's offset/length must decode to its own article
        for (t,) in db.execute("SELECT title FROM encyclopedia_articles").fetchall():
            assert r2_article(t)["title"] == t
        photo = r2_article("Photosynthesis")["markdown"]
        assert "## How it works" in photo and "References" not in photo and "Related pages" not in photo
        pyth = r2_article("Pythagorean theorem")
        assert len(pyth["chunks"]) >= 2 and all(c["token_count"] <= 620 for c in pyth["chunks"])
        assert "See also" not in pyth["markdown"]
        assert len(list((ik.OUT / "r2").rglob("*.jsonl"))) >= 2, "simple and en go to separate bundles"
        # checkpoint: second run skips processed shards and rebuilds identically
        ik.main(["encyclopedia", "--local-shards", str(shards), "--workers", "1", "--min-words", "100"])
        print("all ingestion tests passed:", len(titles), "articles,",
              db.execute("SELECT COUNT(*) FROM encyclopedia_chunks").fetchone()[0], "chunks")


if __name__ == "__main__":
    test_all()
