// Reads pasted receipt text on the phone. Nothing is uploaded.
// It finds the shop, date, currency, item lines (with quantity), discounts and the total.
// Card, payment and loyalty lines are dropped and never stored.
// The result is a draft: the person reviews it, and only prices they confirm are saved.
import { minorDigits } from './money';
import { normKey } from './text/normalize';

export type LineKind = 'item' | 'discount';
export type MatchState = 'none' | 'suggested' | 'ambiguous' | 'confirmed';

export interface ReceiptLine {
  id: string;
  raw: string;
  name: string;
  qty: number;
  amountMinor: number; // what the line costs in total; negative for discounts
  kind: LineKind;
  include: boolean;
  productKey: string | null;
  productName: string | null;
  match: MatchState;
}

export type ReceiptWarning = 'no-total' | 'no-date' | 'no-currency' | 'date-ambiguous' | 'no-items';

export interface ReceiptDraft {
  merchant: string | null;
  currency: string | null;
  date: string | null; // YYYY-MM-DD
  lines: ReceiptLine[];
  totalMinor: number | null;
  /** How many lines were left out because they held card, payment or loyalty details. */
  privateLinesDropped: number;
  warnings: ReceiptWarning[];
}

const CODES = ['AUD', 'USD', 'EUR', 'GBP', 'NZD', 'CAD', 'MYR', 'SGD', 'IDR', 'AED', 'SAR', 'BHD', 'QAR', 'KWD', 'OMR', 'JOD', 'TRY', 'PKR', 'INR', 'ZAR', 'EGP'];
const SYMBOLS: [RegExp, string][] = [
  [/£/, 'GBP'],
  [/€/, 'EUR'],
  [/₺/, 'TRY'],
  [/\bRM\s?\d/, 'MYR'],
  [/\bRp\.?\s?\d/, 'IDR'],
  [/د\.ب|\bBD\s?\d/, 'BHD'],
  [/د\.إ|\bDhs?\b/i, 'AED'],
  [/ر\.س|\bSR\s?\d/, 'SAR'],
  [/₨|\bRs\.?\s?\d/, 'PKR'],
];
const DOLLARS = ['AUD', 'USD', 'NZD', 'CAD', 'SGD'];

// Card, payment, loyalty and terminal details. Matched lines are dropped entirely.
const PRIVATE =
  /\b(visa|master\s?card|amex|american express|mada|benefit pay|debit|credit|card|approval|approved|auth(?:orisation|orization)?|terminal|tid|mid|rrn|stan|aid|contactless|tap|chip|pin|tendered|change due|change|cash|paid|payment|eftpos|apple pay|google pay|loyalty|member(?:ship)?|points|rewards|clubcard|flybuys|nectar|account|acct|iban|ref(?:erence)?\s?no)\b|[*x]{3,}\s?\d{2,}/i;
const TOTAL = /\b(grand total|total due|amount due|balance due|to pay|net total|total)\b|الإجمالي|المجموع|\btoplam\b|\bjumlah\b|\btotal\b/i;
const NOT_TOTAL = /\b(sub\s?-?total|total (?:savings?|items?|qty|quantity|discount)|items? total)\b/i;
const SKIP = /\b(sub\s?-?total|vat|gst|tax|tva|mwst|kdv|ppn|sst|rounding|round off|items? sold|no\.? of items|qty total)\b|ضريبة/i;
const DISCOUNT = /\b(discount|disc|saving|savings|promo|offer|coupon|voucher|deal|member price|less)\b|خصم|\bindirim\b|\bdiskaun\b|\bdiskon\b|\bpotongan\b/i;
const HEADERISH = /\b(tel|phone|fax|vat\s?(?:no|reg|number)|trn|abn|gst\s?no|cr\s?no|www\.|\.com|invoice|receipt|tax invoice|cashier|till|store\s?#|branch|order\s?#|table)\b/i;

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

let seq = 0;
const lineId = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Finds the currency named on the receipt, or falls back to the person's currency for a bare "$". */
export function detectCurrencyIn(text: string, fallback?: string | null): string | null {
  const up = text.toUpperCase();
  for (const c of CODES) if (new RegExp(`\\b${c}\\b`).test(up)) return c;
  for (const [re, c] of SYMBOLS) if (re.test(text)) return c;
  if (/\$/.test(text)) return fallback && DOLLARS.includes(fallback) ? fallback : null;
  return null;
}

/** Reads a printed amount like "4.250", "1,234.50", "3,99" or "-0.50" into minor units. */
export function amountToMinor(s: string, currency: string | null): number | null {
  const digits = minorDigits(currency ?? 'AUD');
  let t = s.replace(/[^\d.,-]/g, '');
  const neg = t.includes('-');
  t = t.replace(/-/g, '');
  if (!t) return null;
  const lastSep = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  let whole = t;
  let frac = '';
  if (lastSep >= 0) {
    const after = t.slice(lastSep + 1);
    // Two decimals is a price; three is a price only in 3-decimal currencies (BHD, KWD, OMR, JOD),
    // otherwise it's a thousands separator ("1,250" in AUD is 1250).
    if (after.length >= 1 && (after.length <= 2 || (after.length === 3 && digits === 3))) {
      whole = t.slice(0, lastSep);
      frac = after;
    }
  }
  whole = whole.replace(/[.,]/g, '');
  if (!/^\d*$/.test(whole) || !/^\d*$/.test(frac) || (whole === '' && frac === '')) return null;
  if (frac.length > digits) return null; // more decimals than the currency allows: not an amount
  const v = parseInt(whole || '0', 10) * 10 ** digits + parseInt((frac + '000').slice(0, digits) || '0', 10);
  return neg ? -v : v;
}

// An amount at the end of a line, optionally with a currency and a trailing minus.
const TRAILING = /(-?\s?(?:[A-Z]{2,3}|[$£€₺]|RM|Rp)?\s?-?\d{1,3}(?:[ ,.]\d{3})*(?:[.,]\d{1,3})|-?\s?(?:[A-Z]{3}|[$£€₺]|RM|Rp)?\s?-?\d+)\s*(-)?\s*[A-Z*]?\s*$/;

function trailingAmount(line: string, currency: string | null): { minor: number; rest: string } | null {
  const m = line.match(TRAILING);
  if (!m || m.index === undefined) return null;
  const raw = m[1];
  const hasDecimal = /[.,]\d{1,3}\s*$/.test(raw.trim());
  // Without a decimal point only accept it for currencies with no minor unit (IDR), so
  // barcodes, phone numbers and item codes aren't read as prices.
  if (!hasDecimal && minorDigits(currency ?? 'AUD') !== 0) return null;
  if (!hasDecimal && raw.replace(/\D/g, '').length > 9) return null;
  let minor = amountToMinor(raw, currency);
  if (minor === null) return null;
  if (m[2] === '-') minor = -Math.abs(minor);
  return { minor, rest: line.slice(0, m.index).trim() };
}

// "2 x 1.50", "2 @ 1.50", "2X", "QTY 2", "x2"
const QTY = /(?:^|\s)(\d{1,3})\s?(?:x|@|×)\s?(?:\d|$)|\bqty\s?:?\s?(\d{1,3})\b|(?:^|\s)[x×](\d{1,3})\b/i;

function qtyIn(s: string): { qty: number; rest: string } {
  const m = s.match(QTY);
  if (!m) return { qty: 1, rest: s };
  const q = parseInt(m[1] ?? m[2] ?? m[3], 10);
  if (!q || q > 999) return { qty: 1, rest: s };
  // Drop "2 x 1.50" (the unit price) from the name.
  const rest = s.replace(/(?:^|\s)\d{1,3}\s?(?:x|@|×)\s?[\d.,]*/i, ' ').replace(/\bqty\s?:?\s?\d{1,3}\b/i, ' ').replace(/(?:^|\s)[x×]\d{1,3}\b/i, ' ');
  return { qty: q, rest: rest.replace(/\s+/g, ' ').trim() };
}

const letters = (s: string) => (s.match(/\p{L}/gu) ?? []).length;

function cleanName(s: string): string {
  return s
    .replace(/^[\s\d#*.-]{0,6}(?=\p{L})/u, '') // item numbers in front
    .replace(/\b\d{8,14}\b/g, '') // barcodes
    .replace(/[|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Reads a date and says whether day and month could be swapped. */
export function findDate(text: string, currency: string | null): { date: string | null; ambiguous: boolean } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = (y: number) => (y < 100 ? 2000 + y : y);
  const ok = (y: number, mo: number, d: number) => mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100;
  let m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m && ok(+m[1], +m[2], +m[3])) return { date: `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`, ambiguous: false };
  m = text.match(/\b(\d{1,2})\s?[-/ ]?\s?(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s?[-/ ,]?\s?(\d{2,4})\b/i);
  if (m) {
    const y = year(+m[3]);
    const mo = MONTHS[m[2].toLowerCase()];
    if (ok(y, mo, +m[1])) return { date: `${y}-${pad(mo)}-${pad(+m[1])}`, ambiguous: false };
  }
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    const y = year(+m[3]);
    if (a > 12 && ok(y, b, a)) return { date: `${y}-${pad(b)}-${pad(a)}`, ambiguous: false };
    if (b > 12 && ok(y, a, b)) return { date: `${y}-${pad(a)}-${pad(b)}`, ambiguous: false };
    if (ok(y, b, a)) {
      // Both readings work. US receipts write month first; elsewhere day first.
      const us = currency === 'USD';
      const [mo, d] = us ? [a, b] : [b, a];
      return { date: `${y}-${pad(mo)}-${pad(d)}`, ambiguous: a !== b };
    }
  }
  return { date: null, ambiguous: false };
}

export function parseReceipt(text: string, fallbackCurrency?: string | null): ReceiptDraft {
  const rows = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/\t/g, ' ').replace(/\s{2,}/g, '  ').trim())
    .filter(Boolean);
  const currency = detectCurrencyIn(text, fallbackCurrency);
  const { date, ambiguous } = findDate(text, currency);
  const warnings: ReceiptWarning[] = [];
  let merchant: string | null = null;
  let totalMinor: number | null = null;
  let dropped = 0;
  const lines: ReceiptLine[] = [];
  let pendingName: string | null = null;
  let seenItem = false;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (PRIVATE.test(row)) {
      dropped++;
      pendingName = null;
      continue;
    }
    const amt = trailingAmount(row, currency);

    if (TOTAL.test(row) && !NOT_TOTAL.test(row)) {
      if (amt && amt.minor > 0) totalMinor = amt.minor; // the last "total" line wins (grand total)
      pendingName = null;
      continue;
    }
    if (SKIP.test(row)) {
      pendingName = null;
      continue;
    }

    if (!amt) {
      // A name on its own line, with the quantity and price on the next.
      if (!merchant && !seenItem && i < 5 && letters(row) >= 3 && !HEADERISH.test(row) && !findDate(row, currency).date && letters(row) >= row.replace(/\s/g, '').length * 0.5) {
        merchant = row.replace(/\s+/g, ' ').trim();
        continue;
      }
      pendingName = letters(row) >= 2 && !HEADERISH.test(row) && !findDate(row, currency).date ? row : null;
      continue;
    }

    let rest = amt.rest;
    if (letters(rest) < 2 && pendingName) rest = `${pendingName} ${rest}`;
    pendingName = null;
    if (HEADERISH.test(rest) || findDate(rest, currency).date) continue;
    if (letters(rest) < 2) continue;

    const isDiscount = amt.minor < 0 || DISCOUNT.test(rest);
    const { qty, rest: named } = qtyIn(rest);
    const name = cleanName(named);
    if (!name) continue;
    seenItem = true;
    lines.push({
      id: lineId(),
      raw: row,
      name,
      qty: isDiscount ? 1 : qty,
      amountMinor: isDiscount ? -Math.abs(amt.minor) : amt.minor,
      kind: isDiscount ? 'discount' : 'item',
      include: true,
      productKey: null,
      productName: null,
      match: 'none',
    });
  }

  if (totalMinor === null) warnings.push('no-total');
  if (!date) warnings.push('no-date');
  if (ambiguous) warnings.push('date-ambiguous');
  if (!currency) warnings.push('no-currency');
  if (!lines.some((l) => l.kind === 'item')) warnings.push('no-items');
  return { merchant, currency, date, lines, totalMinor, privateLinesDropped: dropped, warnings };
}

/** Adds up the included lines and compares them with the printed total. */
export function reconcile(d: Pick<ReceiptDraft, 'lines' | 'totalMinor'>) {
  const inc = d.lines.filter((l) => l.include);
  const items = inc.filter((l) => l.kind === 'item').reduce((s, l) => s + l.amountMinor, 0);
  const discounts = inc.filter((l) => l.kind === 'discount').reduce((s, l) => s + l.amountMinor, 0);
  const sum = items + discounts;
  const diff = d.totalMinor === null ? null : d.totalMinor - sum;
  return { items, discounts, sum, total: d.totalMinor, diff, ok: diff === 0 };
}

/** Same shop, day, total and number of lines: very likely the same receipt pasted twice. */
export function receiptFingerprint(d: Pick<ReceiptDraft, 'merchant' | 'date' | 'totalMinor' | 'currency' | 'lines'>): string {
  const n = d.lines.filter((l) => l.kind === 'item').length;
  return [normKey(d.merchant ?? ''), d.date ?? '', d.currency ?? '', d.totalMinor ?? '', n].join('|');
}

/** Price of one unit of a line, in minor units, or null when it can't be worked out cleanly. */
export function unitPriceMinor(l: Pick<ReceiptLine, 'amountMinor' | 'qty' | 'kind'>): number | null {
  if (l.kind !== 'item' || l.amountMinor <= 0 || l.qty < 1) return null;
  if (l.amountMinor % l.qty !== 0) return Math.round(l.amountMinor / l.qty);
  return l.amountMinor / l.qty;
}

/** Search terms for a receipt line, most specific first: the whole name, then without sizes
 *  and codes ("FRUIT GUMMIES 200G" → "FRUIT GUMMIES"), then the first two words. */
export function matchQueries(name: string): string[] {
  const words = name.split(/\s+/).filter((w) => w && !/\d/.test(w) && w.length > 1);
  const out = [name, words.join(' '), words.slice(0, 2).join(' ')];
  return [...new Set(out.map((x) => x.trim()).filter((x) => x.length >= 3))];
}
