jest.mock('../src/flags', () => ({ FLAGS: { legacyCloud: false, halalLens: false, devTools: true } }));
import { can, limits, setPreviewMode, setSubscription } from '../src/entitlements';
import { gate, underLimit } from '../src/gate';
import { addToPantry } from '../src/db/repo';
import { memoryDb } from './helpers/db';

const nav = () => ({ go: jest.fn(), back: jest.fn(), replace: jest.fn() });
afterEach(() => {
  setPreviewMode('local-full');
  setSubscription('free');
});

test('release, free plan: a limit opens bateekh+ with the reason', async () => {
  const n = nav();
  expect(gate(n as any, 'bulk-scan', true)).toBe(true);
  expect(n.go).not.toHaveBeenCalled();
  const db = await memoryDb();
  for (let i = 0; i < 10; i++) await addToPantry(db, 'k' + i);
  expect(await underLimit(db, 'pantry')).toBe(false);
  expect(gate(n as any, 'pantry-limit', false)).toBe(false);
  expect(n.go).toHaveBeenCalledWith({ name: 'paywall', reason: 'pantry-limit' });
});

test('release, bateekh+ (demo): no pantry limit', async () => {
  setSubscription('plus');
  const db = await memoryDb();
  for (let i = 0; i < 12; i++) await addToPantry(db, 'k' + i);
  expect(await underLimit(db, 'pantry')).toBe(true);
});

test('free preview: limits open a dismissible plan preview; scanning and evidence never locked', async () => {
  setPreviewMode('free-preview');
  expect(can('scan') && can('evidence')).toBe(true);
  expect(can('bulk-scan')).toBe(false);
  expect(limits().compareProducts).toBe(2);
  const db = await memoryDb();
  for (let i = 0; i < 10; i++) await addToPantry(db, 'k' + i);
  const n = nav();
  expect(gate(n as any, 'pantry-limit', await underLimit(db, 'pantry'))).toBe(false);
  expect(n.go).toHaveBeenCalledWith({ name: 'planPreview', feature: 'pantry-limit' });
});

test('family preview adds household profiles', () => {
  setPreviewMode('family-preview');
  expect(can('household-profiles')).toBe(true);
  expect(limits().profiles).toBe(6);
});
