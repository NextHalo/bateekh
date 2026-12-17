// Receipts and community drafts. Both live only on this phone.
import type { ReceiptDraft } from '../receipt';
import { receiptFingerprint, unitPriceMinor } from '../receipt';
import type { SqlDriver } from './driver';
import { addPrice } from './repo';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- receipts ----------

export interface SavedReceipt {
  id: string;
  created_at: number;
  merchant: string | null;
  currency: string | null;
  purchased_on: string | null;
  total_minor: number | null;
  status: 'draft' | 'confirmed';
  lines: ReceiptDraft['lines'];
}

/** An earlier receipt with the same shop, day, currency, total and number of items. */
export async function findDuplicateReceipt(db: SqlDriver, d: ReceiptDraft, exceptId?: string): Promise<SavedReceipt | null> {
  const fp = receiptFingerprint(d);
  const row = await db.first<{ id: string }>('SELECT id FROM receipt_drafts WHERE fingerprint = ? AND id != ? ORDER BY created_at DESC LIMIT 1', [fp, exceptId ?? '']);
  return row ? getReceipt(db, row.id) : null;
}

export async function saveReceiptDraft(db: SqlDriver, d: ReceiptDraft, id?: string): Promise<string> {
  const rid = id ?? 'r' + uid();
  const lines = JSON.stringify(d.lines.map(({ raw, ...l }) => l)); // the raw line isn't kept
  await db.run(
    `INSERT INTO receipt_drafts (id, created_at, merchant, currency, purchased_on, lines_json, total_minor, status, fingerprint)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?)
     ON CONFLICT(id) DO UPDATE SET merchant = excluded.merchant, currency = excluded.currency, purchased_on = excluded.purchased_on,
       lines_json = excluded.lines_json, total_minor = excluded.total_minor, fingerprint = excluded.fingerprint`,
    [rid, Date.now(), d.merchant, d.currency, d.date, lines, d.totalMinor, receiptFingerprint(d)],
  );
  return rid;
}

export async function getReceipt(db: SqlDriver, id: string): Promise<SavedReceipt | null> {
  const r = await db.first<Omit<SavedReceipt, 'lines'> & { lines_json: string }>('SELECT id, created_at, merchant, currency, purchased_on, total_minor, status, lines_json FROM receipt_drafts WHERE id = ?', [id]);
  if (!r) return null;
  const { lines_json, ...rest } = r;
  return { ...rest, lines: (JSON.parse(lines_json) as SavedReceipt['lines']).map((l) => ({ ...l, raw: '' })) };
}

export async function listReceipts(db: SqlDriver): Promise<SavedReceipt[]> {
  const ids = await db.all<{ id: string }>('SELECT id FROM receipt_drafts ORDER BY created_at DESC LIMIT 100');
  const out: SavedReceipt[] = [];
  for (const { id } of ids) {
    const r = await getReceipt(db, id);
    if (r) out.push(r);
  }
  return out;
}

export async function deleteReceipt(db: SqlDriver, id: string) {
  await db.run('DELETE FROM receipt_drafts WHERE id = ?', [id]);
}

/** Saves a price for each included item whose product the person confirmed. Returns how many. */
export async function confirmReceipt(db: SqlDriver, id: string): Promise<number> {
  const r = await getReceipt(db, id);
  if (!r) throw new Error('Receipt not found');
  if (!r.currency) throw new Error('Choose the currency first');
  if (r.status === 'confirmed') return 0;
  let n = 0;
  await db.tx(async () => {
    for (const l of r.lines) {
      if (!l.include || l.match !== 'confirmed' || !l.productKey) continue;
      const unit = unitPriceMinor(l);
      if (!unit) continue;
      await addPrice(db, { productKey: l.productKey, amountMinor: unit, currency: r.currency!, place: r.merchant, observedOn: r.purchased_on, source: 'receipt', confirmed: true });
      n++;
    }
    await db.run("UPDATE receipt_drafts SET status = 'confirmed' WHERE id = ?", [id]);
  });
  return n;
}

// ---------- community drafts ----------

export type DraftKind = 'correction' | 'source' | 'alternative' | 'photo';

export interface CommunityDraft {
  id: string;
  created_at: number;
  updated_at: number;
  kind: DraftKind;
  product_key: string | null;
  barcode: string | null;
  product_name: string | null;
  brand: string | null;
  note: string;
  source_url: string | null;
  alternative: string | null;
  photo_uri: string | null;
  status: 'draft' | 'exported';
}

export async function saveDraft(db: SqlDriver, d: Partial<CommunityDraft> & Pick<CommunityDraft, 'kind'>): Promise<string> {
  const id = d.id ?? 'd' + uid();
  const now = Date.now();
  await db.run(
    `INSERT INTO community_drafts (id, created_at, updated_at, kind, product_key, barcode, product_name, brand, note, source_url, alternative, photo_uri, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')
     ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at, kind = excluded.kind, note = excluded.note, source_url = excluded.source_url,
       alternative = excluded.alternative, photo_uri = excluded.photo_uri, product_name = excluded.product_name, brand = excluded.brand, barcode = excluded.barcode`,
    [id, now, now, d.kind, d.product_key ?? null, d.barcode ?? null, d.product_name ?? null, d.brand ?? null, d.note ?? '', d.source_url ?? null, d.alternative ?? null, d.photo_uri ?? null],
  );
  return id;
}

export const listDrafts = (db: SqlDriver) => db.all<CommunityDraft>('SELECT * FROM community_drafts ORDER BY updated_at DESC');
export const getDraft = (db: SqlDriver, id: string) => db.first<CommunityDraft>('SELECT * FROM community_drafts WHERE id = ?', [id]);
export const deleteDraft = (db: SqlDriver, id: string) => db.run('DELETE FROM community_drafts WHERE id = ?', [id]);
export const markExported = (db: SqlDriver, ids: string[]) =>
  db.tx(async () => {
    for (const id of ids) await db.run("UPDATE community_drafts SET status = 'exported' WHERE id = ?", [id]);
  });

/** The text the person shares. Photos are mentioned, not attached; nothing private is added. */
export function draftsExport(ds: CommunityDraft[]) {
  return {
    format: 'bateekh-community-drafts',
    version: 1,
    exportedAt: new Date().toISOString(),
    note: 'Suggestions written on one phone. They have not been reviewed by anyone.',
    drafts: ds.map((d) => ({
      kind: d.kind,
      product: { name: d.product_name, brand: d.brand, barcode: d.barcode },
      note: d.note,
      source: d.source_url,
      alternative: d.alternative,
      hasPhoto: !!d.photo_uri,
      written: new Date(d.updated_at).toISOString().slice(0, 10),
    })),
  };
}
