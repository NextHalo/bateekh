// More products of the same kind from Open Food Facts, only when the person taps "Find more".
// Read-only and keyless. Results are candidates to judge, never recommendations by themselves.
import { OFF_USER_AGENT } from '../config';
import { getJson } from '../net';
import { recordFromProduct, type ScanRecord } from '../scan';
import { FIELDS, productFromOff } from './products';

export async function searchCategory(tag: string, opts: { market?: string | null; signal?: AbortSignal; size?: number } = {}): Promise<ScanRecord[]> {
  if (!/^[a-z]{2}:[a-z0-9-]+$/.test(tag)) return [];
  const q = new URLSearchParams({
    action: 'process',
    json: '1',
    page_size: String(opts.size ?? 40),
    sort_by: 'unique_scans_n',
    fields: FIELDS,
    tagtype_0: 'categories',
    tag_contains_0: 'contains',
    tag_0: tag,
  });
  if (opts.market) {
    q.set('tagtype_1', 'countries');
    q.set('tag_contains_1', 'contains');
    q.set('tag_1', opts.market);
  }
  const r = await getJson<{ products?: any[] }>(`https://world.openfoodfacts.org/cgi/search.pl?${q}`, { signal: opts.signal, headers: { 'User-Agent': OFF_USER_AGENT }, timeoutMs: 15000 });
  const now = Date.now();
  return (r.products ?? [])
    .filter((p) => typeof p.code === 'string' && /^\d{6,14}$/.test(p.code) && (p.product_name || p.product_name_en))
    .map((p) => recordFromProduct(productFromOff(p.code, p, now, false)));
}
