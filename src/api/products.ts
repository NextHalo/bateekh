import { healthFromOff, type Health } from '../health';
// Barcode → product, from the Open Food Facts family of open databases (ODbL; attribution shown in the app):
// Open Food Facts first, then Open Beauty Facts and Open Products Facts when the barcode isn't food.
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
  /** Open Food Facts category tags, most specific last (e.g. en:snacks … en:wafers). Up to 12. */
  categoryTags: string[];
  productType: ProductType;
  source: ProductSource;
  /** Nutri-Score, processing, allergens and more, when Open Food Facts has them. */
  health: Health | null;
}

export class ProductNotFound extends Error {
  constructor(public barcode: string) {
    super('not-found');
    this.name = 'ProductNotFound';
  }
}

export const FIELDS = [
  'code', 'product_name', 'product_name_en', 'brands', 'brand_owner', 'quantity', 'lang',
  'ingredients_text', 'ingredients_text_en', 'ingredients_text_ar', 'ingredients_text_fr', 'ingredients_text_ms', 'ingredients_text_id', 'ingredients_text_tr',
  'ingredients_text_ur', 'ingredients_text_de', 'ingredients_text_es', 'ingredients_text_it', 'ingredients_text_nl', 'ingredients_text_pt',
  'labels_tags', 'countries_tags', 'states_tags', 'image_front_small_url', 'categories_tags', 'product_type',
  'nutriscore_grade', 'nova_group', 'allergens_tags', 'traces_tags', 'additives_tags', 'ingredients_analysis_tags', 'manufacturing_places', 'origins',
].join(',');

export interface OpenSource {
  id: 'off' | 'obf' | 'opf';
  name: string;
  host: string;
  /** Used when the record doesn't say what kind of product it is. */
  defaultType: ProductType;
}
export const SOURCES: OpenSource[] = [
  { id: 'off', name: 'Open Food Facts', host: 'world.openfoodfacts.org', defaultType: 'food' },
  { id: 'obf', name: 'Open Beauty Facts', host: 'world.openbeautyfacts.org', defaultType: 'beauty' },
  { id: 'opf', name: 'Open Products Facts', host: 'world.openproductsfacts.org', defaultType: 'product' },
];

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
  src?: OpenSource['id'];
}

export function productFromOff(barcode: string, p: Record<string, any>, retrievedAt: number, stale: boolean, source: OpenSource = SOURCES[0]): Product {
  const lang: string | null = typeof p.lang === 'string' ? p.lang : null;
  const langText = lang ? p[`ingredients_text_${lang}`] : null;
  // Many records only have the list in another language than the record's main one
  // (a French list on an English record, an English list on an Arabic one): use whichever exists.
  const other = otherLanguageText(p);
  const text: string = langText || p.ingredients_text || p.ingredients_text_en || other?.text || '';
  const textLang = langText ? lang : p.ingredients_text ? lang : p.ingredients_text_en ? 'en' : other?.lang ?? null;
  const countries: string[] = Array.isArray(p.countries_tags) ? p.countries_tags : [];
  const ingredients = parseIngredientText(text, { language: textLang, source: 'off-text', retrievedAt, market: countries[0] ?? null });
  // Open Food Facts' own "to be completed" flag means the ingredient list may be partial.
  if (Array.isArray(p.states_tags) && p.states_tags.includes('en:ingredients-to-be-completed')) {
    ingredients.complete = false;
    if (!ingredients.issues.includes('no-text')) ingredients.issues.push('truncated');
  }
  const type = String(p.product_type || source.defaultType) as ProductType;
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
    categoryTags: Array.isArray(p.categories_tags) ? p.categories_tags.filter((x: unknown) => typeof x === 'string').slice(-12) : [],
    productType: ['food', 'beauty', 'product', 'petfood'].includes(type) ? type : source.defaultType,
    source: { name: source.name, url: `https://${source.host}/product/${barcode}`, retrievedAt, stale },
    health: source.id === 'off' ? healthFromOff(p) : null,
  };
}

/** The longest ingredient list in any language the record has, when the usual ones are empty. */
function otherLanguageText(p: Record<string, any>): { text: string; lang: string } | null {
  let best: { text: string; lang: string } | null = null;
  for (const k of Object.keys(p)) {
    const m = /^ingredients_text_([a-z]{2})$/.exec(k);
    const v = p[k];
    if (m && typeof v === 'string' && v.trim() && (!best || v.length > best.text.length)) best = { text: v, lang: m[1] };
  }
  return best;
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
  const cachedSource = SOURCES.find((x) => x.id === cached?.src) ?? SOURCES[0];
  if (cached && (opts.preferCache || Date.now() - cached.at < FRESH_MS)) return productFromOff(barcode, cached.p, cached.at, false, cachedSource);
  try {
    // Food first; only when a database says "not found" do we ask the next one.
    for (const src of SOURCES) {
      try {
        const data = await getJson<{ status?: number; product?: Record<string, any> }>(
          `https://${src.host}/api/v2/product/${barcode}.json?fields=${FIELDS}`,
          { signal: opts.signal, timeoutMs: 12000, headers: { 'User-Agent': OFF_USER_AGENT } },
        );
        if (data.status !== 1 || !data.product) continue;
        const at = Date.now();
        AsyncStorage.setItem(CACHE_PREFIX + barcode, JSON.stringify({ p: data.product, at, src: src.id })).catch(() => {});
        return productFromOff(barcode, data.product, at, false, src);
      } catch (e) {
        if (e instanceof NetError && e.kind === 'not-found') continue;
        throw e;
      }
    }
    throw new ProductNotFound(barcode);
  } catch (e) {
    if (e instanceof ProductNotFound) throw e;
    if (e instanceof NetError && e.kind !== 'cancelled' && cached) return productFromOff(barcode, cached.p, cached.at, true, cachedSource);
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
