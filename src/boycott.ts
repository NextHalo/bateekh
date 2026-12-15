// Boycott check against the Tech for Palestine consumer goods dataset, bundled with the app.
// Rebuild src/data/boycott.json from the repo with tools/build_boycott.py when the dataset updates.
import AsyncStorage from '@react-native-async-storage/async-storage';
import raw from './data/boycott.json';
import { fetchBoycottList } from './api/backend';

export interface BoycottEntry {
  n: string; // brand or company name
  s: string; // status, e.g. "avoid"
  r: string[]; // reasons
  o: string | null; // owner company
  d: string; // short explanation
  u: string | null; // source link
  a: string[]; // alternatives
}

let entries = raw as BoycottEntry[];
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

const byName = new Map<string, BoycottEntry>();
function index(list: BoycottEntry[]) {
  entries = list;
  byName.clear();
  for (const e of list) byName.set(norm(e.n), e);
}
index(entries);

const CACHE = 'bateekh:boycott:v1';
/** Loads the saved copy, then the latest list from the bateekh server (synced daily from the dataset). */
export async function refreshBoycott() {
  try {
    const saved = await AsyncStorage.getItem(CACHE);
    if (saved) index(JSON.parse(saved));
  } catch {}
  try {
    const rows = await fetchBoycottList();
    if (rows.length > 100) {
      const list: BoycottEntry[] = rows.map((r) => ({ n: r.name, s: r.status, r: r.reasons, o: r.owner, d: (r.description || '').split('\n\n').slice(1).join(' ').slice(0, 360) || (r.description || ''), u: r.source_url, a: r.alternatives }));
      index(list);
      await AsyncStorage.setItem(CACHE, JSON.stringify(list));
    }
  } catch {
    // offline: keep using the saved or bundled list
  }
}

export const REASON_LABELS: Record<string, string> = {
  operations_in_israel: 'Operations in Israel',
  operations_in_settlements: 'Operations in settlements',
};

/** Returns the first listed brand or owner that matches, or null if none is on the list. */
export function checkBoycott(names: (string | null | undefined)[]): BoycottEntry | null {
  for (const raw of names) {
    if (!raw) continue;
    const key = norm(raw);
    if (key.length < 2) continue;
    const hit = byName.get(key);
    if (hit && hit.s === 'avoid') return hit;
  }
  return null;
}

/** For the search box: brands whose name starts with what the user typed. */
export function searchBrands(q: string, limit = 5): BoycottEntry[] {
  const key = norm(q);
  if (key.length < 2) return [];
  return entries.filter((e) => norm(e.n).startsWith(key)).slice(0, limit);
}
