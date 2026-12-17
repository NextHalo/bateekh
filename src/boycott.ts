// Boycott lists. bateekh only reports what a named list says, with its source and date.
// Answers are one of: listed / not in this list / ambiguous / list unavailable.
// "Not in this list" is never shown when the list isn't loaded.
//
// Lists:
//  - Bundled Tech for Palestine snapshot, used with permission (see docs/SOURCES.md), with its
//    source commit and date shown in the app.
//  - Imported lists: validated JSON the user chooses to import (see importList).
//  - The user's personal avoid list (always available, local only).
//  - LEGACY: the bateekh server copy, only with EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1.
import AsyncStorage from '@react-native-async-storage/async-storage';
import raw from './data/licensed/boycott.tfp.json';
import { fetchBoycottList } from './api/backend';
import { FLAGS } from './flags';
import { normKey } from './text/normalize';

export interface BoycottEntry {
  n: string; // brand or company name
  s: string; // status, e.g. "avoid"
  r: string[]; // reasons
  o: string | null; // owner company, as the list states it
  d: string; // short explanation from the list
  u: string | null; // source link
  a: string[]; // alternatives named by the list
  aliases?: string[];
}

export interface ListMeta {
  id: string;
  name: string;
  /** When this copy of the list was produced or imported (ms). */
  date: number | null;
  url: string | null;
  kind: 'bundled' | 'imported' | 'personal' | 'server';
}

export type BoycottState = 'listed' | 'no-match' | 'ambiguous' | 'unavailable';

export interface BoycottMatch {
  state: BoycottState;
  entry?: BoycottEntry;
  /** Which of the product's names matched: the brand, or the owner company Open Food Facts gives. */
  via?: 'brand' | 'owner' | 'typed';
  matchedName?: string;
  list?: ListMeta;
  /** Lists that were checked (for "not in these lists"). */
  checked: ListMeta[];
  candidates?: BoycottEntry[];
  /** List matches the person marked as a different company (shown, with undo). */
  dismissed?: { entry: BoycottEntry; list: ListMeta; name: string }[];
}

interface LoadedList {
  meta: ListMeta;
  entries: BoycottEntry[];
  index: Map<string, BoycottEntry[]>;
}
const lists: LoadedList[] = [];

function makeIndex(entries: BoycottEntry[]) {
  const index = new Map<string, BoycottEntry[]>();
  for (const e of entries) {
    for (const name of [e.n, ...(e.aliases ?? [])]) {
      const k = normKey(name);
      if (k.length < 2) continue;
      const arr = index.get(k) ?? [];
      if (!arr.includes(e)) arr.push(e);
      index.set(k, arr);
    }
  }
  return index;
}

function setList(meta: ListMeta, entries: BoycottEntry[]) {
  const i = lists.findIndex((l) => l.meta.id === meta.id);
  const loaded = { meta, entries, index: makeIndex(entries) };
  if (i >= 0) lists[i] = loaded;
  else lists.push(loaded);
}

const bundled = raw as unknown as { entries?: BoycottEntry[]; date?: string; url?: string };
if (bundled?.entries?.length) {
  setList(
    {
      id: 'tfp-bundled',
      name: 'Tech for Palestine boycott list (bundled copy)',
      date: bundled.date ? Date.parse(bundled.date) : null,
      url: bundled.url ?? 'https://github.com/TechForPalestine/boycott-israeli-consumer-goods-dataset',
      kind: 'bundled',
    },
    bundled.entries,
  );
}

export function listsInfo(): ListMeta[] {
  return lists.filter((l) => l.entries.length > 0).map((l) => l.meta);
}

const PERSONAL = 'bateekh:avoid:v1';
const DISMISSED = 'bateekh:dismissed-matches:v1';
// "This list entry is a different company from the one on my product", kept per list + entry name.
const dismissed = new Set<string>();
const dismissKey = (listId: string, entryName: string) => listId + '|' + normKey(entryName);
export function isDismissed(listId: string, entryName: string) {
  return dismissed.has(dismissKey(listId, entryName));
}
export async function setDismissed(listId: string, entryName: string, on: boolean) {
  const k = dismissKey(listId, entryName);
  if (on) dismissed.add(k);
  else dismissed.delete(k);
  await AsyncStorage.setItem(DISMISSED, JSON.stringify([...dismissed])).catch(() => {});
}
const IMPORTED = 'bateekh:lists:v1';

/** Loads the personal avoid list and imported lists from the phone; legacy server copy only if enabled. */
export async function refreshBoycott() {
  try {
    const p = await AsyncStorage.getItem(PERSONAL);
    if (p) setList({ id: 'personal', name: 'Your avoid list', date: null, url: null, kind: 'personal' }, JSON.parse(p));
    const dis = await AsyncStorage.getItem(DISMISSED);
    if (dis) for (const k of JSON.parse(dis) as string[]) if (typeof k === 'string') dismissed.add(k);
    const imp = await AsyncStorage.getItem(IMPORTED);
    if (imp) for (const l of JSON.parse(imp) as { meta: ListMeta; entries: BoycottEntry[] }[]) setList(l.meta, l.entries);
  } catch {}
  if (!FLAGS.legacyCloud) return;
  try {
    const rows = await fetchBoycottList();
    if (rows.length > 100) {
      const list: BoycottEntry[] = rows.map((r) => ({ n: r.name, s: r.status, r: r.reasons, o: r.owner, d: (r.description || '').split('\n\n').slice(1).join(' ').slice(0, 360) || (r.description || ''), u: r.source_url, a: r.alternatives }));
      setList({ id: 'tfp-server', name: 'Tech for Palestine boycott list (bateekh server copy)', date: Date.now(), url: 'https://github.com/TechForPalestine/boycott-israeli-consumer-goods-dataset', kind: 'server' }, list);
    }
  } catch {
    // offline: keep using what's loaded
  }
}

/** Personal avoid list: brands the user chose to avoid, kept only on this phone. */
export async function setPersonalAvoid(names: string[]) {
  const entries: BoycottEntry[] = names
    .map((n) => n.trim())
    .filter((n) => normKey(n).length >= 2)
    .map((n) => ({ n, s: 'avoid', r: ['personal'], o: null, d: '', u: null, a: [] }));
  setList({ id: 'personal', name: 'Your avoid list', date: Date.now(), url: null, kind: 'personal' }, entries);
  await AsyncStorage.setItem(PERSONAL, JSON.stringify(entries));
}
export function personalAvoid(): string[] {
  return lists.find((l) => l.meta.id === 'personal')?.entries.map((e) => e.n) ?? [];
}

export interface ImportResult {
  ok: boolean;
  error?: string;
  added?: number;
  meta?: ListMeta;
}
/** Imports a list file: { name, source, date, entries: [{ name, aliases?, reason?, evidence_url?, alternatives? }] }. */
export async function importList(json: string): Promise<ImportResult> {
  if (json.length > 5_000_000) return { ok: false, error: 'too-big' };
  let doc: any;
  try {
    doc = JSON.parse(json);
  } catch {
    return { ok: false, error: 'not-json' };
  }
  if (!doc || typeof doc.name !== 'string' || !Array.isArray(doc.entries)) return { ok: false, error: 'bad-format' };
  if (typeof doc.source !== 'string' || !/^https:\/\//.test(doc.source)) return { ok: false, error: 'no-source' };
  const date = Date.parse(doc.date);
  if (!Number.isFinite(date)) return { ok: false, error: 'no-date' };
  const entries: BoycottEntry[] = [];
  for (const e of doc.entries.slice(0, 20000)) {
    if (!e || typeof e.name !== 'string' || normKey(e.name).length < 2) continue;
    entries.push({
      n: e.name.slice(0, 120),
      s: 'avoid',
      r: typeof e.reason === 'string' ? [e.reason.slice(0, 200)] : [],
      o: typeof e.owner === 'string' ? e.owner.slice(0, 120) : null,
      d: typeof e.description === 'string' ? e.description.slice(0, 400) : '',
      u: typeof e.evidence_url === 'string' && /^https:\/\//.test(e.evidence_url) ? e.evidence_url : null,
      a: Array.isArray(e.alternatives) ? e.alternatives.filter((x: unknown) => typeof x === 'string').slice(0, 12).map((x: string) => x.slice(0, 60)) : [],
      aliases: Array.isArray(e.aliases) ? e.aliases.filter((x: unknown) => typeof x === 'string').slice(0, 20).map((x: string) => x.slice(0, 120)) : [],
    });
  }
  if (!entries.length) return { ok: false, error: 'empty' };
  const meta: ListMeta = { id: 'import:' + normKey(doc.name).slice(0, 40), name: doc.name.slice(0, 80), date, url: typeof doc.source === 'string' && /^https:\/\/[^\s]+$/.test(doc.source) ? doc.source.slice(0, 300) : null, kind: 'imported' };
  setList(meta, entries);
  try {
    const prev = JSON.parse((await AsyncStorage.getItem(IMPORTED)) ?? '[]') as { meta: ListMeta }[];
    const next = [...prev.filter((p) => p.meta.id !== meta.id), { meta, entries }];
    await AsyncStorage.setItem(IMPORTED, JSON.stringify(next));
  } catch {}
  return { ok: true, added: entries.length, meta };
}

/** Removes an imported list from the phone. Bundled lists can't be removed this way. */
export async function removeImportedList(id: string) {
  if (!id.startsWith('import:')) return;
  const i = lists.findIndex((l) => l.meta.id === id);
  if (i >= 0) lists.splice(i, 1);
  try {
    const prev = JSON.parse((await AsyncStorage.getItem(IMPORTED)) ?? '[]') as { meta: ListMeta }[];
    await AsyncStorage.setItem(IMPORTED, JSON.stringify(prev.filter((p) => p.meta.id !== id)));
  } catch {}
}

export const REASON_LABELS: Record<string, string> = {
  operations_in_israel: 'Operations in Israel',
  operations_in_settlements: 'Operations in settlements',
  personal: 'On your avoid list',
};

/**
 * Checks a product's brand names (and the owner company Open Food Facts gives) against every
 * loaded list. Only exact matches on the normalised name count. If two different list entries
 * share a name, the answer is "ambiguous" and the person picks.
 */
export function matchBoycott(p: { brands: (string | null | undefined)[]; owner?: string | null }): BoycottMatch {
  const available = lists.filter((l) => l.entries.length > 0);
  const checked = available.map((l) => l.meta);
  if (available.length === 0) return { state: 'unavailable', checked };
  const tries: { name: string; via: 'brand' | 'owner' }[] = [
    ...p.brands.filter(Boolean).map((b) => ({ name: b as string, via: 'brand' as const })),
    ...(p.owner ? [{ name: p.owner, via: 'owner' as const }] : []),
  ];
  const dismissedHits: NonNullable<BoycottMatch['dismissed']> = [];
  const extra = () => (dismissedHits.length ? { dismissed: dismissedHits } : {});
  for (const tr of tries) {
    const k = normKey(tr.name);
    if (k.length < 2) continue;
    const hits: { entry: BoycottEntry; list: ListMeta }[] = [];
    for (const l of available)
      for (const e of l.index.get(k) ?? []) {
        if (e.s !== 'avoid') continue;
        if (dismissed.has(dismissKey(l.meta.id, e.n))) dismissedHits.push({ entry: e, list: l.meta, name: tr.name });
        else hits.push({ entry: e, list: l.meta });
      }
    const distinct = new Set(hits.map((h) => normKey(h.entry.n) + '|' + normKey(h.entry.o ?? '')));
    if (hits.length && distinct.size > 1) return { state: 'ambiguous', checked, candidates: hits.map((h) => h.entry), matchedName: tr.name, ...extra() };
    if (hits.length) return { state: 'listed', entry: hits[0].entry, list: hits[0].list, via: tr.via, matchedName: tr.name, checked, ...extra() };
  }
  return { state: 'no-match', checked, ...extra() };
}

/** For a name the person typed or picked from suggestions. */
export function matchName(name: string): BoycottMatch {
  const m = matchBoycott({ brands: [name] });
  return m.state === 'listed' ? { ...m, via: 'typed' } : m;
}

/** Old API kept for callers that just need the entry. */
export function checkBoycott(names: (string | null | undefined)[]): BoycottEntry | null {
  const m = matchBoycott({ brands: names });
  return m.state === 'listed' ? m.entry! : null;
}

/** Suggestions while typing: names that start with what was typed. Never auto-selected. */
export function searchBrands(q: string, limit = 5): BoycottEntry[] {
  const key = normKey(q);
  if (key.length < 2) return [];
  const out: BoycottEntry[] = [];
  const seen = new Set<string>();
  for (const l of lists) {
    for (const e of l.entries) {
      const nk = normKey(e.n);
      if (nk.startsWith(key) && !seen.has(nk)) {
        seen.add(nk);
        out.push(e);
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

/** Tests only. */
export function __resetLists() {
  lists.length = 0;
  dismissed.clear();
}

/** Every entry, across loaded lists, whose name or alias is exactly this name, with its list. */
export function entriesFor(name: string): { entry: BoycottEntry; list: ListMeta }[] {
  const k = normKey(name);
  const out: { entry: BoycottEntry; list: ListMeta }[] = [];
  for (const l of lists) for (const e of l.index.get(k) ?? []) out.push({ entry: e, list: l.meta });
  return out;
}

/** After "delete everything": drop the personal list, imported lists and dismissed matches from memory. */
export function forgetLocalLists() {
  for (let i = lists.length - 1; i >= 0; i--) if (lists[i].meta.kind === 'personal' || lists[i].meta.kind === 'imported') lists.splice(i, 1);
  dismissed.clear();
}
