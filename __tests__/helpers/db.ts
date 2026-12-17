// In-memory SQLite (sql.js) with the app's migrations applied. Same engine as the web preview.
import { sqlJsDriver, type SqlDriver } from '../../src/db/driver';
import { migrate } from '../../src/db/schema';

export async function memoryDb(): Promise<SqlDriver> {
  const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');
  const SQL = await initSqlJs();
  const db = sqlJsDriver(new SQL.Database());
  await db.exec('PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}
