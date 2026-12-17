// One-time move of scan history from the 1.x AsyncStorage blob into the database.
// - Backs up the original blob first (kept untouched under a backup key).
// - Idempotent: scan ids are primary keys, so running it twice adds nothing.
// - Verifies that every scan arrived before marking it done; if not, it is retried next launch.
// - XP, pals, outfits, settings and language stay where they are (AsyncStorage), unchanged.
import type { ScanRecord } from '../scan';
import type { SqlDriver } from './driver';
import { GUEST, grantAchievement, saveScan } from './repo';

export const LEGACY_KEY = 'bateekh:v2';
export const BACKUP_KEY = 'bateekh:v2:backup-before-db';
const DONE = 'legacy_v2_migrated';

export interface KV {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
}

export interface MigrationResult {
  status: 'nothing-to-do' | 'already-done' | 'migrated';
  scans: number;
  badges: number;
}

export async function migrateLegacy(db: SqlDriver, kv: KV, profile = GUEST): Promise<MigrationResult> {
  const done = await db.first<{ value: string }>('SELECT value FROM meta WHERE key = ?', [DONE]);
  if (done) return { status: 'already-done', scans: Number(done.value) || 0, badges: 0 };

  const raw = await kv.getItem(LEGACY_KEY);
  if (!raw) {
    await db.run('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [DONE, '0']);
    return { status: 'nothing-to-do', scans: 0, badges: 0 };
  }
  if (!(await kv.getItem(BACKUP_KEY))) await kv.setItem(BACKUP_KEY, raw);

  let saved: { history?: ScanRecord[]; badges?: string[] };
  try {
    saved = JSON.parse(raw);
  } catch {
    // Unreadable blob: leave it (and its backup) alone, mark nothing, try again next time.
    throw new Error('Saved data could not be read; it was backed up and left unchanged.');
  }
  const history = Array.isArray(saved.history) ? saved.history.filter((r) => r && typeof r.id === 'string') : [];
  const badges = Array.isArray(saved.badges) ? saved.badges : [];

  await db.tx(async () => {
    for (const r of history) await saveScan(db, r, profile);
    for (const b of badges) await grantAchievement(db, b, profile);
  });

  // Verify every scan id is now in the database before calling it done.
  if (history.length) {
    const ids = history.map((r) => r.id);
    const found = new Set<string>();
    for (let i = 0; i < ids.length; i += 400) {
      const chunk = ids.slice(i, i + 400);
      const rows = await db.all<{ id: string }>(`SELECT id FROM scan_events WHERE id IN (${chunk.map(() => '?').join(',')})`, chunk);
      rows.forEach((x) => found.add(x.id));
    }
    if (found.size !== new Set(ids).size) throw new Error(`Only ${found.size} of ${ids.length} scans were copied; will retry.`);
  }
  await db.run('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [DONE, String(history.length)]);
  return { status: 'migrated', scans: history.length, badges: badges.length };
}
