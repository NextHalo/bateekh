import { activity } from '../activity';
// Everything the app stores on the phone, behind typed functions. Parameterised queries only.
// Product identity (products) is separate from what happened (scan_events), so the pantry and
// lists keep working when scan history is cleared.
import type { ScanRecord } from '../scan';
import { normKey } from '../text/normalize';
import type { SqlDriver } from './driver';

export const GUEST = 'guest';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** FNV-1a, enough to tell versions of a product's evidence apart. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

/** Stable identity: barcode + market (+ variant), or brand + name for products without a barcode. */
export function productKeyOf(r: Pick<ScanRecord, 'barcode' | 'brand' | 'name' | 'countries'> & { variant?: string | null }): string {
  if (r.barcode) return `b:${r.barcode}|${r.countries?.[0] ?? ''}|${r.variant ?? ''}`;
  return `n:${normKey(r.brand ?? '')}|${normKey(r.name)}`;
}

// ---------- products & scans ----------

export async function saveScan(db: SqlDriver, r: ScanRecord, profile = GUEST): Promise<{ productKey: string; newVersion: boolean }> {
  const key = productKeyOf(r);
  let newVersion = false;
  await db.tx(async () => {
    await db.run(
      `INSERT INTO products (key, barcode, market, variant, name, name_key, brand, brand_key, owner, quantity, product_type, category, image_url, source_json, updated_at)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET name = excluded.name, name_key = excluded.name_key, brand = excluded.brand, brand_key = excluded.brand_key,
         owner = excluded.owner, quantity = excluded.quantity, product_type = excluded.product_type, category = excluded.category,
         image_url = COALESCE(excluded.image_url, products.image_url), source_json = excluded.source_json, updated_at = excluded.updated_at`,
      [key, r.barcode, r.countries?.[0] ?? null, r.name, normKey(r.name), r.brand, normKey(r.brand), r.owner ?? null, r.quantity ?? null, r.productType ?? null, r.category, r.imageUrl, r.source ? JSON.stringify(r.source) : null, r.at],
    );
    if (r.list) {
      const ingredients = JSON.stringify(r.list.originalText ?? '');
      const labels = JSON.stringify(r.labels ?? []);
      const h = hash(ingredients + '|' + labels + '|' + (r.owner ?? ''));
      const res = await db.run(
        'INSERT OR IGNORE INTO product_versions (product_key, fetched_at, hash, ingredients_json, labels_json, owner) VALUES (?, ?, ?, ?, ?, ?)',
        [key, r.source?.retrievedAt ?? r.at, h, ingredients, labels, r.owner ?? null],
      );
      newVersion = res.changes > 0;
    }
    await db.run(
      'INSERT OR IGNORE INTO scan_events (id, profile_id, product_key, at, kind, record_json, kept_minor, kept_currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [r.id, profile, key, r.at, r.kind ?? 'barcode', JSON.stringify(r), r.kept != null ? Math.round(r.kept * 100) : null, r.kept != null ? 'AUD' : null],
    );
  });
  return { productKey: key, newVersion };
}

export async function recentScans(db: SqlDriver, profile = GUEST, limit = 100): Promise<ScanRecord[]> {
  const rows = await db.all<{ record_json: string; kept_minor: number | null }>(
    'SELECT record_json, kept_minor FROM scan_events WHERE profile_id = ? AND hidden = 0 ORDER BY at DESC LIMIT ?',
    [profile, limit],
  );
  return rows.map((x) => {
    const r = JSON.parse(x.record_json) as ScanRecord;
    if (x.kept_minor != null) r.kept = x.kept_minor / 100;
    return r;
  });
}

export async function countScans(db: SqlDriver, profile = GUEST): Promise<number> {
  return (await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM scan_events WHERE profile_id = ?', [profile]))?.n ?? 0;
}

/** Records the estimated value of a product the person put back (A$). Not a saving. */
export async function setKept(db: SqlDriver, scanId: string, aud: number): Promise<void> {
  const row = await db.first<{ record_json: string }>('SELECT record_json FROM scan_events WHERE id = ?', [scanId]);
  if (!row) return;
  const r = JSON.parse(row.record_json) as ScanRecord;
  r.kept = aud;
  await db.run('UPDATE scan_events SET kept_minor = ?, kept_currency = ?, record_json = ? WHERE id = ?', [Math.round(aud * 100), 'AUD', JSON.stringify(r), scanId]);
}

/** Updates the stored record (e.g. sync flags). */
export async function updateScan(db: SqlDriver, r: ScanRecord): Promise<void> {
  await db.run('UPDATE scan_events SET record_json = ? WHERE id = ?', [JSON.stringify(r), r.id]);
}

/** Clears scan history only. Products, pantry and lists stay. */
export async function clearHistory(db: SqlDriver, profile = GUEST): Promise<number> {
  return (await db.run('DELETE FROM scan_events WHERE profile_id = ?', [profile])).changes;
}

export async function productVersions(db: SqlDriver, productKey: string) {
  return db.all<{ fetched_at: number; hash: string; ingredients_json: string; labels_json: string; owner: string | null }>(
    'SELECT fetched_at, hash, ingredients_json, labels_json, owner FROM product_versions WHERE product_key = ? ORDER BY fetched_at DESC',
    [productKey],
  );
}

// ---------- pantry ----------

export interface PantryItem {
  id: string;
  product_key: string;
  name: string;
  brand: string | null;
  quantity: number;
  unit: string | null;
  category: string | null;
  favourite: number;
  expiry: string | null;
  low_stock: number | null;
  notes: string | null;
  preferred_swap: string | null;
  watch: number;
  added_at: number;
}

export async function addToPantry(db: SqlDriver, productKey: string, profile = GUEST, opts: Partial<Pick<PantryItem, 'quantity' | 'unit' | 'category'>> = {}): Promise<string> {
  activity('pantry1');
  const existing = await db.first<{ id: string }>('SELECT id FROM pantry WHERE profile_id = ? AND product_key = ?', [profile, productKey]);
  if (existing) {
    await db.run('UPDATE pantry SET deleted_at = NULL, quantity = COALESCE(?, quantity) WHERE id = ?', [opts.quantity ?? null, existing.id]);
    return existing.id;
  }
  const id = uid();
  await db.run('INSERT INTO pantry (id, profile_id, product_key, quantity, unit, category, added_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    id, profile, productKey, opts.quantity ?? 1, opts.unit ?? null, opts.category ?? null, Date.now(),
  ]);
  return id;
}

export async function listPantry(db: SqlDriver, profile = GUEST): Promise<PantryItem[]> {
  return db.all<PantryItem>(
    `SELECT p.id, p.product_key, COALESCE(pr.name, '') AS name, pr.brand, p.quantity, p.unit, COALESCE(p.category, pr.category) AS category,
            p.favourite, p.expiry, p.low_stock, p.notes, p.preferred_swap, p.watch, p.added_at
       FROM pantry p LEFT JOIN products pr ON pr.key = p.product_key
      WHERE p.profile_id = ? AND p.deleted_at IS NULL
      ORDER BY p.favourite DESC, p.added_at DESC`,
    [profile],
  );
}

const PANTRY_FIELDS = ['quantity', 'unit', 'category', 'favourite', 'expiry', 'low_stock', 'notes', 'preferred_swap', 'watch'] as const;
export async function updatePantry(db: SqlDriver, id: string, patch: Partial<Pick<PantryItem, (typeof PANTRY_FIELDS)[number]>>): Promise<void> {
  const keys = PANTRY_FIELDS.filter((k) => k in patch);
  if (!keys.length) return;
  await db.run(`UPDATE pantry SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...keys.map((k) => (patch as any)[k] ?? null), id]);
}

/** Soft delete, so it can be undone. */
export async function removeFromPantry(db: SqlDriver, id: string): Promise<void> {
  await db.run('UPDATE pantry SET deleted_at = ? WHERE id = ?', [Date.now(), id]);
}
export async function undoRemoveFromPantry(db: SqlDriver, id: string): Promise<void> {
  await db.run('UPDATE pantry SET deleted_at = NULL WHERE id = ?', [id]);
}

// ---------- shopping lists ----------

export interface ListItem {
  id: string;
  list_id: string;
  product_key: string | null;
  label: string;
  quantity: number;
  unit: string | null;
  checked: number;
  position: number;
  substitute_key: string | null;
}

export async function createList(db: SqlDriver, name: string, profile = GUEST): Promise<string> {
  const id = uid();
  await db.run('INSERT INTO lists (id, profile_id, name, created_at) VALUES (?, ?, ?, ?)', [id, profile, name.trim().slice(0, 80) || 'List', Date.now()]);
  return id;
}

export async function lists(db: SqlDriver, profile = GUEST) {
  return db.all<{ id: string; name: string; created_at: number; total: number; done: number }>(
    `SELECT l.id, l.name, l.created_at, COUNT(i.id) AS total, COALESCE(SUM(i.checked), 0) AS done
       FROM lists l LEFT JOIN list_items i ON i.list_id = l.id
      WHERE l.profile_id = ? AND l.archived = 0 GROUP BY l.id ORDER BY l.created_at DESC`,
    [profile],
  );
}

export async function addListItem(db: SqlDriver, listId: string, item: { label: string; productKey?: string | null; quantity?: number; unit?: string | null }): Promise<string> {
  activity('list1');
  const id = uid();
  const pos = (await db.first<{ p: number | null }>('SELECT MAX(position) AS p FROM list_items WHERE list_id = ?', [listId]))?.p ?? -1;
  await db.run('INSERT INTO list_items (id, list_id, product_key, label, quantity, unit, position) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    id, listId, item.productKey ?? null, item.label.trim().slice(0, 120), item.quantity ?? 1, item.unit ?? null, pos + 1,
  ]);
  return id;
}

export async function listItems(db: SqlDriver, listId: string): Promise<ListItem[]> {
  return db.all<ListItem>('SELECT * FROM list_items WHERE list_id = ? ORDER BY position', [listId]);
}

export async function setChecked(db: SqlDriver, itemId: string, checked: boolean) {
  await db.run('UPDATE list_items SET checked = ? WHERE id = ?', [checked ? 1 : 0, itemId]);
}

export async function removeListItem(db: SqlDriver, itemId: string) {
  await db.run('DELETE FROM list_items WHERE id = ?', [itemId]);
}

/** Moves one item to a new position, shifting the others. */
export async function moveListItem(db: SqlDriver, listId: string, itemId: string, to: number) {
  await db.tx(async () => {
    const ids = (await listItems(db, listId)).map((i) => i.id).filter((x) => x !== itemId);
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, itemId);
    for (let i = 0; i < ids.length; i++) await db.run('UPDATE list_items SET position = ? WHERE id = ?', [i, ids[i]]);
  });
}

export async function getPantryItem(db: SqlDriver, id: string): Promise<PantryItem | null> {
  return db.first<PantryItem>(
    `SELECT p.id, p.product_key, COALESCE(pr.name, '') AS name, pr.brand, p.quantity, p.unit, COALESCE(p.category, pr.category) AS category,
            p.favourite, p.expiry, p.low_stock, p.notes, p.preferred_swap, p.watch, p.added_at
       FROM pantry p LEFT JOIN products pr ON pr.key = p.product_key WHERE p.id = ?`,
    [id],
  );
}
export async function pantryItemFor(db: SqlDriver, productKey: string, profile = GUEST): Promise<string | null> {
  return (await db.first<{ id: string }>('SELECT id FROM pantry WHERE profile_id = ? AND product_key = ? AND deleted_at IS NULL', [profile, productKey]))?.id ?? null;
}
/** The newest saved scan of a product (to open its result or judge it). */
export async function latestScanFor(db: SqlDriver, productKey: string): Promise<ScanRecord | null> {
  const row = await db.first<{ record_json: string }>('SELECT record_json FROM scan_events WHERE product_key = ? ORDER BY at DESC LIMIT 1', [productKey]);
  try {
    return row ? (JSON.parse(row.record_json) as ScanRecord) : null;
  } catch {
    return null;
  }
}

// ---------- list editing ----------

export async function renameList(db: SqlDriver, id: string, name: string) {
  await db.run('UPDATE lists SET name = ? WHERE id = ?', [name.trim().slice(0, 80) || 'List', id]);
}
export async function archiveList(db: SqlDriver, id: string, archived = true) {
  await db.run('UPDATE lists SET archived = ? WHERE id = ?', [archived ? 1 : 0, id]);
}
export async function getList(db: SqlDriver, id: string) {
  return db.first<{ id: string; name: string; created_at: number; archived: number }>('SELECT id, name, created_at, archived FROM lists WHERE id = ?', [id]);
}
export async function updateListItem(db: SqlDriver, itemId: string, patch: { label?: string; quantity?: number; unit?: string | null; substitute_key?: string | null; product_key?: string | null }) {
  const keys = (['label', 'quantity', 'unit', 'substitute_key', 'product_key'] as const).filter((k) => k in patch);
  if (!keys.length) return;
  if (patch.quantity != null && !(patch.quantity > 0)) throw new Error('Quantity must be more than 0');
  await db.run(`UPDATE list_items SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...keys.map((k) => (patch as any)[k] ?? null), itemId]);
}
/** "Repeat last shop": a new list with the same items, all unticked. */
export async function repeatList(db: SqlDriver, id: string, name: string, profile = GUEST): Promise<string> {
  return db.tx(async () => {
    const newId = await createList(db, name, profile);
    for (const i of await listItems(db, id)) await addListItem(db, newId, { label: i.label, productKey: i.product_key, quantity: i.quantity, unit: i.unit });
    return newId;
  });
}
export async function restoreListItem(db: SqlDriver, item: ListItem) {
  await db.run('INSERT OR REPLACE INTO list_items (id, list_id, product_key, label, quantity, unit, checked, position, substitute_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
    item.id, item.list_id, item.product_key, item.label, item.quantity, item.unit, item.checked, item.position, item.substitute_key,
  ]);
}
/** Latest confirmed price per product key (for remaining totals). Only real observations. */
export async function latestPrices(db: SqlDriver, keys: string[]): Promise<Map<string, { amount_minor: number; currency: string }>> {
  const out = new Map<string, { amount_minor: number; currency: string }>();
  for (const k of keys) {
    const r = await db.first<{ amount_minor: number; currency: string }>('SELECT amount_minor, currency FROM price_observations WHERE product_key = ? ORDER BY COALESCE(observed_on, created_at) DESC LIMIT 1', [k]);
    if (r) out.set(k, r);
  }
  return out;
}

// ---------- household profiles (same phone, no accounts) ----------

export interface ProfilePrefs {
  avoid?: string[];
  dietary?: string[];
}
export interface HouseholdProfile {
  id: string;
  name: string;
  prefs: ProfilePrefs;
}
export async function householdProfiles(db: SqlDriver): Promise<HouseholdProfile[]> {
  const rows = await db.all<{ id: string; name: string; prefs_json: string }>('SELECT id, name, prefs_json FROM profiles ORDER BY created_at');
  return rows.map((r) => {
    let prefs: ProfilePrefs = {};
    try {
      prefs = JSON.parse(r.prefs_json) ?? {};
    } catch {}
    return { id: r.id, name: r.name, prefs };
  });
}
export async function saveHouseholdProfile(db: SqlDriver, p: { id?: string; name: string; prefs: ProfilePrefs }): Promise<string> {
  const name = p.name.trim().slice(0, 40);
  if (!name) throw new Error('A name is needed');
  const prefs = JSON.stringify({ avoid: (p.prefs.avoid ?? []).slice(0, 200), dietary: (p.prefs.dietary ?? []).slice(0, 20) });
  if (p.id) {
    await db.run('UPDATE profiles SET name = ?, prefs_json = ? WHERE id = ?', [name, prefs, p.id]);
    return p.id;
  }
  const id = 'p' + uid();
  await db.run('INSERT INTO profiles (id, name, prefs_json, created_at) VALUES (?, ?, ?, ?)', [id, name, prefs, Date.now()]);
  return id;
}
export async function deleteHouseholdProfile(db: SqlDriver, id: string) {
  if (id === GUEST) return;
  await db.run('DELETE FROM profiles WHERE id = ?', [id]);
}

// ---------- prices ----------

export interface PriceObs {
  productKey: string;
  amountMinor: number;
  currency: string;
  packQuantity?: number | null;
  packUnit?: string | null;
  place?: string | null;
  observedOn?: string | null;
  source: 'user' | 'open-prices' | 'receipt';
  confirmed?: boolean;
}

export async function addPrice(db: SqlDriver, p: PriceObs): Promise<string> {
  if (!Number.isInteger(p.amountMinor) || p.amountMinor <= 0) throw new Error('Price must be a positive whole number of minor units');
  if (!/^[A-Z]{3}$/.test(p.currency)) throw new Error('Currency must be a 3-letter code');
  const id = uid();
  await db.run(
    'INSERT INTO price_observations (id, product_key, amount_minor, currency, pack_quantity, pack_unit, place, observed_on, source, confirmed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, p.productKey, p.amountMinor, p.currency, p.packQuantity ?? null, p.packUnit ?? null, p.place ?? null, p.observedOn ?? null, p.source, p.confirmed ? 1 : 0, Date.now()],
  );
  return id;
}

export async function pricesFor(db: SqlDriver, productKey: string) {
  return db.all<{ amount_minor: number; currency: string; pack_quantity: number | null; pack_unit: string | null; place: string | null; observed_on: string | null; source: string }>(
    'SELECT amount_minor, currency, pack_quantity, pack_unit, place, observed_on, source FROM price_observations WHERE product_key = ? ORDER BY observed_on DESC, created_at DESC',
    [productKey],
  );
}

// ---------- achievements ----------

/** True only the first time; giving the same achievement again does nothing. */
export async function grantAchievement(db: SqlDriver, id: string, profile = GUEST): Promise<boolean> {
  return (await db.run('INSERT OR IGNORE INTO achievements (profile_id, id, earned_at) VALUES (?, ?, ?)', [profile, id, Date.now()])).changes > 0;
}

// ---------- local search (no network, no per-keystroke requests) ----------

export async function searchProducts(db: SqlDriver, q: string, limit = 20) {
  const k = normKey(q);
  if (k.length < 2) return [];
  return db.all<{ key: string; name: string; brand: string | null; barcode: string | null }>(
    `SELECT key, name, brand, barcode FROM products
      WHERE barcode = ? OR name_key LIKE ? OR brand_key LIKE ?
      ORDER BY (barcode = ?) DESC, (name_key = ?) DESC, updated_at DESC LIMIT ?`,
    [q.replace(/\D/g, '') || '-', `%${k}%`, `${k}%`, q.replace(/\D/g, '') || '-', k, limit],
  );
}

// ---------- export / delete ----------

/** Everything stored for a profile, as JSON the person can keep. */
export async function exportData(db: SqlDriver, profile = GUEST) {
  const [scans, pantry, listRows, prices, achievements] = await Promise.all([
    db.all('SELECT id, product_key, at, kind, kept_minor, kept_currency, record_json FROM scan_events WHERE profile_id = ? ORDER BY at', [profile]),
    listPantry(db, profile),
    db.all('SELECT l.id, l.name, l.created_at, i.label, i.quantity, i.unit, i.checked, i.position, i.product_key FROM lists l LEFT JOIN list_items i ON i.list_id = l.id WHERE l.profile_id = ? ORDER BY l.created_at, i.position', [profile]),
    db.all('SELECT * FROM price_observations ORDER BY created_at'),
    db.all('SELECT id, earned_at FROM achievements WHERE profile_id = ?', [profile]),
  ]);
  return { format: 'bateekh-export', version: 1, exportedAt: new Date().toISOString(), profile, scans, pantry, lists: listRows, prices, achievements };
}

/** Deletes everything stored on this phone (all profiles). */
export async function deleteAllData(db: SqlDriver) {
  await db.tx(async () => {
    for (const t of ['list_items', 'lists', 'pantry', 'scan_events', 'product_versions', 'products', 'price_observations', 'watch_events', 'watches', 'achievements', 'receipt_drafts', 'community_drafts']) {
      await db.run(`DELETE FROM ${t}`);
    }
    await db.run("DELETE FROM profiles WHERE id <> 'guest'");
    await db.run("DELETE FROM meta WHERE key <> 'legacy_v2_migrated'");
  });
}
