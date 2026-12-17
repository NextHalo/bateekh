// Swaps: a transparent, on-phone ranking of alternatives to one product.
// 1. Candidates: products of the same kind that bateekh has a real record for (your scans, and
//    Open Food Facts results you asked for). Never a bare brand name standing in for a product.
// 2. Exclude the original and duplicates, then anything with a confirmed hard conflict:
//    Not halal, on a boycott list you use, an ingredient on your avoid list, not a food.
// 3. Products whose halal check can't finish (Doubtful / Not sure) go to "Needs verification".
// 4. The rest are ranked: similarity 25, availability you've seen 25, unit price 20,
//    ingredient similarity 15, your preferences 10, community 5. Missing factors are left out
//    and the score is rescaled over the factors that exist; the gaps are shown.
import { boycottMatchOf, assessmentOf, isNonFood, type ScanRecord } from './scan';
import { halalOf, type HalalVerdict } from './halal/verdict';
import { productKeyOf } from './db/repo';
import { leaves } from './ingredients/parse';
import { normKey, normWords } from './text/normalize';
import { parseQuantity, sameDimension, unitPrice, type Qty } from './units';

export type FactorId = 'similarity' | 'availability' | 'price' | 'ingredients' | 'preferences' | 'community';
export const WEIGHTS: Record<FactorId, number> = { similarity: 25, availability: 25, price: 20, ingredients: 15, preferences: 10, community: 5 };

export interface Factor {
  id: FactorId;
  /** 0 to 1. */
  value: number;
}
export interface PriceInfo {
  minor: number;
  currency: string;
}
export interface Suggestion {
  r: ScanRecord;
  key: string;
  verdict: HalalVerdict;
  /** 0 to 100, over the factors that exist. */
  score: number;
  factors: Factor[];
  /** Factors that couldn't be judged. */
  gaps: FactorId[];
  /** Unit price comparison, only when measured the same way and priced in the same currency. */
  unit: { mine: number; theirs: number; label: string; currency: string } | null;
  /** The most specific category the two share. */
  sharedCategory: string | null;
}
export interface Excluded {
  r: ScanRecord;
  why: 'not-halal' | 'boycott' | 'avoid' | 'not-food';
}
export interface Recommendations {
  suggestions: Suggestion[];
  needsVerification: Suggestion[];
  excluded: Excluded[];
  /** How many products of the same kind bateekh had records for. */
  considered: number;
}

export interface Context {
  avoid?: string[];
  preferCertified?: boolean;
  dietary?: string[];
  /** Latest real price per product key. */
  prices?: Map<string, PriceInfo>;
  /** Product keys the person has seen in a shop: scanned, saved or priced. */
  seen?: Set<string>;
}

/** Category tags that say little about what a product is. */
const BROAD = new Set(['en:plant-based-foods-and-beverages', 'en:plant-based-foods', 'en:beverages', 'en:snacks', 'en:foods', 'en:groceries', 'en:dairies', 'en:sweet-snacks', 'en:salty-snacks', 'en:meals', 'en:frozen-foods', 'en:breakfasts', 'en:fermented-foods', 'en:fermented-milk-products', 'en:non-alcoholic-beverages', 'en:cereals-and-potatoes', 'en:cereals-and-their-products']);
const specific = (tags: string[] | undefined) => (tags ?? []).filter((t) => !BROAD.has(t));
const jaccard = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return null;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / (a.size + b.size - n);
};
const words = (s: string | null | undefined) => new Set(normWords(s).split(' ').filter((w) => w.length > 2));
const ingredientSet = (r: ScanRecord) => new Set((r.list ? leaves(r.list.nodes).map((n) => normWords(n.text)) : (r.ingredients ?? []).map((i) => normWords(i.name))).filter(Boolean));

/** Same kind of product: shares a specific category tag, or the same named category. */
export function sameKind(a: ScanRecord, b: ScanRecord): { ok: boolean; shared: string | null; sim: number | null } {
  const ta = specific(a.categoryTags);
  const tb = specific(b.categoryTags);
  const shared = [...ta].reverse().find((t) => tb.includes(t)) ?? null;
  if (ta.length && tb.length) return { ok: !!shared, shared, sim: jaccard(new Set(ta), new Set(tb)) };
  // Without tags (typed or older records), only a matching named category counts, never "other".
  const ok = !!a.category && a.category !== 'other' && a.category === b.category;
  return { ok, shared: ok ? a.category : null, sim: ok ? 0.5 : null };
}

const dupKey = (r: ScanRecord) => (r.barcode ? 'b:' + r.barcode.replace(/^0+/, '') : 'n:' + normKey((r.brand ?? '') + (r.name ?? '')));

export function recommend(original: ScanRecord, pool: ScanRecord[], ctx: Context = {}): Recommendations {
  const origKey = dupKey(original);
  const seen = new Set<string>([origKey]);
  const out: Recommendations = { suggestions: [], needsVerification: [], excluded: [], considered: 0 };
  const myQty = parseQuantity(original.quantity);
  const myPrice = ctx.prices?.get(productKeyOf(original)) ?? null;
  const myIngs = ingredientSet(original);
  const myWords = words(original.name);

  for (const r of pool) {
    if (r.kind === 'brand' || r.kind === 'demo' && original.kind !== 'demo') continue;
    const dk = dupKey(r);
    if (seen.has(dk)) continue;
    const kind = sameKind(original, r);
    if (!kind.ok) continue;
    seen.add(dk);
    out.considered++;

    // Hard conflicts first: these are never suggested.
    if (isNonFood(r)) { out.excluded.push({ r, why: 'not-food' }); continue; }
    const h = halalOf(r);
    if (h.verdict === 'not-halal') { out.excluded.push({ r, why: 'not-halal' }); continue; }
    if (boycottMatchOf(r).state === 'listed') { out.excluded.push({ r, why: 'boycott' }); continue; }
    if (assessmentOf(r, ctx.avoid ?? [])?.findings.some((f) => f.source === 'avoid-list')) { out.excluded.push({ r, why: 'avoid' }); continue; }

    const key = productKeyOf(r);
    const factors: Factor[] = [];
    const gaps: FactorId[] = [];
    const nameSim = jaccard(myWords, words(r.name)) ?? 0;
    factors.push({ id: 'similarity', value: Math.min(1, (kind.sim ?? 0.5) * 0.8 + nameSim * 0.2) });

    if (ctx.seen?.has(key)) factors.push({ id: 'availability', value: 1 });
    else gaps.push('availability');

    const theirPrice = ctx.prices?.get(key) ?? null;
    const theirQty = parseQuantity(r.quantity);
    let unit: Suggestion['unit'] = null;
    if (myPrice && theirPrice && myPrice.currency === theirPrice.currency && sameDimension(myQty, theirQty)) {
      const a = unitPrice(myPrice.minor, myQty)!;
      const b = unitPrice(theirPrice.minor, theirQty)!;
      unit = { mine: a.per, theirs: b.per, label: a.label, currency: myPrice.currency };
      factors.push({ id: 'price', value: Math.max(0, Math.min(1, 0.5 + (a.per - b.per) / a.per)) });
    } else gaps.push('price');

    const ing = jaccard(myIngs, ingredientSet(r));
    if (ing != null) factors.push({ id: 'ingredients', value: ing });
    else gaps.push('ingredients');

    const prefs: number[] = [];
    if (ctx.preferCertified) prefs.push(h.verdict === 'certified' ? 1 : 0);
    for (const d of ctx.dietary ?? []) {
      const tag = d === 'Vegetarian' ? 'en:vegetarian' : d === 'Vegan' ? 'en:vegan' : null;
      if (tag) prefs.push((r.labels ?? []).includes(tag) ? 1 : 0);
    }
    if (prefs.length) factors.push({ id: 'preferences', value: prefs.reduce((x, y) => x + y, 0) / prefs.length });

    // Community feedback: only real notes count. None exist in the local build, so it's left out.
    const total = factors.reduce((x, f) => x + WEIGHTS[f.id], 0);
    const score = Math.round((factors.reduce((x, f) => x + f.value * WEIGHTS[f.id], 0) / total) * 100);
    const s: Suggestion = { r, key, verdict: h.verdict, score, factors, gaps, unit, sharedCategory: kind.shared };
    if (h.verdict === 'halal' || h.verdict === 'certified') out.suggestions.push(s);
    else out.needsVerification.push(s);
  }
  // Well-supported matches first: score, then fewer gaps.
  const order = (a: Suggestion, b: Suggestion) => b.score - a.score || a.gaps.length - b.gaps.length;
  out.suggestions.sort(order);
  out.needsVerification.sort(order);
  return out;
}

/** Readable category name from a tag: "en:chocolate-wafers" → "chocolate wafers". */
export const categoryName = (tag: string | null) => (tag ? tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ') : null);

/** A saving can only be claimed for the same amount of the same kind of thing. */
export function savingFor(mine: { price: PriceInfo | null; qty: Qty | null }, theirs: { price: PriceInfo | null; qty: Qty | null }): number | null {
  if (!mine.price || !theirs.price || mine.price.currency !== theirs.price.currency) return null;
  if (!mine.qty || !theirs.qty || mine.qty.dim !== theirs.qty.dim || Math.abs(mine.qty.amount - theirs.qty.amount) / Math.max(mine.qty.amount, theirs.qty.amount) > 0.02) return null;
  return mine.price.minor - theirs.price.minor;
}
