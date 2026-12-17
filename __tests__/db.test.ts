import { migrateLegacy, BACKUP_KEY, LEGACY_KEY, type KV } from '../src/db/migrateLegacy';
import * as repo from '../src/db/repo';
import { MIGRATIONS, migrate } from '../src/db/schema';
import { parseIngredientText } from '../src/ingredients/parse';
import type { ScanRecord } from '../src/scan';
import { memoryDb } from './helpers/db';

const scan = (id: string, over: Partial<ScanRecord> = {}): ScanRecord => ({
  id, at: Date.now(), v: 2, kind: 'barcode', barcode: '0049000028911', name: 'Test Cola', brand: 'Test', imageUrl: null, category: 'drinks',
  community: [], boycott: null, list: parseIngredientText('water, sugar'), checks: [], labels: [], countries: ['en:bahrain'], source: null, ...over,
});

function memoryKv(init: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: async (k) => data[k] ?? null, setItem: async (k, v) => void (data[k] = v) };
}

test('migrations run once', async () => {
  const db = await memoryDb();
  expect(await migrate(db)).toBe(MIGRATIONS.length);
  expect((await db.all('SELECT * FROM schema_migrations')).length).toBe(MIGRATIONS.length);
});

test('leading zeros kept; product identity separate from scan events', async () => {
  const db = await memoryDb();
  const { productKey } = await repo.saveScan(db, scan('a'));
  await repo.saveScan(db, scan('b'));
  expect(productKey).toBe('b:0049000028911|en:bahrain|');
  expect((await db.all('SELECT * FROM products')).length).toBe(1);
  expect(await repo.countScans(db)).toBe(2);
  const p = await db.first<{ barcode: string }>('SELECT barcode FROM products');
  expect(p?.barcode).toBe('0049000028911');
});

test('same evidence = one version; changed ingredients = new version', async () => {
  const db = await memoryDb();
  expect((await repo.saveScan(db, scan('a'))).newVersion).toBe(true);
  expect((await repo.saveScan(db, scan('b'))).newVersion).toBe(false);
  expect((await repo.saveScan(db, scan('c', { list: parseIngredientText('water, sugar, gelatin') }))).newVersion).toBe(true);
});

test('pantry survives clearing history; soft delete can be undone', async () => {
  const db = await memoryDb();
  const { productKey } = await repo.saveScan(db, scan('a'));
  const id = await repo.addToPantry(db, productKey);
  await repo.clearHistory(db);
  expect(await repo.countScans(db)).toBe(0);
  expect((await repo.listPantry(db)).map((p) => p.name)).toEqual(['Test Cola']);
  await repo.removeFromPantry(db, id);
  expect(await repo.listPantry(db)).toHaveLength(0);
  await repo.undoRemoveFromPantry(db, id);
  expect(await repo.listPantry(db)).toHaveLength(1);
  expect(await repo.addToPantry(db, productKey)).toBe(id); // no duplicate
});

test('lists: add, check, reorder', async () => {
  const db = await memoryDb();
  const l = await repo.createList(db, 'Weekly shop');
  const a = await repo.addListItem(db, l, { label: 'Milk' });
  const b = await repo.addListItem(db, l, { label: 'Bread' });
  const c = await repo.addListItem(db, l, { label: 'Dates' });
  await repo.setChecked(db, b, true);
  await repo.moveListItem(db, l, c, 0);
  expect((await repo.listItems(db, l)).map((i) => i.label)).toEqual(['Dates', 'Milk', 'Bread']);
  expect((await repo.lists(db))[0]).toMatchObject({ total: 3, done: 1 });
  void a;
});

test('prices are whole minor units with a currency', async () => {
  const db = await memoryDb();
  await expect(repo.addPrice(db, { productKey: 'x', amountMinor: 1.5, currency: 'BHD', source: 'user' })).rejects.toThrow();
  await expect(repo.addPrice(db, { productKey: 'x', amountMinor: 150, currency: 'bhd', source: 'user' })).rejects.toThrow();
  await repo.addPrice(db, { productKey: 'x', amountMinor: 450, currency: 'BHD', packQuantity: 250, packUnit: 'g', place: 'Test store', observedOn: '2026-12-01', source: 'user', confirmed: true });
  expect(await repo.pricesFor(db, 'x')).toEqual([expect.objectContaining({ amount_minor: 450, currency: 'BHD', pack_unit: 'g' })]);
});

test('achievements are idempotent', async () => {
  const db = await memoryDb();
  expect(await repo.grantAchievement(db, 'first')).toBe(true);
  expect(await repo.grantAchievement(db, 'first')).toBe(false);
});

test('local search: barcode first, then names, Unicode-aware', async () => {
  const db = await memoryDb();
  await repo.saveScan(db, scan('a'));
  await repo.saveScan(db, scan('b', { barcode: '123456789', name: 'تمر سكري', brand: 'نخيل' }));
  expect((await repo.searchProducts(db, '0049000028911'))[0].name).toBe('Test Cola');
  expect((await repo.searchProducts(db, 'سكري'))[0].brand).toBe('نخيل');
  expect(await repo.searchProducts(db, 'x')).toEqual([]);
});

describe('regression 3: legacy migration', () => {
  const legacy = () => JSON.stringify({ xp: 120, char: 'camel', lang: 'ar', badges: ['first', 'kept'], history: [scan('h1'), scan('h2', { kept: 3.5 }), scan('h3', { barcode: '5012345678900' })] });

  test('twice = no duplicates; backup kept; other settings untouched', async () => {
    const db = await memoryDb();
    const kv = memoryKv({ [LEGACY_KEY]: legacy() });
    expect(await migrateLegacy(db, kv)).toMatchObject({ status: 'migrated', scans: 3, badges: 2 });
    expect(await migrateLegacy(db, kv)).toMatchObject({ status: 'already-done' });
    expect(await repo.countScans(db)).toBe(3);
    expect(kv.data[BACKUP_KEY]).toBe(kv.data[LEGACY_KEY]);
    expect(JSON.parse(kv.data[LEGACY_KEY]).xp).toBe(120);
    const kept = (await repo.recentScans(db)).find((r) => r.id === 'h2');
    expect(kept?.kept).toBe(3.5);
  });

  test('if the done-marker is lost, re-running still adds no duplicates', async () => {
    const db = await memoryDb();
    const kv = memoryKv({ [LEGACY_KEY]: legacy() });
    await migrateLegacy(db, kv);
    await db.run("DELETE FROM meta WHERE key = 'legacy_v2_migrated'");
    await migrateLegacy(db, kv);
    expect(await repo.countScans(db)).toBe(3);
  });

  test('unreadable data is backed up, not marked done, and retried later', async () => {
    const db = await memoryDb();
    const kv = memoryKv({ [LEGACY_KEY]: '{broken' });
    await expect(migrateLegacy(db, kv)).rejects.toThrow();
    expect(kv.data[BACKUP_KEY]).toBe('{broken');
    expect(await db.first("SELECT value FROM meta WHERE key = 'legacy_v2_migrated'")).toBeNull();
  });

  test('fresh install has nothing to migrate', async () => {
    const db = await memoryDb();
    expect(await migrateLegacy(db, memoryKv())).toMatchObject({ status: 'nothing-to-do' });
  });
});

test('export contains the data; delete removes it', async () => {
  const db = await memoryDb();
  const { productKey } = await repo.saveScan(db, scan('a'));
  await repo.addToPantry(db, productKey);
  const ex = await repo.exportData(db);
  expect(ex.scans).toHaveLength(1);
  expect(ex.pantry).toHaveLength(1);
  await repo.deleteAllData(db);
  expect(await repo.countScans(db)).toBe(0);
  expect(await repo.listPantry(db)).toHaveLength(0);
});

test('delete everything empties every table that holds the person’s data', async () => {
  const db = await memoryDb();
  await repo.saveScan(db, scan('b'));
  await db.run("INSERT INTO community_drafts (id, created_at, updated_at, kind, status) VALUES ('d1', 1, 1, 'note', 'draft')");
  await repo.deleteAllData(db);
  const tables = (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")).map((r) => r.name);
  const keep = new Set(['schema_migrations', 'meta', 'profiles']);
  for (const tname of tables.filter((x) => !keep.has(x))) {
    expect([tname, (await db.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tname}`))!.n]).toEqual([tname, 0]);
  }
});
