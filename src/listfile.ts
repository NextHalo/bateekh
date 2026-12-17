// Household shopping list files: a small, versioned JSON format the person can send through any
// app (WhatsApp, email, AirDrop) and import on another phone. Nothing syncs: each import is a
// one-off copy, previewed first, with a choice for items already on the list.
import { normWords } from './text/normalize';

export const LIST_FORMAT = 'bateekh-list';
export const LIST_VERSION = 1;

export interface ListFileItem {
  label: string;
  quantity: number;
  unit: string | null;
  barcode: string | null;
}
export interface ListFile {
  format: typeof LIST_FORMAT;
  version: number;
  name: string;
  exportedAt: string;
  items: ListFileItem[];
}

export function exportListFile(name: string, items: { label: string; quantity: number; unit: string | null; product_key?: string | null }[], now = new Date()): string {
  const file: ListFile = {
    format: LIST_FORMAT,
    version: LIST_VERSION,
    name,
    exportedAt: now.toISOString(),
    items: items.map((i) => ({ label: i.label, quantity: i.quantity, unit: i.unit, barcode: i.product_key?.startsWith('b:') ? i.product_key.slice(2).split('|')[0] : null })),
  };
  return JSON.stringify(file, null, 1);
}

export type ParseError = 'not-json' | 'not-a-list' | 'newer-version' | 'empty' | 'too-big';
export interface Parsed {
  ok: true;
  name: string;
  exportedAt: string | null;
  items: ListFileItem[];
  /** Rows that were skipped because they were malformed. */
  skipped: number;
}

export function parseListFile(text: string): Parsed | { ok: false; error: ParseError } {
  if (text.length > 1_000_000) return { ok: false, error: 'too-big' };
  let doc: any;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not-json' };
  }
  if (!doc || doc.format !== LIST_FORMAT || !Array.isArray(doc.items)) return { ok: false, error: 'not-a-list' };
  if (typeof doc.version !== 'number' || doc.version > LIST_VERSION) return { ok: false, error: 'newer-version' };
  const items: ListFileItem[] = [];
  let skipped = 0;
  for (const it of doc.items.slice(0, 500)) {
    const label = typeof it?.label === 'string' ? it.label.trim().slice(0, 120) : '';
    const q = Number(it?.quantity ?? 1);
    if (!label || !(q > 0) || q > 9999) {
      skipped++;
      continue;
    }
    const barcode = typeof it.barcode === 'string' && /^\d{6,14}$/.test(it.barcode) ? it.barcode : null;
    items.push({ label, quantity: q, unit: typeof it.unit === 'string' ? it.unit.slice(0, 12) : null, barcode });
  }
  skipped += Math.max(0, doc.items.length - 500);
  if (!items.length) return { ok: false, error: 'empty' };
  return { ok: true, name: typeof doc.name === 'string' && doc.name.trim() ? doc.name.trim().slice(0, 80) : 'Imported list', exportedAt: typeof doc.exportedAt === 'string' ? doc.exportedAt : null, items, skipped };
}

export type DuplicateChoice = 'skip' | 'add-quantity' | 'keep-both';
const same = (a: { label: string; barcode?: string | null }, b: { label: string; barcode?: string | null }) =>
  (a.barcode && b.barcode && a.barcode === b.barcode) || normWords(a.label) === normWords(b.label);

/** What an import would do to an existing list. Duplicates inside the file itself are merged first. */
export function planImport(
  existing: { id: string; label: string; quantity: number; unit: string | null; barcode: string | null }[],
  incoming: ListFileItem[],
  choice: DuplicateChoice,
): { add: ListFileItem[]; bump: { id: string; quantity: number }[]; duplicates: number } {
  const merged: ListFileItem[] = [];
  for (const it of incoming) {
    const m = merged.find((x) => same(x, it) && x.unit === it.unit);
    if (m) m.quantity += it.quantity;
    else merged.push({ ...it });
  }
  const add: ListFileItem[] = [];
  const bump: { id: string; quantity: number }[] = [];
  let duplicates = 0;
  for (const it of merged) {
    const ex = existing.find((e) => same(e, it));
    if (!ex) {
      add.push(it);
      continue;
    }
    duplicates++;
    if (choice === 'keep-both') add.push(it);
    else if (choice === 'add-quantity') {
      // Only add up quantities in the same unit; otherwise keep both rather than guess a conversion.
      if (ex.unit === it.unit) bump.push({ id: ex.id, quantity: ex.quantity + it.quantity });
      else add.push(it);
    }
  }
  return { add, bump, duplicates };
}

/** Plain text for the share sheet. Ticked items are marked; no private notes are included. */
export function listShareText(name: string, items: { label: string; quantity: number; unit: string | null; checked: number }[]): string {
  return [name, ...items.map((i) => `${i.checked ? '☑' : '☐'} ${i.label}${i.quantity !== 1 || i.unit ? ` × ${i.quantity}${i.unit ? ' ' + i.unit : ''}` : ''}`)].join('\n');
}
