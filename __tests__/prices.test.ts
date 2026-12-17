import { parseOpenPricesItem } from '../src/api/prices';
import { fromMinor, minorDigits, toMinor } from '../src/money';

test('minor units follow each currency', () => {
  expect(minorDigits('BHD')).toBe(3);
  expect(minorDigits('JPY')).toBe(0);
  expect(minorDigits('AUD')).toBe(2);
  expect(toMinor(4.25, 'BHD')).toBe(4250);
  expect(toMinor(0.1 + 0.2, 'AUD')).toBe(30);
  expect(fromMinor(4250, 'BHD')).toBe(4.25);
});

test('Open Prices item becomes an exact observation with date, place and pack size', () => {
  const o = parseOpenPricesItem({ price: 1.25, currency: 'BHD', date: '2026-12-03', location: { osm_name: 'Test Market' }, product: { product_quantity: 250, product_quantity_unit: 'g' } });
  expect(o).toMatchObject({ amountMinor: 1250, currency: 'BHD', date: '2026-12-03', place: 'Test Market', packQuantity: 250, packUnit: 'g', source: 'open-prices' });
  expect(o!.label).toBe('Open Prices · 2026-12-03 · Test Market');
});

test('incomplete items are ignored, never guessed', () => {
  expect(parseOpenPricesItem({ price: 0, currency: 'AUD' })).toBeNull();
  expect(parseOpenPricesItem({ price: 2, currency: 'dollars' })).toBeNull();
  expect(parseOpenPricesItem({})).toBeNull();
});
