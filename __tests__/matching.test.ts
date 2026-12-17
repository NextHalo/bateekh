import { __resetLists, importList, matchBoycott, matchName, searchBrands, setPersonalAvoid } from '../src/boycott';
import { __setReports, communityFor } from '../src/community';
import { scanBrand } from '../src/scan';

const list = (entries: any[]) => JSON.stringify({ name: 'Test list', source: 'https://example.test/list', date: '2026-12-01', entries });

beforeEach(() => __resetLists());

describe('regression 2: matching', () => {
  test('"co" suggests options without selecting Coca Cola', async () => {
    await importList(list([{ name: 'Coca Cola' }, { name: 'Costa Coffee' }]));
    expect(searchBrands('co').map((e) => e.n)).toEqual(['Coca Cola', 'Costa Coffee']);
    const r = scanBrand('co');
    expect(r.boycottMatch?.state).toBe('no-match');
  });

  test('an Arabic alias matches only when the list gives it', async () => {
    await importList(list([{ name: 'Coca Cola', aliases: ['كوكاكولا'] }]));
    expect(matchName('كوكا كولا').state).toBe('listed'); // spacing difference only
    expect(matchName('كوكاكولا').entry?.n).toBe('Coca Cola');
    expect(matchName('كولا').state).toBe('no-match'); // a different word: no collapse
  });

  test('unrelated Arabic strings do not collapse into a match', async () => {
    await importList(list([{ name: 'سكر' }]));
    expect(matchName('ملح').state).toBe('no-match');
    expect(matchName('!!!').state).toBe('no-match');
  });

  test('missing list never implies clearance', () => {
    const m = matchBoycott({ brands: ['Coca Cola'] });
    expect(m.state).toBe('unavailable');
  });

  test('two entries with the same name are ambiguous, not a guess', async () => {
    await importList(JSON.stringify({ name: 'List A', source: 'https://a.test', date: '2026-01-01', entries: [{ name: 'Star', owner: 'Star Foods' }] }));
    await importList(JSON.stringify({ name: 'List B', source: 'https://b.test', date: '2026-01-01', entries: [{ name: 'Star', owner: 'Star Telecom' }] }));
    expect(matchName('Star').state).toBe('ambiguous');
  });

  test('owner match is reported as an owner match', async () => {
    await importList(list([{ name: 'Big Parent Co' }]));
    const m = matchBoycott({ brands: ['Little Brand'], owner: 'Big Parent Co' });
    expect(m.state).toBe('listed');
    expect(m.via).toBe('owner');
  });

  test('personal avoid list works offline and is labelled as yours', async () => {
    await setPersonalAvoid(['Example Brand']);
    const m = matchName('example brand');
    expect(m.state).toBe('listed');
    expect(m.list?.kind).toBe('personal');
  });

  test('bad list files are rejected', async () => {
    expect((await importList('not json')).ok).toBe(false);
    expect((await importList(JSON.stringify({ name: 'x', entries: [] }))).ok).toBe(false);
    expect((await importList(JSON.stringify({ name: 'x', source: 'http://insecure.test', date: '2026-01-01', entries: [{ name: 'A' }] }))).error).toBe('no-source');
  });
});

describe('community notes', () => {
  test('a name match never overrides a different barcode', () => {
    __setReports([{ id: '1', product_name: 'Choco Bar', brand: 'Acme', barcode: '111111111', kinds: ['haram'], reason: 'test', source_url: null }]);
    expect(communityFor({ barcode: '222222222', name: 'Choco Bar', brand: 'Acme' })).toHaveLength(0);
    expect(communityFor({ barcode: '111111111', name: 'Other', brand: null })).toHaveLength(1);
    // No barcode on the product: no conflict, so name + matching brand is allowed.
    expect(communityFor({ barcode: null, name: 'Choco Bar', brand: 'Acme' })).toHaveLength(1);
    // ...but a different brand blocks it.
    expect(communityFor({ barcode: null, name: 'Choco Bar', brand: 'Other Co' })).toHaveLength(0);
  });
});
