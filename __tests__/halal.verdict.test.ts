import type { IngredientCheck } from '../src/api/halal';
import { useDictionary } from '../src/ingredients/dictionary';
import { leaves, parseIngredientText } from '../src/ingredients/parse';
import { ruleFor } from '../src/halal/rules';
import { halalOf } from '../src/halal/verdict';
import type { ScanRecord } from '../src/scan';
import { testDictionary } from './fixtures/dictionary';

beforeEach(() => useDictionary(testDictionary, true));

const rec = (text: string, extra: Partial<ScanRecord> = {}): ScanRecord =>
  ({ id: 'x', at: 0, v: 2, kind: 'barcode', barcode: '1', name: 'P', brand: null, imageUrl: null, category: 'other', community: [], boycott: null, list: text ? parseIngredientText(text) : null, checks: [], labels: [], productType: 'food', ...extra }) as ScanRecord;
const v = (text: string, extra: Partial<ScanRecord> = {}) => halalOf(rec(text, extra)).verdict;
const rule = (text: string, ctx = '') => ruleFor({ text, eNumber: null }, ctx)?.status ?? 'none';

describe('bateekh halal rules', () => {
  test('clearly not halal', () => {
    for (const x of ['pork', 'Pork gelatine', 'lard', 'bacon bits', 'ethanol', 'red wine', 'rum flavouring with rum', 'Schweinefleisch', 'lemak babi', 'لحم خنزير', 'كحول', 'domuz yağı', 'blood plasma']) expect([x, rule(x)]).toEqual([x, 'HARAM']);
  });
  test('doubtful: source not stated', () => {
    for (const x of ['gelatin', 'E471', 'e 471', 'mono- and diglycerides of fatty acids', 'glycerol', 'emulsifier', 'beef', 'chicken stock', 'carmine', 'E120', 'rennet', 'natural flavouring', 'whey powder', 'جيلاتين', 'beef gelatin']) expect([x, rule(x)]).toEqual([x, 'MUSHBOOH']);
  });
  test('source stated or not a concern → no rule', () => {
    for (const x of ['sugar', 'milk', 'eggs', 'honey', 'water', 'wine vinegar', 'apple cider vinegar', 'sugar alcohols', 'fish gelatin', 'halal gelatin', 'emulsifier (soy lecithin)', 'vegetable glycerol', 'flavour enhancer (E621)', 'ginger', 'hamburger buns', 'cocoa butter', 'lemon rind', 'salmon']) expect([x, rule(x)]).toEqual([x, 'none']);
    expect(rule('E471', 'emulsifier (vegetable)')).toBe('none');
  });
});

describe('verdict', () => {
  test('halal only with a complete list and nothing flagged', () => {
    expect(v('sugar, wheat flour, palm oil, salt')).toBe('halal');
    expect(v('')).toBe('unknown');
    expect(halalOf(rec('')).unsure).toBe('no-ingredients');
  });
  test('worst wins; nested ingredients count', () => {
    expect(v('sugar, filling (gelatin, water)')).toBe('doubtful');
    expect(v('sugar, filling (gelatin, water), rum')).toBe('not-halal');
    expect(halalOf(rec('sugar, filling (gelatin, water), rum')).reasons.map((r) => [r.name, r.status, r.inside])).toEqual([['rum', 'HARAM', null], ['gelatin', 'MUSHBOOH', 'filling']]);
  });
  test('a halal label wins over doubtful, never over not halal', () => {
    expect(v('sugar, gelatin', { labels: ['en:halal'] })).toBe('certified');
    expect(v('', { labels: ['en:halal'] })).toBe('certified');
    expect(v('sugar, pork', { labels: ['en:halal'] })).toBe('not-halal');
  });
  test('HalalLens adds its view, worst wins, both sources shown', () => {
    const list = parseIngredientText('sugar, mystery extract');
    const id = leaves(list.nodes)[1].id;
    const checks: IngredientCheck[] = [{ id, name: 'mystery extract', outcome: 'HARAM', explanation: 'From pork.', matchedName: 'mystery extract', source: 'halallens', checkedAt: 0 }];
    const h = halalOf(rec('', { list, checks }));
    expect(h.verdict).toBe('not-halal');
    expect(h.reasons[0]).toMatchObject({ sources: ['HalalLens'], explanation: 'From pork.' });
    expect(halalOf(rec('', { list: parseIngredientText('gelatin'), checks: [{ ...checks[0], id: '1', outcome: 'MUSHBOOH' }] })).reasons[0].sources).toEqual(['bateekh', 'HalalLens']);
  });
  test('a cut-off list is never "halal"', () => {
    const list = { ...parseIngredientText('sugar, salt'), complete: false, issues: ['truncated'] as any };
    expect(v('', { list })).toBe('unknown');
  });
  test('non-food and 1.x records', () => {
    expect(v('aqua, glycerin', { productType: 'beauty' })).toBe('not-food');
    const old = { id: 'o', at: 0, barcode: '1', name: 'Old', halal: 'HALAL', ingredients: [{ name: 'sugar', status: 'HALAL', explanation: null }] } as any;
    expect(halalOf(old).verdict).toBe('halal');
    expect(halalOf({ ...old, ingredients: [{ name: 'E120', status: 'MUSHBOOH', explanation: 'Insects' }] }).verdict).toBe('doubtful');
  });
});
