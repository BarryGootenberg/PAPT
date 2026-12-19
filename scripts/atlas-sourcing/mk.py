import json, sys
from wm import thumb, page
LIC = {'PD':'https://creativecommons.org/publicdomain/mark/1.0/','CC0':'https://creativecommons.org/publicdomain/zero/1.0/'}
def lic(kind, ver=None):
    if kind in LIC: return kind, LIC[kind]
    path = {'CC-BY':'by','CC-BY-SA':'by-sa'}[kind]
    return kind, f'https://creativecommons.org/licenses/{path}/{ver}/'
def img(i, kind, name, title, caption, year, credit, license, ver, seen, museum=None, city=None, acc=None):
    l, u = lic(license, ver)
    return dict(id=f'img{i}', kind=kind, title=title, caption=caption, year=year, thumb_url=thumb(name), source_url=page(name),
                credit=credit, license=l, license_url=u, museum_name=museum, museum_city=city, accession_number=acc, what_is_visible=seen)
def simple(title, paras, note, src='Simple English Wikipedia', host='simple.wikipedia.org'):
    return dict(source=src, title=title, url=f'https://{host}/wiki/' + title.replace(' ', '_'), license='CC BY-SA 4.0',
                license_url='https://creativecommons.org/licenses/by-sa/4.0/', retrieved='2026-12-18', note=note, paragraphs=paras)
def save(ev):
    ev = {**dict(min_zoom=1, ss_codes=[], books=[]), **ev}
    ev.setdefault('eras', [ev['era']])
    ev['must_know'] = [dict(id=f'mk{i+1}', fact=f) for i, f in enumerate(ev['must_know'])]
    ev['quiz'] = [dict(id=f'q{i+1}', **q) for i, q in enumerate(ev['quiz'])]
    order = ['id','title','category','era','eras','min_zoom','start_year','end_year','date_display','coords','region','ss_codes','overview','must_know','primary_sources','books','images','quiz','coverage']
    ev = {k: ev[k] for k in order if k in ev}
    json.dump(ev, open(f'atlas/events/{ev["id"]}.json', 'w'), ensure_ascii=False, indent=1)
def Q(q, options, answer, explain, src, mk): return dict(q=q, options=options, answer_index=answer, explain=explain, source_ref=src, mk=mk)
