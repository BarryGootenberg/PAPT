import hashlib, urllib.parse
def thumb(name, w=960):
    n = name.replace(' ', '_'); h = hashlib.md5(n.encode()).hexdigest()
    q = urllib.parse.quote(n, safe="_-.~")
    t = q + ('.png' if n.lower().endswith('.svg') else '')
    return f"https://thumb.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{w}px-{t}"
def page(name): return "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(name.replace(' ', '_'), safe="()_-.,'!")
