// Health facts from Open Food Facts (ODbL): Nutri-Score, processing level (NOVA), allergens,
// additives, palm oil and where it was made. Read from the same lookup as the product, so no
// extra request. Values from outside are checked and capped; anything odd is dropped.
export interface Health {
  /** Nutri-Score grade a–e. */
  nutri: 'a' | 'b' | 'c' | 'd' | 'e' | null;
  /** NOVA processing group 1–4. */
  nova: 1 | 2 | 3 | 4 | null;
  /** Allergens declared on the label, as Open Food Facts tags (e.g. "en:milk"). */
  allergens: string[];
  /** "May contain" traces. */
  traces: string[];
  /** Additive E-numbers, e.g. "E471". */
  additives: string[];
  palmOil: 'yes' | 'no' | 'maybe' | null;
  /** Where it was made, as written on the record. */
  madeIn: string | null;
}

/** The EU's 14 allergen groups, as Open Food Facts tags them. */
export const ALLERGEN_NAME: Record<string, string> = {
  'en:gluten': 'Gluten',
  'en:crustaceans': 'Crustaceans',
  'en:eggs': 'Eggs',
  'en:fish': 'Fish',
  'en:peanuts': 'Peanuts',
  'en:soybeans': 'Soy',
  'en:milk': 'Milk',
  'en:nuts': 'Tree nuts',
  'en:celery': 'Celery',
  'en:mustard': 'Mustard',
  'en:sesame-seeds': 'Sesame',
  'en:sulphur-dioxide-and-sulphites': 'Sulphites',
  'en:lupin': 'Lupin',
  'en:molluscs': 'Molluscs',
};

export const NOVA_TEXT: Record<1 | 2 | 3 | 4, string> = {
  1: 'Unprocessed or minimally processed',
  2: 'Processed cooking ingredient',
  3: 'Processed food',
  4: 'Ultra-processed food',
};

const tags = (v: unknown, re: RegExp, max: number) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && re.test(x)))].slice(0, max) : [];

export function healthFromOff(p: Record<string, any>): Health | null {
  const g = typeof p.nutriscore_grade === 'string' ? p.nutriscore_grade.toLowerCase() : '';
  const nutri = /^[a-e]$/.test(g) ? (g as Health['nutri']) : null;
  const n = Number(p.nova_group);
  const nova = n === 1 || n === 2 || n === 3 || n === 4 ? n : null;
  const allergens = tags(p.allergens_tags, /^en:[a-z-]{2,40}$/, 14);
  const traces = tags(p.traces_tags, /^en:[a-z-]{2,40}$/, 14);
  const additives = tags(p.additives_tags, /^en:e\d{3,4}[a-z]?$/i, 40).map((x) => 'E' + x.slice(4).toLowerCase());
  const analysis: string[] = Array.isArray(p.ingredients_analysis_tags) ? p.ingredients_analysis_tags : [];
  const palmOil = analysis.includes('en:palm-oil') ? 'yes' : analysis.includes('en:palm-oil-free') ? 'no' : analysis.includes('en:may-contain-palm-oil') ? 'maybe' : null;
  const place = [p.manufacturing_places, p.origins].find((x) => typeof x === 'string' && x.trim());
  const madeIn = place ? String(place).replace(/\s+/g, ' ').trim().slice(0, 80) : null;
  const h: Health = { nutri, nova, allergens, traces, additives, palmOil, madeIn };
  return nutri || nova || allergens.length || traces.length || additives.length || palmOil || madeIn ? h : null;
}
