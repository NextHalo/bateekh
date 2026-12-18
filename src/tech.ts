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
  /** Who listed it: the Tech for Palestine list (default) or the bateekh team. */
  by?: 'bateekh';
  /** Other names people search for, e.g. the company's apps. */
  aka?: string[];
  /** A link to evidence, for bateekh's own entries. */
  u?: string;
  c: string[];
  d: string;
  w: string | null;
  a: TechAlt[];
}

const data = raw as { name: string; url: string; commit: string; date: string; companies: TechCompany[] };
// Builds without the licensed file (tests, forks) get an empty list rather than a crash.
const companies: TechCompany[] = Array.isArray(data?.companies) ? data.companies : [];

export const TECH_LIST = { name: data?.name ?? 'Tech for Palestine', url: data?.url ?? '', date: data?.date ?? '' };
/** bateekh's own entries, always first. Not from the Tech for Palestine list, and shown as such. */
export const BATEEKH_PICKS: TechCompany[] = [
  {
    n: 'Meta',
    by: 'bateekh',
    aka: ['Facebook', 'Instagram', 'WhatsApp', 'Messenger', 'Threads'],
    c: ['Social'],
    d: 'bateekh lists Meta for its ties to Israel, and because its algorithms and account bans have hidden what is happening to Muslims and Palestinians. Human Rights Watch documented systemic censorship of Palestine content on Instagram and Facebook in 2023.',
    u: 'https://www.hrw.org/report/2023/12/21/metas-broken-promises/systemic-censorship-palestine-content-instagram-and',
    w: 'https://www.meta.com/',
    a: [{ n: 'Wahda', d: 'A Muslim-built app for messaging, social and community, with prayer times, qibla and Quran.', w: 'https://wahda.com/' }],
  },
];

export const TECH: TechCompany[] = [...BATEEKH_PICKS, ...companies.filter((c) => !BATEEKH_PICKS.some((b) => b.n.toLowerCase() === c.n.toLowerCase()))];

/** Categories in a fixed order, with how many companies each has. "Others" goes last. */
export const TECH_CATEGORIES: { id: string; n: number }[] = (() => {
  const m = new Map<string, number>();
  for (const c of TECH) for (const x of c.c) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()]
    .sort((a, b) => (a[0] === 'Social' ? -1 : b[0] === 'Social' ? 1 : a[0] === 'Others' ? 1 : b[0] === 'Others' ? -1 : b[1] - a[1]))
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
  Social: 'Social media',
  Web3: 'Web3',
};

const keyed = TECH.map((c) => ({ c, k: normKey(c.n), aka: (c.aka ?? []).map(normKey) }));

/** Companies whose name starts with, or contains, what was typed. Name starts rank first. */
export function searchTech(q: string, category?: string | null, limit = 400): TechCompany[] {
  const k = normKey(q);
  const pool = category ? keyed.filter((x) => x.c.c.includes(category)) : keyed;
  if (!k) return pool.slice(0, limit).map((x) => x.c);
  const starts = pool.filter((x) => x.k.startsWith(k) || x.aka.some((a) => a.startsWith(k)));
  const has = k.length >= 2 ? pool.filter((x) => !starts.includes(x) && (x.k.includes(k) || x.aka.some((a) => a.includes(k)))) : [];
  return [...starts, ...has].slice(0, limit).map((x) => x.c);
}

/** Only https links from the list are opened. */
export const safeLink = (u: string | null): string | null => (u && /^https:\/\/[A-Za-z0-9.-]+(\/\S*)?$/.test(u) ? u : null);
