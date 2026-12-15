"""Offline tests for scripts/ingest_curated_k12.py with small fixtures shaped like the real sources.

Run:  python tests/test_ingest_curated_k12.py
"""
import json
import sqlite3
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import ingest_curated_k12 as k  # noqa: E402
import ingest_knowledge as ik  # noqa: E402

CNX = "http://cnx.rice.edu/cnxml"
MML = "http://www.w3.org/1998/Math/MathML"

COLLECTION = """<?xml version="1.0"?>
<col:collection xmlns="http://cnx.rice.edu/collxml" xmlns:md="http://cnx.rice.edu/mdml" xmlns:col="http://cnx.rice.edu/collxml">
  <col:metadata><md:title>Prealgebra 2e</md:title>
  <md:license url="http://creativecommons.org/licenses/by-nc-sa/4.0/">CC</md:license><md:slug>prealgebra-2e</md:slug></col:metadata>
  <col:content>
    <col:subcollection><md:title>Fractions</md:title><col:content>
      <col:module document="m1"/><col:module document="m2"/>
    </col:content></col:subcollection>
  </col:content>
</col:collection>"""

MODULE1 = f"""<document xmlns="{CNX}"><title>Add and Subtract Fractions</title><content>
<note class="os-teacher"><title>Teacher Support</title><para>SECRET TEACHER NOTE</para></note>
<section><title>Add Fractions with a Common Denominator</title>
<para>When fractions have the same denominator, add the numerators and keep the denominator. The denominator tells the size of the pieces, so it stays the same when you add pieces of the same size.</para>
<equation><m:math xmlns:m="{MML}"><m:mrow><m:mfrac><m:mn>1</m:mn><m:mn>4</m:mn></m:mfrac><m:mo>+</m:mo><m:mfrac><m:mn>2</m:mn><m:mn>4</m:mn></m:mfrac><m:mo>=</m:mo><m:mfrac><m:mn>3</m:mn><m:mn>4</m:mn></m:mfrac></m:mrow></m:math></equation>
<para>A squared number like x<sup>2</sup> means x times x, and v<sub>avg</sub> is an average speed.</para>
<example><title>Adding</title><para>Find one third plus one third. Both pieces are thirds, so the sum is two thirds of the whole.</para></example>
<figure><media alt="pizza"><image src="x.jpg"/></media><caption>FIGURE CAPTION</caption></figure>
</section>
<section><title>Review Questions</title><para>REVIEW SHOULD BE SKIPPED</para></section>
<exercise><problem><para>EXERCISE SHOULD BE SKIPPED</para></problem></exercise>
</content></document>"""
MODULE2 = f"""<document xmlns="{CNX}"><title>Tiny</title><content><para>Too short.</para></content></document>"""

NODES = [
    {"type": "node", "identifier": "fw-fl", "labels": ["StandardsFramework"], "properties": {
        "caseIdentifierUUID": "fw-fl", "name": "Florida B.E.S.T. Standards: Mathematics", "jurisdiction": "Florida",
        "academicSubject": "Mathematics", "isCurrent": True}},
    {"type": "node", "identifier": "fw-ccss", "labels": ["StandardsFramework"], "properties": {
        "caseIdentifierUUID": "fw-ccss", "name": "Common Core State Standards for Mathematics", "jurisdiction": "Multi-State",
        "academicSubject": "Mathematics", "isCurrent": True}},
    {"type": "node", "identifier": "fw-tx", "labels": ["StandardsFramework"], "properties": {
        "caseIdentifierUUID": "fw-tx", "name": "TEKS Math", "jurisdiction": "Texas", "academicSubject": "Mathematics", "isCurrent": True}},
    {"type": "node", "identifier": "fl-strand", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "fl-strand", "statementCode": "MA.7.AR", "description": "Algebraic Reasoning", "gradeLevel": ["07"],
        "jurisdiction": "Florida", "academicSubject": "Mathematics", "normalizedStatementType": "Structural Element", "isCurrent": True}},
    {"type": "node", "identifier": "fl-1", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "fl-1", "statementCode": "MA.7.AR.2.2", "description": "Write and solve two-step equations.",
        "gradeLevel": "[\"7\"]", "jurisdiction": "Florida", "academicSubject": "Mathematics",
        "normalizedStatementType": "Standard", "isCurrent": True}},
    {"type": "node", "identifier": "fl-cluster", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "fl-cluster", "statementCode": "MA.7.AR.2", "description": "Write and solve equations.", "gradeLevel": "[\"7\"]",
        "jurisdiction": "Florida", "academicSubject": "Mathematics", "normalizedStatementType": "Standard Grouping", "isCurrent": True}},
    {"type": "node", "identifier": "xq-1", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "xq-1", "statementCode": "FL.MST.4", "description": "Durable skill.", "gradeLevel": "[\"9\",\"10\"]",
        "jurisdiction": "Multi-State", "academicSubject": "Durable Skills", "normalizedStatementType": "Standard", "isCurrent": True}},
    {"type": "node", "identifier": "fl-k", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "fl-k", "statementCode": "MA.K.NSO.1.1", "description": "Count to 100.", "gradeLevel": ["KG"],
        "jurisdiction": "Florida", "academicSubject": "Mathematics", "normalizedStatementType": "Instructional Target", "isCurrent": True}},
    {"type": "node", "identifier": "fl-old", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "fl-old", "statementCode": "MAFS.7.EE.1.1", "description": "Old standard.", "gradeLevel": ["07"],
        "jurisdiction": "Florida", "academicSubject": "Mathematics", "isCurrent": False}},
    {"type": "node", "identifier": "cc-1", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "cc-1", "statementCode": "HSA-REI.B.3", "description": "Solve linear equations in one variable.",
        "gradeLevel": "[\"9\",\"10\",\"11\",\"12\"]", "jurisdiction": "Multi-State", "academicSubject": "Mathematics",
        "normalizedStatementType": "Instructional Target", "isCurrent": True}},
    {"type": "node", "identifier": "tx-1", "labels": ["StandardsFrameworkItem"], "properties": {
        "caseIdentifierUUID": "tx-1", "statementCode": "7.10A", "description": "Texas thing.", "gradeLevel": ["07"],
        "jurisdiction": "Texas", "academicSubject": "Mathematics", "isCurrent": True}},
    {"type": "node", "identifier": "lesson-1", "labels": ["Lesson"], "properties": {"name": "not a standard"}},
]
RELS = [
    {"type": "relationship", "label": "hasChild", "source_identifier": "fw-fl", "target_identifier": "fl-strand"},
    {"type": "relationship", "label": "hasChild", "source_identifier": "fl-strand", "target_identifier": "fl-1"},
    {"type": "relationship", "label": "hasChild", "source_identifier": "fw-fl", "target_identifier": "fl-k"},
    {"type": "relationship", "label": "hasChild", "source_identifier": "fw-ccss", "target_identifier": "cc-1"},
]


def make_fixtures(tmp: Path):
    import pyarrow as pa
    import pyarrow.parquet as pq

    (tmp / "nodes.jsonl").write_text("\n".join(json.dumps(n) for n in NODES), encoding="utf-8")
    (tmp / "rels.jsonl").write_text("\n".join(json.dumps(r) for r in RELS), encoding="utf-8")
    hf = tmp / "hf"
    (hf / "sqa").mkdir(parents=True)
    img_t = pa.struct([("bytes", pa.binary()), ("path", pa.string())])
    lecture = "Matter can be a solid, a liquid, or a gas.\nA solid has its own shape. A liquid takes the shape of its container."
    sqa = pa.table({
        "image": pa.array([None, {"bytes": b"PNG", "path": "a.png"}, None, None], type=img_t),
        "question": ["Which is a gas?", "Which state is shown in the picture?", "Which word is a noun?", "Which is a solid?"],
        "choices": [["steam", "ice"], ["solid", "gas"], ["run", "dog"], ["ice", "water"]],
        "answer": [0, 0, 1, 0], "hint": ["", "", "", "Think of shape."],
        "grade": ["grade4", "grade4", "grade2", "grade7"],
        "subject": ["natural science", "natural science", "language science", "natural science"],
        "topic": ["physics", "physics", "grammar", "physics"], "category": ["States of matter"] * 2 + ["Nouns", "States of matter"],
        "skill": ["Identify solids, liquids, and gases"] * 2 + ["Identify nouns", "Identify solids, liquids, and gases"],
        "lecture": [lecture, lecture, "A noun names a person, place, or thing.", lecture],
        "solution": ["Steam is a gas.", "", "Dog is a noun.", "Ice keeps its shape."],
    })
    pq.write_table(sqa, hf / "sqa" / "train.parquet")
    (hf / "gsm").mkdir()
    pq.write_table(pa.table({
        "question": ["Tom has 3 apples and buys 4 more. How many apples does he have?",
                     "A shirt costs $40 and is 25% off. Sales tax is 7%. What is the final price?"],
        "answer": ["He has 3+4=<<3+4=7>>7 apples.\n#### 7",
                   "Discount is 40*0.25=<<40*0.25=10>>10.\nPrice 40-10=<<40-10=30>>30.\nTax 30*0.07=<<30*0.07=2.1>>2.1.\nTotal 32.1\n#### 32.1"],
    }), hf / "gsm" / "train.parquet")
    (hf / "fw").mkdir()
    photo = ("Photosynthesis is how plants make food. Plants use energy from light, water and carbon dioxide. "
             "The plant cell uses chlorophyll. Biology students study the cell, energy and the organism. "
             "Scientists study plants, cells and energy in biology and chemistry. ") * 12
    hs_text = ("The quadratic formula solves any quadratic equation of the form ax^2 + bx + c = 0, where the coefficients are "
               "real numbers and the leading coefficient is nonzero. The discriminant determines the number of real "
               "solutions, and polynomial factorization provides an alternative algebraic approach for mathematics students. ") * 10
    pq.write_table(pa.table({
        "id": ["fw1", "fw2", "fw3", "fw4", "fw5"],
        "url": ["https://example.edu/photosynthesis", "https://example.edu/quadratic-formula", "https://example.com/low",
                "https://example.com/bad", "https://example.com/recipe"],
        "text": [photo, hs_text, photo, "Gambling and casino betting odds explained for biology. " * 60,
                 "Bake the cake for 30 minutes and add sugar and butter. " * 60],
        "score": [4.4, 4.2, 3.6, 4.8, 4.5],
        "token_count": [700, 800, 700, 700, 700],
    }), hf / "fw" / "000_00000.parquet")
    osdir = tmp / "openstax" / "osbooks-prealgebra-bundle"
    (osdir / "collections").mkdir(parents=True)
    (osdir / "collections" / "prealgebra-2e.collection.xml").write_text(COLLECTION, encoding="utf-8")
    for mid, body in (("m1", MODULE1), ("m2", MODULE2)):
        (osdir / "modules" / mid).mkdir(parents=True)
        (osdir / "modules" / mid / "index.cnxml").write_text(body, encoding="utf-8")
    return hf


def setup(tmp: Path):
    ik.DATA = tmp / "data"
    ik.RAW, ik.WORK, ik.OUT, ik.STATE = (ik.DATA / x for x in ("raw", "work", "out", "state"))
    k.KWORK = ik.WORK / "k12"
    hf = make_fixtures(tmp)
    files = {k.HF_SCIENCEQA: {"data/train.parquet": hf / "sqa" / "train.parquet"},
             k.HF_GSM8K: {"main/train.parquet": hf / "gsm" / "train.parquet"},
             k.HF_FINEWEB: {"sample/10BT/000_00000.parquet": hf / "fw" / "000_00000.parquet"}}
    k.hf_list = lambda repo, prefix: sorted(f for f in files[repo] if f.startswith(prefix))
    k.hf_file = lambda repo, fn: files[repo][fn]


def load(names):
    db = sqlite3.connect(":memory:")
    for n in names:
        man = json.loads((ik.OUT / f"{n}_parts" / "manifest.json").read_text())
        for m in man:
            sql = (ik.OUT / f"{n}_parts" / m["file"]).read_text(encoding="utf-8")
            assert "BEGIN" not in sql and all(len(s.encode()) < ik.D1_MAX_STMT for s in sql.split(";\n"))
            db.executescript(sql)
    return db


def test_all():
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        setup(tmp)
        common = ["--workers", "1", "--keep-parquet"]

        # ---- standards
        k.main(["standards", "--standards-nodes", str(tmp / "nodes.jsonl"), "--standards-rels", str(tmp / "rels.jsonl")] + common)
        db = load(["k12_standards"])
        rows = {r[0]: r for r in db.execute("SELECT code, framework, jurisdiction, subject, grade_min, grade_max, is_target, parent_id FROM k12_standards")}
        assert rows["MA.7.AR.2.2"][1] == "Florida B.E.S.T. Standards: Mathematics", rows["MA.7.AR.2.2"]
        assert rows["MA.7.AR.2.2"][3] == "math" and rows["MA.7.AR.2.2"][4] == 7 and rows["MA.7.AR.2.2"][6] == 1
        assert rows["MA.7.AR.2.2"][7] == "fl-strand", "parent kept"
        assert rows["MA.7.AR"][6] == 0, "strands are groupings, not skills"
        assert rows["MA.K.NSO.1.1"][4] == 0, "kindergarten = 0"
        assert rows["HSA-REI.B.3"][2] == "Multi-State" and (rows["HSA-REI.B.3"][4], rows["HSA-REI.B.3"][5]) == (9, 12)
        assert rows["HSA-REI.B.3"][1].startswith("Common Core")
        assert "7.10A" not in rows and "MAFS.7.EE.1.1" not in rows, "other states and retired standards dropped"
        assert rows["MA.7.AR.2"][6] == 0 and rows["MA.7.AR.2"][4] == 7, "a Standard Grouping (cluster) is not a skill"
        assert "FL.MST.4" not in rows, "non-subject frameworks (XQ durable skills) left out"
        assert "Texas" in (ik.STATE / "k12_jurisdictions.txt").read_text()

        # ---- practice
        k.main(["practice"] + common)
        db = load(["k12_practice"])
        items = db.execute("SELECT source, grade, grade_band, subject, question, choices, answer, solution FROM k12_practice ORDER BY id").fetchall()
        sqa = [i for i in items if i[0] == "scienceqa"]
        assert len(sqa) == 3, "the picture question is skipped"
        assert sqa[0][1:4] == (4, "K-5", "science") and json.loads(sqa[0][5]) == ["steam", "ice"] and sqa[0][6] == "steam"
        assert sqa[2][1:4] == (7, "6-8", "science")
        assert sqa[1][3] == "ela"
        gsm = [i for i in items if i[0] == "gsm8k"]
        assert gsm[0][2] == "K-5" and gsm[1][2] == "6-8", [g[2] for g in gsm]
        assert gsm[1][6] == "32.1" and "<<" not in gsm[1][7], "final answer kept, calculator marks removed"

        # ---- openstax
        k.main(["openstax", "--openstax-dir", str(tmp / "openstax"), "--books", "prealgebra-2e"] + common)
        docs = [json.loads(l) for l in open(k.KWORK / "openstax.jsonl", encoding="utf-8")]
        assert len(docs) == 1, "the too-short module is skipped"
        text = "\n".join(docs[0]["chunks"])
        assert "## Add Fractions with a Common Denominator" in text and "1/4 + 2/4 = 3/4" in text, text
        assert "x^2" in text and "v_avg" in text
        for banned in ("SECRET TEACHER NOTE", "REVIEW SHOULD BE SKIPPED", "EXERCISE SHOULD BE SKIPPED", "FIGURE CAPTION"):
            assert banned not in text, banned
        assert "## Example: Adding" in text
        assert docs[0]["grade_band"] == "6-8" and docs[0]["license"] == "CC BY-NC-SA 4.0" and docs[0]["topic"] == "Fractions"

        # ---- fineweb
        k.main(["fineweb", "--fineweb-shards", "1"] + common)
        fw = [json.loads(l) for l in open(k.KWORK / "fineweb.jsonl", encoding="utf-8")]
        urls = {d["url"]: d for d in fw}
        assert set(urls) == {"https://example.edu/photosynthesis", "https://example.edu/quadratic-formula"}, set(urls)
        assert urls["https://example.edu/photosynthesis"]["subject"] == "science"
        assert urls["https://example.edu/quadratic-formula"]["subject"] == "math"
        assert urls["https://example.edu/quadratic-formula"]["grade_band"] == "9-12"

        # ---- build
        k.main(["build", "--bundle-mb", "0.002"] + common)
        db = load(["k12_chunks"])
        n = db.execute("SELECT COUNT(*) FROM k12_chunks").fetchone()[0]
        assert n >= 4
        assert {r[0] for r in db.execute("SELECT DISTINCT source FROM k12_chunks")} == {"openstax", "scienceqa", "fineweb"}

        def fts(q, grade=None):   # same filter the relay uses: the chunk's grade range covers the student's grade
            sql = ("SELECT c.title, c.grade_band, c.r2_key, c.r2_offset, c.r2_length FROM k12_chunks_fts f JOIN k12_chunks c "
                   "ON c.id = f.rowid WHERE k12_chunks_fts MATCH ?" + (" AND c.grade_min <= ? AND c.grade_max >= ?" if grade is not None else "") +
                   " ORDER BY bm25(k12_chunks_fts, 6.0, 3.0, 1.0)")
            return db.execute(sql, (q, grade, grade) if grade is not None else (q,)).fetchall()
        hit = fts('"numerators"')
        assert hit and hit[0][0].startswith("Add and Subtract Fractions"), hit
        assert fts('"fraction"*') and fts('"denominators"'), "porter stemming"
        assert fts('"liquid"', 4) and fts('"liquid"', 7), "a grade 4-7 lecture is found for both grades"
        assert not fts('"liquid"', 10)
        assert not fts('"quadratic"', 4) and fts('"quadratic"', 10)
        # every row's R2 pointer decodes to its own chunk
        for title, band, key, off, ln in db.execute("SELECT title, grade_band, r2_key, r2_offset, r2_length FROM k12_chunks"):
            with open(ik.OUT / k.R2_DIR_NAME / key, "rb") as f:
                f.seek(off)
                body = json.loads(f.read(ln))
            assert body["title"] == title and key.startswith(band + "/") and body["text"]
        assert any((ik.OUT / k.R2_DIR_NAME).glob("K-5/*/*.jsonl")) and any((ik.OUT / k.R2_DIR_NAME).glob("9-12/*/*.jsonl"))
        print("all K-12 ingestion tests passed:", n, "chunks,", len(rows), "standards,", len(items), "practice items")


if __name__ == "__main__":
    test_all()
