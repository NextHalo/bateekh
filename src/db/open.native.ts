// Phones: the on-device SQLite database (expo-sqlite). Works offline; nothing is uploaded.
import * as SQLite from 'expo-sqlite';
import type { SqlDriver } from './driver';

export async function openDriver(name = 'bateekh.db'): Promise<SqlDriver> {
  const db = await SQLite.openDatabaseAsync(name);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  let inTx = false;
  return {
    kind: 'expo-sqlite',
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params) => ({ changes: (await db.runAsync(sql, params ?? [])).changes }),
    all: (sql, params) => db.getAllAsync(sql, params ?? []),
    first: (sql, params) => db.getFirstAsync(sql, params ?? []),
    tx: async (fn) => {
      if (inTx) return fn(); // nested: join the outer transaction
      let out: any;
      inTx = true;
      try {
        // Shared-connection transaction: other writes are rare while one runs (see expo-sqlite docs).
        await db.withTransactionAsync(async () => {
          out = await fn();
        });
      } finally {
        inTx = false;
      }
      return out;
    },
  };
}
