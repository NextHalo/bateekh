// "Your week": worked out from what's saved on this phone. Nothing is uploaded.
import { productKeyOf as productKey } from './db/repo';
import { halalOf } from './halal/verdict';
import type { ScanRecord } from './scan';

export interface Week {
  /** Different products checked in the last 7 days (demo samples don't count). */
  scans: number;
  /** Not halal or doubtful products caught. */
  caught: number;
  /** Boycotted products put back. */
  putBack: number;
  /** Money kept from boycotted brands this week (the person's own estimates). */
  kept: number;
}

export function weekOf(history: ScanRecord[], now = Date.now(), demoCounts = false): Week {
  const from = now - 7 * 86400000;
  const seen = new Set<string>();
  const w: Week = { scans: 0, caught: 0, putBack: 0, kept: 0 };
  for (const r of history) {
    if (r.at < from || r.at > now) continue;
    if (r.kind === 'demo' && !demoCounts) continue;
    const k = productKey(r);
    if (seen.has(k)) continue;
    seen.add(k);
    w.scans++;
    const v = halalOf(r).verdict;
    if (v === 'not-halal' || v === 'doubtful') w.caught++;
    if (r.kept != null) {
      w.putBack++;
      w.kept += r.kept;
    }
  }
  w.kept = Math.round(w.kept * 100) / 100;
  return w;
}
