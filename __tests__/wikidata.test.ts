import { ownershipChain, searchEntities } from '../src/api/wikidata';
import { __resetNet } from '../src/net';

type Ent = { label: string; claims?: Record<string, any[]> };
const st = (to: string, q: { start?: string; end?: string; rank?: string } = {}) => ({
  rank: q.rank ?? 'normal',
  mainsnak: { datavalue: { value: { id: to } } },
  qualifiers: { ...(q.start ? { P580: [{ datavalue: { value: { time: '+' + q.start + 'T00:00:00Z' } } }] } : {}), ...(q.end ? { P582: [{ datavalue: { value: { time: '+' + q.end + 'T00:00:00Z' } } }] } : {}) },
});

function world(ents: Record<string, Ent>, search: any[] = []) {
  (global.fetch as jest.Mock) = jest.fn(async (url: string) => {
    const u = new URL(url);
    let body: any = {};
    if (u.searchParams.get('action') === 'wbsearchentities') body = { search };
    else {
      const ids = (u.searchParams.get('ids') ?? '').split('|');
      body = { entities: Object.fromEntries(ids.map((id) => [id, { labels: { en: { value: ents[id]?.label ?? id } }, claims: ents[id]?.claims ?? {} }])) };
    }
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => body } as any;
  });
}
beforeEach(() => __resetNet());

test('search returns candidates to pick from (no automatic choice)', async () => {
  world({}, [{ id: 'Q1', label: 'Star', description: 'food brand' }, { id: 'Q2', label: 'Star', description: 'telecom company' }, { id: 'bad', label: 'x' }]);
  expect((await searchEntities('Star')).map((c) => c.id)).toEqual(['Q1', 'Q2']);
});

test('follows parent and owner links with dates; past owners shown but not followed', async () => {
  world({
    Q1: { label: 'Brand', claims: { P749: [st('Q2', { start: '2010-01-01' })], P127: [st('Q9', { end: '2005-01-01' })] } },
    Q2: { label: 'Parent', claims: { P127: [st('Q3')] } },
    Q3: { label: 'Holding' },
    Q9: { label: 'Old owner', claims: { P127: [st('Q99')] } },
  });
  const r = await ownershipChain({ id: 'Q1', label: 'Brand', description: null }, { today: '2026-12-17' });
  expect(r.edges.map((e) => `${e.from}>${e.to}:${e.current ? 'now' : 'past'}`)).toEqual(['Q1>Q2:now', 'Q1>Q9:past', 'Q2>Q3:now']);
  expect(r.edges[0]).toMatchObject({ toLabel: 'Parent', start: '2010-01-01', evidence: 'https://www.wikidata.org/wiki/Q1#P749' });
  expect(r.edges.some((e) => e.to === 'Q99')).toBe(false);
});

test('cycles are detected and not followed forever', async () => {
  world({ Q1: { label: 'A', claims: { P749: [st('Q2')] } }, Q2: { label: 'B', claims: { P749: [st('Q1')] } } });
  const r = await ownershipChain({ id: 'Q1', label: 'A', description: null });
  expect(r.cycle).toBe(true);
  expect(r.edges).toHaveLength(2);
});

test('depth limit stops long chains', async () => {
  const ents: Record<string, Ent> = {};
  for (let i = 1; i <= 10; i++) ents['Q' + i] = { label: 'L' + i, claims: { P749: [st('Q' + (i + 1))] } };
  world(ents);
  const r = await ownershipChain({ id: 'Q1', label: 'L1', description: null }, { maxDepth: 3 });
  expect(r.truncated).toBe(true);
  expect(r.edges).toHaveLength(3);
});

test('deprecated statements are ignored; bad ids rejected', async () => {
  world({ Q1: { label: 'A', claims: { P127: [st('Q5', { rank: 'deprecated' })] } } });
  expect((await ownershipChain({ id: 'Q1', label: 'A', description: null })).edges).toHaveLength(0);
  await expect(ownershipChain({ id: 'Coca Cola', label: 'x', description: null })).rejects.toThrow();
});
