import { DEFAULT_STRICTNESS, ruleFor, setStrictness } from '../src/halal/rules';

const r = (text: string) => ruleFor({ text, eNumber: null });
afterEach(() => setStrictness(DEFAULT_STRICTNESS));

test('defaults follow the majority view', () => {
  expect(r('shrimp')).toBeNull();
  expect(r('red wine vinegar')).toBeNull();
  expect(r('carmine')).toMatchObject({ status: 'MUSHBOOH', rule: 'insect' });
  expect(r('pork')).toMatchObject({ status: 'HARAM' });
});

test('fish-only flags shellfish (in several languages) but not fish or shrimp flavour', () => {
  setStrictness({ ...DEFAULT_STRICTNESS, seafood: 'fish-only' });
  for (const x of ['shrimp', 'prawns', 'crab meat', 'udang', 'karides', 'روبيان', 'エビ']) expect(r(x)).toMatchObject({ rule: 'seafood' });
  expect(r('salmon')).toBeNull();
  expect(r('fish gelatin')).toBeNull();
  expect(r('shrimp flavouring')).toMatchObject({ rule: 'flavouring' }); // a flavouring question, not a seafood one
});

test('insects: accept clears them, avoid makes them not halal', () => {
  setStrictness({ ...DEFAULT_STRICTNESS, insects: 'accept' });
  expect(r('carmine')).toBeNull();
  expect(ruleFor({ text: 'E120', eNumber: 'E120' })).toBeNull();
  setStrictness({ ...DEFAULT_STRICTNESS, insects: 'avoid' });
  expect(r('shellac')).toMatchObject({ status: 'HARAM', rule: 'insect-avoided' });
});

test('strict questions wine vinegar and alcohol-free beer, but pork and alcohol are the same either way', () => {
  setStrictness({ ...DEFAULT_STRICTNESS, level: 'strict' });
  expect(r('red wine vinegar')).toMatchObject({ status: 'MUSHBOOH', rule: 'vinegar' });
  expect(r('non alcoholic beer')).toMatchObject({ rule: 'imitation' });
  expect(r('vinegar')).toBeNull();
  expect(r('white wine')).toMatchObject({ status: 'HARAM', rule: 'alcohol' });
});
