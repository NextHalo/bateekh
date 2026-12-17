// Barcode → product, from Open Food Facts (open database, ODbL; attribution shown in the app).
// Keeps the full printed ingredient text and parses it locally, so nothing is dropped.
// Successful answers are cached on the phone with the time they were fetched; when the
// service can't be reached, the cached copy is used and marked as possibly out of date.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OFF_USER_AGENT } from '../config';
import { parseIngredientText, type IngredientList } from '../ingredients/parse';
import { getJson, NetError } from '../net';

export type ProductType = 'food' | 'beauty' | 'product' | 'petfood';

export interface ProductSource {
  name: string;
  url: string;
  retrievedAt: number;
  /** True when this came from the phone's cache because a fresh lookup failed. */
  stale: boolean;
}

export interface Product {
  barcode: string;
  name: string;
  brands: string[];
  owner: string | null;
  quantity: string | null;
  ingredients: IngredientList;
  labels: string[];
  countries: string[];
  imageUrl: string | null;
  category: string;
  productType: ProductType;
  source: ProductSource;
}

export class ProductNotFound extends Error {
  constructor(public barcode: string) {
    super('not-found');
    this.name = 'ProductNotFound';
  }
}

const FIELDS = [
  'code', 'product_name', 'product_name_en', 'brands', 'brand_owner', 'quantity', 'lang',
  'ingredients_text', 'ingredients_text_en', 'ingredients_text_ar', 'ingredients_text_fr', 'ingredients_text_ms', 'ingredients_text_id', 'ingredients_text_tr',
  'labels_tags', 'countries_tags', 'states_tags', 'image_front_small_url', 'categories_tags', 'product_type',
].join(',');

const CACHE_PREFIX = 'bateekh:off:v1:';
const FRESH_MS = 24 * 3600 * 1000;

/** Leading zeros matter in barcodes ("0049000..."), so they are kept as text. */
export function cleanBarcode(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  return digits.length >= 6 && digits.length <= 14 ? digits : null;
}

interface Cached {
  p: Record<string, any>;
  at: number;
}

export function productFromOff(barcode: string, p: Record<string, any>, retrievedAt: number, stale: boolean): Product {
  const lang: string | null = typeof p.lang === 'string' ? p.lang : null;
  const langText = lang ? p[`ingredients_text_${lang}`] : null;
  const text: string = langText || p.ingredients_text || p.ingredients_text_en || '';
  const textLang = langText ? lang : p.ingredients_text ? lang : p.ingredients_text_en ? 'en' : null;
  const countries: string[] = Array.isArray(p.countries_tags) ? p.countries_tags : [];
  const ingredients = parseIngredientText(text, { language: textLang, source: 'off-text', retrievedAt, market: countries[0] ?? null });
  // Open Food Facts' own "to be completed" flag means the ingredient list may be partial.
  if (Array.isArray(p.states_tags) && p.states_tags.includes('en:ingredients-to-be-completed')) {
    ingredients.complete = false;
    if (!ingredients.issues.includes('no-text')) ingredients.issues.push('truncated');
  }
  const type = String(p.product_type || 'food') as ProductType;
  return {
    barcode,
    name: p.product_name || p.product_name_en || '',
    brands: String(p.brands || '')
      .split(',')
      .map((b: string) => b.trim())
      .filter(Boolean),
    owner: p.brand_owner || null,
    quantity: p.quantity || null,
    ingredients,
    labels: Array.isArray(p.labels_tags) ? p.labels_tags : [],
    countries,
    imageUrl: p.image_front_small_url || null,
    category: categoryOf(p.categories_tags || []),
    productType: ['food', 'beauty', 'product', 'petfood'].includes(type) ? type : 'food',
    source: { name: 'Open Food Facts', url: `https://world.openfoodfacts.org/product/${barcode}`, retrievedAt, stale },
  };
}

async function readCache(barcode: string): Promise<Cached | null> {
  try {
    const s = await AsyncStorage.getItem(CACHE_PREFIX + barcode);
    return s ? (JSON.parse(s) as Cached) : null;
  } catch {
    return null;
  }
}

/**
 * Looks up a barcode. Throws ProductNotFound when Open Food Facts doesn't have it,
 * or NetError (offline / timeout / throttled / service / disabled / cancelled) when the lookup
 * failed and there is no cached copy. Never returns a made-up product.
 */
export async function lookupBarcode(input: string, opts: { signal?: AbortSignal; preferCache?: boolean } = {}): Promise<Product> {
  const barcode = cleanBarcode(input);
  if (!barcode) throw new ProductNotFound(input);
  const cached = await readCache(barcode);
  if (cached && (opts.preferCache || Date.now() - cached.at < FRESH_MS)) return productFromOff(barcode, cached.p, cached.at, false);
  try {
    const data = await getJson<{ status?: number; product?: Record<string, any> }>(
      `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${FIELDS}`,
      { signal: opts.signal, timeoutMs: 12000, headers: { 'User-Agent': OFF_USER_AGENT } },
    );
    if (data.status !== 1 || !data.product) throw new ProductNotFound(barcode);
    const at = Date.now();
    AsyncStorage.setItem(CACHE_PREFIX + barcode, JSON.stringify({ p: data.product, at })).catch(() => {});
    return productFromOff(barcode, data.product, at, false);
  } catch (e) {
    if (e instanceof NetError && e.kind === 'not-found') throw new ProductNotFound(barcode);
    if (e instanceof ProductNotFound) throw e;
    if (e instanceof NetError && e.kind !== 'cancelled' && cached) return productFromOff(barcode, cached.p, cached.at, true);
    throw e;
  }
}

/** Rough product kind. Used only to group products; never to invent a price. */
export function categoryOf(tags: string[]): string {
  const t = tags.join(' ');
  if (/ice-cream|frozen-dessert/.test(t)) return 'icecream';
  if (/waters\b|mineral-water/.test(t)) return 'water';
  if (/teas\b|coffees/.test(t)) return 'tea';
  if (/beverages|drinks|sodas|juices/.test(t)) return 'drinks';
  if (/biscuits|cookies|wafers/.test(t)) return 'biscuits';
  if (/chocolates|candies|confectioneries|sweets/.test(t)) return 'sweets';
  if (/snacks|chips|crisps/.test(t)) return 'snacks';
  return 'other';
}
