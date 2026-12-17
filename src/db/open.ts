// Web preview and tests: SQLite compiled to WebAssembly (sql.js, MIT), with the database file
// saved in the existing local storage so data survives a reload. Phones use open.native.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sqlJsDriver, type SqlDriver } from './driver';

const KEY = (name: string) => `bateekh:sqljs:${name}`;

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function openDriver(name = 'bateekh.db', opts: { memory?: boolean } = {}): Promise<SqlDriver> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');
  const SQL = await initSqlJs();
  let saved: string | null = null;
  if (!opts.memory) saved = await AsyncStorage.getItem(KEY(name)).catch(() => null);
  const db = saved ? new SQL.Database(fromB64(saved)) : new SQL.Database();
  db.exec('PRAGMA foreign_keys = ON;');
  let timer: ReturnType<typeof setTimeout> | null = null;
  const persist = opts.memory
    ? undefined
    : () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => AsyncStorage.setItem(KEY(name), toB64(db.export())).catch(() => {}), 300);
      };
  return sqlJsDriver(db, persist);
}
