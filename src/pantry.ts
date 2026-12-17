// Which pantry items need a look, worked out only from what's recorded: the expiry date and
// low-stock level the person set, and the latest saved result for that product.
import type { PantryItem } from './db/repo';
import { assessmentOf, boycottMatchOf, isNonFood, type ScanRecord } from './scan';
import { halalOf } from './halal/verdict';

export type Attention = 'expired' | 'expiring' | 'low' | 'not-halal' | 'review' | 'listed';

/** Days from `today` to an ISO date (YYYY-MM-DD). Negative = past. */
export function daysUntil(iso: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 864e5);
}

export function attentionOf(item: Pick<PantryItem, 'expiry' | 'low_stock' | 'quantity'>, record: ScanRecord | null, opts: { today?: Date; avoid?: string[] } = {}): Attention[] {
  const out: Attention[] = [];
  if (item.expiry) {
    const d = daysUntil(item.expiry, opts.today);
    if (d != null && d < 0) out.push('expired');
    else if (d != null && d <= 7) out.push('expiring');
  }
  if (item.low_stock != null && item.quantity <= item.low_stock) out.push('low');
  if (record) {
    const a = isNonFood(record) ? null : assessmentOf(record, opts.avoid ?? []);
    const v = halalOf(record).verdict;
    if (v === 'not-halal') out.push('not-halal');
    else if (v === 'doubtful' || v === 'unknown' || a?.state === 'flagged') out.push('review');
    if (boycottMatchOf(record).state === 'listed') out.push('listed');
  }
  return out;
}

export const ATTENTION_LABEL: Record<Attention, string> = {
  expired: 'Past its date',
  expiring: 'Use soon',
  low: 'Running low',
  'not-halal': 'Not halal',
  review: 'Needs a check',
  listed: 'On a boycott list',
};

/** Valid ISO date or null. Accepts YYYY-MM-DD only, so dates aren't misread between regions. */
export function cleanDate(s: string): string | null {
  const v = s.trim();
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? v : null;
}
