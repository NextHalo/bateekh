// Watched products. When online lookups are on, bateekh re-reads watched barcodes now and then
// (when the app opens, at most every 12 hours per product, or when the person taps refresh) and
// puts meaningful changes in the inbox: new ingredients, a different ingredient result, a boycott
// listing, a new owner, or a halal label appearing or disappearing.
// Rules: a failed lookup is never a change; a field that comes back empty isn't treated as
// removed (databases lose data); the same change is only reported once.
import type { SqlDriver } from './db/driver';
import { GUEST, productKeyOf } from './db/repo';
import { assessmentOf, boycottMatchOf, certificationOf, scanBarcode, type ScanRecord } from './scan';
import { normKey } from './text/normalize';
import { halalOf } from './halal/verdict';

export const WATCH_INTERVAL_MS = 12 * 60 * 60 * 1000;

export interface Snapshot {
  ingredients: string | null;
  state: string | null;
  flagged: string[];
  boycott: string | null;
  owner: string | null;
  halalLabel: boolean | null;
  /** The halal verdict (added in 2.0 M4; older snapshots don't have it). */
  halal?: string | null;
}
export type WatchField = keyof Snapshot;

export interface WatchEvent {
  id: string;
  productKey: string;
  name: string | null;
  at: number;
  field: WatchField;
  old: unknown;
  new: unknown;
  reviewed: boolean;
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function snapshotOf(r: ScanRecord): Snapshot {
  const a = assessmentOf(r);
  const b = boycottMatchOf(r);
  return {
    ingredients: r.list?.originalText ? normKey(r.list.originalText) || null : null,
    state: a ? a.state : null,
    flagged: a ? a.findings.filter((f) => f.kind === 'flagged').map((f) => normKey(f.node.text)).sort() : [],
    boycott: b.state === 'listed' || b.state === 'no-match' ? b.state : null,
    owner: r.owner ? normKey(r.owner) || null : null,
    halalLabel: r.labels ? certificationOf(r).state === 'label-claim' : null,
    halal: halalOf(r).verdict,
  };
}

const empty = (v: unknown) => v == null || (Array.isArray(v) && v.length === 0);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Meaningful differences. Fields that are missing now are not reported as removed. */
export function diffSnapshots(old: Snapshot | null, cur: Snapshot): { field: WatchField; old: unknown; new: unknown }[] {
  if (!old) return [];
  const out: { field: WatchField; old: unknown; new: unknown }[] = [];
  for (const f of Object.keys(cur) as WatchField[]) {
    if (f === 'flagged') {
      // Only a newly flagged ingredient matters; one dropping out shows up as a state change.
      const added = cur.flagged.filter((x) => !old.flagged.includes(x));
      if (added.length) out.push({ field: f, old: old.flagged, new: cur.flagged });
      continue;
    }
    if (empty(cur[f]) || same(old[f], cur[f])) continue;
    // Field is new in this version, data went missing, or the first time there was enough to judge: not a change.
    if (f === 'halal' && (old[f] === undefined || cur[f] === 'unknown' || old[f] === 'unknown')) continue;
    if (f === 'ingredients' && empty(old[f])) continue; // first time we have text: not a change
    out.push({ field: f, old: old[f], new: cur[f] });
  }
  // One recipe change moves several of these at once. Report it once, as the most meaningful:
  // the halal verdict, then a newly flagged avoid-list item, then the check result, then the text.
  const RECIPE: WatchField[] = ['halal', 'flagged', 'state', 'ingredients'];
  const lead = RECIPE.find((f) => out.some((d) => d.field === f));
  return out.filter((d) => !RECIPE.includes(d.field) || d.field === lead);
}

// ---------- storage ----------

export async function watch(db: SqlDriver, r: ScanRecord, profile = GUEST): Promise<boolean> {
  if (!r.barcode || r.barcode.startsWith('demo-')) return false;
  await db.run(
    `INSERT INTO watches (profile_id, product_key, barcode, name, added_at, last_checked, snapshot_json)
     VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (profile_id, product_key) DO NOTHING`,
    [profile, productKeyOf(r), r.barcode, r.name, Date.now(), r.at, JSON.stringify(snapshotOf(r))],
  );
  return true;
}
export async function unwatch(db: SqlDriver, productKey: string, profile = GUEST) {
  await db.run('DELETE FROM watches WHERE profile_id = ? AND product_key = ?', [profile, productKey]);
}
export async function isWatched(db: SqlDriver, productKey: string, profile = GUEST): Promise<boolean> {
  return !!(await db.first('SELECT 1 AS x FROM watches WHERE profile_id = ? AND product_key = ?', [profile, productKey]));
}
export async function watched(db: SqlDriver, profile = GUEST) {
  return db.all<{ product_key: string; barcode: string; name: string | null; last_checked: number | null; last_error: string | null }>(
    'SELECT product_key, barcode, name, last_checked, last_error FROM watches WHERE profile_id = ? ORDER BY added_at DESC',
    [profile],
  );
}

export interface RefreshResult {
  checked: number;
  failed: number;
  newEvents: number;
}

/**
 * Re-reads watched products that are due. `lookup` is injectable for tests; errors from it
 * are recorded on the watch and never produce events.
 */
export async function refreshWatched(
  db: SqlDriver,
  opts: { now?: number; force?: boolean; lookup?: (barcode: string) => Promise<ScanRecord>; profile?: string; limit?: number } = {},
): Promise<RefreshResult> {
  const now = opts.now ?? Date.now();
  const lookup = opts.lookup ?? ((b: string) => scanBarcode(b));
  const due = await db.all<{ product_key: string; barcode: string; name: string | null; snapshot_json: string | null }>(
    `SELECT product_key, barcode, name, snapshot_json FROM watches
     WHERE profile_id = ? AND (? OR last_checked IS NULL OR last_checked <= ?) ORDER BY last_checked LIMIT ?`,
    [opts.profile ?? GUEST, opts.force ? 1 : 0, now - WATCH_INTERVAL_MS, opts.limit ?? 25],
  );
  const res: RefreshResult = { checked: 0, failed: 0, newEvents: 0 };
  for (const w of due) {
    let r: ScanRecord;
    try {
      r = await lookup(w.barcode);
    } catch (e) {
      res.failed++;
      // Throttling and lost signal leave last_checked alone so it's tried again next time.
      await db.run('UPDATE watches SET last_error = ? WHERE profile_id = ? AND product_key = ?', [String((e as any)?.kind ?? (e as any)?.name ?? 'error'), opts.profile ?? GUEST, w.product_key]);
      if ((e as any)?.kind === 'disabled' || (e as any)?.kind === 'throttled') break;
      continue;
    }
    res.checked++;
    const cur = snapshotOf(r);
    let old: Snapshot | null = null;
    try {
      old = w.snapshot_json ? JSON.parse(w.snapshot_json) : null;
    } catch {}
    await db.tx(async () => {
      for (const d of diffSnapshots(old, cur)) {
        const ins = await db.run(
          'INSERT OR IGNORE INTO watch_events (id, product_key, at, field, old_json, new_json) VALUES (?, ?, ?, ?, ?, ?)',
          [uid(), w.product_key, now, d.field, JSON.stringify(d.old), JSON.stringify(d.new)],
        );
        res.newEvents += ins.changes;
      }
      // Keep earlier values for fields that came back empty, so a gap and a refill isn't a change.
      const merged: Snapshot = { ...cur };
      if (old) for (const f of Object.keys(cur) as WatchField[]) if ((empty(cur[f]) || (f === 'halal' && cur[f] === 'unknown')) && !empty(old[f])) (merged as any)[f] = old[f];
      await db.run('UPDATE watches SET snapshot_json = ?, last_checked = ?, last_error = NULL, name = ? WHERE profile_id = ? AND product_key = ?', [
        JSON.stringify(merged), now, r.name || w.name, opts.profile ?? GUEST, w.product_key,
      ]);
    });
  }
  return res;
}

// ---------- inbox ----------

export async function inbox(db: SqlDriver, limit = 100): Promise<WatchEvent[]> {
  const rows = await db.all<any>(
    `SELECT e.id, e.product_key, e.at, e.field, e.old_json, e.new_json, e.reviewed, COALESCE(w.name, p.name) AS name
     FROM watch_events e LEFT JOIN watches w ON w.product_key = e.product_key LEFT JOIN products p ON p.key = e.product_key
     ORDER BY e.reviewed, e.at DESC LIMIT ?`,
    [limit],
  );
  const parse = (s: string | null) => {
    try {
      return s == null ? null : JSON.parse(s);
    } catch {
      return null;
    }
  };
  return rows.map((x) => ({ id: x.id, productKey: x.product_key, name: x.name, at: x.at, field: x.field, old: parse(x.old_json), new: parse(x.new_json), reviewed: !!x.reviewed }));
}
export async function unreadCount(db: SqlDriver): Promise<number> {
  return (await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM watch_events WHERE reviewed = 0'))?.n ?? 0;
}
export async function markReviewed(db: SqlDriver, id?: string) {
  if (id) await db.run('UPDATE watch_events SET reviewed = 1 WHERE id = ?', [id]);
  else await db.run('UPDATE watch_events SET reviewed = 1 WHERE reviewed = 0');
}
