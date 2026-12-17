// Local, versioned ingredient dictionary. Works offline. It never says "halal" or "haram":
// it only records what a named source says about where an ingredient comes from, so the app
// can say "source needs checking" and suggest what to ask the manufacturer.
import offData from '../data/licensed/ingredients.off.json';
import { normKey } from '../text/normalize';
import type { IngredientNode } from './parse';

export type Concern = 'animal-derived' | 'origin-varies' | 'alcohol';

export interface DictEntry {
  id: string;
  names: Record<string, string[]>;
  e: string | null;
  concern: Concern;
  offProps?: Record<string, string>;
  wikidata?: string | null;
  source: string;
}

export interface Dictionary {
  id: string;
  name: string;
  version: number;
  commit?: string;
  licence: string;
  reviewer: 'unreviewed' | 'reviewed';
  entries: DictEntry[];
}

export interface DictMatch {
  entry: DictEntry;
  dictionary: Pick<Dictionary, 'id' | 'name' | 'version' | 'licence' | 'reviewer' | 'commit'>;
  via: 'e-number' | 'name';
  matchedName: string;
}

const dictionaries: Dictionary[] = [];
const byName = new Map<string, DictMatch[]>();
const byE = new Map<string, DictMatch>();

function add(d: Dictionary) {
  const meta = { id: d.id, name: d.name, version: d.version, licence: d.licence, reviewer: d.reviewer, commit: d.commit };
  dictionaries.push(d);
  for (const entry of d.entries) {
    if (entry.e) byE.set(entry.e.toUpperCase(), { entry, dictionary: meta, via: 'e-number', matchedName: entry.e });
    for (const list of Object.values(entry.names)) {
      for (const name of list) {
        const k = normKey(name);
        // Very short keys ("lab", "e") match too much by accident.
        if (k.length < 4 && !/^e\d{3}/.test(k)) continue;
        const arr = byName.get(k) ?? [];
        if (!arr.some((m) => m.entry.id === entry.id)) arr.push({ entry, dictionary: meta, via: 'name', matchedName: name });
        byName.set(k, arr);
      }
    }
  }
}

/** Loads the bundled dictionary. In builds without restricted data this is an empty stub. */
export function loadBundled() {
  dictionaries.length = 0;
  byName.clear();
  byE.clear();
  const d = offData as unknown as Partial<Dictionary> & { entries?: DictEntry[]; restricted?: boolean };
  if (d.entries?.length) {
    add({
      id: 'off-taxonomy',
      name: d.name ?? 'Open Food Facts taxonomy extract',
      version: d.version ?? 1,
      commit: d.commit,
      licence: d.licence ?? 'unknown',
      reviewer: (d.reviewer as Dictionary['reviewer']) ?? 'unreviewed',
      entries: d.entries,
    });
  }
}
loadBundled();

/** For tests and for importing a verified dictionary file. */
export function useDictionary(d: Dictionary, replace = false) {
  if (replace) {
    dictionaries.length = 0;
    byName.clear();
    byE.clear();
  }
  add(d);
}

export function dictionaryInfo() {
  return {
    available: dictionaries.length > 0,
    dictionaries: dictionaries.map((d) => ({ id: d.id, name: d.name, version: d.version, entries: d.entries.length, licence: d.licence, reviewer: d.reviewer })),
  };
}

/** Finds a dictionary note for one printed ingredient. E-number wins; otherwise an exact name match.
 *  If entries sharing the name disagree, nothing is returned (ambiguous, don't guess). */
export function lookup(node: Pick<IngredientNode, 'text' | 'eNumber'>): DictMatch | null {
  if (node.eNumber) {
    const hit = byE.get(node.eNumber.toUpperCase());
    if (hit) return hit;
  }
  const key = normKey(node.text);
  const hits = byName.get(key);
  if (!hits || hits.length === 0) return null;
  if (hits.length === 1) return hits[0];
  // Several entries share this name. Fine if they all say the same thing; otherwise don't guess.
  if (new Set(hits.map((h) => h.entry.concern)).size !== 1) return null;
  return hits.find((h) => normKey(h.entry.names.en?.[0]) === key) ?? hits[0];
}

/** Plain-language note and questions for a concern. Strings are English keys, translated by t(). */
export const CONCERN_TEXT: Record<Concern, { title: string; explain: string; ask: string[] }> = {
  'animal-derived': {
    title: 'Comes from animals',
    explain: 'Open Food Facts lists this as an animal-derived ingredient. Whether it fits your requirements depends on the animal and how it was processed.',
    ask: ['Which animal is the {x} from?', 'Is the {x} certified halal, and by which certifier?'],
  },
  'origin-varies': {
    title: 'Origin can vary',
    explain: 'Open Food Facts says this can come from plant or animal sources. The label does not say which.',
    ask: ['Is the {x} from a plant or an animal source?', 'If it is from an animal, which animal, and is it certified?'],
  },
  alcohol: {
    title: 'Alcohol',
    explain: 'Open Food Facts groups this with alcohol. The amount left in the finished product is not on the label.',
    ask: ['Does the finished product contain alcohol, and how much?', 'Is alcohol used as a carrier or solvent for the {x}?'],
  },
};

/** Best display name for an entry in the given language, falling back to English. */
export function entryName(e: DictEntry, lang = 'en'): string {
  return e.names[lang]?.[0] ?? e.names.en?.[0] ?? e.id.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
}

/** The dictionary entry for an E-number, e.g. "E471". */
export const entryByE = (e: string) => byE.get(e.toUpperCase()) ?? null;

/** Every entry in the loaded dictionaries (for the browsable guide). */
export function allEntries(): DictEntry[] {
  return dictionaries.flatMap((d) => d.entries);
}

/** The entry's everyday name in a language, skipping the E-number itself ("E120" → "Cochineal"). */
export function plainName(e: DictEntry, lang = 'en'): string {
  const pick = (l: string) => (e.names[l] ?? []).find((n) => !/^e\s?\d/i.test(n));
  return pick(lang) ?? pick('en') ?? entryName(e, lang);
}

export function entryById(id: string): DictMatch | null {
  for (const d of dictionaries) {
    const entry = d.entries.find((x) => x.id === id);
    if (entry) return { entry, dictionary: { id: d.id, name: d.name, version: d.version, licence: d.licence, reviewer: d.reviewer, commit: d.commit }, via: 'name', matchedName: entryName(entry) };
  }
  return null;
}

/** Ingredient and E-number search for Explore: exact E-number first, then names starting with the
 *  query, then names containing it. Only entries that exist in a loaded dictionary. */
export function searchIngredients(q: string, limit = 12): DictMatch[] {
  const key = normKey(q);
  if (key.length < 2) return [];
  const e = /^e\s?(\d{3,4}[a-z]?)$/i.exec(q.trim());
  const out: DictMatch[] = [];
  const seen = new Set<string>();
  const push = (m: DictMatch | undefined) => {
    if (m && !seen.has(m.entry.id) && out.length < limit) {
      seen.add(m.entry.id);
      out.push(m);
    }
  };
  if (e) push(byE.get(('E' + e[1]).toUpperCase()));
  const starts: DictMatch[] = [];
  const contains: DictMatch[] = [];
  for (const [k, arr] of byName) {
    if (k.startsWith(key)) starts.push(...arr);
    else if (key.length >= 3 && k.includes(key)) contains.push(...arr);
  }
  const byLen = (a: DictMatch, b: DictMatch) => a.matchedName.length - b.matchedName.length;
  starts.sort(byLen).forEach(push);
  contains.sort(byLen).forEach(push);
  return out;
}
