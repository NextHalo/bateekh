// Who owns a brand, from Wikidata (CC0). Only on request, and only for an entity the person
// picked from the search results: nothing is matched by spelling alone.
// Follows P749 (parent organisation) and P127 (owned by), with start/end dates, up to a depth
// limit, and stops on cycles. Deprecated statements are ignored; ended ones are shown as past.
import { getJson } from '../net';

const API = 'https://www.wikidata.org/w/api.php';
export const PROPS = { P749: 'parent organisation', P127: 'owned by' } as const;
type Prop = keyof typeof PROPS;

export interface Candidate {
  id: string;
  label: string;
  description: string | null;
}

export interface OwnershipEdge {
  from: string;
  to: string;
  toLabel: string;
  property: Prop;
  start: string | null;
  end: string | null;
  current: boolean;
  evidence: string;
}

export interface OwnershipResult {
  root: Candidate;
  edges: OwnershipEdge[];
  /** Stopped because the depth limit was reached. */
  truncated: boolean;
  /** A loop was found (A owned by B owned by A) and not followed. */
  cycle: boolean;
  fetchedAt: number;
}

const ID = /^Q\d+$/;

export async function searchEntities(name: string, lang = 'en', signal?: AbortSignal): Promise<Candidate[]> {
  const q = name.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({ action: 'wbsearchentities', search: q, language: lang, uselang: lang, type: 'item', limit: '7', format: 'json', origin: '*' });
  const r = await getJson<{ search?: { id: string; label?: string; description?: string }[] }>(`${API}?${params}`, { signal, timeoutMs: 10000 });
  return (r.search ?? []).filter((x) => ID.test(x.id)).map((x) => ({ id: x.id, label: x.label ?? x.id, description: x.description ?? null }));
}

interface Entity {
  labels?: Record<string, { value: string }>;
  claims?: Record<string, any[]>;
}

export async function getEntities(ids: string[], lang: string, props: string, signal?: AbortSignal): Promise<Record<string, Entity>> {
  const out: Record<string, Entity> = {};
  for (let i = 0; i < ids.length; i += 50) {
    const params = new URLSearchParams({ action: 'wbgetentities', ids: ids.slice(i, i + 50).join('|'), props, languages: `${lang}|en`, format: 'json', origin: '*' });
    const r = await getJson<{ entities?: Record<string, Entity> }>(`${API}?${params}`, { signal, timeoutMs: 10000 });
    Object.assign(out, r.entities ?? {});
  }
  return out;
}

const labelOf = (e: Entity | undefined, id: string, lang: string) => e?.labels?.[lang]?.value ?? e?.labels?.en?.value ?? id;
const timeOf = (q: any[] | undefined): string | null => {
  const v = q?.[0]?.datavalue?.value?.time;
  return typeof v === 'string' ? v.replace(/^\+/, '').slice(0, 10) : null;
};

function edgesOf(id: string, e: Entity | undefined, today: string): Omit<OwnershipEdge, 'toLabel'>[] {
  const out: Omit<OwnershipEdge, 'toLabel'>[] = [];
  for (const prop of Object.keys(PROPS) as Prop[]) {
    for (const st of e?.claims?.[prop] ?? []) {
      if (st.rank === 'deprecated') continue;
      const to = st.mainsnak?.datavalue?.value?.id;
      if (!to || !ID.test(to)) continue;
      const start = timeOf(st.qualifiers?.P580);
      const end = timeOf(st.qualifiers?.P582);
      out.push({ from: id, to, property: prop, start, end, current: !end || end > today, evidence: `https://www.wikidata.org/wiki/${id}#${prop}` });
    }
  }
  return out;
}

export async function ownershipChain(root: Candidate, opts: { lang?: string; maxDepth?: number; signal?: AbortSignal; today?: string } = {}): Promise<OwnershipResult> {
  if (!ID.test(root.id)) throw new Error('Not a Wikidata item id');
  const lang = opts.lang ?? 'en';
  const maxDepth = opts.maxDepth ?? 4;
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const seen = new Set([root.id]);
  const raw: Omit<OwnershipEdge, 'toLabel'>[] = [];
  let frontier = [root.id];
  let truncated = false;
  let cycle = false;
  for (let depth = 0; frontier.length; depth++) {
    if (depth >= maxDepth) {
      truncated = true;
      break;
    }
    const ents = await getEntities(frontier, lang, 'claims', opts.signal);
    const next: string[] = [];
    for (const id of frontier) {
      for (const e of edgesOf(id, ents[id], today)) {
        raw.push(e);
        if (!e.current) continue; // past owners are shown, not followed
        if (seen.has(e.to)) {
          if (e.to === root.id || raw.some((x) => x.from === e.to)) cycle = true;
          continue;
        }
        seen.add(e.to);
        next.push(e.to);
      }
    }
    frontier = next;
  }
  const labels = raw.length ? await getEntities(Array.from(new Set(raw.map((e) => e.to))), lang, 'labels', opts.signal) : {};
  return {
    root,
    edges: raw.map((e) => ({ ...e, toLabel: labelOf(labels[e.to], e.to, lang) })),
    truncated,
    cycle,
    fetchedAt: Date.now(),
  };
}
