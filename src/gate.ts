// Plan limits. Reaching one opens bateekh+ with the reason (or, in development preview modes, a
// dismissible plan preview). Results and evidence are never gated.
import type { SqlDriver } from './db/driver';
import { can, limits, planMode, type Feature } from './entitlements';
import type { Nav } from './nav';

export type GateId = Feature | 'pantry-limit' | 'watch-limit' | 'list-limit' | 'compare-limit' | 'scan-limit';

/** True when allowed. Otherwise opens bateekh+ with the reason, and returns false.
 *  (Development plan previews open the preview screen instead.) */
export function gate(nav: Nav, id: GateId, allowed: boolean): boolean {
  if (allowed) return true;
  nav.go(planMode() === 'local-full' ? { name: 'paywall', reason: id } : { name: 'planPreview', feature: id });
  return false;
}

export async function underLimit(db: SqlDriver, what: 'pantry' | 'watch' | 'lists'): Promise<boolean> {
  const l = limits();
  const sql = { pantry: 'SELECT COUNT(*) AS n FROM pantry WHERE deleted_at IS NULL', watch: 'SELECT COUNT(*) AS n FROM watches', lists: 'SELECT COUNT(*) AS n FROM lists WHERE archived = 0' }[what];
  const max = { pantry: l.pantryProducts, watch: l.watchedProducts, lists: l.lists }[what];
  return ((await db.first<{ n: number }>(sql))?.n ?? 0) < max;
}

export const featureOn = (f: Feature) => can(f);
