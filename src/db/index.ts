// The app's single database connection, opened and migrated once.
// Returns null if the database can't be opened, so callers fall back instead of crashing.
import type { SqlDriver } from './driver';
import { openDriver } from './open';
import { migrate } from './schema';

let opening: Promise<SqlDriver | null> | null = null;
let lastError: string | null = null;

export function getDb(): Promise<SqlDriver | null> {
  if (!opening) {
    opening = (async () => {
      try {
        const db = await openDriver();
        await migrate(db);
        return db;
      } catch (e) {
        lastError = String((e as Error)?.message ?? e);
        return null;
      }
    })();
  }
  return opening;
}

export const dbError = () => lastError;
export type { SqlDriver };
