import { eventOf } from '../src/api/insights';
import { emailOk, nameOk } from '../src/api/updates';

const base = { id: 'x', at: Date.UTC(2026, 11, 18), barcode: '3017620422003', name: 'Nutella', brand: 'Ferrero', imageUrl: null, category: '', community: [], boycott: null } as any;

test('a scan becomes an anonymous event: product and results, no personal fields', () => {
  const e = eventOf({ ...base, kind: 'barcode', brands: ['Ferrero'] }, { market: 'en:bahrain', lang: 'ar' })!;
  expect(e).toMatchObject({ barcode: '3017620422003', product: 'Nutella', brand: 'Ferrero', kind: 'barcode', market: 'bahrain', lang: 'ar', has_ingredients: false });
  expect(Object.keys(e).sort()).toEqual(['app_version', 'at', 'barcode', 'boycott', 'brand', 'halal', 'has_ingredients', 'kind', 'lang', 'market', 'product']);
});

test('the made-up example product is never sent; odd barcodes are dropped', () => {
  expect(eventOf({ ...base, kind: 'demo' }, { market: null, lang: null })).toBeNull();
  expect(eventOf({ ...base, kind: 'manual', barcode: 'abc' }, { market: null, lang: null })!.barcode).toBeNull();
  expect(eventOf({ ...base, kind: 'ingredient' }, { market: null, lang: null })!.kind).toBe('label');
});

test('email and name checks match the server', () => {
  expect(emailOk('ali@example.com')).toBe(true);
  expect(emailOk('ali@example')).toBe(false);
  expect(emailOk('a b@example.com')).toBe(false);
  expect(nameOk('Ali')).toBe(true);
  expect(nameOk('  ')).toBe(false);
  expect(nameOk('<script>')).toBe(false);
});
