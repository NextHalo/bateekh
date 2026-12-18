# Build src/data/licensed/tech.tfp.json from a clone of
# https://github.com/TechForPalestine/boycott-israeli-tech-companies-dataset
# usage: python3 -I tools/build_tech.py <clone dir> <commit> <date> <out.json>
# The data is untrusted text: only plain strings are kept, links must be https, lengths are capped.
import json, sys, os, re
import yaml
src, commit, date, out = sys.argv[1:5]
d = os.path.join(src, 'dataset', 'companies')
def s(x, n):
    return re.sub(r'\s+', ' ', x).strip()[:n] if isinstance(x, str) else ''
def url(x):
    x = s(x, 300)
    return x if re.match(r'^https://[A-Za-z0-9.-]+(/[^\s]*)?$', x) else None
companies = []
for f in sorted(os.listdir(d)):
    if not f.endswith('.yaml'): continue
    cat = f[:-5]
    for c in yaml.safe_load(open(os.path.join(d, f), encoding='utf-8')) or []:
        if not isinstance(c, dict) or not s(c.get('Name'), 80): continue
        alts = []
        for a in (c.get('Alternatives') or [])[:12]:
            if isinstance(a, dict) and s(a.get('Name'), 80):
                alts.append({'n': s(a.get('Name'), 80), 'd': s(a.get('Description'), 200), 'w': url(a.get('Website'))})
        companies.append({'n': s(c['Name'], 80), 'c': cat, 'd': s(c.get('Description'), 240), 'w': url(c.get('Website')), 'a': alts})
# The same company can appear under more than one category: keep one entry with every category.
merged = {}
for c in companies:
    k = c['n'].lower()
    m = merged.get(k)
    if not m:
        merged[k] = {**c, 'c': [c['c']]}
        continue
    if c['c'] not in m['c']: m['c'].append(c['c'])
    if len(c['d']) > len(m['d']): m['d'] = c['d']
    m['w'] = m['w'] or c['w']
    names = {a['n'].lower() for a in m['a']}
    m['a'] += [a for a in c['a'] if a['n'].lower() not in names]
companies = sorted(merged.values(), key=lambda c: c['n'].lower())
json.dump({'name': 'Tech for Palestine: Israeli tech companies', 'url': 'https://github.com/TechForPalestine/boycott-israeli-tech-companies-dataset',
           'commit': commit, 'date': date, 'companies': companies}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(companies), 'companies,', len({x for c in companies for x in c['c']}), 'categories')
