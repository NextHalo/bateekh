// Every outside request goes through here, so one setting can switch the network off,
// and failures are told apart: offline, timed out, throttled, not found or a service error.
// Only keyless public open-data reads use this (Open Food Facts, Open Prices, Wikidata).

export type NetErrorKind = 'disabled' | 'offline' | 'timeout' | 'throttled' | 'not-found' | 'service' | 'cancelled';

export class NetError extends Error {
  constructor(public kind: NetErrorKind, message?: string, public retryAfterMs?: number) {
    super(message ?? kind);
    this.name = 'NetError';
  }
}

let allowed = true;
/** The "Use the internet for lookups" setting. When off, nothing leaves the phone. */
export function setNetworkAllowed(on: boolean) {
  allowed = on;
}
export const networkAllowed = () => allowed;

/** Hosts that bateekh may contact in the local build. Anything else is refused. */
const OPEN_DATA_HOSTS = [
  'world.openfoodfacts.org',
  'world.openbeautyfacts.org',
  'world.openproductsfacts.org',
  'prices.openfoodfacts.org',
  'www.wikidata.org',
];
const extraHosts = new Set<string>();
/** Exact URL prefixes allowed on a host that is otherwise closed (e.g. only the game's functions). */
const extraPrefixes = new Set<string>();
export function allowPrefix(prefix: string) {
  extraPrefixes.add(prefix);
}
/** Legacy modules register their hosts only when their build flag is on. */
export function allowHost(host: string) {
  extraHosts.add(host);
}

// Per-host back-off after a 429, so we don't keep hammering a service that asked us to slow down.
const backoffUntil = new Map<string, number>();

export interface GetJsonOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  method?: 'GET' | 'POST';
  body?: string;
}

export async function getJson<T>(url: string, opts: GetJsonOptions = {}): Promise<T> {
  if (!allowed) throw new NetError('disabled', 'Network lookups are switched off in settings.');
  const host = new URL(url).host;
  if (!OPEN_DATA_HOSTS.includes(host) && !extraHosts.has(host) && ![...extraPrefixes].some((p) => url.startsWith(p))) throw new NetError('disabled', `Host not allowed: ${host}`);
  const until = backoffUntil.get(host) ?? 0;
  if (Date.now() < until) throw new NetError('throttled', 'Waiting before trying this service again.', until - Date.now());

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? 12000);
  try {
    const res = await fetch(url, {
      method: opts.method ?? 'GET',
      body: opts.body,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(opts.headers ?? {}) },
    });
    if (res.status === 429) {
      const ra = Number(res.headers?.get?.('retry-after')) || 60;
      backoffUntil.set(host, Date.now() + ra * 1000);
      throw new NetError('throttled', 'Too many requests.', ra * 1000);
    }
    if (res.status === 404) throw new NetError('not-found');
    if (!res.ok) {
      // Keep a short server message (e.g. "bad_nick") so callers can explain what went wrong.
      let detail = '';
      try {
        const j = await res.json();
        detail = typeof j?.message === 'string' ? j.message.slice(0, 80) : '';
      } catch {}
      throw new NetError('service', `HTTP ${res.status}${detail ? ': ' + detail : ''}`);
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof NetError) throw e;
    if (opts.signal?.aborted) throw new NetError('cancelled');
    if (timedOut) throw new NetError('timeout');
    throw new NetError('offline', String((e as Error)?.message ?? e));
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

/** Runs async jobs with at most `limit` running at once. Stops starting new jobs when cancelled. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>, signal?: AbortSignal): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      if (signal?.aborted) throw new NetError('cancelled');
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Tests only: forget back-off timers. */
export function __resetNet() {
  backoffUntil.clear();
  allowed = true;
}
