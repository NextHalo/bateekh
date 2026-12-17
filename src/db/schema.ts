// Database schema, as numbered migrations. Each runs once, inside a transaction, and records
// itself in schema_migrations. Never edit a shipped migration: add a new one.
import type { SqlDriver } from './driver';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'core',
    sql: `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);

-- Local profiles on this phone (no accounts). "guest" always exists.
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  prefs_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
INSERT OR IGNORE INTO profiles (id, name, created_at) VALUES ('guest', 'Me', 0);

-- Product identity, separate from scans. key = barcode|market|variant (or manual:<id>).
-- Barcodes are TEXT so leading zeros survive.
CREATE TABLE IF NOT EXISTS products (
  key TEXT PRIMARY KEY,
  barcode TEXT,
  market TEXT,
  variant TEXT,
  name TEXT NOT NULL DEFAULT '',
  name_key TEXT NOT NULL DEFAULT '',
  brand TEXT,
  brand_key TEXT NOT NULL DEFAULT '',
  owner TEXT,
  quantity TEXT,
  product_type TEXT,
  category TEXT,
  image_url TEXT,
  source_json TEXT,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS products_barcode ON products(barcode);
CREATE INDEX IF NOT EXISTS products_name_key ON products(name_key);
CREATE INDEX IF NOT EXISTS products_brand_key ON products(brand_key);

-- Each distinct version of a product's evidence (ingredients, labels, owner), so changes can be compared.
CREATE TABLE IF NOT EXISTS product_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_key TEXT NOT NULL REFERENCES products(key) ON DELETE CASCADE,
  fetched_at INTEGER NOT NULL,
  hash TEXT NOT NULL,
  ingredients_json TEXT,
  labels_json TEXT,
  owner TEXT,
  UNIQUE (product_key, hash)
);

-- One row per scan (what was seen, when). The full record is kept for exact replay of the result.
CREATE TABLE IF NOT EXISTS scan_events (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL DEFAULT 'guest' REFERENCES profiles(id),
  product_key TEXT NOT NULL,
  at INTEGER NOT NULL,
  kind TEXT,
  record_json TEXT NOT NULL,
  kept_minor INTEGER,
  kept_currency TEXT,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS scan_events_at ON scan_events(profile_id, at DESC);
CREATE INDEX IF NOT EXISTS scan_events_product ON scan_events(product_key);

-- Pantry: survives deleting scan history.
CREATE TABLE IF NOT EXISTS pantry (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL DEFAULT 'guest' REFERENCES profiles(id),
  product_key TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT,
  category TEXT,
  favourite INTEGER NOT NULL DEFAULT 0,
  expiry TEXT,
  low_stock REAL,
  notes TEXT,
  preferred_swap TEXT,
  watch INTEGER NOT NULL DEFAULT 0,
  added_at INTEGER NOT NULL,
  deleted_at INTEGER,
  UNIQUE (profile_id, product_key)
);
CREATE INDEX IF NOT EXISTS pantry_profile ON pantry(profile_id, deleted_at);

CREATE TABLE IF NOT EXISTS lists (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL DEFAULT 'guest' REFERENCES profiles(id),
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS list_items (
  id TEXT PRIMARY KEY,
  list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  product_key TEXT,
  label TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT,
  checked INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL,
  substitute_key TEXT
);
CREATE INDEX IF NOT EXISTS list_items_list ON list_items(list_id, position);

-- Prices: integer minor units + currency, unit, quantity, place and date. Only real observations.
CREATE TABLE IF NOT EXISTS price_observations (
  id TEXT PRIMARY KEY,
  product_key TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  pack_quantity REAL,
  pack_unit TEXT,
  place TEXT,
  observed_on TEXT,
  source TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS prices_product ON price_observations(product_key, observed_on DESC);

-- Watched-product changes, reviewed in the local inbox.
CREATE TABLE IF NOT EXISTS watch_events (
  id TEXT PRIMARY KEY,
  product_key TEXT NOT NULL,
  at INTEGER NOT NULL,
  field TEXT NOT NULL,
  old_json TEXT,
  new_json TEXT,
  reviewed INTEGER NOT NULL DEFAULT 0,
  UNIQUE (product_key, field, new_json)
);

-- Achievements: idempotent by id per profile.
CREATE TABLE IF NOT EXISTS achievements (
  profile_id TEXT NOT NULL DEFAULT 'guest',
  id TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  PRIMARY KEY (profile_id, id)
);

-- Receipt drafts stay local and are never uploaded.
CREATE TABLE IF NOT EXISTS receipt_drafts (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  merchant TEXT,
  currency TEXT,
  purchased_on TEXT,
  lines_json TEXT NOT NULL DEFAULT '[]',
  total_minor INTEGER,
  status TEXT NOT NULL DEFAULT 'draft'
);
`,
  },
  {
    version: 2,
    name: 'watches',
    sql: `
-- Products the person asked bateekh to keep an eye on. snapshot_json holds the last
-- meaningful state seen; changes against it become watch_events (the inbox).
CREATE TABLE IF NOT EXISTS watches (
  profile_id TEXT NOT NULL,
  product_key TEXT NOT NULL,
  barcode TEXT NOT NULL,
  name TEXT,
  added_at INTEGER NOT NULL,
  last_checked INTEGER,
  last_error TEXT,
  snapshot_json TEXT,
  PRIMARY KEY (profile_id, product_key)
);
CREATE INDEX IF NOT EXISTS watch_events_reviewed ON watch_events (reviewed, at);
`,
  },
  {
    version: 3,
    name: 'receipts-and-drafts',
    sql: `
-- Lets a pasted receipt be recognised if it is pasted again.
ALTER TABLE receipt_drafts ADD COLUMN fingerprint TEXT;
CREATE INDEX IF NOT EXISTS receipt_fp ON receipt_drafts (fingerprint);
-- Community contributions in local mode are drafts on this phone only. Nothing is sent.
-- status: draft | exported (shared by the person through the share sheet). Never "submitted".
CREATE TABLE IF NOT EXISTS community_drafts (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  product_key TEXT,
  barcode TEXT,
  product_name TEXT,
  brand TEXT,
  note TEXT NOT NULL DEFAULT '',
  source_url TEXT,
  alternative TEXT,
  photo_uri TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
);
`,
  },
];

export async function migrate(db: SqlDriver): Promise<number> {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL);');
  const done = new Set((await db.all<{ version: number }>('SELECT version FROM schema_migrations')).map((r) => r.version));
  let current = Math.max(0, ...done);
  for (const m of MIGRATIONS) {
    if (done.has(m.version)) continue;
    await db.tx(async () => {
      await db.exec(m.sql);
      await db.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [m.version, m.name, Date.now()]);
    });
    current = m.version;
  }
  return current;
}
