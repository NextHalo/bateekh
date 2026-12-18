// Tech companies and apps on the Tech for Palestine tech list (bundled, used with the owner's
// permission, see docs/SOURCES.md). These have no barcodes, so they are found by search or by
// category, never by scanning. Descriptions and alternatives are the list's own words.
import raw from './data/licensed/tech.tfp.json';
import { normKey } from './text/normalize';

export interface TechAlt {
  n: string;
  d: string;
  w: string | null;
}
export interface TechCompany {
  n: string;
  c: string[];
  d: string;
  w: string | null;
  a: TechAlt[];
}

const data = raw as { name: string; url: string; commit: string; date: string; companies: TechCompany[] };
// Builds without the licensed file (tests, forks) get an empty list rather than a crash.
const companies: TechCompany[] = Array.isArray(data?.companies) ? data.companies : [];

export const TECH_LIST = { name: data?.name ?? 'Tech for Palestine', url: data?.url ?? '', date: data?.date ?? '' };
export const TECH: TechCompany[] = companies;

/** Categories in a fixed order, with how many companies each has. "Others" goes last. */
export const TECH_CATEGORIES: { id: string; n: number }[] = (() => {
  const m = new Map<string, number>();
  for (const c of TECH) for (const x of c.c) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()]
    .sort((a, b) => (a[0] === 'Others' ? 1 : b[0] === 'Others' ? -1 : b[1] - a[1]))
    .map(([id, n]) => ({ id, n }));
})();

/** English names for the list's categories, translated in the app. */
export const TECH_CATEGORY_NAME: Record<string, string> = {
  Cloud: 'Cloud',
  Commerce: 'Shopping & commerce',
  Developer: 'Developer tools',
  Finance: 'Finance',
  HR: 'HR & hiring',
  Healthcare: 'Healthcare',
  Marketing: 'Marketing',
  Others: 'Other',
  Productivity: 'Productivity',
  Sales: 'Sales',
  Security: 'Security',
  Web3: 'Web3',
};

const keyed = TECH.map((c) => ({ c, k: normKey(c.n) }));

/** Companies whose name starts with, or contains, what was typed. Name starts rank first. */
export function searchTech(q: string, category?: string | null, limit = 400): TechCompany[] {
  const k = normKey(q);
  const pool = category ? keyed.filter((x) => x.c.c.includes(category)) : keyed;
  if (!k) return pool.slice(0, limit).map((x) => x.c);
  const starts = pool.filter((x) => x.k.startsWith(k));
  const has = k.length >= 2 ? pool.filter((x) => !x.k.startsWith(k) && x.k.includes(k)) : [];
  return [...starts, ...has].slice(0, limit).map((x) => x.c);
}

/** Only https links from the list are opened. */
export const safeLink = (u: string | null): string | null => (u && /^https:\/\/[A-Za-z0-9.-]+(\/\S*)?$/.test(u) ? u : null);
