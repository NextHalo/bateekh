jest.mock('../src/api/wikidata', () => ({
  searchEntities: jest.fn(async () => [
    { id: 'Q1', label: 'Wix', description: 'a different Wix' },
    { id: 'Q2', label: 'Wix.com', description: 'website builder' },
  ]),
  getEntities: jest.fn(async () => ({
    Q1: { claims: { P856: [{ mainsnak: { datavalue: { value: 'https://wix.example.org/' } } }], P154: [{ mainsnak: { datavalue: { value: 'Wrong logo.svg' } } }] } },
    Q2: { claims: { P856: [{ mainsnak: { datavalue: { value: 'https://www.wix.com/' } } }], P154: [{ mainsnak: { datavalue: { value: 'Wix.com website logo.svg' } } }] } },
  })),
}));
import { lookup, siteOf, thumbOf } from '../src/api/logos';

test('uses the logo of the item whose official website matches the list', async () => {
  expect(await lookup('Wix', 'wix.com')).toBe(thumbOf('Wix.com website logo.svg'));
});

test('no matching website, no logo', async () => {
  expect(await lookup('Wix', 'someone-else.com')).toBeNull();
});

test('site comparison ignores www and case', () => {
  expect(siteOf('https://WWW.Wix.com/path')).toBe('wix.com');
  expect(siteOf(null)).toBeNull();
  expect(thumbOf('A b.svg')).toBe('https://commons.wikimedia.org/wiki/Special:FilePath/A_b.svg?width=160');
});
