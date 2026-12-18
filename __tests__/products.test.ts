import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanBarcode, lookupBarcode, ProductNotFound, productFromOff } from '../src/api/products';
import { leaves } from '../src/ingredients/parse';
import { __resetNet, setNetworkAllowed } from '../src/net';

function mockFetch(status: number, body: any) {
  (global.fetch as jest.Mock) = jest.fn(async () => ({ ok: status < 400, status, headers: { get: () => null }, json: async () => body }) as any);
}

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetNet();
  setNetworkAllowed(true);
});

test('leading zeros in barcodes are kept', () => {
  expect(cleanBarcode('0049000028911')).toBe('0049000028911');
  expect(cleanBarcode('abc')).toBeNull();
});

test('full printed text is parsed, nested items kept, metadata carried', () => {
  const p = productFromOff('123456789', { product_name: 'Test', lang: 'en', ingredients_text_en: 'Sugar, filling (gelatin, water), salt', countries_tags: ['en:bahrain'] }, 1000, false);
  expect(leaves(p.ingredients.nodes).map((n) => n.text)).toContain('gelatin');
  expect(p.ingredients.language).toBe('en');
  expect(p.ingredients.market).toBe('en:bahrain');
  expect(p.ingredients.retrievedAt).toBe(1000);
});

test('Open Food Facts "ingredients to be completed" marks the list incomplete', () => {
  const p = productFromOff('123456789', { ingredients_text: 'water, salt', states_tags: ['en:ingredients-to-be-completed'] }, 0, false);
  expect(p.ingredients.complete).toBe(false);
});

test('missing product vs service failure are different', async () => {
  mockFetch(200, { status: 0 });
  await expect(lookupBarcode('12345678')).rejects.toBeInstanceOf(ProductNotFound);
  mockFetch(503, {});
  await expect(lookupBarcode('12345679')).rejects.toMatchObject({ kind: 'service' });
});

test('a failed refresh falls back to the cached copy, marked stale', async () => {
  await AsyncStorage.setItem('bateekh:off:v1:12345678', JSON.stringify({ p: { product_name: 'Cached', ingredients_text: 'water' }, at: Date.now() - 3 * 864e5 }));
  mockFetch(503, {});
  const p = await lookupBarcode('12345678');
  expect(p.name).toBe('Cached');
  expect(p.source.stale).toBe(true);
});

test('network switch off: nothing is requested', async () => {
  setNetworkAllowed(false);
  mockFetch(200, {});
  await expect(lookupBarcode('12345678')).rejects.toMatchObject({ kind: 'disabled' });
  expect(global.fetch).not.toHaveBeenCalled();
});

test('a 429 backs off instead of retrying immediately', async () => {
  (global.fetch as jest.Mock) = jest.fn(async () => ({ ok: false, status: 429, headers: { get: () => '30' }, json: async () => ({}) }) as any);
  await expect(lookupBarcode('22345678')).rejects.toMatchObject({ kind: 'throttled' });
  await expect(lookupBarcode('22345679')).rejects.toMatchObject({ kind: 'throttled' });
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

describe('beauty and household products', () => {
  function route(map: Record<string, any>) {
    (global.fetch as jest.Mock) = jest.fn(async (url: string) => {
      const host = new URL(url).host;
      const body = map[host] ?? { status: 0 };
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => body } as any;
    });
  }
  test('not in Open Food Facts → found in Open Beauty Facts, typed as beauty', async () => {
    route({ 'world.openbeautyfacts.org': { status: 1, product: { product_name: 'Hand cream', ingredients_text: 'aqua, glycerin' } } });
    const p = await lookupBarcode('31234567');
    expect(p.productType).toBe('beauty');
    expect(p.source.name).toBe('Open Beauty Facts');
    expect(p.source.url).toBe('https://world.openbeautyfacts.org/product/31234567');
  });
  test('Open Products Facts is tried last', async () => {
    route({ 'world.openproductsfacts.org': { status: 1, product: { product_name: 'Dish soap' } } });
    expect((await lookupBarcode('41234567')).productType).toBe('product');
  });
  test('in none of them → not found (not a service error)', async () => {
    route({});
    await expect(lookupBarcode('51234567')).rejects.toBeInstanceOf(ProductNotFound);
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });
  test('a service error stops the search instead of hiding it', async () => {
    (global.fetch as jest.Mock) = jest.fn(async () => ({ ok: false, status: 503, headers: { get: () => null }, json: async () => ({}) }) as any);
    await expect(lookupBarcode('61234567')).rejects.toMatchObject({ kind: 'service' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});

test('uses an ingredient list in another language when the main ones are empty', () => {
  const p = productFromOff('3000000000001', { product_name: 'Gum', lang: 'en', ingredients_text: '', ingredients_text_fr: 'édulcorants (sorbitol, maltitol), gomme base, arômes' }, 0, false);
  expect(p.ingredients.nodes.length).toBeGreaterThan(0);
  expect(p.ingredients.language).toBe('fr');
});

test('still says there is no list when no language has one', () => {
  const p = productFromOff('3000000000002', { product_name: 'Granola', lang: 'ar' }, 0, false);
  expect(p.ingredients.nodes.length).toBe(0);
});
