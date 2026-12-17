import { productFromOff, SOURCES } from '../src/api/products';
import { assessmentOf, type ScanRecord } from '../src/scan';
import { headline } from '../src/verdict';

test('a beauty product gets no food assessment', () => {
  const p = productFromOff('31234567', { product_name: 'Hand cream', ingredients_text: 'aqua, glycerin, gelatin' }, 0, false, SOURCES[1]);
  const r: ScanRecord = { id: 'x', at: 0, v: 2, kind: 'barcode', barcode: p.barcode, name: p.name, brand: null, imageUrl: null, category: 'other', community: [], boycott: null, list: p.ingredients, checks: [], productType: p.productType, source: p.source };
  expect(assessmentOf(r)).toBeNull();
  expect(headline(r).head).toBe('Not a food product');
});
