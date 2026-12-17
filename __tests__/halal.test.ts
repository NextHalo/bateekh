jest.mock('../src/flags', () => ({ FLAGS: { legacyCloud: false, halalLens: true, devTools: false } }));
import { checkIngredients } from '../src/api/halal';

type Reply = { status: number; body: any };
function mockFetch(handler: (url: string, init: any) => Reply) {
  (global.fetch as jest.Mock) = jest.fn(async (url: string, init: any) => {
    const r = handler(url, init);
    return { ok: r.status < 400, status: r.status, headers: { get: () => null }, json: async () => r.body } as any;
  });
}
const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `item${i + 1}` }));

test('no 30-item truncation: 31 items in, 31 answers out, in order', async () => {
  mockFetch((url, init) => {
    if (init?.method === 'POST') {
      const asked = JSON.parse(init.body).ingredients.map((x: any) => x.name);
      return { status: 200, body: { status: 'completed', ingredients: asked.map((n: string) => ({ original_text: n, display_name: n, halal_status: n === 'item31' ? 'HARAM' : 'HALAL', explanation: null })) } };
    }
    return { status: 500, body: {} };
  });
  const out = await checkIngredients(items(31), { chunkSize: 25 });
  expect(out).toHaveLength(31);
  expect(out.map((o) => o.id)).toEqual(items(31).map((i) => i.id));
  expect(out[30].outcome).toBe('HARAM');
});

test('entries the batch skipped are looked up singly; unmatched stay UNRESOLVED (no first-result guess)', async () => {
  mockFetch((url, init) => {
    if (init?.method === 'POST') return { status: 200, body: { status: 'completed', ingredients: [{ original_text: 'item1', halal_status: 'HALAL', explanation: null }] } };
    const q = new URL(url).searchParams.get('search');
    if (q === 'item2') return { status: 200, body: { items: [{ name: 'item2', halal_status: 'MUSHBOOH' }] } };
    // item3: the search returns something, but not an exact match
    return { status: 200, body: { items: [{ name: 'item3 flavouring', halal_status: 'HALAL' }] } };
  });
  const out = await checkIngredients(items(3));
  expect(out.map((o) => o.outcome)).toEqual(['HALAL', 'MUSHBOOH', 'UNRESOLVED']);
});

test('a failing service gives ERROR, never a status', async () => {
  mockFetch(() => ({ status: 503, body: {} }));
  const out = await checkIngredients(items(2));
  expect(out.map((o) => o.outcome)).toEqual(['ERROR', 'ERROR']);
});

test('conflicting answers for the same text are not used', async () => {
  mockFetch((url, init) => {
    if (init?.method === 'POST') return { status: 200, body: { status: 'completed', ingredients: [
      { original_text: 'item1', halal_status: 'HALAL', explanation: null },
      { original_text: 'item1', halal_status: 'HARAM', explanation: null },
    ] } };
    return { status: 200, body: { items: [] } };
  });
  const out = await checkIngredients(items(1));
  expect(out[0].outcome).toBe('UNRESOLVED');
});

test('cancellation stops the work', async () => {
  mockFetch(() => ({ status: 200, body: { status: 'completed', ingredients: [] } }));
  const ctrl = new AbortController();
  ctrl.abort();
  await expect(checkIngredients(items(3), { signal: ctrl.signal })).rejects.toMatchObject({ kind: 'cancelled' });
});
