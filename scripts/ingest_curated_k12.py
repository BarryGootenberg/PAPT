#!/usr/bin/env python3
"""
PAPT curated K-12 knowledge stack -> Cloudflare D1 (papt-k12) + R2 (papt-knowledge).

  python scripts/ingest_curated_k12.py standards     # K-12 standards tree (Learning Commons: state standards incl. Florida, CCSS, NGSS)
  python scripts/ingest_curated_k12.py practice      # ScienceQA (grade1..grade12) + GSM8K, as grade-banded practice items
  python scripts/ingest_curated_k12.py openstax      # OpenStax textbook chapters (CNXML from GitHub), ~500-token chunks
  python scripts/ingest_curated_k12.py fineweb       # FineWeb-Edu sample-10BT, score >= 4, kid-safe, subject + grade band
  python scripts/ingest_curated_k12.py build         # merge chunks -> R2 bundles ({grade_band}/{source}/00001.jsonl) + D1 SQL
  python scripts/ingest_curated_k12.py upload-r2     # bundles -> R2 bucket papt-knowledge (via wrangler)
  python scripts/ingest_curated_k12.py upload-d1     # standards -> practice -> chunks, inside the shared free daily budget
  python scripts/ingest_curated_k12.py vectorize     # OPTIONAL semantic index (see the cost note on that command)
  python scripts/ingest_curated_k12.py all           # everything above except vectorize

Grade bands: "K-5", "6-8", "9-12". Every chunk and item also keeps grade_min / grade_max (0 = kindergarten).

Not included on purpose:
  hendrycks/competition_math - Hugging Face disabled it after a DMCA takedown (AoPS problems); mirrors carry the same
  content, so it is skipped. High-school math comes from OpenStax algebra / precalculus / statistics instead.

Licenses travel with every row (license + attribution columns). Several sources are NonCommercial
(ScienceQA: CC BY-NC-SA 4.0; most OpenStax books: CC BY-NC-SA 4.0) - fine for family use; re-check before selling PAPT.

Shares data/, the wrangler login and the per-UTC-day D1 write budget with scripts/ingest_knowledge.py.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ingest_knowledge as ik  # noqa: E402  (shared: SQL writer, budget, chunker, kid-safety regex, wrangler)

log, jloads, jdumps = ik.log, ik.jloads, ik.jdumps
KWORK = ik.WORK / "k12"
R2_DIR_NAME = "k12_r2"
D1_DB = "papt-k12"
R2_BUCKET = "papt-knowledge"

LC_VERSION = "v1.17.0"
LC_BASE = f"https://cdn.learningcommons.org/knowledge-graph/{LC_VERSION}/exports/"
HF_SCIENCEQA = "derek-thomas/ScienceQA"
HF_GSM8K = "openai/gsm8k"
HF_FINEWEB = "HuggingFaceFW/fineweb-edu"

BANDS = ("K-5", "6-8", "9-12")


def band_of(grade: int) -> str:
    return "K-5" if grade <= 5 else "6-8" if grade <= 8 else "9-12"


def band_range(band: str) -> tuple[int, int]:
    return {"K-5": (0, 5), "6-8": (6, 8), "9-12": (9, 12)}[band]


# Extra kid-safety for open web text (on top of ik.UNSAFE): topics a 7th-grade tutor should never surface.
K12_UNSAFE = re.compile(
    r"\b(suicid\w*|self[- ]harm\w*|overdos\w*|rape[sd]?|sexual (assault|abuse)|molest\w*|child abuse|"
    r"anorexi\w*|bulimi\w*|pro-ana|cocaine|heroin|meth(amphetamine)?|fentanyl|marijuana|cannabis|vaping|"
    r"casino|gambling|betting odds|firearm|handgun|ammunition|explosive device|bomb[- ]making|"
    r"terroris\w*|beheading|torture|nsfw|xxx|adult content|dating site|hookup)\b", re.I)


def kid_safe(*texts: str) -> bool:
    return not any(ik.UNSAFE.search(t or "") or K12_UNSAFE.search(t or "") for t in texts)


def hf_file(repo: str, filename: str) -> Path:
    from huggingface_hub import hf_hub_download

    return Path(hf_hub_download(repo, filename, repo_type="dataset", local_dir=ik.RAW / repo.replace("/", "__")))


def hf_list(repo: str, prefix: str) -> list[str]:
    from huggingface_hub import HfApi

    return sorted(f for f in HfApi().list_repo_files(repo, repo_type="dataset")
                  if f.startswith(prefix) and f.endswith(".parquet"))


def write_docs(name: str, docs) -> int:
    """Work file of documents for `build`: one JSON per line, chunks already cut."""
    KWORK.mkdir(parents=True, exist_ok=True)
    tmp, out = KWORK / f"{name}.jsonl.tmp", KWORK / f"{name}.jsonl"
    n = 0
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        for d in docs:
            if d and d.get("chunks"):
                f.write(jdumps(d) + "\n")
                n += 1
    tmp.replace(out)
    log(f"{name}: {n:,} documents -> {out.name}")
    return n


def make_doc(source, doc_id, title, topic, subject, gmin, gmax, url, license_, attribution, paragraphs, chunk_tokens):
    chunks = ik.chunk_paragraphs([p for p in paragraphs if p.strip()], chunk_tokens)
    return {"source": source, "doc_id": str(doc_id), "title": title[:200], "topic": (topic or "")[:120],
            "subject": subject, "grade_band": band_of(gmax if gmin == gmax else round((gmin + gmax) / 2)),
            "grade_min": gmin, "grade_max": gmax, "url": url, "license": license_, "attribution": attribution,
            "chunks": chunks}


# ======================================================================================================
# 1. Standards tree (Learning Commons Knowledge Graph, CC BY 4.0; state data via 1EdTech CASE Network)
# ======================================================================================================
SUBJECT_NORM = [("math", "math"), ("english", "ela"), ("language arts", "ela"), ("literacy", "ela"), ("reading", "ela"),
                ("science", "science"), ("social", "social_studies"), ("history", "social_studies"),
                ("civic", "social_studies"), ("computer", "computer_science")]


def norm_subject(v) -> str:
    t = (" ".join(v) if isinstance(v, list) else str(v or "")).lower().replace("_", " ")
    if "computer" in t:
        return "computer_science"
    for k, out in SUBJECT_NORM:
        if k in t:
            return out
    return t.strip()[:40] or "other"


def norm_grades(v) -> list[int]:
    if isinstance(v, str) and v.strip().startswith("["):
        try:
            v = json.loads(v)        # Learning Commons stores gradeLevel as a JSON string: "[\"9\",\"10\"]"
        except ValueError:
            pass
    vals = v if isinstance(v, list) else [v] if v not in (None, "") else []
    out = []
    for g in vals:
        s = str(g).strip().upper().replace("GRADE", "").strip()
        if s in ("K", "KG", "KINDERGARTEN", "00", "0"):
            out.append(0)
        elif s in ("HS", "HIGH SCHOOL"):
            out.extend(range(9, 13))
        elif "-" in s:
            a, _, b = s.partition("-")
            a, b = norm_grades(a), norm_grades(b)
            if a and b:
                out.extend(range(a[0], b[0] + 1))
        elif s.isdigit() and 0 <= int(s) <= 12:
            out.append(int(s))
    return sorted(set(out))


def _props(rec: dict) -> dict:
    p = dict(rec.get("properties") or {})
    for k in ("identifier", "labels", "type"):
        if k in rec and k not in p:
            p[k] = rec[k]
    return p


STANDARDS_VERSION = 2   # bump when the standards parsing changes; `build` rebuilds older standards from the cached download
STANDARDS_SCHEMA = """-- PAPT K-12 standards (Learning Commons Knowledge Graph, CC BY 4.0; state data via 1EdTech CASE Network)
CREATE TABLE IF NOT EXISTS k12_standards (
  id TEXT PRIMARY KEY,                 -- CASE identifier
  code TEXT COLLATE NOCASE,            -- statementCode, e.g. MA.7.AR.2.2 / 7.RP.A.1 / MS-LS1-6
  framework TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  subject TEXT NOT NULL,               -- math|ela|science|social_studies|computer_science|...
  grade_min INTEGER, grade_max INTEGER,
  description TEXT,
  parent_id TEXT,
  statement_type TEXT,
  is_target INTEGER NOT NULL DEFAULT 0 -- 1 = a skill a student learns (what FSRS tracks), 0 = a grouping
);
CREATE INDEX IF NOT EXISTS idx_std_code ON k12_standards(code);
CREATE INDEX IF NOT EXISTS idx_std_grade ON k12_standards(jurisdiction, subject, grade_min, grade_max);
"""


def cmd_standards(args):
    nodes = Path(args.standards_nodes) if args.standards_nodes else ik.download(
        LC_BASE + "nodes.jsonl?ref=papt", ik.RAW / f"learningcommons-{LC_VERSION}-nodes.jsonl")
    rels = Path(args.standards_rels) if args.standards_rels else ik.download(
        LC_BASE + "relationships.jsonl?ref=papt", ik.RAW / f"learningcommons-{LC_VERSION}-relationships.jsonl")
    wanted = [j.strip().lower() for j in args.jurisdictions.split(",") if j.strip()]
    frameworks: dict[str, dict] = {}
    items: dict[str, dict] = {}
    seen_j: dict[str, int] = {}
    with ik.open_text(nodes) as f:
        for line in f:
            try:
                rec = jloads(line)
            except ValueError:
                continue
            labels = rec.get("labels") or []
            if "StandardsFramework" not in labels and "StandardsFrameworkItem" not in labels:
                continue
            p = _props(rec)
            j = str(p.get("jurisdiction") or "")
            seen_j[j] = seen_j.get(j, 0) + 1
            if p.get("isCurrent") is False or (wanted and not any(w in j.lower() for w in wanted)):
                continue
            key = str(p.get("caseIdentifierUUID") or p.get("identifier") or rec.get("identifier"))
            if "StandardsFramework" in labels:
                frameworks[key] = p
            else:
                items[key] = p
    ik.STATE.mkdir(parents=True, exist_ok=True)
    (ik.STATE / "k12_jurisdictions.txt").write_text(
        "\n".join(f"{n:>8}  {j}" for j, n in sorted(seen_j.items(), key=lambda x: -x[1])), encoding="utf-8")
    log(f"standards: {len(frameworks)} frameworks, {len(items):,} items kept for {args.jurisdictions!r} "
        f"(all jurisdictions seen: data/state/k12_jurisdictions.txt)")
    if not items:
        sys.exit("no standards matched --jurisdictions; check data/state/k12_jurisdictions.txt for the exact names")

    # hasChild edges: parent of each item, and which framework each item belongs to.
    parent: dict[str, str] = {}
    ident_to_key = {str(p.get("identifier")): k for k, p in {**frameworks, **items}.items() if p.get("identifier")}
    with ik.open_text(rels) as f:
        for line in f:
            if '"hasChild"' not in line:
                continue
            try:
                r = jloads(line)
            except ValueError:
                continue
            rp = _props(r)
            if (r.get("label") or rp.get("label") or rp.get("relationshipType")) != "hasChild":
                continue
            src = str(r.get("source_identifier") or rp.get("source_identifier") or "")
            dst = str(r.get("target_identifier") or rp.get("target_identifier") or "")
            src, dst = ident_to_key.get(src, src), ident_to_key.get(dst, dst)
            if dst in items:
                parent[dst] = src

    def framework_of(k: str) -> dict:
        p = items[k]
        fk = str(p.get("standardsFrameworkCaseIdentifierUUID") or "")
        seen = 0
        while fk not in frameworks and k in parent and seen < 30:
            k = parent[k]
            fk = k
            seen += 1
        return frameworks.get(fk, {})

    sink = ik.SqlSink("k12_standards", STANDARDS_SCHEMA, args.part_writes)
    b = ik.InsertBatcher("INSERT OR REPLACE INTO k12_standards(id,code,framework,jurisdiction,subject,grade_min,grade_max,"
                         "description,parent_id,statement_type,is_target) VALUES\n")
    n = targets = 0

    def emit(stmt):
        if stmt:
            sink.write_group([stmt], b.flushed_rows * 3, b.flushed_rows)

    skip_fw = [x.strip().lower() for x in args.exclude_frameworks.split(",") if x.strip()]
    for k, p in items.items():
        fw = framework_of(k)
        if any(x in str(fw.get("name") or "").lower() for x in skip_fw) or \
                norm_subject(p.get("academicSubject")) in ("durable skills", "spanish language development"):
            continue
        grades = norm_grades(p.get("gradeLevel"))
        code = str(p.get("statementCode") or "").strip()
        desc = re.sub(r"\s+", " ", str(p.get("description") or "")).strip()
        if not code and not desc:
            continue
        ntype = str(p.get("normalizedStatementType") or "").strip().lower()
        # "Standard" = a skill a student learns. "Standard Grouping" (strand, cluster, domain) and "Other" are structure.
        is_target = int(bool(code) and bool(desc) and ntype in ("standard", "instructional target"))
        targets += is_target
        n += 1
        emit(b.add((k, code or None, str(fw.get("name") or p.get("statementType") or "Standards")[:120],
                    str(p.get("jurisdiction") or ""), norm_subject(p.get("academicSubject") or fw.get("academicSubject")),
                    grades[0] if grades else None, grades[-1] if grades else None, desc[:1200] or None,
                    parent.get(k), str(p.get("statementType") or ntype)[:40] or None, is_target)))
    emit(b.flush())
    sink.close()
    (ik.STATE / "k12_standards_version.txt").write_text(str(STANDARDS_VERSION))
    log(f"standards: {n:,} rows ({targets:,} learnable skills)")


# ======================================================================================================
# 2. Practice items: ScienceQA (native grade1..grade12) + GSM8K (banded by a documented heuristic)
# ======================================================================================================
PRACTICE_SCHEMA = """-- PAPT practice items. ScienceQA: CC BY-NC-SA 4.0 (Lu et al., 2022; questions from IXL). GSM8K: MIT (OpenAI).
CREATE TABLE IF NOT EXISTS k12_practice (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,                -- scienceqa | gsm8k
  grade INTEGER,                       -- exact grade when the source has it (ScienceQA)
  grade_min INTEGER, grade_max INTEGER,
  grade_band TEXT NOT NULL,            -- K-5 | 6-8 | 9-12
  subject TEXT NOT NULL,               -- science | social_studies | ela | math
  topic TEXT, category TEXT, skill TEXT,
  question TEXT NOT NULL,
  choices TEXT,                        -- JSON array for multiple choice
  answer_index INTEGER,
  answer TEXT,
  hint TEXT,
  solution TEXT,
  license TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_practice_band ON k12_practice(grade_band, subject, topic);
CREATE INDEX IF NOT EXISTS idx_practice_grade ON k12_practice(grade, subject);
"""
SQA_SUBJECT = {"natural science": "science", "social science": "social_studies", "language science": "ela"}
GSM_TOPICS = [("percent", r"%|percent"), ("fractions", r"\bhalf\b|\bthird\b|\bquarter\b|\d+/\d+|fraction"),
              ("rates and speed", r"per hour|mph|miles per|km/h|an hour|per minute|rate"),
              ("money", r"\$|dollars?|cents?|price|cost|paid|earn"), ("time", r"\bhours?\b|\bminutes?\b|\bdays?\b|\bweeks?\b"),
              ("measurement", r"\binches|\bfeet\b|\bmeters?\b|\bpounds?\b|\bounces|\bgallons?|\bliters?")]


def gsm_band(question: str, solution: str) -> tuple[int, int]:
    """GSM8K has no grade field. Heuristic: <=3 steps with whole numbers under 1,000 and no percents, decimals or
    fractions reads as grades 3-5; everything else as 6-8. (GSM8K is grade-school math, so never 9-12.)"""
    steps = len([l for l in solution.split("\n") if l.strip() and not l.startswith("####")])
    nums = [float(x.replace(",", "")) for x in re.findall(r"\d[\d,]*\.?\d*", question)] or [0]
    hard = bool(re.search(r"%|percent|\d\.\d|\d+/\d+|\bhalf\b|\bthird\b|\bquarter\b|fraction|ratio|average", question, re.I))
    return (3, 5) if steps <= 3 and max(nums) < 1000 and not hard else (6, 8)


def scienceqa_rows(args):
    import pyarrow.parquet as pq

    lectures: dict[str, dict] = {}
    files = hf_list(HF_SCIENCEQA, "data/")
    stats = dict(rows=0, kept=0, image=0, unsafe=0)
    for fn in files:
        pf = pq.ParquetFile(hf_file(HF_SCIENCEQA, fn))
        cols = [c for c in ("image", "question", "choices", "answer", "hint", "grade", "subject", "topic", "category",
                            "skill", "lecture", "solution") if c in pf.schema_arrow.names]
        for batch in pf.iter_batches(batch_size=500, columns=cols):
            for r in batch.to_pylist():
                stats["rows"] += 1
                img = r.get("image")
                if img and (img.get("bytes") if isinstance(img, dict) else True) and not args.keep_image_questions:
                    stats["image"] += 1   # needs the picture to answer; PAPT stores text only
                    continue
                q, choices = (r.get("question") or "").strip(), [str(c) for c in (r.get("choices") or [])]
                if not q or not kid_safe(q, " ".join(choices), r.get("hint") or ""):
                    stats["unsafe"] += 1
                    continue
                g = int(re.sub(r"\D", "", str(r.get("grade") or "")) or 0) or None
                if g is None:
                    continue
                subject = SQA_SUBJECT.get(str(r.get("subject") or "").lower(), "science")
                stats["kept"] += 1
                lec = (r.get("lecture") or "").strip()
                if lec and kid_safe(lec):
                    key = lec[:400]
                    L = lectures.setdefault(key, {"text": lec, "grades": set(), "topic": r.get("topic") or "",
                                                  "skill": r.get("skill") or r.get("category") or "", "subject": subject})
                    L["grades"].add(g)
                yield ("scienceqa", g, g, g, band_of(g), subject, r.get("topic"), r.get("category"), r.get("skill"), q,
                       json.dumps(choices, ensure_ascii=False), int(r["answer"]) if r.get("answer") is not None else None,
                       choices[int(r["answer"])] if r.get("answer") is not None and int(r["answer"]) < len(choices) else None,
                       (r.get("hint") or "").strip() or None, (r.get("solution") or "").strip() or None,
                       "CC BY-NC-SA 4.0 (ScienceQA, Lu et al. 2022)")
    log(f"scienceqa: {stats}")
    # Unique lectures become short "Learn It" explanations in the knowledge core.
    docs = []
    for i, L in enumerate(lectures.values(), 1):
        gs = sorted(L["grades"])
        title = (L["skill"] or L["topic"] or "Science idea").strip()
        title = title[:1].upper() + title[1:]
        docs.append(make_doc("scienceqa", f"lecture-{i}", title, L["topic"], L["subject"], gs[0], gs[-1],
                             "https://scienceqa.github.io/", "CC BY-NC-SA 4.0", "ScienceQA (Lu et al., 2022)",
                             [p for p in L["text"].split("\n") if p.strip()], args.chunk_tokens))
    write_docs("scienceqa_lectures", docs)


def gsm8k_rows():
    import pyarrow.parquet as pq

    n = 0
    for fn in hf_list(HF_GSM8K, "main/"):
        for r in pq.read_table(hf_file(HF_GSM8K, fn), columns=["question", "answer"]).to_pylist():
            q, a = r["question"].strip(), r["answer"]
            if not kid_safe(q):
                continue
            final = a.split("####")[-1].strip()
            work = re.sub(r"<<[^>]*>>", "", a.split("####")[0]).strip()   # drop the calculator annotations
            gmin, gmax = gsm_band(q, a)
            topic = next((t for t, rx in GSM_TOPICS if re.search(rx, q, re.I)), "multi-step arithmetic")
            n += 1
            yield ("gsm8k", None, gmin, gmax, band_of(gmax), "math", topic, "word problem", None, q, None, None,
                   final, None, work, "MIT (GSM8K, OpenAI)")
    log(f"gsm8k: {n:,} problems")


def cmd_practice(args):
    sink = ik.SqlSink("k12_practice", PRACTICE_SCHEMA, args.part_writes)
    b = ik.InsertBatcher("INSERT OR REPLACE INTO k12_practice(id,source,grade,grade_min,grade_max,grade_band,subject,topic,"
                         "category,skill,question,choices,answer_index,answer,hint,solution,license) VALUES\n")

    def emit(stmt):
        if stmt:
            sink.write_group([stmt], b.flushed_rows * 3, b.flushed_rows)

    rid = 0
    for gen in (scienceqa_rows(args), gsm8k_rows()):
        for row in gen:
            rid += 1
            emit(b.add((rid,) + row))
    emit(b.flush())
    sink.close()


# ======================================================================================================
# 3a. OpenStax textbooks (CNXML on GitHub). Teacher notes, review exercises and figures are left out.
# ======================================================================================================
# repo, collection slug, subject, grade_min, grade_max
OPENSTAX_BOOKS = [
    ("osbooks-prealgebra-bundle", "prealgebra-2e", "math", 6, 8),
    ("osbooks-prealgebra-bundle", "elementary-algebra-2e", "math", 8, 10),
    ("osbooks-prealgebra-bundle", "intermediate-algebra-2e", "math", 9, 11),
    ("osbooks-college-algebra-bundle", "precalculus-2e", "math", 11, 12),
    ("osbooks-statistics", "statistics", "math", 9, 12),
    ("osbooks-physics", "physics", "science", 9, 12),
    ("osbooks-biology-bundle", "concepts-biology", "science", 9, 12),
    ("osbooks-biology-bundle", "biology-ap-courses-2e", "science", 10, 12),
    ("osbooks-chemistry-bundle", "chemistry-2e", "science", 10, 12),
    ("osbooks-astronomy", "astronomy-2e", "science", 9, 12),
    ("osbooks-us-history", "us-history", "us_history", 9, 12),
    ("osbooks-life-liberty-and-pursuit-happiness", "life-liberty-and-pursuit-happiness", "us_history", 9, 12),
    ("osbooks-world-history", "world-history-volume-1", "world_history", 9, 12),
    ("osbooks-world-history", "world-history-volume-2", "world_history", 9, 12),
    ("osbooks-american-government", "american-government-4e", "civics", 9, 12),
    ("osbooks-introduction-python-programming", "introduction-python-programming", "computer_science", 9, 12),
]
NS = {"c": "http://cnx.rice.edu/cnxml", "m": "http://www.w3.org/1998/Math/MathML",
      "md": "http://cnx.rice.edu/mdml", "col": "http://cnx.rice.edu/collxml"}
_C, _M = "{%s}" % NS["c"], "{%s}" % NS["m"]
LICENSE_NAMES = {"by/4.0": "CC BY 4.0", "by-nc-sa/4.0": "CC BY-NC-SA 4.0", "by-sa/4.0": "CC BY-SA 4.0"}
MO_SPACED = set("=+−-×÷<>≤≥≈≠±→")


def mathml_text(el) -> str:
    """MathML -> readable linear text: x^(2), (a)/(b), sqrt(x)."""
    tag = el.tag.replace(_M, "")
    kids = [k for k in el if k.tag.replace(_M, "") not in ("annotation", "annotation-xml")]

    def w(s):
        return s if len(s) <= 1 or re.fullmatch(r"[\w.]+", s) else f"({s})"

    if tag in ("mi", "mn", "mtext", "ms"):
        return (el.text or "").strip() if tag != "mtext" else (el.text or "")
    if tag == "mo":
        t = (el.text or "").strip()
        return f" {t} " if t in MO_SPACED else t
    if tag == "mspace":
        return " "
    if tag == "mfrac" and len(kids) == 2:
        return f"{w(mathml_text(kids[0]))}/{w(mathml_text(kids[1]))}"
    if tag == "msup" and len(kids) == 2:
        return f"{mathml_text(kids[0])}^{w(mathml_text(kids[1]))}"
    if tag == "msub" and len(kids) == 2:
        return f"{mathml_text(kids[0])}_{w(mathml_text(kids[1]))}"
    if tag == "msubsup" and len(kids) == 3:
        return f"{mathml_text(kids[0])}_{w(mathml_text(kids[1]))}^{w(mathml_text(kids[2]))}"
    if tag == "msqrt":
        return f"sqrt({''.join(mathml_text(k) for k in kids)})"
    if tag == "mroot" and len(kids) == 2:
        return f"root{w(mathml_text(kids[1]))}({mathml_text(kids[0])})"
    if tag in ("mover", "munder", "munderover") and kids:
        return mathml_text(kids[0]) + (" " + " ".join(mathml_text(k) for k in kids[1:]) if tag == "munderover" else "")
    if tag == "mfenced":
        return (el.get("open", "(") + el.get("separators", ",").join(mathml_text(k) for k in kids) + el.get("close", ")"))
    if tag == "mtable":
        return "; ".join(mathml_text(k) for k in kids)
    if tag in ("mtr", "mlabeledtr"):
        return "  ".join(mathml_text(k) for k in kids)
    return "".join(mathml_text(k) for k in kids)


def inline_text(el) -> str:
    """Text of an inline CNXML node, with math linearized and footnotes left out."""
    parts = [el.text or ""]
    for k in el:
        t = k.tag
        if t == _M + "math":
            parts.append(re.sub(r"\s+", " ", mathml_text(k)).strip())
        elif t in (_C + "footnote", _C + "media", _C + "figure", _C + "note") and k.get("class") != "os-callout":
            pass
        elif t == _C + "link" and not (k.text or len(k)):
            pass
        elif t in (_C + "sub", _C + "sup"):
            inner = inline_text(k)
            parts.append(("_" if t == _C + "sub" else "^") + (inner if len(inner) <= 1 or inner.isalnum() else f"({inner})"))
        else:
            parts.append(inline_text(k))
        parts.append(k.tail or "")
    return re.sub(r"\s+", " ", "".join(parts)).strip()


SKIP_NOTES = ("os-teacher", "teacher", "os-instructor", "links-to-physics", "ap-connection")


def blocks_of(el, out: list[str], in_example=False):
    for k in el:
        t, cls = k.tag, (k.get("class") or "")
        if t in (_C + "title",) or t.startswith(_M):
            continue
        if t == _C + "note" and any(s in cls for s in SKIP_NOTES):
            continue
        if t in (_C + "figure", _C + "media", _C + "glossary", _C + "commentary"):
            continue
        if t == _C + "exercise" and not in_example:
            continue   # end-of-section review questions: practice, not explanation
        if t == _C + "section":
            title = k.find("c:title", NS)
            if title is not None and inline_text(title):
                ttl = inline_text(title)
                if ttl.lower() in ("check your understanding", "practice problems", "key terms", "summary",
                                   "review questions", "critical thinking questions", "performance task"):
                    continue
                out.append("## " + ttl)
            blocks_of(k, out, in_example)
        elif t == _C + "para":
            s = inline_text(k)
            if len(s) > 2:
                out.append(s)
        elif t == _C + "list":
            items = [inline_text(i) for i in k.findall("c:item", NS)]
            if items:
                out.append("\n".join("- " + i for i in items if i))
        elif t == _C + "equation":
            m = k.find(".//m:math", NS)
            if m is not None:
                out.append(re.sub(r"\s+", " ", mathml_text(m)).strip())
        elif t == _C + "table":
            rows = []
            for row in k.iter(_C + "row"):
                rows.append(" | ".join(inline_text(e) for e in row.findall("c:entry", NS)))
            if rows:
                out.append("\n".join(rows[:30]))
        elif t == _C + "definition":
            term, meaning = k.find("c:term", NS), k.find("c:meaning", NS)
            if term is not None and meaning is not None:
                out.append(f"{inline_text(term)}: {inline_text(meaning)}")
        elif t == _C + "note":
            title = k.find("c:title", NS)
            if title is not None and inline_text(title):
                out.append("## " + inline_text(title))
            blocks_of(k, out, in_example)
        elif t == _C + "example":
            title = k.find("c:title", NS)
            out.append("## Example" + (": " + inline_text(title) if title is not None and inline_text(title) else ""))
            blocks_of(k, out, True)
        else:
            blocks_of(k, out, in_example)


def parse_module(path: Path) -> tuple[str, list[str]]:
    root = ET.parse(path).getroot()
    title_el = root.find("c:title", NS)
    content = root.find("c:content", NS)
    blocks: list[str] = []
    if content is not None:
        blocks_of(content, blocks)
    return (inline_text(title_el) if title_el is not None else path.parent.name), blocks


def find_git() -> str | None:
    """git on PATH, or the copy GitHub Desktop ships with (not on PATH by default on Windows)."""
    g = shutil.which("git")
    if g:
        return g
    import glob
    import os
    for pat in (os.path.expandvars(r"%LOCALAPPDATA%\GitHubDesktop\app-*\resources\app\git\cmd\git.exe"),
                r"C:\Program Files\Git\cmd\git.exe"):
        hits = sorted(glob.glob(pat))
        if hits:
            return hits[-1]
    return None


def sparse_clone(repo: str) -> Path:
    dest = ik.RAW / "openstax" / repo
    if (dest / ".git").exists():
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    git = find_git()
    if not git:
        sys.exit("git is needed for OpenStax: install it from https://git-scm.com/download/win (or GitHub Desktop)")
    subprocess.run([git, "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout",
                    f"https://github.com/openstax/{repo}", str(dest)], check=True)
    subprocess.run([git, "-C", str(dest), "sparse-checkout", "set", "--no-cone", "collections/*",
                    "modules/*/index.cnxml"], check=True)
    subprocess.run([git, "-C", str(dest), "checkout", "-q"], check=True)
    return dest


def openstax_book_docs(repo_dir: Path, slug: str, subject: str, gmin: int, gmax: int, chunk_tokens: int):
    col = repo_dir / "collections" / f"{slug}.collection.xml"
    root = ET.parse(col).getroot()
    book = (root.findtext(".//md:title", default=slug, namespaces=NS) or slug).strip()
    lic_el = root.find(".//md:license", NS)
    lic_url = lic_el.get("url", "") if lic_el is not None else ""
    lic = next((v for k, v in LICENSE_NAMES.items() if k in lic_url), lic_url or "see openstax.org")
    url = f"https://openstax.org/details/books/{slug}"
    attribution = f"{book}, OpenStax (Rice University), {url}"
    docs = []

    def walk(node, chapter):
        for k in node:
            tag = k.tag.split("}")[-1]
            if tag == "subcollection":
                t = k.findtext("md:title", default=chapter, namespaces=NS) or chapter
                walk(k.find("col:content", NS) if k.find("col:content", NS) is not None else k, t.strip())
            elif tag == "module":
                mid = k.get("document")
                p = repo_dir / "modules" / mid / "index.cnxml"
                if not p.exists():
                    continue
                try:
                    title, blocks = parse_module(p)
                except ET.ParseError:
                    continue
                if sum(len(b.split()) for b in blocks) < 60 or not kid_safe(title, " ".join(blocks[:5])):
                    continue
                docs.append(make_doc("openstax", f"{slug}/{mid}", f"{title} ({book})", chapter, subject, gmin, gmax,
                                     url, lic, attribution, blocks, chunk_tokens))
            elif tag == "content":
                walk(k, chapter)
    content = root.find("col:content", NS)
    walk(content if content is not None else root, book)
    return docs


def cmd_openstax(args):
    docs, books = [], 0
    only = {s.strip() for s in (args.books or "").split(",") if s.strip()}
    for repo, slug, subject, gmin, gmax in OPENSTAX_BOOKS:
        if only and slug not in only:
            continue
        try:
            d = sparse_clone(repo) if not args.openstax_dir else Path(args.openstax_dir) / repo
            got = openstax_book_docs(d, slug, subject, gmin, gmax, args.chunk_tokens)
        except (subprocess.CalledProcessError, FileNotFoundError, ET.ParseError) as e:
            log(f"  openstax {slug}: skipped ({e})")
            continue
        books += 1
        docs.extend(got)
        log(f"  openstax {slug}: {len(got)} sections, {sum(len(x['chunks']) for x in got)} chunks")
    write_docs("openstax", docs)
    log(f"openstax: {books} books")


# ======================================================================================================
# 3b. FineWeb-Edu (ODC-By; each page keeps its own copyright - we store the URL as attribution)
# ======================================================================================================
def fineweb_title(text: str, url: str) -> str:
    first = text.strip().split("\n", 1)[0].strip()
    if 8 <= len(first) <= 110 and not first.endswith((".", "!", "?", ",")):
        return first
    slug = re.sub(r"\.(html?|php|aspx?)$", "", url.rstrip("/").rsplit("/", 1)[-1])
    slug = re.sub(r"[-_+]+", " ", re.sub(r"%[0-9A-Fa-f]{2}", " ", slug)).strip()
    return (slug[:1].upper() + slug[1:])[:110] if len(slug) > 4 and not slug.isdigit() else first[:80]


def fineweb_shard(job: dict) -> dict:
    import pyarrow.parquet as pq

    out, st = Path(job["out"]), dict(read=0, score=0, unsafe=0, offtopic=0, kept=0)
    tmp = out.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        pf = pq.ParquetFile(job["parquet"])
        for batch in pf.iter_batches(batch_size=4000, columns=["id", "url", "text", "score", "token_count"]):
            for r in batch.to_pylist():
                st["read"] += 1
                if (r["score"] or 0) < job["min_score"] or not (job["min_tokens"] <= (r["token_count"] or 0) <= 6000):
                    continue
                st["score"] += 1
                text, url = r["text"], r["url"] or ""
                if not kid_safe(url, text[:4000]):
                    st["unsafe"] += 1
                    continue
                lead = text[:2500]
                subject, score = ik.classify(fineweb_title(text, url), lead)
                if not subject or score < job["min_subject_hits"] or ik.EN_NEGATIVE.search(lead[:400]):
                    st["offtopic"] += 1
                    continue
                g = ik.grade_level(lead)
                band = "K-5" if g <= 5.5 else "6-8" if g <= 8.5 else "9-12"
                hits = ik.SUBJECT_RX[subject].findall(lead)
                topic = max(set(h.lower() for h in hits), key=lambda h: sum(1 for x in hits if x.lower() == h)) if hits else ""
                lo, hi = band_range(band)
                paras = [p.strip() for p in re.split(r"\n\s*\n|\n(?=[A-Z])", text) if len(p.strip()) > 2]
                st["kept"] += 1
                d = make_doc("fineweb", r["id"], fineweb_title(text, url), topic, subject, lo, hi, url,
                             "ODC-By 1.0 (FineWeb-Edu); page text belongs to its site", url, paras, job["chunk_tokens"])
                d["score"], d["fk_grade"] = round(r["score"], 2), g
                f.write(jdumps(d) + "\n")
    tmp.replace(out)
    return {"shard": Path(job["parquet"]).name, **st}


def cmd_fineweb(args):
    KWORK.mkdir(parents=True, exist_ok=True)
    shards = hf_list(HF_FINEWEB, "sample/10BT/")[: args.fineweb_shards]
    jobs = []
    for s in shards:
        out = KWORK / f"fineweb_{Path(s).stem}.part.jsonl"
        if out.exists():
            continue
        jobs.append({"remote": s, "out": str(out), "min_score": args.fineweb_min_score, "min_tokens": 150,
                     "min_subject_hits": 6, "chunk_tokens": args.chunk_tokens})
    log(f"fineweb: {len(jobs)} of {len(shards)} shard(s) to process (each ~2 GB, deleted after)")
    with ProcessPoolExecutor(max_workers=max(1, min(args.workers, 4))) as pool:
        futs = {}
        for j in jobs:
            j["parquet"] = str(hf_file(HF_FINEWEB, j["remote"]))
            futs[pool.submit(fineweb_shard, j)] = j
        for fu in as_completed(futs):
            log(f"  {fu.result()}")
            if not args.keep_parquet:
                Path(futs[fu]["parquet"]).unlink(missing_ok=True)
    # cap per (subject, band): keep the highest-scored, then write the work file build reads
    buckets: dict[tuple, list] = {}
    for p in sorted(KWORK.glob("fineweb_*.part.jsonl")):
        with open(p, "rb") as f:
            for line in f:
                d = jloads(line)
                buckets.setdefault((d["subject"], d["grade_band"]), []).append(d)
    kept = []
    for key, lst in sorted(buckets.items()):
        lst.sort(key=lambda d: -d["score"])
        kept.extend(lst[: args.fineweb_per_bucket])
        log(f"  fineweb {key[0]}/{key[1]}: {min(len(lst), args.fineweb_per_bucket):,} of {len(lst):,}")
    write_docs("fineweb", kept)


# ======================================================================================================
# 4. Build: chunks -> R2 bundles + D1 index (contentless FTS5: the index lives in D1, the text in R2)
# ======================================================================================================
CHUNKS_SCHEMA = """-- PAPT K-12 knowledge core. Chunk text is in R2 (bucket papt-knowledge) at r2_key/r2_offset/r2_length.
CREATE TABLE IF NOT EXISTS k12_chunks (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,                -- openstax | fineweb | scienceqa
  doc_id TEXT NOT NULL,
  grade_band TEXT NOT NULL, grade_min INTEGER, grade_max INTEGER,
  subject TEXT NOT NULL, topic TEXT, title TEXT NOT NULL,
  url TEXT, license TEXT NOT NULL, attribution TEXT,
  chunk_index INTEGER NOT NULL, token_count INTEGER,
  snippet TEXT,                        -- first ~220 characters, for result lists
  r2_key TEXT NOT NULL, r2_offset INTEGER NOT NULL, r2_length INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_k12_band ON k12_chunks(grade_band, subject);
CREATE INDEX IF NOT EXISTS idx_k12_doc ON k12_chunks(doc_id, chunk_index);
CREATE VIRTUAL TABLE IF NOT EXISTS k12_chunks_fts USING fts5(
  title, topic, body, content='', tokenize='porter unicode61 remove_diacritics 2'
);
"""
SOURCE_ORDER = ["openstax", "scienceqa_lectures", "fineweb"]


def cmd_build(args):
    vfile = ik.STATE / "k12_standards_version.txt"
    if (ik.OUT / "k12_standards_parts").exists() and (not vfile.exists() or vfile.read_text().strip() != str(STANDARDS_VERSION)):
        log("standards were built by an older version of this script - rebuilding them from the downloaded files")
        cmd_standards(args)
    out_r2 = ik.OUT / R2_DIR_NAME
    if out_r2.exists():
        shutil.rmtree(out_r2)
    sink = ik.SqlSink("k12_chunks", CHUNKS_SCHEMA, args.part_writes)
    ch_head = ("INSERT OR REPLACE INTO k12_chunks(id,source,doc_id,grade_band,grade_min,grade_max,subject,topic,title,url,"
               "license,attribution,chunk_index,token_count,snippet,r2_key,r2_offset,r2_length) VALUES\n")
    fts_head = "INSERT INTO k12_chunks_fts(rowid,title,topic,body) VALUES\n"
    COST = 7   # row + 2 indexes + contentless FTS segment writes (estimate)
    bundles: dict[tuple, dict] = {}
    vec_out = open(ik.OUT / "k12_chunks_for_vectors.jsonl", "w", encoding="utf-8", newline="\n")
    cid = 0
    group_rows, group_fts = [], []

    def bundle_write(band, source, line: bytes):
        b = bundles.get((band, source))
        if b is None or b["size"] + len(line) > args.bundle_mb * 1_000_000:
            n = (b["n"] + 1) if b else 1
            if b:
                b["f"].close()
            key = f"{band}/{source}/{n:05d}.jsonl"
            path = out_r2 / key
            path.parent.mkdir(parents=True, exist_ok=True)
            b = bundles[(band, source)] = {"f": open(path, "wb"), "size": 0, "n": n, "key": key}
        off = b["size"]
        b["f"].write(line + b"\n")
        b["size"] += len(line) + 1
        return b["key"], off

    def flush():
        nonlocal group_rows, group_fts
        if not group_rows:
            return
        stmts = []
        for head, rows in ((ch_head, group_rows), (fts_head, group_fts)):
            bt = ik.InsertBatcher(head)
            for r in rows:
                s = bt.add(r)
                if s:
                    stmts.append(s)
            stmts.append(bt.flush())
        sink.write_group([s for s in stmts if s], COST * len(group_rows), len(group_rows))
        group_rows, group_fts = [], []

    totals: dict[str, int] = {}
    for name in SOURCE_ORDER:
        wf = KWORK / f"{name}.jsonl"
        if not wf.exists():
            log(f"build: {name} not built - skipping")
            continue
        with open(wf, "rb") as f:
            for line in f:
                d = jloads(line)
                src = d["source"]
                for i, text in enumerate(d["chunks"]):
                    cid += 1
                    body = {"id": cid, "source": src, "doc_id": d["doc_id"], "title": d["title"], "topic": d["topic"],
                            "subject": d["subject"], "grade_band": d["grade_band"], "grade_min": d["grade_min"],
                            "grade_max": d["grade_max"], "url": d["url"], "license": d["license"],
                            "attribution": d["attribution"], "chunk_index": i, "text": text}
                    lb = jdumps(body).encode("utf-8")
                    key, off = bundle_write(d["grade_band"], src, lb)
                    snippet = re.sub(r"\s+", " ", text.replace("## ", ""))[:220]
                    group_rows.append((cid, src, d["doc_id"], d["grade_band"], d["grade_min"], d["grade_max"], d["subject"],
                                       d["topic"], d["title"], d["url"], d["license"], d["attribution"], i,
                                       ik.count_tokens(text), snippet, key, off, len(lb)))
                    group_fts.append((cid, d["title"], d["topic"], text))
                    vec_out.write(jdumps({"id": cid, "source": src, "grade_band": d["grade_band"], "subject": d["subject"],
                                          "text": f"{d['title']}. {text}"[:2000]}) + "\n")
                    totals[src] = totals.get(src, 0) + 1
                    if len(group_rows) >= 150:
                        flush()
    flush()
    for b in bundles.values():
        b["f"].close()
    vec_out.close()
    sink.close()
    log(f"build: {cid:,} chunks {totals}; {len(list(out_r2.rglob('*.jsonl')))} R2 bundles in {out_r2}")


# ======================================================================================================
# Uploads
# ======================================================================================================
def cmd_upload_r2(args):
    root = ik.OUT / R2_DIR_NAME
    if not root.exists():
        sys.exit("nothing to upload: run build first")
    _upload_dir(root, args.k12_bucket, args)


def _upload_dir(root: Path, bucket: str, args):
    from concurrent.futures import ThreadPoolExecutor

    files = sorted(root.rglob("*.jsonl"))
    ik.STATE.mkdir(parents=True, exist_ok=True)
    state_file = ik.STATE / f"r2_{bucket}.json"
    done = json.loads(state_file.read_text()) if state_file.exists() else {}
    todo = []
    for p in files:
        key = p.relative_to(root).as_posix()
        sig = f"{p.stat().st_size}:{int(p.stat().st_mtime)}"
        if done.get(key) != sig:
            todo.append((key, p, sig))
    log(f"R2: {len(todo)} of {len(files)} bundle(s) to upload to {bucket}")

    def put(item):
        key, p, sig = item
        target = [] if args.local else ["--remote"]
        cmd = ik.wrangler_cmd() + ["r2", "object", "put", f"{bucket}/{key}", f"--file={p}",
                                   "--content-type=application/x-ndjson", *target]
        for attempt in range(4):
            r = subprocess.run(cmd, cwd=args.wrangler_cwd or ik.ROOT, capture_output=True, text=True)
            if r.returncode == 0:
                return key, sig
            time.sleep(2 ** attempt)
        raise RuntimeError(f"wrangler r2 put failed for {key}: {(r.stderr or r.stdout)[-400:]}")

    with ThreadPoolExecutor(args.r2_threads) as ex:
        for i, fut in enumerate(as_completed([ex.submit(put, t) for t in todo]), 1):
            key, sig = fut.result()
            done[key] = sig
            state_file.write_text(json.dumps(done, indent=0))
            if i % 10 == 0 or i == len(todo):
                log(f"  R2: {i}/{len(todo)}")
    log("R2 upload complete")


def cmd_upload_d1(args) -> int:
    return ik.upload_parts(["k12_standards", "k12_practice", "k12_chunks"], args.k12_db, args)


# ======================================================================================================
# 5. OPTIONAL Vectorize. Cost note: the Workers Free plan stores 5,000,000 vector dimensions per account
# = about 13,000 chunks at 384 dimensions. The default cap (12,000) stays inside it. Raising it needs Workers
# Paid ($5/mo includes 10M stored dims; beyond that $0.05 per 100M). FTS5 search works without any of this.
# ======================================================================================================
def cmd_vectorize(args):
    try:
        from sentence_transformers import SentenceTransformer
    except ImportError:
        sys.exit("pip install sentence-transformers  (uses your GPU if PyTorch has CUDA)")
    src = ik.OUT / "k12_chunks_for_vectors.jsonl"
    if not src.exists():
        sys.exit("run build first")
    order = {"openstax": 0, "scienceqa": 1, "fineweb": 2}
    rows = [jloads(l) for l in open(src, "rb")]
    rows.sort(key=lambda r: (order.get(r["source"], 9), r["id"]))
    rows = rows[: args.max_vectors]
    dims = 384
    log(f"vectorize: {len(rows):,} chunks x {dims} dims = {len(rows) * dims:,} stored dimensions "
        f"(Workers Free allows 5,000,000 per account)")
    if len(rows) * dims > 5_000_000 and not args.allow_paid_vectors:
        sys.exit("over the free Vectorize allowance; lower --max-vectors or pass --allow-paid-vectors (Workers Paid)")
    model = SentenceTransformer("BAAI/bge-small-en-v1.5")   # same model as Workers AI @cf/baai/bge-small-en-v1.5
    out_dir = ik.OUT / "k12_vectors"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    part, n, f = 0, 0, None
    for i in range(0, len(rows), 256):
        batch = rows[i:i + 256]
        vecs = model.encode([r["text"] for r in batch], normalize_embeddings=True, batch_size=64)
        for r, v in zip(batch, vecs):
            if f is None or n % 20000 == 0:
                if f:
                    f.close()
                part += 1
                f = open(out_dir / f"part{part:03d}.ndjson", "w", encoding="utf-8", newline="\n")
            f.write(json.dumps({"id": str(r["id"]), "values": [round(float(x), 6) for x in v],
                                "metadata": {"grade_band": r["grade_band"], "subject": r["subject"]}}) + "\n")
            n += 1
    if f:
        f.close()
    w = ik.wrangler_cmd()
    cwd = args.wrangler_cwd or ik.ROOT
    subprocess.run(w + ["vectorize", "create", args.vector_index, "--dimensions=384", "--metric=cosine"], cwd=cwd)
    for prop in ("grade_band", "subject"):
        subprocess.run(w + ["vectorize", "create-metadata-index", args.vector_index, f"--property-name={prop}",
                            "--type=string"], cwd=cwd)
    for p in sorted(out_dir.glob("*.ndjson")):
        log(f"Vectorize <- {p.name}")
        subprocess.run(w + ["vectorize", "insert", args.vector_index, f"--file={p}"], cwd=cwd, check=True)
    log("vectorize done. To use it, uncomment the [[vectorize]] and [ai] blocks in wrangler.toml and deploy.")


# ======================================================================================================
def build_parser():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("--part-writes", type=int, default=90_000)
        p.add_argument("--chunk-tokens", type=int, default=500)
        p.add_argument("--workers", type=int, default=8)
        p.add_argument("--k12-db", default=D1_DB)
        p.add_argument("--k12-bucket", default=R2_BUCKET)
        p.add_argument("--daily-row-budget", type=int, default=90_000, help="shared with ingest_knowledge.py; 0 = no limit")
        p.add_argument("--local", action="store_true", help="local D1/R2 (wrangler dev) instead of --remote")
        p.add_argument("--wrangler-cwd")
        p.add_argument("--r2-threads", type=int, default=6)
        p.add_argument("--bundle-mb", type=float, default=8.0)
        p.add_argument("--keep-parquet", action="store_true")
        # standards
        p.add_argument("--jurisdictions", default="Florida,Multi-State",
                       help="comma list, matched case-insensitively against each framework's jurisdiction "
                            "(Multi-State = Common Core + NGSS). Names seen are logged to data/state/k12_jurisdictions.txt")
        p.add_argument("--exclude-frameworks", default="XQ Competencies,Carnegie,WIDA,DALE",
                       help="comma list of framework-name fragments to leave out (non-subject frameworks)")
        p.add_argument("--standards-nodes", help="local nodes.jsonl (skip download)")
        p.add_argument("--standards-rels", help="local relationships.jsonl (skip download)")
        # practice
        p.add_argument("--keep-image-questions", action="store_true", help="keep ScienceQA questions that need a picture")
        # openstax
        p.add_argument("--books", help="comma list of OpenStax slugs to include (default: all K-12 books)")
        p.add_argument("--openstax-dir", help="folder that already holds the cloned osbooks-* repos")
        # fineweb
        p.add_argument("--fineweb-shards", type=int, default=3, help="sample-10BT parquet files to scan (~2 GB each)")
        p.add_argument("--fineweb-min-score", type=float, default=4.0)
        p.add_argument("--fineweb-per-bucket", type=int, default=1500, help="max documents per (subject, grade band)")
        # vectorize
        p.add_argument("--max-vectors", type=int, default=12_000)
        p.add_argument("--allow-paid-vectors", action="store_true")
        p.add_argument("--vector-index", default="papt-k12-vec")

    for name in ("standards", "practice", "openstax", "fineweb", "build", "upload-r2", "upload-d1", "vectorize", "all"):
        common(sub.add_parser(name))
    return ap


def main(argv=None):
    args = build_parser().parse_args(argv)
    steps = {"standards": cmd_standards, "practice": cmd_practice, "openstax": cmd_openstax, "fineweb": cmd_fineweb,
             "build": cmd_build, "upload-r2": cmd_upload_r2, "vectorize": cmd_vectorize}
    if args.cmd == "upload-d1":
        sys.exit(cmd_upload_d1(args))
    if args.cmd == "all":
        for s in ("standards", "practice", "openstax", "fineweb", "build", "upload-r2"):
            steps[s](args)
        sys.exit(cmd_upload_d1(args))
    steps[args.cmd](args)


if __name__ == "__main__":
    main()
