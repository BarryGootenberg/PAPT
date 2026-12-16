"""PAPT Step A: real, pre-leveled readers and literature for K-12 (spec: claude/papt-child-profiles-spec.md, section 3).
No AI writes any of this text. It runs on the family PC (it needs the internet) and adds to the existing K-12 library.

  python scripts/ingest_readers.py fetch        # automatic: Gutenberg, Standard Ebooks, OpenStax (high school), Open Up /
                                                #   Illustrative Math 6-8, NASA; manual: the drop folders below
  python scripts/ingest_readers.py build        # NEW documents only -> chunks, R2 bundles, D1 SQL parts, standards map
  python scripts/ingest_readers.py upload-r2    # bundles -> R2 papt-knowledge (key readers/...)
  python scripts/ingest_readers.py upload-d1    # parts -> D1 papt-k12 (tables k12_chunks + k12_chunks_fts + chunk_standards)
  python scripts/ingest_readers.py status
  python scripts/ingest_readers.py all          # fetch, build, upload-r2, upload-d1

Drop folders (for sites that make you click "Download"): put the files here and run fetch again.
  data/raw/readers/core-knowledge/grade-2/<any>.pdf     Core Knowledge student readers (CKLA, CKHG, CK Science)
  data/raw/readers/storyweaver/level-1/<any>.epub      StoryWeaver stories (level 1-2 -> K-2 band, 3-4 -> 3-5 band)
  data/raw/readers/openscied/grade-6/<any>.pdf         OpenSciEd middle school student readings (free registration to download)
  data/raw/readers/<anything>/source.json              any other source: {"source", "license", "attribution", "grades": [lo, hi], "subject"}
  Grade folders: grade-k, grade-1 ... grade-12 (or the grades in source.json). Files: .pdf (needs `pip install pypdf`), .epub, .txt, .html

Append-only: chunk ids start at 5,000,001 and a document is built once (data/state/readers_ledger.json). Loaded parts and
bundles are never rewritten, so a later run only sends what is new, and the existing library is never touched.
Licenses travel with every chunk. NonCommercial (Core Knowledge, CC BY-NC-SA 3.0) is fine for family use; recheck
before PAPT is sold. Only sources whose license allows this use are read here; CK-12 is not one of them (its Terms of Use
forbid using its content with AI), so there is no CK-12 fetcher and a ck12 drop folder is refused.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import math
import re
import sqlite3
import sys
import time
import urllib.request
import zipfile
from html.parser import HTMLParser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ingest_knowledge as ik  # noqa: E402
import local_ai as L  # noqa: E402
from ingest_curated_k12 import CHUNKS_SCHEMA, _upload_dir  # noqa: E402

D1_DB, R2_BUCKET = "papt-k12", "papt-knowledge"
SOURCES = Path(__file__).resolve().parent / "readers_sources.json"
DROP = ik.RAW / "readers"
WORK = ik.WORK / "readers"
DOCS = WORK / "docs.jsonl"
CACHE = ik.RAW / "readers_cache"
R2_ROOT_NAME = "k12_readers_r2"
LEDGER = ik.STATE / "readers_ledger.json"
LINKS = ik.STATE / "readers_links.jsonl"      # chunk -> benchmark links, kept locally for the gap finder (simplify_local.py)
FIRST_ID = 5_000_001
UA = "PAPT-family-tutor/1.0 (private family homework helper; offline reader import)"
MAP_SCHEMA = """CREATE TABLE IF NOT EXISTS chunk_standards (chunk_id INTEGER NOT NULL, code TEXT NOT NULL, score REAL,
  PRIMARY KEY (chunk_id, code));
CREATE INDEX IF NOT EXISTS idx_cs_code ON chunk_standards(code);
"""
SUBJECTS = {"ela", "science", "social_studies", "math"}
# Sources whose terms forbid AI use. Never fetched, never built, even if a file or a doc line names them.
NOT_ALLOWED = re.compile(r"ck-?12", re.I)


def allowed(d: dict) -> bool:
    return not any(NOT_ALLOWED.search(str(d.get(k) or "")) for k in ("key", "source", "url", "attribution", "license"))


# ------------------------------------------------------------------------------------------------ fetching
def fetch(url: str, *, binary: bool = False, opener=None):
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / hashlib.sha1(url.encode()).hexdigest()
    if f.exists():
        data = f.read_bytes()
    else:
        req = urllib.request.Request(url, headers={"user-agent": UA})
        last = None
        for attempt in range(3):
            try:
                with (opener or urllib.request.urlopen)(req, timeout=60) as r:
                    data = r.read()
                break
            except OSError as e:
                last = e
                time.sleep(2 ** attempt)
        else:
            raise RuntimeError(f"could not download {url}: {last}")
        f.write_bytes(data)
        time.sleep(1.0)       # polite: one request a second
    return data if binary else data.decode("utf-8", errors="replace")


class TextOf(HTMLParser):
    """Paragraph text from an HTML page: <p>, headings and list items inside <main>/<article> when the page has
    them, skipping navigation, scripts, footers and figure captions."""
    SKIP = {"script", "style", "nav", "footer", "header", "aside", "figcaption", "noscript", "form", "button"}
    BLOCKS = {"p", "h1", "h2", "h3", "h4", "li", "blockquote"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip = 0
        self.in_main = 0
        self.saw_main = False
        self.cur: list[str] | None = None
        self.tag = ""
        self.blocks: list[tuple[bool, str, str]] = []
        self.title = ""
        self._t = False

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP:
            self.skip += 1
        if tag in ("main", "article"):
            self.in_main += 1
            self.saw_main = True
        if tag == "title":
            self._t = True
        if tag in self.BLOCKS and not self.skip:
            self.cur, self.tag = [], tag

    def handle_endtag(self, tag):
        if tag in self.SKIP and self.skip:
            self.skip -= 1
        if tag in ("main", "article") and self.in_main:
            self.in_main -= 1
        if tag == "title":
            self._t = False
        if tag in self.BLOCKS and self.cur is not None:
            t = re.sub(r"\s+", " ", "".join(self.cur)).strip()
            if t:
                self.blocks.append((self.in_main > 0, self.tag, t))
            self.cur = None

    def handle_data(self, data):
        if self._t:
            self.title += data
        if self.cur is not None and not self.skip:
            self.cur.append(data)

    def paragraphs(self) -> list[str]:
        keep = [b for b in self.blocks if b[0]] if self.saw_main else self.blocks
        return [("## " + t) if tag in ("h1", "h2", "h3", "h4") else t for _, tag, t in keep]


def html_paragraphs(text: str) -> tuple[str, list[str]]:
    p = TextOf()
    p.feed(text)
    return html.unescape(p.title.strip()), p.paragraphs()


def norm_title(t: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (t or "").lower()).strip()


GUT_START = re.compile(r"\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n", re.I)
GUT_END = re.compile(r"\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG EBOOK", re.I)


def gutenberg_text(raw: str, want_title: str) -> list[str] | None:
    """The book's own text with the Project Gutenberg header, license and footer removed. None when the file is not
    the expected book (title check), so a wrong id is never loaded."""
    head = raw[:5000]
    m = re.search(r"^Title:\s*(.+)$", head, re.M)
    if not m or norm_title(want_title) not in norm_title(m.group(1)) and norm_title(m.group(1)) not in norm_title(want_title):
        return None
    s, e = GUT_START.search(raw), GUT_END.search(raw)
    body = raw[s.end() if s else 0: e.start() if e else len(raw)]
    paras = []
    for block in re.split(r"\n\s*\n", body.replace("\r\n", "\n")):
        t = re.sub(r"\s+", " ", block).strip()
        if not t or re.fullmatch(r"[*\s.]+", t) or re.search(r"produced by|transcriber'?s note|gutenberg", t, re.I):
            continue
        if re.fullmatch(r"(CHAPTER|BOOK|PART|ACT|SCENE|STAVE)\b.{0,60}", t, re.I) or (t.isupper() and len(t) < 60):
            t = "## " + t.title()
        paras.append(t)
    return paras


def literature_doc(source, ident, entry, paras, url, license_, attribution, chunk_tokens, max_chunks):
    g0, g1 = entry["grades"]
    chunks = ik.chunk_paragraphs([p for p in paras if p.strip()], chunk_tokens)[:max_chunks]
    return {"key": f"{source}:{ident}", "source": source, "doc_id": str(ident), "title": entry["title"][:200],
            "topic": entry.get("kind", "literature"), "subject": entry.get("subject", "ela"), "grade_min": g0, "grade_max": g1,
            "url": url, "license": license_, "attribution": attribution, "chunks": chunks}


def fetch_gutenberg(cfg, args, have) -> list[dict]:
    out = []
    for e in cfg.get("gutenberg", []):
        key = f"gutenberg:{e['id']}"
        if key in have:
            continue
        url = f"https://www.gutenberg.org/cache/epub/{e['id']}/pg{e['id']}.txt"
        try:
            paras = gutenberg_text(fetch(url), e["title"])
        except RuntimeError as err:
            ik.log(f"gutenberg {e['id']}: {err}")
            continue
        if paras is None:
            ik.log(f"gutenberg {e['id']}: the file is not '{e['title']}' - skipped (check the id)")
            continue
        out.append(literature_doc("gutenberg", e["id"], e, paras, f"https://www.gutenberg.org/ebooks/{e['id']}",
                                  "Public domain in the USA", f"{e['title']}, from Project Gutenberg (gutenberg.org)",
                                  args.chunk_tokens, args.max_chunks_per_book))
        ik.log(f"gutenberg {e['id']}: {e['title']} ({len(out[-1]['chunks'])} chunks)")
    return out


def fetch_standard_ebooks(cfg, args, have) -> list[dict]:
    out = []
    for e in cfg.get("standard_ebooks", []):
        key = f"standard_ebooks:{e['slug']}"
        if key in have:
            continue
        url = f"https://standardebooks.org/ebooks/{e['slug']}/text/single-page"
        try:
            title, paras = html_paragraphs(fetch(url))
        except RuntimeError as err:
            ik.log(f"standard ebooks {e['slug']}: {err}")
            continue
        if norm_title(e["title"]) not in norm_title(title):
            ik.log(f"standard ebooks {e['slug']}: page title '{title[:60]}' does not match - skipped")
            continue
        paras = [p for p in paras if not re.search(r"standard ebooks|public domain|imprint|colophon", p, re.I)]
        out.append(literature_doc("standard_ebooks", e["slug"], e, paras, f"https://standardebooks.org/ebooks/{e['slug']}",
                                  "CC0 1.0 (Standard Ebooks edition of a public-domain work)",
                                  f"{e['title']}, Standard Ebooks edition (standardebooks.org)", args.chunk_tokens,
                                  args.max_chunks_per_book))
        ik.log(f"standard ebooks: {e['title']} ({len(out[-1]['chunks'])} chunks)")
    return out


def fetch_openstax(cfg, args, have) -> list[dict]:
    """High-school OpenStax books not in the first library build (same CNXML clone and parser as ingest_curated_k12.py).
    Books the first build already loaded are skipped, so nothing is loaded twice."""
    import ingest_curated_k12 as ck
    already = {slug for _, slug, *_ in ck.OPENSTAX_BOOKS}
    out = []
    for e in cfg.get("openstax", []):
        if e["slug"] in already:
            continue
        if any(k.startswith(f"openstax_hs:{e['slug']}/") for k in have):
            continue
        try:
            repo_dir = ck.sparse_clone(e["repo"])
            docs = ck.openstax_book_docs(repo_dir, e["slug"], e["subject"], e["grades"][0], e["grades"][1], args.chunk_tokens)
        except Exception as err:   # git missing, repo renamed, book moved: skip this book, keep going
            ik.log(f"openstax {e['slug']}: skipped ({err})")
            continue
        for d in docs:
            out.append({"key": f"openstax_hs:{d['doc_id']}", "source": "openstax", "doc_id": d["doc_id"], "title": d["title"],
                        "topic": d["topic"], "subject": e.get("subject_as", e["subject"]), "grade_min": d["grade_min"],
                        "grade_max": d["grade_max"], "url": d["url"], "license": d["license"], "attribution": d["attribution"],
                        "chunks": d["chunks"]})
        ik.log(f"openstax {e['slug']}: {len(docs)} sections")
    return out


LINK = re.compile(r'href="([^"#?]+)"')


def fetch_open_up_math(cfg, args, have) -> list[dict]:
    """Open Up Resources math, CC BY 4.0: 6-8 Math (authored by Illustrative Mathematics) and Open Up HS Math (Algebra 1,
    Geometry, Algebra 2). Walks course -> unit -> lesson and keeps the student lesson page (learning target, activities,
    lesson summary, practice). Each lesson is fetched once; a later run only fetches lessons it has not seen."""
    from urllib.parse import urljoin
    c = cfg.get("open_up_math") or {}
    out = []
    for course in c.get("courses", []):
        base = course["base"].rstrip("/") + "/"
        g0, g1 = course["grades"]
        try:
            cpage = fetch(base + "index.html")
        except RuntimeError as err:
            ik.log(f"open up math {course['id']}: {err}")
            continue
        units = sorted({int(m) for m in re.findall(r"unit-(\d+)/index\.html", cpage)})
        n_new = 0
        for u in units:
            uurl = f"{base}unit-{u}/index.html"
            try:
                upage = fetch(uurl)
            except RuntimeError as err:
                ik.log(f"open up math {course['id']} unit {u}: {err}")
                continue
            lessons: dict[int, str] = {}
            for href in LINK.findall(upage):
                m = re.search(r"lesson-(\d+)/([\w-]+\.html)$", href)
                if m and not re.search(r"teacher|answer|key|assess", href, re.I):
                    lessons.setdefault(int(m.group(1)), urljoin(uurl, href))
            for n, url in sorted(lessons.items()):
                key = f"open_up_math:{course['id']}:u{u}l{n}"
                if key in have:
                    continue
                try:
                    title, paras = html_paragraphs(fetch(url))
                except RuntimeError as err:
                    ik.log(f"open up math {key}: {err}")
                    continue
                paras = [p for p in paras if not re.search(r"open up resources|licensed under|creative commons|illustrative mathematics|"
                                                           r"mathematics vision project", p, re.I)]
                if sum(len(p.split()) for p in paras) < 60:
                    continue
                name = re.sub(r"\s*[|•].*$", "", title).strip() or f"Lesson {n}"
                out.append({"key": key, "source": "open_up_math", "doc_id": f"{course['id']}/u{u}/l{n}",
                            "title": f"{course['name']}, Unit {u}, Lesson {n}: {name}"[:200], "topic": f"{course['name']} Unit {u}",
                            "subject": "math", "grade_min": g0, "grade_max": g1, "url": url, "license": course.get("license", "CC BY 4.0"),
                            "attribution": course.get("attribution", c.get("attribution", "")),
                            "chunks": ik.chunk_paragraphs(paras, args.chunk_tokens)})
                n_new += 1
        ik.log(f"open up math {course['name']}: {n_new} new lesson(s)")
    return out


def fetch_nasa(cfg, args, have) -> list[dict]:
    n = cfg.get("nasa") or {}
    urls = list(n.get("urls") or [])
    for sm in n.get("sitemaps") or []:
        try:
            urls += re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", fetch(sm))
        except RuntimeError as err:
            ik.log(f"nasa sitemap {sm}: {err}")
    urls = [u for u in dict.fromkeys(urls) if re.match(r"https://(spaceplace|climatekids)\.nasa\.gov/", u)
            and not re.search(r"/(sp|es)/|\.(pdf|jpg|png|mp4)$|/(menu|search|parents?-and-educators?|credits)/", u)]
    out, g0, g1 = [], *n.get("grades", [1, 5])
    for u in urls[: n.get("max_pages", 400)]:
        key = "nasa:" + re.sub(r"^https://|/$", "", u)
        if key in have:
            continue
        try:
            title, paras = html_paragraphs(fetch(u))
        except RuntimeError as err:
            ik.log(f"nasa {u}: {err}")
            continue
        paras = [p for p in paras if not re.search(r"\b(credit|image courtesy|copyright|©)\b", p, re.I)]   # third-party credits out
        if sum(len(p.split()) for p in paras) < 150:
            continue
        title = re.sub(r"\s*[|:–-]\s*NASA.*$", "", title).strip() or u.rsplit("/", 2)[-2].replace("-", " ").title()
        out.append({"key": key, "source": "nasa", "doc_id": key[5:], "title": title[:200], "topic": "space and earth science",
                    "subject": "science", "grade_min": g0, "grade_max": g1, "url": u, "license": "Public domain (NASA)",
                    "attribution": "NASA Space Place / NASA Climate Kids (nasa.gov)",
                    "chunks": ik.chunk_paragraphs(paras, args.chunk_tokens)})
    ik.log(f"nasa: {len(out)} new page(s)")
    return out


# ---------------------------------------------------------------------------------------------- drop folders
SOURCE_DEFAULTS = {
    # OpenSciEd asks for a free registration before its Google Drive downloads, so its student readings come in
    # through the drop folder (data/raw/readers/openscied/grade-6 ... grade-8). Middle school units are CC BY 4.0.
    "openscied": {"source": "openscied", "license": "CC BY 4.0", "subject": "science",
                  "attribution": "OpenSciEd middle school science (openscied.org), CC BY 4.0."},
    "core-knowledge": {"source": "core_knowledge", "license": "CC BY-NC-SA 3.0",
                       "attribution": "This work is based on an original work of the Core Knowledge® Foundation made available "
                                      "through licensing under a Creative Commons Attribution-NonCommercial-ShareAlike 3.0 "
                                      "Unported License."},
    "storyweaver": {"source": "storyweaver", "license": "CC BY 4.0", "attribution": "Pratham Books StoryWeaver (storyweaver.org.in)",
                    "subject": "ela"},
}


def grades_from_path(parts: list[str]) -> tuple[int, int] | None:
    for p in parts:
        m = re.fullmatch(r"grade[-_ ]?(k|\d{1,2})", p.lower())
        if m:
            g = 0 if m.group(1) == "k" else int(m.group(1))
            return g, g
        m = re.fullmatch(r"level[-_ ]?([1-4])", p.lower())
        if m:
            return (0, 2) if int(m.group(1)) <= 2 else (3, 5)
    return None


def subject_from_name(name: str, default: str = "ela") -> str:
    t = name.lower()
    if re.search(r"ckhg|history|geograph|civic|social", t):
        return "social_studies"
    if re.search(r"cksci|science|plant|animal|weather|space|body", t):
        return "science"
    if re.search(r"math", t):
        return "math"
    return default


FRONT_MATTER = re.compile(r"creative commons|isbn|all rights reserved|table of contents|^\s*contents\s*$|credits|"
                          r"editorial staff|illustrators? and image|trademarks", re.I | re.M)


def pdf_paragraphs(path: Path) -> list[str]:
    try:
        from pypdf import PdfReader
    except ImportError:
        sys.exit("PDF readers need pypdf: run  pip install pypdf  and try again")
    paras = []
    for page in PdfReader(str(path)).pages:
        t = page.extract_text() or ""
        if FRONT_MATTER.search(t) or len(t.split()) < 15:
            continue
        lines = [ln.strip() for ln in t.splitlines() if ln.strip() and not re.fullmatch(r"\d{1,3}", ln.strip())]
        block = re.sub(r"(\w)-\s+(\w)", r"\1\2", " ".join(lines))          # join words split across lines
        paras.extend(p.strip() for p in re.split(r"(?<=[.!?\"”])\s{2,}", block) if p.strip())
    return paras


def epub_doc(path: Path) -> tuple[dict, list[str]]:
    meta, paras = {}, []
    with zipfile.ZipFile(path) as z:
        container = z.read("META-INF/container.xml").decode("utf-8", "replace")
        opf_path = re.search(r'full-path="([^"]+)"', container).group(1)
        opf = z.read(opf_path).decode("utf-8", "replace")
        for k in ("title", "creator", "rights", "contributor", "publisher"):
            vals = [html.unescape(re.sub(r"<[^>]+>", "", v)).strip() for v in re.findall(rf"<dc:{k}[^>]*>(.*?)</dc:{k}>", opf, re.S)]
            meta[k] = [v for v in vals if v]
        manifest = dict(re.findall(r'<item[^>]*id="([^"]+)"[^>]*href="([^"]+)"', opf))
        manifest.update({i: h for h, i in re.findall(r'<item[^>]*href="([^"]+)"[^>]*id="([^"]+)"', opf)})
        base = opf_path.rsplit("/", 1)[0] + "/" if "/" in opf_path else ""
        for idref in re.findall(r'<itemref[^>]*idref="([^"]+)"', opf):
            href = manifest.get(idref)
            if not href or not re.search(r"\.x?html?$", href):
                continue
            try:
                _, ps = html_paragraphs(z.read(base + href).decode("utf-8", "replace"))
            except KeyError:
                continue
            paras.extend(p for p in ps if not FRONT_MATTER.search(p))
    return meta, paras


def fetch_drop_folders(args, have) -> list[dict]:
    out = []
    if not DROP.exists():
        return out
    for folder in sorted(p for p in DROP.iterdir() if p.is_dir()):
        if NOT_ALLOWED.search(folder.name):
            ik.log(f"{folder.name}: CK-12 does not allow its content to be used with AI - skipped")
            continue
        cfg = dict(SOURCE_DEFAULTS.get(folder.name, {}))
        side = folder / "source.json"
        if side.exists():
            cfg.update(json.loads(side.read_text(encoding="utf-8")))
        if not cfg.get("license"):
            ik.log(f"{folder.name}: add a source.json with the license before these files can be used - skipped")
            continue
        src = cfg.get("source") or re.sub(r"[^a-z0-9]+", "_", folder.name.lower())
        for f in sorted(folder.rglob("*")):
            if f.suffix.lower() not in (".pdf", ".epub", ".txt", ".html", ".htm"):
                continue
            rel = f.relative_to(folder).as_posix()
            key = f"{src}:{rel}"
            if key in have:
                continue
            grades = grades_from_path(list(f.relative_to(folder).parts[:-1])) or tuple(cfg.get("grades") or ()) or None
            if not grades:
                ik.log(f"{folder.name}/{rel}: put it in a grade-K..grade-12 or level-1..4 folder (or give grades in source.json) - skipped")
                continue
            title, attribution = f.stem.replace("_", " ").replace("-", " ").strip().title(), cfg.get("attribution", "")
            try:
                if f.suffix.lower() == ".pdf":
                    paras = pdf_paragraphs(f)
                elif f.suffix.lower() == ".epub":
                    meta, paras = epub_doc(f)
                    title = (meta.get("title") or [title])[0]
                    people = ", ".join(meta.get("creator", []) + meta.get("contributor", []))
                    if src == "storyweaver":
                        attribution = (f"{title} by {people}. " if people else f"{title}. ") + "Published on StoryWeaver by Pratham Books, CC BY 4.0."
                elif f.suffix.lower() in (".html", ".htm"):
                    t, paras = html_paragraphs(f.read_text(encoding="utf-8", errors="replace"))
                    title = t or title
                else:
                    paras = [re.sub(r"\s+", " ", b).strip() for b in re.split(r"\n\s*\n", f.read_text(encoding="utf-8", errors="replace")) if b.strip()]
            except (zipfile.BadZipFile, KeyError, AttributeError, OSError) as err:
                ik.log(f"{folder.name}/{rel}: could not read it ({err}) - skipped")
                continue
            chunks = ik.chunk_paragraphs(paras, args.chunk_tokens)
            if not chunks:
                continue
            out.append({"key": key, "source": src, "doc_id": rel, "title": title[:200], "topic": cfg.get("topic", "reader"),
                        "subject": cfg.get("subject") or subject_from_name(rel), "grade_min": grades[0], "grade_max": grades[1],
                        "url": cfg.get("url", ""), "license": cfg["license"], "attribution": attribution, "chunks": chunks})
            ik.log(f"{folder.name}/{rel}: {len(chunks)} chunks")
    return out


def known_docs() -> set[str]:
    return {d["key"] for d in L.jsonl_read(DOCS)}


def cmd_fetch(args) -> int:
    cfg = json.loads(SOURCES.read_text(encoding="utf-8"))
    have = known_docs()
    new = []
    for step in (fetch_gutenberg, fetch_standard_ebooks):
        new += step(cfg, args, have)
    if not args.skip_openstax:
        new += fetch_openstax(cfg, args, have)
    if not args.skip_math:
        new += fetch_open_up_math(cfg, args, have)
    if not args.skip_nasa:
        new += fetch_nasa(cfg, args, have)
    new += fetch_drop_folders(args, have)
    for d in new:
        if d["chunks"] and allowed(d):
            L.jsonl_append(DOCS, d)
    ik.log(f"fetch: {len(new)} new document(s); {len(have) + len(new)} in {DOCS}")
    return 0


# ------------------------------------------------------------------------------------------- standards map
WORD = re.compile(r"[a-z]{3,}")


class StandardsMap:
    """Matches a chunk to its closest Florida K-12 benchmarks (same subject, overlapping grades) by shared words,
    weighted so rare words count more. Good enough to group readers by benchmark; not a judgment of quality."""

    def __init__(self, seed_sql: Path | None = None, jurisdiction: str = "Florida"):
        self.rows = []
        seed = seed_sql or ik.OUT / "k12_standards_seed.sql"
        if not seed.exists():
            ik.log("standards map: k12_standards_seed.sql not built - chunks are loaded without benchmark links")
            return
        db = sqlite3.connect(":memory:")
        db.executescript(seed.read_text(encoding="utf-8"))
        for code, desc, subj, g0, g1 in db.execute(
                "SELECT code, description, subject, grade_min, grade_max FROM k12_standards WHERE is_target = 1 AND code IS NOT NULL "
                "AND jurisdiction LIKE ?", (f"%{jurisdiction}%",)):
            words = {L._stem(w) for w in WORD.findall((desc or "").lower()) if w not in L.STOP}
            if words:
                self.rows.append((code, subj, g0 if g0 is not None else 0, g1 if g1 is not None else 12, words))
        df: dict[str, int] = {}
        for r in self.rows:
            for w in r[4]:
                df[w] = df.get(w, 0) + 1
        n = max(1, len(self.rows))
        self.idf = {w: math.log(n / c) for w, c in df.items()}

    def match(self, text: str, subject: str, g0: int, g1: int, top: int = 3, min_score: float = 0.18):
        words = {L._stem(w) for w in WORD.findall((text or "").lower()) if w not in L.STOP}
        scored = []
        for code, subj, s0, s1, sw in self.rows:
            if subj != subject or s1 < g0 or s0 > g1:
                continue
            shared = sw & words
            if not shared:
                continue
            score = sum(self.idf.get(w, 0) for w in shared) / max(1e-6, sum(self.idf.get(w, 0) for w in sw))
            scored.append((round(score, 3), code))
        return [(c, s) for s, c in sorted(scored, reverse=True)[:top] if s >= min_score]


# ------------------------------------------------------------------------------------------------- build
def cmd_build(args, smap: StandardsMap | None = None) -> int:
    ledger = json.loads(LEDGER.read_text()) if LEDGER.exists() else {"next_id": FIRST_ID, "docs": {}}
    new_docs = [d for d in L.jsonl_read(DOCS) if d["key"] not in ledger["docs"] and d.get("chunks") and allowed(d)]
    if not new_docs:
        ik.log("build: nothing new")
        return 0
    smap = smap or StandardsMap()
    stamp = time.strftime("%Y%m%d%H%M%S")
    root = ik.OUT / R2_ROOT_NAME
    parts = L.AppendParts("k12_readers", CHUNKS_SCHEMA + MAP_SCHEMA, args.part_writes)
    ch_head = ("INSERT OR REPLACE INTO k12_chunks(id,source,doc_id,grade_band,grade_min,grade_max,subject,topic,title,url,"
               "license,attribution,chunk_index,token_count,snippet,r2_key,r2_offset,r2_length) VALUES\n")
    fts_head = "INSERT INTO k12_chunks_fts(rowid,title,topic,body) VALUES\n"
    map_head = "INSERT OR REPLACE INTO chunk_standards(chunk_id,code,score) VALUES\n"
    bundles: dict[tuple, dict] = {}
    cid, n_chunks, n_links = ledger["next_id"], 0, 0

    def bundle_write(band, source, line: bytes):
        b = bundles.get((band, source))
        if b is None or b["size"] + len(line) > args.bundle_mb * 1_000_000:
            n = (b["n"] + 1) if b else 1
            if b:
                b["f"].close()
            key = f"readers/{band}/{source}/{stamp}-{n:05d}.jsonl"
            path = root / key
            path.parent.mkdir(parents=True, exist_ok=True)
            b = bundles[(band, source)] = {"f": open(path, "wb"), "size": 0, "n": n, "key": key}
        off = b["size"]
        b["f"].write(line + b"\n")
        b["size"] += len(line) + 1
        return b["key"], off

    for d in new_docs:
        g0, g1 = int(d["grade_min"]), int(d["grade_max"])
        band = L.band_of(round((g0 + g1) / 2))
        subject = d["subject"] if d["subject"] in SUBJECTS else "ela"
        rows, fts, links, first = [], [], [], cid
        for i, text in enumerate(d["chunks"]):
            body = {"id": cid, "source": d["source"], "doc_id": d["doc_id"], "title": d["title"], "topic": d.get("topic", ""),
                    "subject": subject, "grade_band": band, "grade_min": g0, "grade_max": g1, "url": d.get("url", ""),
                    "license": d["license"], "attribution": d.get("attribution", ""), "chunk_index": i, "text": text}
            lb = json.dumps(body, ensure_ascii=False).encode("utf-8")
            key, off = bundle_write(band, d["source"], lb)
            snippet = re.sub(r"\s+", " ", text.replace("## ", ""))[:220]
            rows.append((cid, d["source"], d["doc_id"], band, g0, g1, subject, d.get("topic", ""), d["title"], d.get("url", ""),
                         d["license"], d.get("attribution", ""), i, ik.count_tokens(text), snippet, key, off, len(lb)))
            fts.append((cid, d["title"], d.get("topic", ""), text))
            found = {code: score for code, score in smap.match(text, subject, g0, g1)}
            for code in d.get("standards") or []:          # simplified articles are written for one benchmark
                found[code] = 1.0
            links += [(cid, code, score) for code, score in found.items()]
            cid += 1
        stmts = L.insert_statements(ch_head, rows) + L.insert_statements(fts_head, fts) + (L.insert_statements(map_head, links) if links else [])
        parts.write_group(stmts, cost=7 * len(rows) + 2 * len(links), rows=len(rows))
        ledger["docs"][d["key"]] = {"first": first, "n": len(rows)}
        for c, code, score in links:
            L.jsonl_append(LINKS, {"chunk": c, "code": code, "score": score, "band": band})
        n_chunks += len(rows)
        n_links += len(links)
    for b in bundles.values():
        b["f"].close()
    added = parts.close()
    ledger["next_id"] = cid
    ik.STATE.mkdir(parents=True, exist_ok=True)
    LEDGER.write_text(json.dumps(ledger))
    ik.log(f"build: {len(new_docs)} document(s), {n_chunks:,} chunks, {n_links:,} benchmark links -> {len(added)} new part(s)")
    return 0


def cmd_upload_r2(args) -> int:
    root = ik.OUT / R2_ROOT_NAME
    if root.exists():
        _upload_dir(root, args.k12_bucket, args)
    return 0


def cmd_upload_d1(args) -> int:
    return ik.upload_parts(["k12_readers"], args.k12_db, args)


def cmd_status(args) -> int:
    ledger = json.loads(LEDGER.read_text()) if LEDGER.exists() else {"docs": {}}
    by: dict[str, int] = {}
    for d in L.jsonl_read(DOCS):
        k = f"{d['source']} {L.band_of(round((d['grade_min'] + d['grade_max']) / 2))}"
        by[k] = by.get(k, 0) + len(d["chunks"])
    ik.log(f"{len(ledger['docs'])} document(s) built. Chunks by source and band: " + ", ".join(f"{k}: {v:,}" for k, v in sorted(by.items())))
    return 0


def build_parser():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("fetch", "build", "upload-r2", "upload-d1", "status", "all"):
        p = sub.add_parser(name)
        p.add_argument("--chunk-tokens", type=int, default=400)
        p.add_argument("--max-chunks-per-book", type=int, default=150)
        p.add_argument("--skip-nasa", action="store_true")
        p.add_argument("--skip-openstax", action="store_true")
        p.add_argument("--skip-math", action="store_true", help="skip Open Up Resources / Illustrative Mathematics 6-8")
        p.add_argument("--part-writes", type=int, default=90_000)
        p.add_argument("--bundle-mb", type=float, default=8.0)
        p.add_argument("--k12-db", default=D1_DB)
        p.add_argument("--k12-bucket", default=R2_BUCKET)
        p.add_argument("--daily-row-budget", type=int, default=90_000, help="0 = no limit (Workers Paid)")
        p.add_argument("--local", action="store_true")
        p.add_argument("--wrangler-cwd")
        p.add_argument("--r2-threads", type=int, default=6)
    return ap


def main(argv=None):
    args = build_parser().parse_args(argv)
    steps = {"fetch": cmd_fetch, "build": cmd_build, "upload-r2": cmd_upload_r2, "upload-d1": cmd_upload_d1, "status": cmd_status}
    if args.cmd == "all":
        for s in ("fetch", "build", "upload-r2", "upload-d1"):
            rc = steps[s](args)
            if rc:
                sys.exit(rc)
        sys.exit(0)
    sys.exit(steps[args.cmd](args))


if __name__ == "__main__":
    main()
