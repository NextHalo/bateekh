import type { Health } from './health';
// One scan = the evidence gathered for one product at one moment.
// Barcode, typed brand, typed ingredient, manual entry (pasted label) and demo samples
// all produce the same ScanRecord. Assessments are computed from the stored evidence,
// so older scans are re-read honestly when the rules change.
import { checkIngredients, type HalalStatus, type IngredientCheck, type IngredientResult } from './api/halal';
import { lookupBarcode, ProductNotFound, type Product, type ProductSource, type ProductType } from './api/products';
import { assessIngredients, certificationFrom, type CertificationInfo, type IngredientAssessment } from './assess';
import { matchBoycott, matchName, type BoycottEntry, type BoycottMatch } from './boycott';
import { communityFor } from './community';
import { FLAGS } from './flags';
import { leaves, parseIngredientText, type IngredientList, type IngredientNode } from './ingredients/parse';
import { SAMPLE_META, type SampleProduct } from './demo';

export { ProductNotFound };

export type ScanKind = 'barcode' | 'brand' | 'ingredient' | 'manual' | 'demo';

export interface ScanRecord {
  id: string;
  at: number;
  barcode: string | null;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  category: string;
  /** Approved community reports (legacy cloud only): evidence to read, not a verdict. */
  community: { kinds: ('haram' | 'boycott')[]; reason: string }[];
  /** Listed boycott entry at scan time (kept for older screens and shared cards). */
  boycott: BoycottEntry | null;
  /** Estimated value (A$) of the product, counted when the user put it back. Not a saving. */
  kept?: number;
  serverId?: string;
  scanPending?: boolean;
  keptPending?: boolean;

  // ---- v2 evidence ----
  v?: 2;
  kind?: ScanKind;
  brands?: string[];
  owner?: string | null;
  quantity?: string | null;
  productType?: ProductType;
  list?: IngredientList;
  checks?: IngredientCheck[];
  labels?: string[];
  countries?: string[];
  source?: ProductSource | null;
  boycottMatch?: BoycottMatch;

  /** Open Food Facts category tags, for finding alternatives in the same category. */
  categoryTags?: string[];
  /** Nutri-Score, processing, allergens, additives and origin (Open Food Facts). */
  health?: Health | null;
  /** When HalalLens was asked about this product, and how it went. */
  lens?: { at: number; state: 'done' | 'failed' };
  // ---- v1 fields (scans saved before 2.0) ----
  halal?: HalalStatus;
  ingredients?: IngredientResult[];
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Asks HalalLens about a saved scan's ingredients. Returns the patch to store, or null when it doesn't apply. */
export async function halalLensFor(r: ScanRecord, signal?: AbortSignal): Promise<Pick<ScanRecord, 'checks' | 'lens'> | null> {
  if (!FLAGS.halalLens || r.v !== 2 || !r.list || r.list.nodes.length === 0 || r.kind === 'demo' || isNonFood(r)) return null;
  const checks = await runChecks(r.list, signal);
  if (signal?.aborted) return null;
  const failed = checks.length > 0 && checks.every((c) => c.outcome === 'ERROR');
  return { checks: failed ? r.checks ?? [] : checks, lens: { at: Date.now(), state: failed ? 'failed' : 'done' } };
}

async function runChecks(list: IngredientList, signal?: AbortSignal): Promise<IngredientCheck[]> {
  if (!FLAGS.halalLens) return [];
  const items = leaves(list.nodes).map((n) => ({ id: n.id, name: n.text }));
  try {
    return await checkIngredients(items, { signal });
  } catch {
    // Cancelled or failed: every item stays unchecked rather than guessed.
    return items.map((i) => ({ ...i, outcome: 'ERROR' as const, explanation: null, matchedName: null, source: 'halallens' as const, checkedAt: Date.now() }));
  }
}

function community(barcode: string | null, name: string, brand: string | null) {
  return communityFor({ barcode, name, brand }).map((c) => ({ kinds: c.kinds, reason: c.reason }));
}

export async function scanBarcode(barcode: string, opts: { signal?: AbortSignal } = {}): Promise<ScanRecord> {
  return recordFromProduct(await lookupBarcode(barcode, opts));
}

/** A scan record for a product read from Open Food Facts (by barcode, or found by an alternatives search). */
export function recordFromProduct(p: Product): ScanRecord {
  // HalalLens is asked after the result is on screen (see halalLensFor), so the verdict is instant.
  const checks: IngredientCheck[] = [];
  const brand = p.brands[0] ?? null;
  const boycottMatch = matchBoycott({ brands: p.brands, owner: p.owner });
  return {
    id: newId(),
    at: Date.now(),
    v: 2,
    kind: 'barcode',
    barcode: p.barcode,
    name: p.name,
    brand,
    brands: p.brands,
    owner: p.owner,
    quantity: p.quantity,
    productType: p.productType,
    imageUrl: p.imageUrl,
    category: p.category,
    categoryTags: p.categoryTags,
    list: p.ingredients,
    checks,
    labels: p.labels,
    countries: p.countries,
    health: p.health,
    source: p.source,
    boycottMatch,
    boycott: boycottMatch.state === 'listed' ? boycottMatch.entry! : null,
    community: community(p.barcode, p.name, brand),
  };
}

/** A brand the person typed or picked from suggestions. Checks the boycott lists only. */
export function scanBrand(name: string): ScanRecord {
  const q = name.trim();
  const boycottMatch = matchName(q);
  return {
    id: newId(),
    at: Date.now(),
    v: 2,
    kind: 'brand',
    barcode: null,
    name: q,
    brand: q,
    brands: [q],
    imageUrl: null,
    category: 'other',
    source: null,
    boycottMatch,
    boycott: boycottMatch.state === 'listed' ? boycottMatch.entry! : null,
    community: [],
  };
}

/** One or more ingredients the person typed, e.g. "gelatin" or "E471, E120". */
export async function scanIngredients(text: string, opts: { signal?: AbortSignal } = {}): Promise<ScanRecord> {
  const list = parseIngredientText(text, { source: 'manual' });
  const checks: IngredientCheck[] = [];
  return {
    id: newId(),
    at: Date.now(),
    v: 2,
    kind: 'ingredient',
    barcode: null,
    name: text.trim(),
    brand: null,
    imageUrl: null,
    category: 'other',
    list,
    checks,
    source: null,
    community: [],
    boycott: null,
  };
}

/** A product typed or pasted by hand, e.g. when the barcode isn't in Open Food Facts yet. */
export async function manualProduct(m: { name: string; brand?: string; barcode?: string; ingredientsText: string; quantity?: string }, opts: { signal?: AbortSignal } = {}): Promise<ScanRecord> {
  const list = parseIngredientText(m.ingredientsText, { source: 'manual' });
  const checks: IngredientCheck[] = [];
  const brand = m.brand?.trim() || null;
  const boycottMatch = brand ? matchBoycott({ brands: [brand] }) : undefined;
  return {
    id: newId(),
    at: Date.now(),
    v: 2,
    kind: 'manual',
    barcode: m.barcode?.replace(/\D/g, '') || null,
    name: m.name.trim(),
    brand,
    brands: brand ? [brand] : [],
    quantity: m.quantity?.trim() || null,
    imageUrl: null,
    category: 'other',
    list,
    checks,
    source: { name: 'Entered by you', url: '', retrievedAt: Date.now(), stale: false },
    boycottMatch,
    boycott: boycottMatch?.state === 'listed' ? boycottMatch.entry! : null,
    community: [],
  };
}

/** Demo mode only: a clearly-labelled sample product. */
export function scanSample(p: SampleProduct): ScanRecord {
  const list = parseIngredientText(p.ings.join(', '), { source: 'demo' });
  const boycottMatch = matchBoycott({ brands: [p.brand] });
  return {
    id: newId(),
    at: Date.now(),
    v: 2,
    kind: 'demo',
    barcode: 'demo-' + p.id,
    name: p.name,
    brand: p.brand,
    brands: [p.brand],
    imageUrl: null,
    category: 'other',
    categoryTags: SAMPLE_META[p.id]?.tags ?? [],
    quantity: SAMPLE_META[p.id]?.qty ?? null,
    health: SAMPLE_META[p.id]?.health ?? null,
    list,
    checks: [],
    labels: p.cert ? ['en:halal'] : [],
    source: { name: 'Demo sample (not a real product record)', url: '', retrievedAt: Date.now(), stale: false },
    boycottMatch,
    boycott: boycottMatch.state === 'listed' ? boycottMatch.entry! : null,
    community: [],
  };
}

// ---------- reading a record ----------

/** Older (v1) scans stored only per-ingredient statuses from HalalLens, possibly cut at 30 items.
 *  They are re-read as an incomplete check: concerns stay visible, nothing is upgraded to "no flags". */
export function legacyListAndChecks(r: ScanRecord): { list: IngredientList; checks: IngredientCheck[] } {
  const items = r.ingredients ?? [];
  const nodes: IngredientNode[] = items.map((x, i) => ({ id: String(i + 1), text: x.name, raw: x.name, percent: null, eNumber: null, children: [] }));
  const list: IngredientList = { nodes, originalText: items.map((i) => i.name).join(', '), language: null, source: 'off-structured', retrievedAt: r.at, market: null, complete: false, issues: ['truncated'] };
  const checks: IngredientCheck[] = items.map((x, i) => ({ id: String(i + 1), name: x.name, outcome: x.status, explanation: x.explanation, matchedName: x.name, source: 'halallens', checkedAt: r.at }));
  return { list, checks };
}

export function assessmentOf(r: ScanRecord, avoid: string[] = []): IngredientAssessment | null {
  if (r.kind === 'brand') return null; // brand lookups don't have ingredients
  if (isNonFood(r)) return null; // skincare, cleaning products etc.: no food assessment
  if (r.v === 2) return assessIngredients(r.list, r.checks ?? [], avoid);
  const { list, checks } = legacyListAndChecks(r);
  const a = assessIngredients(list, checks, avoid);
  if (!a.reasons.includes('legacy-record')) a.reasons.push('legacy-record');
  return a;
}

/** Beauty, household and pet products get a product review, never a food check. */
export function isNonFood(r: ScanRecord): boolean {
  return !!r.productType && r.productType !== 'food';
}

export function certificationOf(r: ScanRecord): CertificationInfo {
  return certificationFrom(r.labels, r.kind === 'demo' ? 'Demo sample' : 'Open Food Facts');
}

/** The boycott answer. Older scans are matched again against the lists loaded now. */
/** Saved scans are matched again against the lists on the phone now, so an imported list or a
 * brand added to the avoid list applies to earlier scans too. */
export function boycottMatchOf(r: ScanRecord): BoycottMatch {
  const now = matchBoycott({ brands: r.brands?.length ? r.brands : [r.brand], owner: r.owner ?? null });
  // Keep the saved answer if lists are missing now, or if the person already resolved an ambiguous name.
  if (r.boycottMatch && (now.state === 'unavailable' || (now.state === 'ambiguous' && r.boycottMatch.state === 'listed'))) return r.boycottMatch;
  return now;
}

/** Listed brand, if any (used by put-back, alternatives and share text). */
export function boycottOf(r: ScanRecord): { name: string; entry: BoycottEntry | null } | null {
  const m = boycottMatchOf(r);
  if (m.state === 'listed' && m.entry) return { name: m.entry.n, entry: m.entry };
  return null;
}
