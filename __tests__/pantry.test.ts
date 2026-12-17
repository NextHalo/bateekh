import { addListItem, addToPantry, createList, householdProfiles, listItems, repeatList, saveHouseholdProfile, setChecked, updateListItem, saveScan, latestScanFor, deleteHouseholdProfile } from '../src/db/repo';
import { exportListFile, listShareText, parseListFile, planImport } from '../src/listfile';
import { attentionOf, cleanDate, daysUntil } from '../src/pantry';
import { memoryDb } from './helpers/db';

const today = new Date(2027, 0, 10);

describe('pantry attention comes only from what is recorded', () => {
  test('dates and stock', () => {
    expect(daysUntil('2027-01-09', today)).toBe(-1);
    expect(attentionOf({ expiry: '2027-01-09', low_stock: null, quantity: 1 }, null, { today })).toEqual(['expired']);
    expect(attentionOf({ expiry: '2027-01-15', low_stock: null, quantity: 1 }, null, { today })).toEqual(['expiring']);
    expect(attentionOf({ expiry: '2027-03-01', low_stock: 2, quantity: 2 }, null, { today })).toEqual(['low']);
    expect(attentionOf({ expiry: null, low_stock: null, quantity: 1 }, null, { today })).toEqual([]);
  });
  test('dates must be unambiguous', () => {
    expect(cleanDate('2027-02-30')).toBeNull();
    expect(cleanDate('03/04/2027')).toBeNull();
    expect(cleanDate('2027-02-28')).toBe('2027-02-28');
  });
});

describe('list files (regression 4: duplicates and malformed files)', () => {
  const file = exportListFile('Weekly', [
    { label: 'Dates', quantity: 2, unit: 'kg', product_key: 'b:0012345678905|en:australia|' },
    { label: 'Milk', quantity: 1, unit: null },
  ], new Date('2027-01-01T00:00:00Z'));

  test('round trip keeps barcodes with leading zeros', () => {
    const p = parseListFile(file);
    expect(p.ok && p.items[0]).toEqual({ label: 'Dates', quantity: 2, unit: 'kg', barcode: '0012345678905' });
  });
  test('malformed files and rows', () => {
    expect(parseListFile('{oops')).toEqual({ ok: false, error: 'not-json' });
    expect(parseListFile(JSON.stringify({ items: [] }))).toEqual({ ok: false, error: 'not-a-list' });
    expect(parseListFile(JSON.stringify({ format: 'bateekh-list', version: 99, items: [{ label: 'x' }] }))).toEqual({ ok: false, error: 'newer-version' });
    const p = parseListFile(JSON.stringify({ format: 'bateekh-list', version: 1, name: 'x', items: [{ label: 'ok' }, { label: '' }, { label: 'neg', quantity: -2 }, null] }));
    expect(p.ok && p.items.length).toBe(1);
    expect(p.ok && p.skipped).toBe(3);
  });
  test('duplicates: add up, skip, keep both; different units are never added together', () => {
    const existing = [{ id: 'a', label: 'dates', quantity: 1, unit: 'kg', barcode: null }, { id: 'b', label: 'Milk', quantity: 1, unit: 'L', barcode: null }];
    const incoming = [{ label: 'Dates', quantity: 2, unit: 'kg', barcode: null }, { label: 'DATES', quantity: 1, unit: 'kg', barcode: null }, { label: 'Milk', quantity: 1, unit: null, barcode: null }, { label: 'Rice', quantity: 1, unit: null, barcode: null }];
    const add = planImport(existing, incoming, 'add-quantity');
    expect(add.bump).toEqual([{ id: 'a', quantity: 4 }]);
    expect(add.add.map((x) => x.label)).toEqual(['Milk', 'Rice']); // milk: units differ, kept separate
    expect(planImport(existing, incoming, 'skip').add.map((x) => x.label)).toEqual(['Rice']);
    expect(planImport(existing, incoming, 'keep-both').add).toHaveLength(3);
  });
  test('share text marks ticked items', () => {
    expect(listShareText('Shop', [{ label: 'Dates', quantity: 2, unit: 'kg', checked: 1 }, { label: 'Milk', quantity: 1, unit: null, checked: 0 }])).toBe('Shop\n☑ Dates × 2 kg\n☐ Milk');
  });
});

describe('lists and household profiles in the database', () => {
  test('repeat a shop: same items, all unticked; quantities validated', async () => {
    const db = await memoryDb();
    const l = await createList(db, 'Week 1');
    const i = await addListItem(db, l, { label: 'Dates', quantity: 2 });
    await setChecked(db, i, true);
    await expect(updateListItem(db, i, { quantity: 0 })).rejects.toThrow();
    const r = await repeatList(db, l, 'Week 2');
    expect((await listItems(db, r)).map((x) => [x.label, x.quantity, x.checked])).toEqual([['Dates', 2, 0]]);
  });
  test('profiles on one phone, no accounts; "Me" can’t be deleted', async () => {
    const db = await memoryDb();
    const id = await saveHouseholdProfile(db, { name: 'Sara', prefs: { avoid: ['gelatin'] } });
    await deleteHouseholdProfile(db, 'guest');
    expect((await householdProfiles(db)).map((p) => [p.name, p.prefs.avoid])).toEqual([['Me', undefined], ['Sara', ['gelatin']]]);
    await deleteHouseholdProfile(db, id);
    expect(await householdProfiles(db)).toHaveLength(1);
    await expect(saveHouseholdProfile(db, { name: '  ', prefs: {} })).rejects.toThrow();
  });
});
