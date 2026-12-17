// Explore search. Everything here comes from data already on the phone: saved products,
// boycott lists that are loaded, and the ingredient dictionary. Online product search is a
// separate, explicit action (Open Food Facts) and never runs as you type.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OFF_USER_AGENT } from './config';
import { entriesFor, type BoycottEntry, type ListMeta, searchBrands } from './boycott';
import type { SqlDriver } from './db/driver';
import { searchProducts } from './db/repo';
import { searchIngredients, type DictMatch } from './ingredients/dictionary';
import { getJson } from './net';
import type { ScanRecord } from './scan';
import { normKey } from './text/normalize';

export interface ProductHit {
  key: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  /** id of the latest saved scan, to open its result. */
  scanId: string | null;
}
export interface BrandHit {
  name: string;
  /** Boycott list entries with this name, with the list each comes from. */
  listed: { entry: BoycottEntry; list: ListMeta }[];
  /** Saved products with this brand. */
  saved: number;
}
export interface SearchResults {
  products: ProductHit[];
  brands: BrandHit[];
  ingredients: DictMatch[];
}

export async function searchLocal(q: string, opts: { db: SqlDriver | null; history: ScanRecord[] }): Promise<SearchResults> {
  const key = normKey(q);
  if (key.length < 2) return { products: [], brands: [], ingredients: [] };
  const latestScan = new Map<string, string>();
  for (const h of opts.history) {
    const k = h.barcode ? 'b:' + h.barcode : 'n:' + normKey((h.brand ?? '') + ' ' + h.name);
    if (!latestScan.has(k)) latestScan.set(k, h.id);
  }
  let products: ProductHit[] = [];
  if (opts.db) {
    const rows = await searchProducts(opts.db, q, 20);
    products = rows.map((r) => ({ ...r, scanId: latestScan.get(r.barcode ? 'b:' + r.barcode : 'n:' + normKey((r.brand ?? '') + ' ' + r.name)) ?? null }));
  } else {
    const digits = q.replace(/\D/g, '');
    products = opts.history
      .filter((h) => (digits && h.barcode === digits) || normKey(h.name).includes(key) || normKey(h.brand ?? '').startsWith(key))
      .slice(0, 20)
      .map((h) => ({ key: h.id, name: h.name, brand: h.brand, barcode: h.barcode, scanId: h.id }));
  }
  // De-duplicate products that differ only by market.
  const seenP = new Set<string>();
  products = products.filter((p) => {
    const k = p.barcode ?? p.key;
    if (seenP.has(k)) return false;
    seenP.add(k);
    return true;
  });

  const brandMap = new Map<string, BrandHit>();
  for (const e of searchBrands(q, 12)) {
    const k = normKey(e.n);
    const hit = brandMap.get(k) ?? { name: e.n, listed: [], saved: 0 };
    hit.listed = entriesNamed(e.n);
    brandMap.set(k, hit);
  }
  for (const h of opts.history) {
    for (const b of h.brands?.length ? h.brands : [h.brand]) {
      if (!b || !normKey(b).startsWith(key)) continue;
      const k = normKey(b);
      const hit = brandMap.get(k) ?? { name: b, listed: entriesNamed(b), saved: 0 };
      hit.saved++;
      brandMap.set(k, hit);
    }
  }
  return { products, brands: [...brandMap.values()].slice(0, 12), ingredients: searchIngredients(q, 12) };
}

const entriesNamed = entriesFor;

// ---------- online (explicit) ----------

export interface OnlineHit {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null;
  imageUrl: string | null;
}
/** Open Food Facts text search. Only when the person taps "Search online". */
export async function searchOnline(q: string, opts: { signal?: AbortSignal; country?: string } = {}): Promise<OnlineHit[]> {
  const params = new URLSearchParams({ search_terms: q.trim(), search_simple: '1', action: 'process', json: '1', page_size: '20', fields: 'code,product_name,brands,quantity,image_small_url' });
  if (opts.country) params.set('tagtype_0', 'countries'), params.set('tag_contains_0', 'contains'), params.set('tag_0', opts.country);
  const r = await getJson<{ products?: any[] }>(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, { signal: opts.signal, headers: { 'User-Agent': OFF_USER_AGENT }, timeoutMs: 12000 });
  return (r.products ?? [])
    .filter((p) => typeof p.code === 'string' && /^\d{6,14}$/.test(p.code) && p.product_name)
    .map((p) => ({ barcode: p.code, name: String(p.product_name).slice(0, 120), brand: p.brands ? String(p.brands).split(',')[0].trim() : null, quantity: p.quantity ?? null, imageUrl: typeof p.image_small_url === 'string' && p.image_small_url.startsWith('https://') ? p.image_small_url : null }));
}

// ---------- recent queries ----------

const RECENT = 'bateekh:recent-searches:v1';
export async function recentQueries(): Promise<string[]> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(RECENT)) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 10) : [];
  } catch {
    return [];
  }
}
export async function rememberQuery(q: string): Promise<string[]> {
  const v = q.trim();
  if (v.length < 2) return recentQueries();
  const next = [v, ...(await recentQueries()).filter((x) => normKey(x) !== normKey(v))].slice(0, 10);
  await AsyncStorage.setItem(RECENT, JSON.stringify(next)).catch(() => {});
  return next;
}
export async function clearRecentQueries() {
  await AsyncStorage.removeItem(RECENT).catch(() => {});
}
