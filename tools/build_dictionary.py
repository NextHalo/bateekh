#!/usr/bin/env python3
"""Builds src/data/licensed/ingredients.off.json from the Open Food Facts taxonomies.

Only entries that Open Food Facts itself marks as animal-derived (vegetarian: no),
of varying origin (vegetarian: maybe), or that sit under "alcohol" in its hierarchy
are kept. Nothing is classified as halal or haram here: the app turns these into
"source needs checking" notes with a link back to the exact taxonomy line.

Usage:
  python3 tools/build_dictionary.py <commit-sha>
Downloads ingredients.txt and additives.txt at that commit from GitHub (needs network).
Description text from the taxonomy is NOT copied (it is often from Wikipedia under other terms).
"""
import json
import re
import sys
import urllib.request

COMMIT = sys.argv[1] if len(sys.argv) > 1 else '99cbbb773602939b09630310be6e1ddce9d14e33'
FILES = {
    'ingredients': f'taxonomies/food/ingredients.txt',
    'additives': f'taxonomies/additives.txt',
}
LANGS = ['en', 'ar', 'ur', 'ms', 'id', 'tr', 'fr', 'de', 'es', 'nl', 'it']
RAW = 'https://raw.githubusercontent.com/openfoodfacts/openfoodfacts-server/{c}/{p}'
BLOB = 'https://github.com/openfoodfacts/openfoodfacts-server/blob/{c}/{p}#L{line}'


def blocks(text):
    """Yields (first_line_number, [(line_number, line)]) for each taxonomy entry."""
    cur, start = [], None
    for n, line in enumerate(text.split('\n'), 1):
        s = line.strip()
        if not s:
            if cur:
                yield start, cur
            cur, start = [], None
            continue
        if s.startswith('#'):
            continue
        if start is None:
            start = n
        cur.append((n, s))
    if cur:
        yield start, cur


def parse(text, path):
    entries = []
    for start, lines in blocks(text):
        e = {'parents': [], 'names': {}, 'props': {}, 'line': None, 'path': path}
        for n, l in lines:
            if l.startswith('<'):
                e['parents'].append(l[1:].strip().lower().replace(' ', ''))
                continue
            if ':' not in l:
                continue
            m = re.match(r'^([a-z]{2,3}):(?![a-z]{2}:)\s*(.*)$', l)
            if m:
                # "en: gelatin, gelatine"  (names in one language)
                names = [x.strip() for x in m.group(2).split(',') if x.strip()]
                if names:
                    e['names'].setdefault(m.group(1), names)
                    if e['line'] is None:
                        e['line'] = n
                continue
            # "vegan:en: no" / "e_number:en: 471" / "wikidata:en: Q416711"
            prop, _, rest = l.partition(':')
            lang, _, value = rest.partition(':')
            if lang.strip() == 'en' and value.strip():
                e['props'][prop.strip()] = value.strip()
        if e['names'].get('en'):
            e['id'] = 'en:' + e['names']['en'][0].lower().replace(' ', '-')
            e['key'] = e['names']['en'][0].lower().replace(' ', '')
            entries.append(e)
    return entries


def main():
    all_entries = []
    for kind, path in FILES.items():
        url = RAW.format(c=COMMIT, p=path)
        text = urllib.request.urlopen(url).read().decode('utf-8')
        all_entries += parse(text, path)

    by_key = {}
    for e in all_entries:
        by_key.setdefault(e['key'], e)

    def inherited(e, prop, seen=None):
        seen = seen or set()
        if prop in e['props']:
            return e['props'][prop]
        for p in e['parents']:
            parent = by_key.get(p.replace('en:', ''))
            if parent and parent['key'] not in seen:
                seen.add(parent['key'])
                v = inherited(parent, prop, seen)
                if v:
                    return v
        return None

    def under(e, ancestor, seen=None):
        seen = seen or set()
        for p in e['parents']:
            k = p.replace('en:', '')
            if k == ancestor:
                return True
            parent = by_key.get(k)
            if parent and k not in seen:
                seen.add(k)
                if under(parent, ancestor, seen):
                    return True
        return False

    out = []
    for e in all_entries:
        veg = inherited(e, 'vegetarian')
        alcohol = e['key'] in ('alcohol', 'ethanol') or under(e, 'alcohol') or under(e, 'ethanol')
        if veg == 'no':
            concern = 'animal-derived'
        elif veg == 'maybe':
            concern = 'origin-varies'
        elif alcohol and 'vinegar' not in e['key']:
            concern = 'alcohol'
        else:
            continue
        en = e['names']['en']
        enum = e['props'].get('e_number')
        out.append({
            'id': e['id'],
            'names': {l: e['names'][l] for l in LANGS if l in e['names']},
            'e': ('E' + enum.upper()) if enum else None,
            'concern': concern,
            'offProps': {k: inherited(e, k) for k in ('vegan', 'vegetarian') if inherited(e, k)},
            'wikidata': e['props'].get('wikidata'),
            'source': BLOB.format(c=COMMIT, p=e['path'], line=e['line']),
        })

    out.sort(key=lambda x: x['id'])
    doc = {
        'version': 1,
        'name': 'Open Food Facts taxonomy extract (origin notes only)',
        'commit': COMMIT,
        'evidenceDate': None,  # filled by the caller with the commit date when known
        'licence': 'Open Food Facts data, used with permission obtained by bateekh (recorded 2026-12-17). Attribution: Open Food Facts contributors, ODbL.',
        'reviewer': 'unreviewed',
        'entries': out,
    }
    target = 'src/data/licensed/ingredients.off.json'
    with open(target, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
    counts = {}
    for x in out:
        counts[x['concern']] = counts.get(x['concern'], 0) + 1
    print(target, len(out), counts)


if __name__ == '__main__':
    main()
