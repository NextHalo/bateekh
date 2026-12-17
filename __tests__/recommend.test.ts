import { useDictionary } from '../src/ingredients/dictionary';
import { parseIngredientText } from '../src/ingredients/parse';
import { recommend, savingFor, WEIGHTS } from '../src/recommend';
import type { ScanRecord } from '../src/scan';
import { equivalent, parseQuantity, unitPrice } from '../src/units';
import { testDictionary } from './fixtures/dictionary';
import { productKeyOf } from '../src/db/repo';

beforeEach(() => useDictionary(testDictionary, true));

let n = 0;
const rec = (name: string, text: string, extra: Partial<ScanRecord> = {}): ScanRecord =>
  ({ id: 'r' + ++n, at: 0, v: 2, kind: 'barcode', barcode: String(93000000 + n), name, brand: name.split(' ')[0], brands: [name.split(' ')[0]], imageUrl: null, category: 'sweets', categoryTags: ['en:snacks', 'en:biscuits', 'en:wafers'], community: [], boycott: null, list: parseIngredientText(text), checks: [], labels: [], countries: ['en:bahrain'], productType: 'food', quantity: '100 g', boycottMatch: { state: 'no-match', checked: [] }, ...extra }) as ScanRecord;

describe('units', () => {
  test('pack sizes', () => {
    expect(parseQuantity('400 g')).toEqual({ amount: 400, dim: 'mass' });
    expect(parseQuantity('1,5 L')).toEqual({ amount: 1500, dim: 'volume' });
    expect(parseQuantity('6 x 330 ml')).toEqual({ amount: 1980, dim: 'volume' });
    expect(parseQuantity('12 pcs')).toEqual({ amount: 12, dim: 'count' });
    expect(parseQuantity('family size')).toBeNull();
    expect(unitPrice(250, { amount: 500, dim: 'mass' })).toEqual({ per: 50, label: '100 g', dim: 'mass' });
  });
  test('savings only for the same amount of the same thing (regression 5)', () => {
    const p = (minor: number) => ({ minor, currency: 'BHD' });
    expect(savingFor({ price: p(900), qty: parseQuantity('400 g') }, { price: p(700), qty: parseQuantity('400g') })).toBe(200);
    expect(savingFor({ price: p(900), qty: parseQuantity('400 g') }, { price: p(700), qty: parseQuantity('300 g') })).toBeNull();
    expect(savingFor({ price: p(900), qty: parseQuantity('1 L') }, { price: p(700), qty: parseQuantity('1 kg') })).toBeNull();
    expect(savingFor({ price: p(900), qty: parseQuantity('1 L') }, { price: { minor: 700, currency: 'AUD' }, qty: parseQuantity('1 L') })).toBeNull();
    expect(equivalent(parseQuantity('400 g'), parseQuantity('0.4 kg'))).toBe(true);
  });
});

describe('recommend', () => {
  const orig = rec('Acme Wafer', 'sugar, flour, gelatin');
  test('hard conflicts are excluded; unresolved ones need verification; never the original or duplicates', () => {
    const good = rec('Good Wafer', 'sugar, flour, palm oil');
    const pork = rec('Bad Wafer', 'sugar, lard');
    const listed = rec('Listed Wafer', 'sugar', { boycottMatch: { state: 'listed', checked: [] } as any });
    const doubt = rec('Maybe Wafer', 'sugar, E471');
    const dup = { ...good, id: 'dup', countries: ['en:australia'] };
    const crisps = rec('Crisps', 'potato, oil', { categoryTags: ['en:snacks', 'en:crisps'] });
    const r = recommend(orig, [orig, good, pork, listed, doubt, dup, crisps]);
    expect(r.suggestions.map((s) => s.r.name)).toEqual(['Good Wafer']);
    expect(r.needsVerification.map((s) => s.r.name)).toEqual(['Maybe Wafer']);
    expect(r.excluded.map((e) => [e.r.name, e.why])).toEqual([['Bad Wafer', 'not-halal'], ['Listed Wafer', 'boycott']]);
    expect(r.considered).toBe(4); // crisps aren't the same kind; the duplicate is counted once
  });
  test('avoid list is a hard conflict', () => {
    const r = recommend(orig, [rec('Red Wafer', 'sugar, carmine colour, flour', {}), rec('Plain Wafer', 'sugar, flour')], { avoid: ['flour'] });
    expect(r.suggestions).toHaveLength(0);
    expect(r.excluded.every((e) => e.why === 'avoid' || e.why === 'not-halal')).toBe(true);
  });
  test('missing factors are left out and the score is rescaled; gaps are listed', () => {
    const a = rec('Alpha Wafer', 'sugar, flour, palm oil');
    const r = recommend(orig, [a]);
    expect(r.suggestions[0].gaps).toEqual(['availability', 'price']);
    expect(r.suggestions[0].factors.map((f) => f.id)).toEqual(['similarity', 'ingredients']);
    expect(r.suggestions[0].score).toBeGreaterThan(0);
    expect(Object.values(WEIGHTS).reduce((x, y) => x + y)).toBe(100);
  });
  test('seen in your shops and cheaper per unit rank higher; different units are never compared', () => {
    const cheap = rec('Cheap Wafer', 'sugar, flour', { quantity: '200 g' });
    const dear = rec('Dear Wafer', 'sugar, flour', { quantity: '100 g' });
    const litre = rec('Odd Wafer', 'sugar, flour', { quantity: '1 L' });
    const prices = new Map([[productKeyOf(orig), { minor: 500, currency: 'BHD' }], [productKeyOf(cheap), { minor: 600, currency: 'BHD' }], [productKeyOf(dear), { minor: 700, currency: 'BHD' }], [productKeyOf(litre), { minor: 100, currency: 'BHD' }]]);
    const r = recommend(orig, [dear, litre, cheap], { prices, seen: new Set([productKeyOf(cheap)]) });
    expect(r.suggestions[0].r.name).toBe('Cheap Wafer');
    expect(r.suggestions[0].unit).toEqual({ mine: 500, theirs: 300, label: '100 g', currency: 'BHD' });
    expect(r.suggestions.find((s) => s.r.name === 'Odd Wafer')!.unit).toBeNull();
  });
  test('a halal label is preferred when the person asks for it', () => {
    const plain = rec('Plain Wafer', 'sugar, flour');
    const cert = rec('Cert Wafer', 'sugar, flour', { labels: ['en:halal'] });
    expect(recommend(orig, [plain, cert], { preferCertified: true }).suggestions[0].r.name).toBe('Cert Wafer');
  });
});
