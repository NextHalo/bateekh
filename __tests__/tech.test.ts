// The licensed list is stubbed in tests by default; this file checks the real bundled copy.
jest.mock('../src/data/licensed/tech.tfp.json', () => JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../src/data/licensed/tech.tfp.json'), 'utf8')));
import { safeLink, searchTech, TECH, TECH_CATEGORIES } from '../src/tech';

test('bundled tech list loads, one entry per company', () => {
  expect(TECH.length).toBeGreaterThan(150);
  expect(TECH.filter((c) => !c.by).length).toBe(197);
  const names = TECH.map((c) => c.n.toLowerCase());
  expect(new Set(names).size).toBe(names.length);
  expect(TECH.find((c) => c.n === 'Wix')?.c.length).toBeGreaterThan(1); // listed under two categories, merged
});

test('search finds by start of name first, then inside the name', () => {
  expect(searchTech('wix')[0].n).toBe('Wix');
  expect(searchTech('w').every((c) => [c.n, ...(c.aka ?? [])].some((x) => x.toLowerCase().startsWith('w')))).toBe(true);
  expect(searchTech('zzzz-not-a-company')).toEqual([]);
});

test('category filter only returns that category; Other is last', () => {
  expect(searchTech('', 'Security').every((c) => c.c.includes('Security'))).toBe(true);
  expect(TECH_CATEGORIES[TECH_CATEGORIES.length - 1].id).toBe('Others');
});

test('only plain https links are opened', () => {
  expect(safeLink('https://wuilt.com/en/home')).toBe('https://wuilt.com/en/home');
  expect(safeLink('http://example.com')).toBeNull();
  expect(safeLink('javascript:alert(1)')).toBeNull();
  expect(safeLink(null)).toBeNull();
});

test('Meta is first, credited to bateekh, found by its apps, with Wahda as the alternative', () => {
  expect(TECH[0].n).toBe('Meta');
  expect(TECH[0].by).toBe('bateekh');
  expect(searchTech('insta')[0].n).toBe('Meta');
  expect(searchTech('whatsapp')[0].n).toBe('Meta');
  expect(TECH[0].a[0]).toMatchObject({ n: 'Wahda', w: 'https://wahda.com/' });
  expect(TECH_CATEGORIES[0].id).toBe('Social');
});
