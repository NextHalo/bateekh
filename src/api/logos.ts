// Logos for the Tech & apps list, from Wikidata (P154 "logo image") and Wikimedia Commons.
// A logo is only used when the Wikidata item's official website (P856) is the same site the
// list gives, so a different company with the same name never lends its logo.
// No other logo service is contacted, and nothing goes to the listed companies themselves.
// Results (including "none") are kept on the phone for 30 days. Off when network lookups are off.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { networkAllowed } from '../net';
import { getEntities, searchEntities } from './wikidata';

const KEY = 'bateekh:logo:v1:';
const KEEP_MS = 30 * 864e5;
const mem = new Map<string, string | null>();
const waiting = new Map<string, Promise<string | null>>();
const queue: (() => void)[] = [];
let running = 0;
const MAX_AT_ONCE = 2; // gentle on Wikidata

export const siteOf = (u: string | null): string | null => {
  if (!u) return null;
  try {
    return new URL(u).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
};

/** Commons file name → a small PNG thumbnail (Commons renders SVG logos to PNG). */
export const thumbOf = (file: string, width = 160) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=${width}`;

/** The logo URL for a company, if Wikidata has one for the same website. Already-known answers come back at once. */
export function knownLogo(name: string): string | null | undefined {
  return mem.get(name);
}

export function logoFor(name: string, website: string | null): Promise<string | null> {
  if (mem.has(name)) return Promise.resolve(mem.get(name)!);
  const w = waiting.get(name);
  if (w) return w;
  const p = new Promise<string | null>((resolve) => {
    queue.push(() => find(name, website).then(resolve, () => resolve(null)));
    pump();
  });
  waiting.set(name, p);
  p.finally(() => waiting.delete(name));
  return p;
}

function pump() {
  while (running < MAX_AT_ONCE && queue.length) {
    const job = queue.shift()!;
    running++;
    Promise.resolve()
      .then(job)
      .finally(() => {
        running--;
        pump();
      });
  }
}

async function find(name: string, website: string | null): Promise<string | null> {
  try {
    const s = await AsyncStorage.getItem(KEY + name);
    if (s) {
      const c = JSON.parse(s) as { u: string | null; at: number };
      if (Date.now() - c.at < KEEP_MS) {
        mem.set(name, c.u);
        return c.u;
      }
    }
  } catch {}
  const site = siteOf(website);
  if (!site || !networkAllowed()) return null; // not saved: try again when it can be checked
  const url = await lookup(name, site);
  mem.set(name, url);
  AsyncStorage.setItem(KEY + name, JSON.stringify({ u: url, at: Date.now() })).catch(() => {});
  return url;
}

/** Exported for tests. */
export async function lookup(name: string, site: string): Promise<string | null> {
  const cands = await searchEntities(name, 'en');
  if (!cands.length) return null;
  const ents = await getEntities(cands.map((c) => c.id), 'en', 'claims');
  for (const c of cands) {
    const claims = ents[c.id]?.claims ?? {};
    const sites = (claims.P856 ?? []).map((x: any) => siteOf(x?.mainsnak?.datavalue?.value ?? null));
    if (!sites.includes(site)) continue;
    const logo = (claims.P154 ?? []).find((x: any) => x?.rank !== 'deprecated')?.mainsnak?.datavalue?.value;
    return typeof logo === 'string' && logo.length < 240 ? thumbOf(logo) : null;
  }
  return null;
}
