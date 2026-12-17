// HalalLens ingredient classification (third-party API). LEGACY: only used when the build sets
// EXPO_PUBLIC_BATEEKH_LEGACY_HALALLENS=1. Its answers are shown as "HalalLens says…", never as
// bateekh's own ruling. Endpoints follow github.com/halallens-no/halal-scanner (MIT licence).
//
// Every requested ingredient gets an answer here, even if the service skipped it:
// unresolved, failed and missing entries are kept, never guessed and never dropped.
import { FLAGS } from '../flags';
import { allowHost, getJson, mapLimit, NetError } from '../net';
import { normKey } from '../text/normalize';

export type HalalStatus = 'HALAL' | 'HARAM' | 'MUSHBOOH' | 'UNKNOWN' | 'NOT_FOOD';

/** Legacy shape, still stored on older scans. */
export interface IngredientResult {
  name: string;
  status: HalalStatus;
  explanation: string | null;
}

export type CheckOutcome = HalalStatus | 'UNRESOLVED' | 'ERROR';

export interface IngredientCheck {
  /** The IngredientNode id this answers. */
  id: string;
  name: string;
  outcome: CheckOutcome;
  explanation: string | null;
  /** The name the service matched, when it matched exactly. */
  matchedName: string | null;
  source: 'halallens';
  checkedAt: number;
}

const HOST = 'halallens.no';
const BASE = `https://${HOST}/api`;
if (FLAGS.halalLens) allowHost(HOST);
const deviceId = 'bk-' + Math.random().toString(36).slice(2, 14);

interface SearchItem {
  name: string;
  halal_status: HalalStatus;
  ai_review?: { opinions?: { explanation?: string }[] } | null;
}
interface AnalyzeResult {
  status: 'pending' | 'processing' | 'completed' | 'error';
  ingredients?: { display_name?: string; original_text?: string; halal_status: HalalStatus; explanation: string | null }[];
}

const VALID: HalalStatus[] = ['HALAL', 'HARAM', 'MUSHBOOH', 'UNKNOWN', 'NOT_FOOD'];
const validStatus = (s: unknown): HalalStatus | null => (VALID.includes(s as HalalStatus) ? (s as HalalStatus) : null);

/** One ingredient by name. Only an exact (normalised) name match counts; no "first result" guessing. */
export async function checkOne(id: string, name: string, signal?: AbortSignal): Promise<IngredientCheck> {
  const base = { id, name, source: 'halallens' as const, checkedAt: Date.now() };
  const key = normKey(name);
  if (!key) return { ...base, outcome: 'UNRESOLVED', explanation: null, matchedName: null };
  try {
    const q = new URLSearchParams({ search: name.trim(), per_page: '10' }).toString();
    const r = await getJson<{ items?: SearchItem[] }>(`${BASE}/v1/public/ingredients?${q}`, { signal, timeoutMs: 10000 });
    const exact = (r.items ?? []).filter((i) => normKey(i.name) === key);
    const statuses = new Set(exact.map((i) => validStatus(i.halal_status)).filter(Boolean));
    if (exact.length === 0 || statuses.size !== 1) return { ...base, outcome: 'UNRESOLVED', explanation: null, matchedName: null };
    const hit = exact[0];
    return { ...base, outcome: validStatus(hit.halal_status)!, explanation: hit.ai_review?.opinions?.[0]?.explanation ?? null, matchedName: hit.name };
  } catch (e) {
    if (e instanceof NetError && e.kind === 'cancelled') throw e;
    return { ...base, outcome: 'ERROR', explanation: null, matchedName: null };
  }
}

export interface CheckOptions {
  signal?: AbortSignal;
  /** Items per batch request. */
  chunkSize?: number;
  /** Requests in flight at once. */
  concurrency?: number;
}

/**
 * Checks every item. Returns exactly one IngredientCheck per requested id, in request order.
 * Batch answers are matched back by exact normalised text; anything the batch didn't answer
 * is looked up singly; anything still unanswered is UNRESOLVED or ERROR.
 */
export async function checkIngredients(items: { id: string; name: string }[], opts: CheckOptions = {}): Promise<IngredientCheck[]> {
  if (!FLAGS.halalLens || items.length === 0) return [];
  const chunkSize = opts.chunkSize ?? 25;
  const chunks: { id: string; name: string }[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) chunks.push(items.slice(i, i + chunkSize));

  const answered = new Map<string, IngredientCheck>();
  await mapLimit(
    chunks,
    opts.concurrency ?? 2,
    async (chunk) => {
      try {
        const r = await getJson<AnalyzeResult>(`${BASE}/v1/queue/ingredients/json`, {
          method: 'POST',
          signal: opts.signal,
          timeoutMs: 15000,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ingredients: chunk.map((c) => ({ name: c.name, halal_status: 'UNKNOWN', language: 'en', confidence: 0 })), device_id: deviceId }),
        });
        if (r.status !== 'completed') return;
        // Group returned entries by normalised text; a text with conflicting answers is not used.
        const returned = new Map<string, { status: HalalStatus | null; explanation: string | null; name: string }[]>();
        for (const x of r.ingredients ?? []) {
          for (const text of [x.original_text, x.display_name]) {
            const k = normKey(text);
            if (!k) continue;
            const arr = returned.get(k) ?? [];
            arr.push({ status: validStatus(x.halal_status), explanation: x.explanation ?? null, name: text! });
            returned.set(k, arr);
          }
        }
        for (const c of chunk) {
          const hits = returned.get(normKey(c.name)) ?? [];
          const statuses = new Set(hits.map((h) => h.status));
          if (hits.length && statuses.size === 1 && hits[0].status) {
            answered.set(c.id, { id: c.id, name: c.name, outcome: hits[0].status, explanation: hits[0].explanation, matchedName: hits[0].name, source: 'halallens', checkedAt: Date.now() });
          }
        }
      } catch (e) {
        if (e instanceof NetError && e.kind === 'cancelled') throw e;
        // fall through: unanswered items are looked up one by one below
      }
    },
    opts.signal,
  );

  const missing = items.filter((i) => !answered.has(i.id));
  const singles = await mapLimit(missing, opts.concurrency ?? 3, (i) => checkOne(i.id, i.name, opts.signal), opts.signal);
  for (const s of singles) answered.set(s.id, s);
  return items.map((i) => answered.get(i.id)!);
}
