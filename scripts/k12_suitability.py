"""PAPT age-suitability tagging, run locally on Cryptoranium (spec: claude/papt-child-profiles-spec.md, section 4).

Every K-12 library chunk gets the youngest reading band that may see it (1-2 = K-2, 3-5, 6-8, 9-12) and a
"blocked" flag for the household block-list. The relay hides a chunk from any child below its band, hides
blocked chunks from everyone, and hides untagged chunks from K-5 children (fail closed). The Encyclopedia
page is not filtered by age.

  python scripts/k12_suitability.py tag     [--model qwen3.5:9b] [--hours 8] [--limit N]   # resumable
  python scripts/k12_suitability.py build                                                   # new SQL parts only
  python scripts/k12_suitability.py upload  [--daily-row-budget 0]                          # D1 papt-k12
  python scripts/k12_suitability.py status

Reads chunk text from the bundles the K-12 build already made (data/out/k12_r2 and data/out/k12_readers_r2).
Results: data/state/suitability.jsonl (one line per chunk; a later line for the same chunk wins).
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ingest_knowledge as ik  # noqa: E402
import local_ai as L  # noqa: E402

D1_DB = "papt-k12"
RESULTS = ik.STATE / "suitability.jsonl"
EMITTED = ik.STATE / "suitability_emitted.json"
SCHEMA = """-- PAPT age suitability per K-12 chunk (made locally by scripts/k12_suitability.py). min_grade 0 = K, 99 = blocked.
CREATE TABLE IF NOT EXISTS chunk_suitability (chunk_id INTEGER PRIMARY KEY, min_grade INTEGER NOT NULL,
  blocked INTEGER NOT NULL DEFAULT 0, reasons TEXT, model TEXT, tagged_at TEXT);
"""
BUNDLE_DIRS = ("k12_r2", "k12_readers_r2")


def chunks(roots=None):
    """Every chunk in the local R2 bundles: {id, title, text, ...}, in id order per bundle."""
    for name in roots or BUNDLE_DIRS:
        root = ik.OUT / name
        if not root.exists():
            continue
        # Younger bands first: untagged chunks are already shown from 6th grade up, so K-5 gains the most.
        young = ("K-5", "1-2", "3-5")
        for f in sorted(root.rglob("*.jsonl"), key=lambda p: (not any(y in p.parts for y in young), p.as_posix())):
            for c in L.jsonl_read(f):
                if isinstance(c.get("id"), int) and c.get("text"):
                    yield c


def results() -> dict[int, dict]:
    out = {}
    for r in L.jsonl_read(RESULTS):
        out[int(r["id"])] = r
    return out


def cmd_tag(args, ask=None) -> int:
    done = results()
    stop_at = time.time() + args.hours * 3600 if args.hours else None
    n = skipped = 0
    t0 = time.time()
    for c in chunks():
        if c["id"] in done and not args.retag:
            skipped += 1
            continue
        try:
            t = L.tag(c["text"], title=c.get("title", ""), model=args.model, host=args.host, ask=ask)
        except L.LocalModelError as e:
            ik.log(f"stopped: {e}")
            return 4
        L.jsonl_append(RESULTS, {"id": c["id"], "min_grade": t["min_grade"], "blocked": t["blocked"],
                                 "band": t["min_band"], "reasons": t["reasons"][:3], "model": t["by"],
                                 "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())})
        n += 1
        if n % 200 == 0:
            rate = n / max(1e-6, time.time() - t0)
            ik.log(f"tagged {n:,} this run ({rate:.1f}/s); {skipped:,} were already done")
        if args.limit and n >= args.limit:
            break
        if stop_at and time.time() > stop_at:
            ik.log("time is up for tonight; run again to continue where it stopped")
            break
    ik.log(f"tag: {n:,} new, {skipped:,} already tagged -> {RESULTS}")
    return 0


def cmd_build(args) -> int:
    """SQL parts for results that changed since the last build. Append-only, so loaded parts are never re-sent."""
    emitted = json.loads(EMITTED.read_text()) if EMITTED.exists() else {}
    rows = []
    for cid, r in sorted(results().items()):
        sig = f"{r['min_grade']}:{int(bool(r['blocked']))}"
        if emitted.get(str(cid)) == sig:
            continue
        rows.append((cid, int(r["min_grade"]), int(bool(r["blocked"])), "; ".join(r.get("reasons") or [])[:300],
                     r.get("model", ""), r.get("at", "")))
        emitted[str(cid)] = sig
    if not rows:
        ik.log("build: nothing new to load")
        return 0
    parts = L.AppendParts("k12_suitability", SCHEMA, args.part_writes)
    head = "INSERT OR REPLACE INTO chunk_suitability(chunk_id,min_grade,blocked,reasons,model,tagged_at) VALUES\n"
    for i in range(0, len(rows), 400):
        batch = rows[i:i + 400]
        parts.write_group(L.insert_statements(head, batch), cost=len(batch), rows=len(batch))
    added = parts.close()
    ik.STATE.mkdir(parents=True, exist_ok=True)
    EMITTED.write_text(json.dumps(emitted))
    ik.log(f"build: {len(rows):,} tags -> {len(added)} new part(s) in {parts.dir}")
    return 0


def cmd_upload(args) -> int:
    return ik.upload_parts(["k12_suitability"], args.k12_db, args)


def cmd_status(args) -> int:
    res = results()
    total = sum(1 for _ in chunks())
    by = {}
    for r in res.values():
        k = "blocked" if r["blocked"] else r["band"]
        by[k] = by.get(k, 0) + 1
    ik.log(f"{len(res):,} of {total:,} chunks tagged. " + ", ".join(f"{k}: {v:,}" for k, v in sorted(by.items())))
    return 0


def build_parser():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("tag", "build", "upload", "status"):
        p = sub.add_parser(name)
        p.add_argument("--model", default=L.DEFAULT_MODEL)
        p.add_argument("--host", default=L.DEFAULT_HOST)
        p.add_argument("--hours", type=float, default=0, help="stop tagging after this many hours (0 = no limit)")
        p.add_argument("--limit", type=int, default=0)
        p.add_argument("--retag", action="store_true", help="tag chunks again even if they already have a tag")
        p.add_argument("--part-writes", type=int, default=90_000)
        p.add_argument("--k12-db", default=D1_DB)
        p.add_argument("--daily-row-budget", type=int, default=90_000, help="0 = no limit (Workers Paid)")
        p.add_argument("--local", action="store_true")
        p.add_argument("--wrangler-cwd")
    return ap


def main(argv=None):
    args = build_parser().parse_args(argv)
    sys.exit({"tag": cmd_tag, "build": cmd_build, "upload": cmd_upload, "status": cmd_status}[args.cmd](args))


if __name__ == "__main__":
    main()
