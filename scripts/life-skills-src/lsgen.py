# Authoring helpers for Tutr life skills (writes life-skills/skills/*.json in the v2 format).
import json, os
ROOT = '/home/claude/papt/life-skills/'
ORIG = [{"title": "Written for Tutr (original steps)", "url": "", "license": "Original", "used_for": "all steps"}]
def gov(title, url, used): return [{"title": title, "url": url, "license": "Public domain (US government work)", "used_for": used}] + ORIG
DEFAULT_STATES = {
    'checklist.svg': ['start', 'done'], 'chat.svg': ['talk', 'end'], 'phone-screen.svg': ['message', 'warning', 'safe'],
    'paper-form.svg': ['blank', 'filled', 'check'],
}
def P(show, say, prompt, opts, ans, why, state=None, tool=False, done=None):
    it = {"type": "tool" if tool else "pick", "prompt": prompt, "options": opts, "answer": ans, "why": why}
    if done: it["done"] = done
    return {"_state": state, "show": show, "say": say, "interact": it}
def O(show, say, prompt, answer, state=None, items=None):
    items = items or [answer[i] for i in ([1, 3, 0, 2, 4, 5][:len(answer)] if len(answer) > 3 else [1, 0, 2][:len(answer)])]
    return {"_state": state, "show": show, "say": say, "interact": {"type": "order", "prompt": prompt, "items": items, "answer": answer}}
def H(show, say, target, prompt, state=None, done=None):
    it = {"type": "hotspot", "target": target, "prompt": prompt}
    if done: it["done"] = done
    return {"_state": state, "show": show, "say": say, "interact": it}
def F(show, say, line, d, prompt, state=None, done=None, mn=50):
    it = {"type": "fold", "line": line, "dir": d, "min": mn, "prompt": prompt}
    if done: it["done"] = done
    return {"_state": state, "show": show, "say": say, "interact": it}
def FORM(show, say, out, prompt, fields, state=None):
    return {"_state": state, "show": show, "say": say, "interact": {"type": "form", "local": True, "output": out, "prompt": prompt,
            "fields": [dict(zip(("id", "label", "placeholder", "multi"), f)) if len(f) == 4 else dict(zip(("id", "label", "placeholder"), f)) for f in fields]}}
def V(vid, title, band, scene, steps):
    ds = DEFAULT_STATES.get(scene)
    out = []
    for i, st in enumerate(steps):
        s = dict(st); state = s.pop('_state')
        if state is None:
            if not ds: raise ValueError(f'{vid} step {i}: state needed for {scene}')
            state = [ds[min(i, len(ds) - 1)]]
        elif isinstance(state, str): state = [state]
        out.append({"state": state, **s})
    return {"id": vid, "title": title, "band": band, "scene": scene, "steps": out}
def S(sid, title, tagline, tier, item, card, flavor, quest, variants, hazards=(), together=False, safety=(), requires=(), speed=None, sources=None):
    branch = sid.split('.')[0]
    sk = {"id": sid, "branch": branch, "tier": tier, "title": title, "tagline": tagline, "hazards": list(hazards), "together": together,
          "safety": list(safety), "requires": list(requires) if tier > 1 else [], "hideout_item": {"id": item[0], "name": item[1]},
          "card": {"name": card, "flavor": flavor}, "irl_quest": ({"title": quest[0], "do": quest[1]} if quest else None),
          "speedrun": ({"label": speed[0], "par_seconds": speed[1]} if speed else None),
          "variants": [dict(v, star=i + 1) for i, v in enumerate(sorted(variants, key=lambda v: ["1-2","3-5","6-8","9-12"].index(v["band"])))], "sources": sources or ORIG}
    for v in sk["variants"]:
        v.update({k: v.pop(k) for k in ["id", "star", "title", "band", "scene", "steps"]})
    return sk
def write(sk):
    p = ROOT + 'skills/' + sk['id'] + '.json'
    json.dump(sk, open(p, 'w'), indent=2, ensure_ascii=False)
    idx = json.load(open(ROOT + 'index.json'))
    if sk['id'] not in idx['skills']: idx['skills'].append(sk['id']); json.dump(idx, open(ROOT + 'index.json', 'w'), indent=2)
def add_stars(sid, variants):
    p = ROOT + 'skills/' + sid + '.json'; sk = json.load(open(p))
    have = {v['id'] for v in sk['variants']}
    for v in variants:
        if v['id'] in have: continue
        sk['variants'].append(v)
    for i, v in enumerate(sk['variants']):
        v['star'] = i + 1
    sk['variants'] = [{k: v[k] for k in ["id", "star", "title", "band", "scene", "steps"]} for v in sk['variants']]
    json.dump(sk, open(p, 'w'), indent=2, ensure_ascii=False)
def put_first(sid, variant):
    p = ROOT + 'skills/' + sid + '.json'; sk = json.load(open(p))
    if any(v['id'] == variant['id'] for v in sk['variants']): return
    sk['variants'].insert(0, variant)
    for i, v in enumerate(sk['variants']): v['star'] = i + 1
    sk['variants'] = [{k: v[k] for k in ["id", "star", "title", "band", "scene", "steps"]} for v in sk['variants']]
    json.dump(sk, open(p, 'w'), indent=2, ensure_ascii=False)

# ---------- compact shorthands for the big expansion
import re as _re
def Q(show, say, prompt, right, wrongs, why, st=None):
    opts = list(wrongs); pos = (len(prompt) + len(right)) % (len(opts) + 1); opts.insert(pos, right)
    return P(show, say, prompt, opts, right, why, state=st)
def T(show, say, prompt, items, st=None):
    return O(show, say, prompt, list(items), state=st)
def K(sid, title, tag, tier, item, card, flavor, quest, variants, **kw):
    iid = _re.sub(r'[^a-z0-9]+', '-', item.lower()).strip('-')[:30]
    qt = None
    if quest:
        t, d = quest.split(': ', 1) if ': ' in quest else ('Real-world quest', quest)
        qt = (t, d)
    sk = S(sid, title, tag, tier, (iid, item), card, flavor, qt, variants, **kw)
    write(sk); return sk
