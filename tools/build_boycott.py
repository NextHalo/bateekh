import json, re, sys
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
brands, companies = d['brands'], d['companies']
def clean(md):
    md = md or ''
    src = re.findall(r'\[\^\d+\]:\s*(\S+)', md)
    md = re.sub(r'\[\^\d+\]:.*', '', md)
    md = re.sub(r'\[\^\d+\]', '', md).replace('**', '')
    paras = [p.strip() for p in md.split('\n\n') if p.strip()]
    return paras, (src[0] if src else None)
def trim(t, n=360):
    if len(t) <= n: return t
    cut = t[:n]; k = cut.rfind('. ')
    return cut[:k+1] if k > 80 else cut.rstrip() + '…'
def name_of(i):
    if i in brands: return brands[i]['name']
    if i in companies: return companies[i]['name']
    return i.replace('-', ' ').title()
entries = []
for b in brands.values():
    paras, url = clean(b.get('description'))
    owner = next((s['id'] for s in b.get('stakeholders', []) or [] if s.get('type') == 'owner'), None)
    # skip the 'Owned by X.' line, keep the substance
    body = [p for p in paras if not re.match(r'^(Owned by|.* is owned by) ', p)] or paras
    entries.append({'n': b['name'], 's': b.get('status', 'avoid'), 'r': b.get('reasons') or [],
        'o': name_of(owner) if owner else None, 'd': trim(body[0] if body else ''), 'u': url,
        'c': b.get('categories') or [], 'a': [(lambda x: x.title() if x.islower() else x)(name_of(a)) for a in (b.get('alternatives') or [])]})
for c in companies.values():
    paras, url = clean(c.get('description'))
    entries.append({'n': c['name'], 's': c.get('status', 'avoid'), 'r': c.get('reasons') or [], 'o': None,
        'd': trim(paras[0] if paras else ''), 'u': url, 'a': []})
json.dump(entries, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(entries), 'entries;', sum(1 for e in entries if e['a']), 'with alternatives')
