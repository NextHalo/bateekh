// Plan previews (development builds only). In the release build everything here is allowed, so
// nothing is ever blocked. In a preview mode, reaching a limit opens a dismissible preview of the
// plan that includes it; "Not now" returns to where the person was. Scanning and evidence are
// never gated.
import type { SqlDriver } from './db/driver';
import { can, limits, planMode, type Feature } from './entitlements';
import type { Nav } from './nav';

export type GateId = Feature | 'pantry-limit' | 'watch-limit' | 'list-limit' | 'compare-limit';

/** True when allowed. Otherwise shows the plan preview and returns false. */
export function gate(nav: Nav, id: GateId, allowed: boolean): boolean {
  if (planMode() === 'local-full' || allowed) return true;
  nav.go({ name: 'planPreview', feature: id });
  return false;
}

export async function underLimit(db: SqlDriver, what: 'pantry' | 'watch' | 'lists'): Promise<boolean> {
  if (planMode() === 'local-full') return true;
  const l = limits();
  const sql = { pantry: 'SELECT COUNT(*) AS n FROM pantry WHERE deleted_at IS NULL', watch: 'SELECT COUNT(*) AS n FROM watches', lists: 'SELECT COUNT(*) AS n FROM lists WHERE archived = 0' }[what];
  const max = { pantry: l.pantryProducts, watch: l.watchedProducts, lists: l.lists }[what];
  return ((await db.first<{ n: number }>(sql))?.n ?? 0) < max;
}

export const featureOn = (f: Feature) => can(f);
