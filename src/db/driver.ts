// The small SQL interface the app uses. On phones it is backed by expo-sqlite; in the web preview
// and in tests by sql.js (same SQLite engine compiled to WebAssembly). No SQL lives in UI code:
// screens call the repository (src/db/repo.ts), never this directly.

export type SqlValue = string | number | null;

export interface SqlDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /** Runs fn inside one transaction; rolls back if it throws. Nested calls join the outer transaction. */
  tx<T>(fn: () => Promise<T>): Promise<T>;
  readonly kind: 'expo-sqlite' | 'sql.js';
}

/** sql.js-backed driver. `persist` is called after writes (web preview saves the file to local storage). */
export function sqlJsDriver(db: any, persist?: () => void): SqlDriver {
  let depth = 0;
  const bind = (p?: SqlValue[]) => (p ?? []).map((v) => (v === undefined ? null : v));
  const changed = () => {
    if (depth === 0) persist?.();
  };
  return {
    kind: 'sql.js',
    async exec(sql) {
      db.exec(sql);
      changed();
    },
    async run(sql, params) {
      db.run(sql, bind(params));
      const changes = db.getRowsModified();
      changed();
      return { changes };
    },
    async all<T>(sql: string, params?: SqlValue[]) {
      const st = db.prepare(sql);
      try {
        st.bind(bind(params));
        const out: T[] = [];
        while (st.step()) out.push(st.getAsObject() as T);
        return out;
      } finally {
        st.free();
      }
    },
    async first<T>(sql: string, params?: SqlValue[]) {
      const rows = await this.all<T>(sql, params);
      return rows[0] ?? null;
    },
    async tx(fn) {
      if (depth > 0) return fn(); // already inside a transaction: join it
      depth++;
      db.exec('BEGIN');
      try {
        const r = await fn();
        db.exec('COMMIT');
        return r;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
        changed();
      }
    },
  };
}
