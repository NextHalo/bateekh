// Halal ingredient lookups using the free HalalLens public API.
// Endpoints follow the open-source client at github.com/halallens-no/halal-scanner (MIT licence).

export type HalalStatus = 'HALAL' | 'HARAM' | 'MUSHBOOH' | 'UNKNOWN' | 'NOT_FOOD';

export interface IngredientResult {
  name: string;
  status: HalalStatus;
  explanation: string | null;
}

const BASE = 'https://halallens.no/api';
const TIMEOUT = 10000;
const deviceId = 'hp-' + Math.random().toString(36).slice(2, 14);

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(BASE + path, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
    });
    if (res.status === 429) throw new Error('Too many requests. Try again in a minute.');
    if (!res.ok) throw new Error(`Halal lookup failed (${res.status})`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface SearchItem {
  name: string;
  halal_status: HalalStatus;
  ai_review?: { opinions?: { explanation?: string }[] } | null;
}
interface SearchResult {
  items: SearchItem[];
}
interface AnalyzeResult {
  status: 'pending' | 'processing' | 'completed' | 'error';
  ingredients: { display_name: string; original_text: string; halal_status: HalalStatus; explanation: string | null }[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Look up one ingredient by name or E-number. */
export async function checkIngredient(name: string): Promise<IngredientResult> {
  const q = name.trim();
  try {
    const r = await request<SearchResult>(
      `/v1/public/ingredients?${new URLSearchParams({ search: q, per_page: '5' }).toString()}`
    );
    const exact = r.items.find((i) => norm(i.name) === norm(q)) ?? r.items[0];
    if (!exact) return { name: q, status: 'UNKNOWN', explanation: null };
    return {
      name: q,
      status: exact.halal_status,
      explanation: exact.ai_review?.opinions?.[0]?.explanation ?? null,
    };
  } catch {
    return { name: q, status: 'UNKNOWN', explanation: null };
  }
}

/** Check a whole ingredient list. Tries the batch endpoint, then falls back to one lookup each. */
export async function checkIngredients(names: string[]): Promise<IngredientResult[]> {
  const list = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean))).slice(0, 30);
  if (list.length === 0) return [];
  try {
    const r = await request<AnalyzeResult>('/v1/queue/ingredients/json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ingredients: list.map((name) => ({ name, halal_status: 'UNKNOWN', language: 'en', confidence: 0 })),
        device_id: deviceId,
      }),
    });
    if (r.status === 'completed' && r.ingredients?.length) {
      return r.ingredients.map((i) => ({
        name: i.display_name || i.original_text,
        status: i.halal_status,
        explanation: i.explanation,
      }));
    }
  } catch {
    // fall through to single lookups
  }
  const out: IngredientResult[] = [];
  for (let i = 0; i < list.length; i += 5) {
    out.push(...(await Promise.all(list.slice(i, i + 5).map(checkIngredient))));
  }
  return out;
}

/** Overall verdict: any haram → HARAM, else any doubtful → MUSHBOOH, else all halal → HALAL. */
export function overall(results: IngredientResult[]): HalalStatus {
  if (results.length === 0) return 'UNKNOWN';
  if (results.some((r) => r.status === 'HARAM')) return 'HARAM';
  if (results.some((r) => r.status === 'MUSHBOOH')) return 'MUSHBOOH';
  if (results.every((r) => r.status === 'HALAL' || r.status === 'NOT_FOOD')) return 'HALAL';
  return 'UNKNOWN';
}
