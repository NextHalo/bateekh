// Turns a barcode or typed text into a full result: halal check + boycott check + approved community reports.
import { checkIngredient, checkIngredients, overall, type HalalStatus, type IngredientResult } from './api/halal';
import { lookupBarcode } from './api/products';
import { checkBoycott, searchBrands, type BoycottEntry } from './boycott';
import { communityFor } from './community';
import { DEMO, demoIngredient, type SampleProduct } from './demo';

export interface ScanRecord {
  id: string;
  at: number;
  barcode: string | null;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  category: string;
  halal: HalalStatus;
  ingredients: IngredientResult[];
  boycott: BoycottEntry | null;
  /** Approved community reports: why people flagged it. */
  community: { kinds: ('haram' | 'boycott')[]; reason: string }[];
  /** Amount (A$) counted when the user put it back. */
  kept?: number;
  serverId?: string;
  /** Saved on the phone but not on the server yet (no signal). Sent again when the app is next open. */
  scanPending?: boolean;
  keptPending?: boolean;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export class ProductNotFound extends Error {}

/** Final halal verdict after community reports: an approved "not halal" report wins. */
export function halalOf(r: ScanRecord): HalalStatus {
  return r.community.some((c) => c.kinds.includes('haram')) ? 'HARAM' : r.halal;
}
/** Boycotted if the dataset lists the brand or an approved community report says so. */
export function boycottOf(r: ScanRecord): { name: string; entry: BoycottEntry | null } | null {
  if (r.boycott) return { name: r.boycott.n, entry: r.boycott };
  return r.community.some((c) => c.kinds.includes('boycott')) ? { name: r.brand || r.name, entry: null } : null;
}

export async function scanBarcode(barcode: string): Promise<ScanRecord> {
  const product = await lookupBarcode(barcode);
  if (!product) throw new ProductNotFound('We couldn’t find this product yet.');
  const ingredients = await checkIngredients(product.ingredients);
  const brand = product.brands[0] ?? product.owner;
  return {
    id: newId(),
    at: Date.now(),
    barcode,
    name: product.name,
    brand,
    imageUrl: product.imageUrl,
    category: product.category,
    halal: overall(ingredients),
    ingredients,
    boycott: checkBoycott([...product.brands, product.owner]),
    community: communityFor({ barcode, name: product.name, brand }).map((c) => ({ kinds: c.kinds, reason: c.reason })),
  };
}

/** Typed search: treat the text as a brand (boycott) and as an ingredient (halal). */
export async function scanText(text: string): Promise<ScanRecord> {
  const q = text.trim();
  const first = searchBrands(q, 1)[0];
  const brandHit = checkBoycott([q]) ?? (first ? checkBoycott([first.n]) : null);
  const ingredient = DEMO ? demoIngredient(q) : await checkIngredient(q);
  return {
    id: newId(),
    at: Date.now(),
    barcode: null,
    name: q,
    brand: null,
    imageUrl: null,
    category: 'other',
    halal: ingredient.status,
    ingredients: [ingredient],
    boycott: brandHit,
    community: communityFor({ barcode: null, name: q, brand: null }).map((c) => ({ kinds: c.kinds, reason: c.reason })),
  };
}

/** Demo mode only: a sample product instead of a camera scan. */
export function scanSample(p: SampleProduct): ScanRecord {
  const ingredients = p.ings.map(demoIngredient);
  return {
    id: newId(),
    at: Date.now(),
    barcode: 'demo-' + p.id,
    name: p.name,
    brand: p.brand,
    imageUrl: null,
    category: 'other',
    halal: p.cert ? 'HALAL' : overall(ingredients), // certified products count as halal
    ingredients,
    boycott: checkBoycott([p.brand]),
    community: [],
  };
}
