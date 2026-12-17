import { useDictionary } from '../src/ingredients/dictionary';
import { parseIngredientText } from '../src/ingredients/parse';
import type { ScanRecord } from '../src/scan';
import { NetError } from '../src/net';
import { diffSnapshots, inbox, markReviewed, refreshWatched, snapshotOf, unreadCount, watch, WATCH_INTERVAL_MS } from '../src/watch';
import { testDictionary } from './fixtures/dictionary';
import { memoryDb } from './helpers/db';

beforeEach(() => useDictionary(testDictionary, true));

function rec(over: Partial<ScanRecord> & { text?: string } = {}): ScanRecord {
  const { text = 'sugar, water', ...rest } = over;
  return {
    id: 'r' + Math.random(), at: 1000, v: 2, kind: 'barcode', barcode: '93000001', name: 'Wafer', brand: 'Acme',
    brands: ['Acme'], owner: 'Acme Foods', imageUrl: null, category: 'other', community: [], boycott: null,
    list: parseIngredientText(text), checks: [], labels: [], countries: ['en:australia'], productType: 'food',
    boycottMatch: { state: 'no-match', checked: [] } as any,
    ...rest,
  } as ScanRecord;
}

const DAY = 24 * 3600 * 1000;

test('a recipe change is one inbox item, however many times it is seen (regression 4)', async () => {
  const db = await memoryDb();
  await watch(db, rec());
  const changed = rec({ text: 'sugar, water, gelatin' });
  const lookup = jest.fn(async () => changed);
  const r1 = await refreshWatched(db, { now: DAY, lookup });
  const r2 = await refreshWatched(db, { now: 2 * DAY, lookup });
  const r3 = await refreshWatched(db, { now: 3 * DAY, lookup, force: true });
  expect([r1.newEvents, r2.newEvents, r3.newEvents]).toEqual([2, 0, 0]); // ingredients + result state
  const items = await inbox(db);
  expect(items.map((i) => i.field).sort()).toEqual(['ingredients', 'state']);
  expect(items.find((i) => i.field === 'state')).toMatchObject({ old: 'incomplete', new: 'needs-check', name: 'Wafer' });
  expect(await unreadCount(db)).toBe(2);
  await markReviewed(db);
  expect(await unreadCount(db)).toBe(0);
});

test('a failed lookup is never a change, and is retried', async () => {
  const db = await memoryDb();
  await watch(db, rec());
  const r = await refreshWatched(db, { now: DAY, lookup: async () => { throw new NetError('offline'); } });
  expect(r).toEqual({ checked: 0, failed: 1, newEvents: 0 });
  expect(await inbox(db)).toHaveLength(0);
  // still due next time, because last_checked didn't move
  const r2 = await refreshWatched(db, { now: DAY + 1, lookup: async () => rec() });
  expect(r2.checked).toBe(1);
});

test('network switched off stops the whole refresh at once', async () => {
  const db = await memoryDb();
  await watch(db, rec());
  await watch(db, rec({ barcode: '93000002' }));
  const lookup = jest.fn(async () => { throw new NetError('disabled'); });
  await refreshWatched(db, { now: DAY, lookup });
  expect(lookup).toHaveBeenCalledTimes(1);
});

test('data going missing is not a removal; coming back is not a change', async () => {
  const db = await memoryDb();
  await watch(db, rec());
  await refreshWatched(db, { now: DAY, lookup: async () => rec({ text: '', list: null as any, owner: null }) });
  await refreshWatched(db, { now: 2 * DAY, lookup: async () => rec() });
  expect(await inbox(db)).toHaveLength(0);
});

test('not due yet → not looked up', async () => {
  const db = await memoryDb();
  await watch(db, rec({ at: 0 }));
  const lookup = jest.fn(async () => rec());
  await refreshWatched(db, { now: WATCH_INTERVAL_MS - 1, lookup });
  expect(lookup).not.toHaveBeenCalled();
});

test('boycott listing and owner change are reported; demo products cannot be watched', async () => {
  const a = snapshotOf(rec());
  const b = snapshotOf(rec({ owner: 'Big Holding', boycottMatch: { state: 'listed', checked: [] } as any }));
  expect(diffSnapshots(a, b).map((d) => d.field).sort()).toEqual(['boycott', 'owner']);
  const db = await memoryDb();
  expect(await watch(db, rec({ barcode: 'demo-1' }))).toBe(false);
});
