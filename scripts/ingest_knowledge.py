#!/usr/bin/env python3
"""
PAPT knowledge ingestion: US English dictionary + kid-safe encyclopedia -> Cloudflare D1 + R2.

  python scripts/ingest_knowledge.py dictionary            # download Kaikki, build data/out/dictionary_seed.sql (+ parts)
  python scripts/ingest_knowledge.py encyclopedia          # pull wikimedia/wikipedia parquet, clean, chunk, classify
  python scripts/ingest_knowledge.py upload-d1 --what dictionary|encyclopedia [--daily-row-budget 90000]
  python scripts/ingest_knowledge.py upload-r2             # push the article bundles to R2 (via wrangler)
  python scripts/ingest_knowledge.py all                   # build both, then upload both

Requirements:  pip install requests pyarrow huggingface_hub orjson   (orjson optional, ~3x faster parse)
               Node + wrangler logged in once: `npx wrangler login`  (no separate R2 keys needed)

R2 layout:     articles are packed into ~8 MB JSONL bundles (bundles/<source>/00001.jsonl), one full article per
               line (Markdown text + 500-token chunks). D1 stores each article's bundle key, byte offset and length,
               so the relay reads exactly one article with a single ranged R2 GET. ~300 objects instead of ~250,000.

Every stage is resumable: downloads use HTTP Range, encyclopedia shards are checkpointed,
D1 parts and R2 keys are tracked in data/state/*.json|txt. Re-run the same command after a crash.
"""
from __future__ import annotations

import argparse
import gzip
import io
import json
import os
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from pathlib import Path

try:
    import orjson

    def jloads(s):
        return orjson.loads(s)

    def jdumps(o) -> str:
        return orjson.dumps(o).decode()
except ImportError:  # pragma: no cover
    def jloads(s):
        return json.loads(s)

    def jdumps(o) -> str:
        return json.dumps(o, ensure_ascii=False, separators=(",", ":"))

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW, WORK, OUT, STATE = DATA / "raw", DATA / "work", DATA / "out", DATA / "state"

KAIKKI_FULL = "https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl"
KAIKKI_WORDS = "https://kaikki.org/dictionary/English/words/kaikki.org-dictionary-English-words.jsonl"
HF_REPO = "wikimedia/wikipedia"
HF_SIMPLE, HF_EN = "20231101.simple", "20231101.en"

D1_MAX_STMT = 100_000          # D1 hard limit per statement (bytes)
STMT_TARGET = 90_000           # stay under it with headroom


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


# --------------------------------------------------------------------------------------
# SQL writing (D1-safe: no BEGIN/COMMIT, every statement < 100 KB, split into budgeted parts)
# --------------------------------------------------------------------------------------
def q(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return repr(v)
    s = str(v).replace("\x00", "")
    return "'" + s.replace("'", "''") + "'"


class SqlSink:
    """Writes one full seed file plus numbered parts sized for D1's daily write budget.

    `writes_per_row` = 1 (table) + 1 per secondary index + FTS overhead estimate. Each part
    is capped at `part_writes` estimated rows-written so a free-plan account can load one part
    per day without tripping the 100k rows/day ceiling.
    """

    def __init__(self, name: str, schema_sql: str, part_writes: int):
        self.name = name
        self.full_path = OUT / f"{name}_seed.sql"
        self.parts_dir = OUT / f"{name}_parts"
        if self.parts_dir.exists():
            shutil.rmtree(self.parts_dir)
        self.parts_dir.mkdir(parents=True)
        OUT.mkdir(parents=True, exist_ok=True)
        self.full = open(self.full_path, "w", encoding="utf-8", newline="\n")
        self.full.write(schema_sql)
        (self.parts_dir / "000_schema.sql").write_text(schema_sql, encoding="utf-8", newline="\n")
        self.part_writes = part_writes
        self.part_idx, self.part_cost, self.part = 0, 0, None
        self.manifest: list[dict] = [{"file": "000_schema.sql", "est_rows_written": 0, "rows": 0}]
        self.rows_in_part = 0
        self.total_rows = 0

    def _roll(self):
        if self.part:
            self.part.close()
            self.manifest.append({"file": self.part_file.name, "est_rows_written": self.part_cost,
                                  "rows": self.rows_in_part})
        self.part_idx += 1
        self.part_file = self.parts_dir / f"{self.part_idx:03d}_data.sql"
        self.part = open(self.part_file, "w", encoding="utf-8", newline="\n")
        self.part_cost = self.rows_in_part = 0

    def write_group(self, statements: list[str], cost: int, rows: int):
        """A group of statements that must land in the same part (e.g. a row batch + its FTS rows)."""
        if self.part is None or (self.part_cost + cost > self.part_writes and self.part_cost > 0):
            self._roll()
        for s in statements:
            if len(s.encode("utf-8")) >= D1_MAX_STMT:
                raise ValueError(f"statement too long for D1 ({len(s)} bytes)")
            self.full.write(s)
            self.part.write(s)
        self.part_cost += cost
        self.rows_in_part += rows
        self.total_rows += rows

    def close(self):
        if self.part:
            self.part.close()
            self.manifest.append({"file": self.part_file.name, "est_rows_written": self.part_cost,
                                  "rows": self.rows_in_part})
        self.full.close()
        (self.parts_dir / "manifest.json").write_text(json.dumps(self.manifest, indent=1))
        log(f"{self.name}: {self.total_rows:,} rows -> {self.full_path.name} "
            f"({self.full_path.stat().st_size / 1e6:.1f} MB), {len(self.manifest) - 1} upload parts")


class InsertBatcher:
    """Packs rows into multi-row INSERT statements that each stay under STMT_TARGET bytes."""

    def __init__(self, head: str):
        self.head = head  # e.g. "INSERT OR REPLACE INTO t(a,b) VALUES\n"
        self.rows: list[str] = []
        self.size = len(head)

    def add(self, values: tuple) -> str | None:
        tup = "(" + ",".join(q(v) for v in values) + ")"
        n = len(tup.encode("utf-8")) + 2
        flushed = None
        if self.rows and self.size + n > STMT_TARGET:
            flushed = self.flush()
        self.rows.append(tup)
        self.size += n
        return flushed

    def flush(self) -> str | None:
        if not self.rows:
            return None
        s = self.head + ",\n".join(self.rows) + ";\n"
        self.flushed_rows = len(self.rows)
        self.rows, self.size = [], len(self.head)
        return s


# --------------------------------------------------------------------------------------
# Download with resume
# --------------------------------------------------------------------------------------
def download(url: str, dest: Path) -> Path:
    import requests

    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    head = requests.head(url, allow_redirects=True, timeout=60)
    total = int(head.headers.get("Content-Length", 0))
    if dest.exists() and (not total or dest.stat().st_size == total):
        log(f"cached: {dest.name} ({dest.stat().st_size / 1e9:.2f} GB)")
        return dest
    have = tmp.stat().st_size if tmp.exists() else 0
    headers = {"Range": f"bytes={have}-"} if have else {}
    log(f"downloading {url} -> {dest.name} (resume at {have / 1e6:.0f} MB, total {total / 1e9:.2f} GB)")
    with requests.get(url, headers=headers, stream=True, timeout=120) as r:
        if have and r.status_code != 206:
            have = 0  # server ignored Range: restart
        r.raise_for_status()
        mode = "ab" if have else "wb"
        last = time.time()
        with open(tmp, mode) as f:
            for chunk in r.iter_content(chunk_size=8 << 20):
                f.write(chunk)
                have += len(chunk)
                if time.time() - last > 10:
                    pct = f"{100 * have / total:.1f}%" if total else ""
                    log(f"  {have / 1e9:.2f} GB {pct}")
                    last = time.time()
    tmp.replace(dest)
    return dest


def open_text(path: Path):
    if path.suffix == ".gz":
        return io.TextIOWrapper(gzip.open(path, "rb"), encoding="utf-8")
    return open(path, "r", encoding="utf-8")


# --------------------------------------------------------------------------------------
# 1. Dictionary (Kaikki / Wiktionary)
# --------------------------------------------------------------------------------------
NON_US_REGION = {"British", "UK", "England", "Commonwealth", "Australia", "New-Zealand", "Ireland",
                 "Scotland", "Wales", "India", "South-Africa", "Singapore", "Hong-Kong", "Nigeria",
                 "Northern-England", "Received-Pronunciation", "RP", "Cockney", "Geordie", "Scouse"}
US_TAGS = {"US", "General-American", "American", "North-America", "Canada"}
DROP_SENSE_TAGS = {"obsolete", "archaic", "form-of", "alt-of", "no-gloss", "misspelling",
                   "nonstandard", "rare", "historical"}  # 'historical' = historical sense, not history topic
UNSAFE_TAGS = {"vulgar", "offensive", "derogatory", "slur", "ethnic", "pejorative", "sexual",
               "euphemistic", "slang-vulgar"}
UNSAFE_TOPICS = {"sexuality", "sex", "BDSM", "pornography", "prostitution", "drugs", "recreational-drugs"}
SKIP_POS = {"character", "symbol", "punct", "romanization", "name"}


def pick_ipa(sounds: list[dict]) -> str | None:
    us, neutral, anything = None, None, None
    for s in sounds or ():
        ipa = s.get("ipa")
        if not ipa:
            continue
        tags = set(s.get("tags") or ()) | set(s.get("raw_tags") or ())
        if tags & US_TAGS and not us:
            us = ipa
        elif not (tags & NON_US_REGION) and not neutral:
            neutral = ipa
        anything = anything or ipa
    return us or neutral


def pick_example(sense: dict) -> str | None:
    best = None
    for ex in sense.get("examples") or ():
        t = (ex.get("text") or "").strip()
        if not t or len(t) > 240:
            continue
        if ex.get("type") in (None, "example"):
            return t  # short usage example beats a dated quotation
        best = best or t
    return best


def dictionary_rows(path: Path, args):
    seen = set()
    stats = dict(lines=0, entries=0, senses=0, kept=0)
    with open_text(path) as f:
        for line in f:
            stats["lines"] += 1
            if stats["lines"] % 250_000 == 0:
                log(f"  dictionary: {stats['lines']:,} lines, {stats['kept']:,} senses kept")
            try:
                e = jloads(line)
            except ValueError:
                continue
            if e.get("lang_code") != "en" or "senses" not in e:
                continue
            pos = e.get("pos") or ""
            if pos in SKIP_POS and not (pos == "name" and args.keep_proper_nouns):
                continue
            word = (e.get("word") or "").strip()
            if not word or len(word) > 80:
                continue
            stats["entries"] += 1
            ipa = pick_ipa(e.get("sounds"))
            rank = 0
            for s in e["senses"]:
                stats["senses"] += 1
                glosses = s.get("glosses")
                if not glosses:
                    continue
                tags = set(s.get("tags") or ())
                if not args.keep_forms and (s.get("form_of") or s.get("alt_of")):
                    continue
                if tags & DROP_SENSE_TAGS and not args.keep_archaic:
                    continue
                if (tags & NON_US_REGION) and not (tags & US_TAGS):
                    continue  # British-only / other-region-only sense
                if args.kid_safe and (tags & UNSAFE_TAGS or set(s.get("topics") or ()) & UNSAFE_TOPICS):
                    continue
                definition = glosses[-1].strip()
                key = (word.lower(), pos, definition.lower())
                if key in seen:
                    continue
                seen.add(key)
                rank += 1
                if rank > args.max_senses:
                    break
                stats["kept"] += 1
                yield (word, pos, definition, pick_example(s), ipa, rank)
    log(f"dictionary parse done: {stats}")


DICT_SCHEMA = """-- PAPT dictionary (Kaikki/Wiktionary, CC BY-SA 4.0 + GFDL). Generated by ingest_knowledge.py
CREATE TABLE IF NOT EXISTS dictionary (
  id INTEGER PRIMARY KEY,
  word TEXT NOT NULL COLLATE NOCASE,
  pos TEXT NOT NULL,
  definition TEXT NOT NULL,
  example TEXT,
  ipa TEXT,
  sense_rank INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_dictionary_word ON dictionary(word COLLATE NOCASE, pos, sense_rank);
"""


def cmd_dictionary(args):
    src = Path(args.dict_file) if args.dict_file else download(
        KAIKKI_WORDS if args.dict_source == "words" else KAIKKI_FULL,
        RAW / ("kaikki-English-words.jsonl" if args.dict_source == "words" else "kaikki-English.jsonl"))
    sink = SqlSink("dictionary", DICT_SCHEMA, args.part_writes)
    head = "INSERT OR REPLACE INTO dictionary(id,word,pos,definition,example,ipa,sense_rank) VALUES\n"
    b = InsertBatcher(head)
    writes_per_row = 2  # table row + idx_dictionary_word row

    def emit(stmt):
        if stmt:
            sink.write_group([stmt], b.flushed_rows * writes_per_row, b.flushed_rows)

    for rid, row in enumerate(dictionary_rows(src, args), start=1):
        emit(b.add((rid,) + row))
    emit(b.flush())
    sink.close()


# --------------------------------------------------------------------------------------
# 2. Encyclopedia (wikimedia/wikipedia parquet)
# --------------------------------------------------------------------------------------
SUBJECTS: dict[str, list[str]] = {
    "math": ["mathematics", "mathematical", "mathematician", "algebra", "geometry", "arithmetic", "equation",
             "theorem", "integer", "fraction", "polynomial", "calculus", "trigonometry", "probability",
             "statistics", "prime number", "triangle", "polygon", "angle", "function", "variable",
             "number theory", "decimal", "exponent", "logarithm", "ratio", "graph theory", "matrix",
             "coordinate", "geometric", "symmetry", "measurement"],
    "science": ["physics", "chemistry", "biology", "scientist", "physicist", "chemist", "biologist",
                "atom", "molecule", "chemical element", "cell", "energy", "force", "gravity", "evolution",
                "organism", "photosynthesis", "planet", "solar system", "astronomy", "galaxy", "star",
                "earth science", "geology", "volcano", "earthquake", "ecosystem", "climate", "weather",
                "electricity", "magnetism", "light", "wave", "genetics", "dna", "protein", "anatomy",
                "organ", "bacteria", "virus", "experiment", "hypothesis", "periodic table", "compound",
                "mineral", "fossil", "dinosaur", "species", "mammal", "reptile", "plant", "habitat"],
    "us_history": ["united states", "american revolution", "civil war", "colonial", "thirteen colonies",
                   "founding fathers", "president of the united states", "declaration of independence",
                   "reconstruction", "civil rights movement", "slavery in the united states", "native american",
                   "louisiana purchase", "westward expansion", "great depression", "new deal", "union army",
                   "confederate", "abolitionist", "pilgrims", "jamestown"],
    "world_history": ["empire", "dynasty", "ancient", "medieval", "renaissance", "revolution", "world war",
                      "kingdom", "pharaoh", "roman", "greek", "civilization", "historian", "treaty", "war",
                      "battle", "monarch", "emperor", "colonialism", "industrial revolution", "middle ages",
                      "byzantine", "ottoman", "mesopotamia", "cold war", "crusades", "feudalism", "reformation"],
    "civics": ["constitution", "government", "democracy", "congress", "senate", "house of representatives",
               "supreme court", "bill of rights", "amendment", "election", "voting", "citizenship",
               "federalism", "separation of powers", "checks and balances", "legislature", "judiciary",
               "executive branch", "law", "rights", "political party", "republic", "civic", "jury"],
    "computer_science": ["computer", "computing", "algorithm", "programming language", "software",
                         "hardware", "internet", "data structure", "operating system", "binary", "cpu",
                         "computer scientist", "programmer", "encryption", "network", "database",
                         "artificial intelligence", "machine learning", "compiler", "source code",
                         "web browser", "computer science", "robot", "byte", "transistor"],
}
# Leads that look like pop culture / sports / geography stubs: never pulled from full English Wikipedia.
EN_NEGATIVE = re.compile(
    r"\b(footballer|football club|soccer|basketball|baseball player|cricketer|album|single by|song by|"
    r"rapper|singer|band from|record label|film directed|feature film|television series|tv series|"
    r"sitcom|episode of|video game|racehorse|wrestler|actress|actor|beauty pageant|village in|"
    r"commune in|municipality in|census-designated|unincorporated community|is a town in|is a city in|"
    r"species of (moth|beetle|snail|fly|spider|wasp|fungus|sea snail|plant)|genus of|railway station|"
    r"high school in|church in|ship of the|asteroid)\b", re.I)
UNSAFE = re.compile(
    r"\b(porn\w*|erotic\w*|fetish\w*|bdsm|prostitut\w*|escort agency|strip club|sex toy|masturbat\w*|"
    r"hentai|nudis\w*|sexual position|sex work\w*|onlyfans|incest|bestiality|paraphilia|"
    r"suicide method|serial killer|torture|beheading|gore)\b", re.I)
SUBJECT_RX = {k: re.compile(r"\b(" + "|".join(re.escape(w) for w in v) + r")s?\b", re.I)
              for k, v in SUBJECTS.items()}
CUT_SECTIONS = {"references", "other websites", "related pages", "external links", "see also",
                "further reading", "notes", "sources", "bibliography", "footnotes", "citations",
                "gallery", "works cited", "explanatory notes"}
_PAREN_JUNK = re.compile(r"\(\s*[;,]?\s*\)")
_WS = re.compile(r"[ \t]+")
_SENT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])")


def classify(title: str, lead: str) -> tuple[str | None, int]:
    text = f"{title} {title} {lead}"  # title counts double
    best, best_score = None, 0
    for subj, rx in SUBJECT_RX.items():
        sc = len(rx.findall(text))
        if sc > best_score:
            best, best_score = subj, sc
    return best, best_score


def is_heading(line: str) -> bool:
    s = line.strip()
    return (0 < len(s) <= 60 and s[-1] not in ".!?:;,)\"'" and s[0].isupper()
            and len(s.split()) <= 8 and not s.startswith(("*", "-", "|")))


def clean_article(text: str) -> tuple[str, list[str]]:
    """Returns (markdown, paragraphs). Headings become '## X'; reference/link sections are cut."""
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text.replace("\r", ""))]
    md, paras = [], []
    for b in blocks:
        if not b:
            continue
        lines = b.split("\n")
        if len(lines) == 1 and is_heading(lines[0]):
            if lines[0].strip().lower() in CUT_SECTIONS:
                break
            md.append(f"## {lines[0].strip()}")
            continue
        # a heading glued to the first line of its paragraph
        if len(lines) > 1 and is_heading(lines[0]) and len(lines[1]) > 60:
            if lines[0].strip().lower() in CUT_SECTIONS:
                break
            md.append(f"## {lines[0].strip()}")
            lines = lines[1:]
        p = _WS.sub(" ", _PAREN_JUNK.sub("", " ".join(l.strip() for l in lines))).strip()
        p = p.replace(" ,", ",").replace(" .", ".")
        if len(p) < 3:
            continue
        md.append(p)
        paras.append(p)
    return "\n\n".join(md), paras


def count_tokens(s: str) -> int:
    return int(len(s.split()) * 1.33) + 1  # ~cl100k ratio for English prose


def chunk_paragraphs(paras: list[str], target: int, overlap_sents: int = 1) -> list[str]:
    chunks, cur, cur_tok = [], [], 0
    sents = []
    for p in paras:
        ps = _SENT.split(p)
        sents.extend(ps)
        sents.append("\n\n")  # paragraph break marker
    for s in sents:
        if s == "\n\n":
            if cur and cur[-1] != "\n\n":
                cur.append("\n\n")
            continue
        t = count_tokens(s)
        if cur_tok + t > target and cur_tok > target * 0.4:
            chunks.append(" ".join(cur).replace(" \n\n ", "\n\n").strip())
            tail = [x for x in cur if x != "\n\n"][-overlap_sents:] if overlap_sents else []
            cur, cur_tok = list(tail), sum(count_tokens(x) for x in tail)
        cur.append(s)
        cur_tok += t
    if cur:
        last = " ".join(cur).replace(" \n\n ", "\n\n").strip()
        if last:
            chunks.append(last)
    return chunks


def _syllables(w: str) -> int:
    w = w.lower().strip(".,;:!?\"'()")
    if not w:
        return 0
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and not w.endswith(("le", "ee")) and n > 1:
        n -= 1
    return max(1, n)


def grade_level(text: str) -> float:
    words = re.findall(r"[A-Za-z']+", text)
    if len(words) < 20:
        return 0.0
    sents = max(1, len(_SENT.split(text)))
    syl = sum(_syllables(w) for w in words)
    return round(0.39 * len(words) / sents + 11.8 * syl / len(words) - 15.59, 1)


def summarize(paras: list[str], limit: int = 480) -> str:
    if not paras:
        return ""
    s = ""
    for sent in _SENT.split(paras[0]):
        if len(s) + len(sent) + 1 > limit and s:
            break
        s = f"{s} {sent}".strip()
    return s[:limit]


def process_shard(job: dict) -> dict:
    """Worker: parquet shard -> work JSONL of kept, cleaned, chunked, classified articles."""
    import pyarrow.parquet as pq

    src, out, source = Path(job["parquet"]), Path(job["out"]), job["source"]
    tmp = out.with_suffix(".tmp")
    st = dict(read=0, kept=0, unsafe=0, offtopic=0, short=0)
    pf = pq.ParquetFile(src)
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        for batch in pf.iter_batches(batch_size=2000, columns=["id", "url", "title", "text"]):
            cols = batch.to_pydict()
            for wid, url, title, text in zip(cols["id"], cols["url"], cols["title"], cols["text"]):
                st["read"] += 1
                if not text or title.startswith(("List of", "Lists of")) and source == "en":
                    continue
                lead = text[:1500]
                if UNSAFE.search(title) or UNSAFE.search(lead):
                    st["unsafe"] += 1
                    continue
                subject, score = classify(title, lead)
                if source == "en":
                    if score < job["min_score"] or EN_NEGATIVE.search(lead[:400]):
                        st["offtopic"] += 1
                        continue
                md, paras = clean_article(text)
                words = sum(len(p.split()) for p in paras)
                if words < job["min_words"]:
                    st["short"] += 1
                    continue
                if source == "simple" and score < 2:
                    subject = "general"
                chunks = chunk_paragraphs(paras, job["chunk_tokens"])
                st["kept"] += 1
                f.write(jdumps({
                    "source": source, "wiki_id": str(wid), "title": title, "url": url,
                    "subject": subject or "general", "score": score,
                    "summary": summarize(paras), "markdown": f"# {title}\n\n{md}",
                    "word_count": words, "grade_level": grade_level(" ".join(paras[:6])),
                    "chunks": [{"i": i, "tokens": count_tokens(c), "text": c} for i, c in enumerate(chunks)],
                }) + "\n")
    tmp.replace(out)
    if job.get("delete_parquet"):
        src.unlink(missing_ok=True)
    return {"shard": src.name, **st}


def list_shards(config: str) -> list[str]:
    from huggingface_hub import HfApi

    files = HfApi().list_repo_files(HF_REPO, repo_type="dataset")
    return sorted(f for f in files if f.startswith(config + "/") and f.endswith(".parquet"))


def fetch_shard(fname: str) -> Path:
    from huggingface_hub import hf_hub_download

    return Path(hf_hub_download(HF_REPO, fname, repo_type="dataset", local_dir=RAW / "wikipedia"))


ENC_SCHEMA = """-- PAPT encyclopedia index (Wikipedia, CC BY-SA 4.0). Full text lives in R2 at r2_key.
CREATE TABLE IF NOT EXISTS encyclopedia_articles (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,            -- 'simple' (7th-grade reading) | 'en' (curriculum deep dive)
  wiki_id TEXT NOT NULL,
  title TEXT NOT NULL COLLATE NOCASE,
  subject TEXT NOT NULL,           -- math|science|us_history|world_history|civics|computer_science|general
  url TEXT NOT NULL,
  summary TEXT NOT NULL,
  r2_key TEXT NOT NULL,            -- bundle object in R2
  r2_offset INTEGER NOT NULL,      -- byte offset of this article's JSON line inside the bundle
  r2_length INTEGER NOT NULL,      -- byte length of that line (no newline)
  word_count INTEGER,
  chunk_count INTEGER,
  grade_level REAL
);
CREATE INDEX IF NOT EXISTS idx_enc_title ON encyclopedia_articles(title COLLATE NOCASE, source);
CREATE VIRTUAL TABLE IF NOT EXISTS encyclopedia_fts USING fts5(
  title, summary, subject UNINDEXED,
  content='encyclopedia_articles', content_rowid='id',
  tokenize='porter unicode61 remove_diacritics 2'
);
"""
CHUNK_SCHEMA = """CREATE TABLE IF NOT EXISTS encyclopedia_chunks (
  id INTEGER PRIMARY KEY,
  article_id INTEGER NOT NULL,
  chunk_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  url TEXT NOT NULL,
  chunk_text TEXT NOT NULL,
  token_count INTEGER
);
CREATE INDEX IF NOT EXISTS idx_chunks_article ON encyclopedia_chunks(article_id, chunk_index);
CREATE VIRTUAL TABLE IF NOT EXISTS encyclopedia_chunks_fts USING fts5(
  chunk_text, title UNINDEXED, content='encyclopedia_chunks', content_rowid='id',
  tokenize='porter unicode61 remove_diacritics 2'
);
"""


def cmd_encyclopedia(args):
    WORK.mkdir(parents=True, exist_ok=True)
    jobs = []
    for source, config in (("simple", HF_SIMPLE), ("en", HF_EN)):
        if source == "en" and args.skip_en:
            continue
        if args.local_shards:
            shards = sorted(str(p) for p in Path(args.local_shards).glob(f"{source}*.parquet"))
        else:
            shards = list_shards(config)
            if source == "en" and args.en_shards:
                shards = shards[: args.en_shards]
        for s in shards:
            out = WORK / f"enc_{source}_{Path(s).stem}.jsonl"
            if out.exists():
                continue  # checkpoint: shard already processed
            jobs.append({"source": source, "remote": s, "out": str(out), "min_score": args.en_min_score,
                         "min_words": args.min_words if source == "en" else 40,
                         "chunk_tokens": args.chunk_tokens,
                         "delete_parquet": not args.keep_parquet and not args.local_shards})
    log(f"encyclopedia: {len(jobs)} shard(s) to process")
    # Download sequentially (bandwidth-bound), process in parallel (CPU-bound): keep N in flight.
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        futs = []
        for j in jobs:
            j["parquet"] = j["remote"] if args.local_shards else str(fetch_shard(j["remote"]))
            futs.append(pool.submit(process_shard, j))
            while sum(not f.done() for f in futs) >= args.workers * 2:
                time.sleep(1)
        for f in as_completed(futs):
            log(f"  shard done: {f.result()}")
    build_encyclopedia_outputs(args)


def build_encyclopedia_outputs(args):
    work_files = sorted(WORK.glob("enc_simple_*.jsonl")) + sorted(WORK.glob("enc_en_*.jsonl"))
    # Pass 1: index en candidates and apply the per-subject cap by score (keeps the most on-topic).
    en_pick: set[tuple[str, int]] = set()
    cands: dict[str, list] = {}
    for wf in work_files:
        if "_en_" not in wf.name:
            continue
        with open(wf, "rb") as f:
            for ln, line in enumerate(f):
                d = jloads(line)
                cands.setdefault(d["subject"], []).append((d["score"], d["word_count"], wf.name, ln))
    for subj, lst in cands.items():
        lst.sort(reverse=True)
        for _, _, fn, ln in lst[: args.en_max_per_subject]:
            en_pick.add((fn, ln))
        log(f"  en/{subj}: {min(len(lst), args.en_max_per_subject):,} of {len(lst):,} candidates kept")

    schema = ENC_SCHEMA + (CHUNK_SCHEMA if args.chunks_in_d1 else "")
    sink = SqlSink("encyclopedia", schema, args.part_writes)
    art_head = ("INSERT OR REPLACE INTO encyclopedia_articles(id,source,wiki_id,title,subject,url,summary,"
                "r2_key,r2_offset,r2_length,word_count,chunk_count,grade_level) VALUES\n")
    fts_head = "INSERT INTO encyclopedia_fts(rowid,title,summary,subject) VALUES\n"
    ch_head = "INSERT OR REPLACE INTO encyclopedia_chunks(id,article_id,chunk_index,title,subject,url,chunk_text,token_count) VALUES\n"
    chf_head = "INSERT INTO encyclopedia_chunks_fts(rowid,chunk_text,title) VALUES\n"
    # Estimated D1 rows written: article row + title index + ~3 for FTS shadow tables.
    ART_COST, CHUNK_COST = 5, 5

    r2_dir = OUT / "r2"
    if r2_dir.exists():
        shutil.rmtree(r2_dir)
    bundle = {"f": None, "key": None, "size": 0, "n": {}}

    def bundle_write(source: str, line: bytes) -> tuple[str, int]:
        if bundle["f"] is None or bundle["size"] + len(line) > args.bundle_mb * 1_000_000 or bundle["src"] != source:
            if bundle["f"]:
                bundle["f"].close()
            n = bundle["n"].get(source, 0) + 1
            bundle["n"][source] = n
            bundle["key"] = f"{args.r2_prefix}bundles/{source}/{n:05d}.jsonl"
            path = r2_dir / bundle["key"]
            path.parent.mkdir(parents=True, exist_ok=True)
            bundle.update(f=open(path, "wb"), size=0, src=source)
        off = bundle["size"]
        bundle["f"].write(line + b"\n")
        bundle["size"] += len(line) + 1
        return bundle["key"], off

    chunks_out = open(OUT / "encyclopedia_chunks.jsonl", "w", encoding="utf-8", newline="\n")
    seen_titles: set[tuple[str, str]] = set()
    aid = cid = 0
    group: list[tuple] = []

    def flush_group():
        nonlocal group
        if not group:
            return
        stmts = []
        for head, rows in ((art_head, [g[0] for g in group]), (fts_head, [g[1] for g in group])):
            b = InsertBatcher(head)
            for r in rows:
                s = b.add(r)
                if s:
                    stmts.append(s)
            stmts.append(b.flush())
        cost = ART_COST * len(group)
        if args.chunks_in_d1:
            crows = [c for g in group for c in g[2]]
            for head, rows in ((ch_head, crows), (chf_head, [(c[0], c[6], c[3]) for c in crows])):
                b = InsertBatcher(head)
                for r in rows:
                    s = b.add(r)
                    if s:
                        stmts.append(s)
                stmts.append(b.flush())
            cost += CHUNK_COST * len(crows)
        # Keep group under one FTS-consistent unit: article rows + their FTS rows land in the same part.
        sink.write_group([s for s in stmts if s], cost, len(group))
        group = []

    for wf in work_files:
        is_en = "_en_" in wf.name
        with open(wf, "rb") as f:
            for ln, line in enumerate(f):
                if is_en and (wf.name, ln) not in en_pick:
                    continue
                d = jloads(line)
                tkey = (d["source"], d["title"].lower())
                if tkey in seen_titles:
                    continue
                seen_titles.add(tkey)
                aid += 1
                body = {"id": aid, "source": d["source"], "wiki_id": d["wiki_id"], "title": d["title"],
                        "subject": d["subject"], "url": d["url"], "summary": d["summary"],
                        "grade_level": d["grade_level"], "word_count": d["word_count"],
                        "license": "CC BY-SA 4.0 — Wikipedia contributors", "markdown": d["markdown"],
                        "chunks": [{"index": c["i"], "token_count": c["tokens"], "chunk_text": c["text"]}
                                   for c in d["chunks"]]}
                line_b = jdumps(body).encode("utf-8")
                r2_key, r2_off = bundle_write(d["source"], line_b)
                art = (aid, d["source"], d["wiki_id"], d["title"], d["subject"], d["url"], d["summary"],
                       r2_key, r2_off, len(line_b), d["word_count"], len(d["chunks"]), d["grade_level"])
                fts = (aid, d["title"], d["summary"], d["subject"])
                crows = []
                for c in d["chunks"]:
                    cid += 1
                    crows.append((cid, aid, c["i"], d["title"], d["subject"], d["url"], c["text"], c["tokens"]))
                    chunks_out.write(jdumps({"id": f"{d['source']}-{d['wiki_id']}-{c['i']}", "article_id": aid,
                                             "title": d["title"], "subject": d["subject"], "url": d["url"],
                                             "chunk_index": c["i"], "token_count": c["tokens"],
                                             "chunk_text": c["text"]}) + "\n")
                group.append((art, fts, crows))
                if len(group) >= 200:
                    flush_group()
    flush_group()
    sink.close()
    if bundle["f"]:
        bundle["f"].close()
    chunks_out.close()
    nb = sum(1 for _ in r2_dir.rglob("*.jsonl")) if r2_dir.exists() else 0
    log(f"encyclopedia: {aid:,} articles, {cid:,} chunks; {nb} R2 bundle(s) in {r2_dir}")


# --------------------------------------------------------------------------------------
# Upload: D1 via wrangler (budgeted, resumable) and R2 via S3 API (threaded, resumable)
# --------------------------------------------------------------------------------------
def wrangler_cmd() -> list[str]:
    w = shutil.which("wrangler")
    if w:
        return [w]
    npx = shutil.which("npx")
    if not npx:
        sys.exit("wrangler not found: install Node.js, then `npm i -g wrangler` or use npx")
    return [npx, "--yes", "wrangler"]


def _budget_state(args):
    """D1's free write allowance is per account per UTC day, so the budget is tracked per UTC day across runs."""
    f = STATE / "d1_daily_budget.json"
    today = time.strftime("%Y-%m-%d", time.gmtime())
    st = json.loads(f.read_text()) if f.exists() else {}
    if st.get("date") != today:
        st = {"date": today, "spent": 0}
    return f, st


def upload_parts(names: list[str], db: str, args) -> int:
    """Loads SQL parts into D1 in order, inside one shared per-UTC-day budget (all PAPT scripts share it).
    Returns 0 when every named set is fully loaded, 3 when today's budget ran out, 4 when wrangler failed."""
    STATE.mkdir(parents=True, exist_ok=True)
    budget_file, budget = _budget_state(args)
    target = ["--local"] if getattr(args, "local", False) else ["--remote"]
    for what in names:
        parts_dir = OUT / f"{what}_parts"
        if not (parts_dir / "manifest.json").exists():
            log(f"{what}: nothing built yet - skipping")
            continue
        manifest = json.loads((parts_dir / "manifest.json").read_text())
        state_file = STATE / f"d1_{db}_{what}.json"
        done = set(json.loads(state_file.read_text())) if state_file.exists() else set()
        for p in manifest:
            if p["file"] in done:
                continue
            if args.daily_row_budget and budget["spent"] + p["est_rows_written"] > args.daily_row_budget:
                left = sum(1 for m in manifest if m["file"] not in done)
                log(f"today's D1 budget is used (~{budget['spent']:,} rows written, UTC {budget['date']}). "
                    f"{what}: {left} of {len(manifest)} part(s) left. Continues after 00:00 UTC.")
                return 3
            cmd = wrangler_cmd() + ["d1", "execute", db, *target, f"--file={parts_dir / p['file']}", "--yes"]
            log(f"D1 {db} <- {what}/{p['file']} ({p['rows']:,} rows, ~{p['est_rows_written']:,} writes)")
            r = subprocess.run(cmd, cwd=getattr(args, "wrangler_cwd", None) or ROOT)
            if r.returncode != 0:
                # D1 rolls the whole file back, so nothing is half-loaded. Usually the day's limit; retried next run.
                log(f"wrangler failed on {what}/{p['file']} (rolled back; will retry next run)")
                return 4
            done.add(p["file"])
            state_file.write_text(json.dumps(sorted(done)))
            budget["spent"] += p["est_rows_written"]
            budget_file.write_text(json.dumps(budget))
        log(f"D1 upload of {what} complete")
    return 0


def cmd_upload_d1(args) -> int:
    """Returns 0 when everything requested is loaded, 3 when today's budget ran out (run again after 00:00 UTC)."""
    whats = ["dictionary", "encyclopedia"] if args.what == "all" else [args.what]
    return upload_parts(whats, args.d1_db, args)


def cmd_upload_r2(args):
    r2_dir = OUT / "r2"
    files = sorted(p for p in r2_dir.rglob("*.jsonl")) if r2_dir.exists() else []
    if not files:
        sys.exit("no bundles in data/out/r2 - run the encyclopedia step first")
    STATE.mkdir(parents=True, exist_ok=True)
    state_file = STATE / f"r2_{args.r2_bucket}.json"
    done = json.loads(state_file.read_text()) if state_file.exists() else {}
    todo = []
    for p in files:
        key = p.relative_to(r2_dir).as_posix()
        sig = f"{p.stat().st_size}:{int(p.stat().st_mtime)}"
        if done.get(key) != sig:
            todo.append((key, p, sig))
    log(f"R2: {len(todo)} of {len(files)} bundle(s) to upload to {args.r2_bucket}")

    def put(item):
        key, p, sig = item
        target = [] if args.local else ["--remote"]
        cmd = wrangler_cmd() + ["r2", "object", "put", f"{args.r2_bucket}/{key}", f"--file={p}",
                                "--content-type=application/x-ndjson", *target]
        for attempt in range(4):
            r = subprocess.run(cmd, cwd=args.wrangler_cwd or ROOT, capture_output=True, text=True)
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


# --------------------------------------------------------------------------------------
def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("--part-writes", type=int, default=90_000,
                       help="estimated D1 rows written per upload part (Free plan: 100k/day)")
        p.add_argument("--d1-db", default="papt-knowledge")
        p.add_argument("--r2-bucket", default="papt-encyclopedia")
        p.add_argument("--r2-prefix", default="")

    d = sub.add_parser("dictionary")
    common(d)
    d.add_argument("--dict-source", choices=["full", "words"], default="full")
    d.add_argument("--dict-file", help="use an already-downloaded .jsonl/.jsonl.gz")
    d.add_argument("--max-senses", type=int, default=6, help="senses kept per (word, pos)")
    d.add_argument("--keep-forms", action="store_true", help="keep 'plural of X' / 'alternative form' senses")
    d.add_argument("--keep-archaic", action="store_true")
    d.add_argument("--keep-proper-nouns", action="store_true")
    d.add_argument("--no-kid-safe", dest="kid_safe", action="store_false",
                   help="keep vulgar/offensive/sexual senses (default: dropped)")

    e = sub.add_parser("encyclopedia")
    common(e)
    e.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 4) - 4))
    e.add_argument("--skip-en", action="store_true", help="Simple English Wikipedia only")
    e.add_argument("--en-shards", type=int, default=0, help="limit en shards (testing); 0 = all 41")
    e.add_argument("--en-min-score", type=int, default=4, help="curriculum keyword hits needed in title+lead")
    e.add_argument("--en-max-per-subject", type=int, default=8000)
    e.add_argument("--min-words", type=int, default=250, help="min words for en articles")
    e.add_argument("--chunk-tokens", type=int, default=500)
    e.add_argument("--bundle-mb", type=float, default=8.0, help="target size of each R2 bundle")
    e.add_argument("--chunks-in-d1", action="store_true",
                   help="also load chunk rows + chunk FTS into D1 (large; Workers Paid recommended)")
    e.add_argument("--keep-parquet", action="store_true")
    e.add_argument("--local-shards", help="dir of simple*.parquet / en*.parquet (offline/testing)")
    e.add_argument("--rebuild-only", action="store_true", help="skip shard processing; rebuild SQL/R2 manifest")

    u = sub.add_parser("upload-d1")
    common(u)
    u.add_argument("--what", choices=["dictionary", "encyclopedia", "all"], required=True)
    u.add_argument("--daily-row-budget", type=int, default=90_000, help="per UTC day, across runs; 0 = no limit (Workers Paid)")
    u.add_argument("--local", action="store_true", help="target local D1 (wrangler dev) instead of --remote")
    u.add_argument("--wrangler-cwd", help="folder with wrangler.jsonc/toml (default: repo root)")

    r = sub.add_parser("upload-r2")
    common(r)
    r.add_argument("--r2-threads", type=int, default=6, help="parallel wrangler uploads")
    r.add_argument("--local", action="store_true", help="put into local R2 (wrangler dev) instead of --remote")
    r.add_argument("--wrangler-cwd", help="folder with wrangler.toml (default: repo root)")

    a = sub.add_parser("all")
    for p in (d, e, u, r):
        for act in p._actions:
            if act.dest not in {a_.dest for a_ in a._actions} and act.option_strings and act.dest != "help" \
                    and act.dest != "what":
                a._add_action(act)
    return ap


def main(argv=None):
    args = build_parser().parse_args(argv)
    if args.cmd == "dictionary":
        cmd_dictionary(args)
    elif args.cmd == "encyclopedia":
        build_encyclopedia_outputs(args) if args.rebuild_only else cmd_encyclopedia(args)
    elif args.cmd == "upload-d1":
        sys.exit(cmd_upload_d1(args))
    elif args.cmd == "upload-r2":
        cmd_upload_r2(args)
    elif args.cmd == "all":
        cmd_dictionary(args)
        cmd_encyclopedia(args)
        cmd_upload_r2(args)
        args.what = "all"
        sys.exit(cmd_upload_d1(args))


if __name__ == "__main__":
    main()
